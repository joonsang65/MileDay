from datetime import date
from typing import Any

from core.supabase import execute_supabase_read, get_supabase_admin_client
from schemas.pin_schemas import Pin


PIN_COLUMNS = "id,kind,target_id,date,title"


class PinRepository:
    def __init__(self, supabase_client: Any | None = None) -> None:
        self._client = supabase_client

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        return get_supabase_admin_client()

    def list_active(self, *, user_id: str, today: date) -> list[Pin]:
        response = execute_supabase_read(
            lambda: (
                self._get_client()
                .table("calendar_pin_targets")
                .select(PIN_COLUMNS)
                .eq("user_id", user_id)
                .gte("date", today.isoformat())
                .eq("is_completed", False)
                .order("date")
                .order("id")
                .execute()
            ),
        )
        return [Pin.model_validate(row) for row in response.data or []]

    def upsert(
        self,
        *,
        user_id: str,
        target_column: str,
        target_value: str,
        holiday_title: str | None = None,
    ) -> str:
        payload = {"user_id": user_id, target_column: target_value}
        if holiday_title is not None:
            payload["holiday_title"] = holiday_title
        response = (
            self._get_client()
            .table("calendar_pins")
            .upsert(payload, on_conflict=f"user_id,{target_column}")
            .execute()
        )
        return response.data[0]["id"]

    def delete(self, *, user_id: str, pin_id: str) -> None:
        (
            self._get_client()
            .table("calendar_pins")
            .delete()
            .eq("user_id", user_id)
            .eq("id", pin_id)
            .execute()
        )
