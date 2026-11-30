from datetime import date, datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock, call
from uuid import uuid4

import pytest

from core.auth import require_current_user_id
from repositories.pins import PinRepository
from schemas.pin_schemas import Pin
from services import pin_service


TODAY = date(2026, 11, 30)
FUTURE = date(2026, 12, 25)


@pytest.fixture
def service():
    repository = MagicMock()
    repository.list_active.return_value = []
    repository.upsert.return_value = str(uuid4())
    goals = MagicMock()
    milestones = MagicMock()
    settings = MagicMock()
    holidays = MagicMock()
    holidays.get_holidays_for_month.return_value = {FUTURE.isoformat(): "성탄절"}
    settings.get_settings.return_value = {"timezone": "Asia/Seoul"}
    return pin_service.PinService(repository, goals, milestones, settings, holidays)


@pytest.fixture
def pin_api(client, service, monkeypatch):
    monkeypatch.setattr(service, "_today", lambda _user_id: TODAY)
    client.app.dependency_overrides[require_current_user_id] = lambda: "user-1"
    client.app.dependency_overrides[pin_service.get_pin_service] = lambda: service
    yield client
    client.app.dependency_overrides.clear()


def test_pin_routes_require_authentication(client):
    assert client.get("/pins").status_code == 401


def test_pin_holiday_is_idempotent_and_uses_calendar_source(pin_api, service):
    body = {"kind": "holiday", "date": FUTURE.isoformat()}
    first = pin_api.put("/pins", json=body)
    assert first.status_code == 200
    pin = first.json()["data"]
    assert pin == {
        "id": service.repository.upsert.return_value,
        "kind": "holiday",
        "target_id": None,
        "date": FUTURE.isoformat(),
        "title": "성탄절",
    }
    assert pin_api.put("/pins", json=body).json()["data"] == pin
    service.holidays.get_holidays_for_month.assert_called_with(year=2026, month=12)
    service.repository.upsert.assert_called_with(
        user_id="user-1", target_column="holiday_date", target_value=FUTURE.isoformat(), holiday_title="성탄절"
    )


def test_unknown_holiday_is_not_saved(pin_api, service):
    assert pin_api.put("/pins", json={"kind": "holiday", "date": "2026-12-24"}).status_code == 404
    service.repository.upsert.assert_not_called()


def test_new_pin_requires_future_day_but_same_day_retry_keeps_existing_pin(pin_api, service):
    body = {"kind": "holiday", "date": TODAY.isoformat()}
    assert pin_api.put("/pins", json=body).status_code == 400
    original = Pin(id=uuid4(), kind="holiday", target_id=None, date=TODAY, title="Holiday")
    service.repository.list_active.return_value = [original]
    assert pin_api.put("/pins", json=body).json()["data"] == original.model_dump(mode="json")
    service.repository.upsert.assert_not_called()


@pytest.mark.parametrize(
    ("kind", "repository_name", "target_column", "date_field"),
    [("goal", "goals", "goal_id", "deadline"), ("milestone", "milestones", "milestone_id", "scheduled_date")],
)
def test_only_owner_can_pin_existing_incomplete_scheduled_target(
    pin_api, service, kind, repository_name, target_column, date_field,
):
    target = str(uuid4())
    body = {"kind": kind, "date": FUTURE.isoformat(), "target_id": target}
    repository = getattr(service, repository_name)
    repository.get_by_id.return_value = None
    assert pin_api.put("/pins", json=body).status_code == 404
    repository.get_by_id.return_value = {
        date_field: FUTURE.isoformat(), "title": "Current title", "is_completed": True,
    }
    assert pin_api.put("/pins", json=body).status_code == 400
    repository.get_by_id.return_value["is_completed"] = False
    assert pin_api.put("/pins", json={**body, "date": "2026-12-26"}).status_code == 400
    service.repository.upsert.assert_not_called()

    response = pin_api.put("/pins", json=body)
    assert response.status_code == 200
    assert response.json()["data"]["title"] == "Current title"
    repository.get_by_id.assert_called_with(user_id="user-1", **{target_column: target})
    service.repository.upsert.assert_called_once_with(
        user_id="user-1", target_column=target_column, target_value=target, holiday_title=None
    )


def test_pin_request_shape_is_validated(pin_api, service):
    assert pin_api.put("/pins", json={"kind": "goal", "date": FUTURE.isoformat()}).status_code == 400
    assert pin_api.put(
        "/pins", json={"kind": "holiday", "date": FUTURE.isoformat(), "target_id": str(uuid4())},
    ).status_code == 400
    service.repository.upsert.assert_not_called()


def test_listing_and_deleting_use_authenticated_owner(pin_api, service):
    pin = Pin(id=uuid4(), kind="holiday", target_id=None, date=FUTURE, title="Holiday")
    service.repository.list_active.return_value = [pin]
    assert pin_api.get("/pins").json() == {"success": True, "data": [pin.model_dump(mode="json")]}
    service.repository.list_active.assert_called_once_with(user_id="user-1", today=TODAY)
    assert pin_api.delete(f"/pins/{pin.id}").json() == {"success": True, "data": None}
    service.repository.delete.assert_called_once_with(user_id="user-1", pin_id=str(pin.id))


def test_repository_filters_owner_date_and_completion_and_uses_idempotent_write():
    database = MagicMock()
    query = MagicMock()
    database.table.return_value = query
    for method in ("select", "eq", "gte", "order", "upsert", "delete"):
        getattr(query, method).return_value = query
    pin_id = str(uuid4())
    query.execute.return_value = SimpleNamespace(data=[{
        "id": pin_id, "kind": "holiday", "target_id": None, "date": TODAY.isoformat(), "title": "Holiday",
    }])
    repo = PinRepository(database)

    assert repo.list_active(user_id="user-1", today=TODAY)[0].date == TODAY
    database.table.assert_called_once_with("calendar_pin_targets")
    assert call.eq("user_id", "user-1") in query.method_calls
    assert call.gte("date", TODAY.isoformat()) in query.method_calls
    assert call.eq("is_completed", False) in query.method_calls

    assert repo.upsert(
        user_id="user-1", target_column="holiday_date", target_value=TODAY.isoformat(), holiday_title="Holiday",
    ) == pin_id
    query.upsert.assert_called_once_with(
        {"user_id": "user-1", "holiday_date": TODAY.isoformat(), "holiday_title": "Holiday"},
        on_conflict="user_id,holiday_date",
    )

    query.reset_mock()
    repo.delete(user_id="user-2", pin_id=pin_id)
    assert query.method_calls == [call.delete(), call.eq("user_id", "user-2"), call.eq("id", pin_id), call.execute()]


def test_today_uses_users_timezone_with_seoul_fallback(service, monkeypatch):
    clock = MagicMock()
    clock.now.side_effect = datetime(2026, 11, 29, 18, tzinfo=timezone.utc).astimezone
    monkeypatch.setattr(pin_service, "datetime", clock)

    assert service._today("user-1") == TODAY
    service.settings.get_settings.return_value = {"timezone": "America/Los_Angeles"}
    assert service._today("user-1") == date(2026, 11, 29)
    service.settings.get_settings.return_value = {"timezone": "Unknown/Zone"}
    assert service._today("user-1") == TODAY
