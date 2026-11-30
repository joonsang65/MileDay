from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from exceptions.common import BadRequestError, NotFoundError
from repositories.goals import GoalRepository
from repositories.milestones import MilestoneRepository
from repositories.pins import PinRepository
from schemas.pin_schemas import Pin, PinRequest
from services.holiday_service import HolidayService, get_holiday_service
from services.settings_service import DEFAULT_SETTINGS, SettingsService, get_settings_service


class PinService:
    def __init__(
        self,
        repository: PinRepository,
        goals: GoalRepository,
        milestones: MilestoneRepository,
        settings: SettingsService,
        holidays: HolidayService,
    ) -> None:
        self.repository = repository
        self.goals = goals
        self.milestones = milestones
        self.settings = settings
        self.holidays = holidays

    def _today(self, user_id: str) -> date:
        settings = self.settings.get_settings(user_id=user_id)
        name = settings.get("timezone") or DEFAULT_SETTINGS["timezone"]
        try:
            user_zone = ZoneInfo(name)
        except (ValueError, ZoneInfoNotFoundError):
            user_zone = timezone(timedelta(hours=9))
        return datetime.now(user_zone).date()

    def list_active(self, *, user_id: str) -> list[Pin]:
        return self.repository.list_active(user_id=user_id, today=self._today(user_id))

    def put(self, *, user_id: str, body: PinRequest) -> Pin:
        today = self._today(user_id)
        if body.date <= today:
            # Preserve the identity of an existing pin if a client retries on its due date.
            if body.date == today:
                for pin in self.repository.list_active(user_id=user_id, today=today):
                    if (pin.kind, pin.target_id, pin.date) == (body.kind, body.target_id, body.date):
                        return pin
            raise BadRequestError("미래 일정만 핀으로 추가할 수 있습니다.")

        target_id = str(body.target_id)
        if body.kind == "holiday":
            target_column = "holiday_date"
            target_value = body.date.isoformat()
            holidays = self.holidays.get_holidays_for_month(year=body.date.year, month=body.date.month)
            title = holidays.get(target_value)
            if title is None:
                raise NotFoundError("공휴일을 찾을 수 없습니다.")
        else:
            if body.kind == "goal":
                target = self.goals.get_by_id(goal_id=target_id, user_id=user_id)
                date_field = "deadline"
                target_column = "goal_id"
            else:
                target = self.milestones.get_by_id(milestone_id=target_id, user_id=user_id)
                date_field = "scheduled_date"
                target_column = "milestone_id"
            if target is None:
                raise NotFoundError("일정을 찾을 수 없습니다.")
            if target.get("is_completed") or target[date_field] != body.date.isoformat():
                raise BadRequestError("예정된 일정의 날짜를 다시 확인해주세요.")
            title = target["title"]
            target_value = target_id

        pin_id = self.repository.upsert(
            user_id=user_id,
            target_column=target_column,
            target_value=target_value,
            holiday_title=title if body.kind == "holiday" else None,
        )
        return Pin(id=pin_id, kind=body.kind, target_id=body.target_id, date=body.date, title=title)

    def remove(self, *, user_id: str, pin_id: str) -> None:
        self.repository.delete(user_id=user_id, pin_id=pin_id)


def get_pin_service() -> PinService:
    return PinService(
        PinRepository(),
        GoalRepository(),
        MilestoneRepository(),
        get_settings_service(),
        get_holiday_service(),
    )
