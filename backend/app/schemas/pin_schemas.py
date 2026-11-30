from datetime import date as CalendarDate
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, model_validator


PinKind = Literal["goal", "milestone", "holiday"]


class PinRequest(BaseModel):
    kind: PinKind
    target_id: UUID | None = None
    date: CalendarDate

    @model_validator(mode="after")
    def check_target(self) -> Self:
        if (self.kind == "holiday") != (self.target_id is None):
            raise ValueError("Only holiday pins omit target_id")
        return self


class Pin(BaseModel):
    id: UUID
    kind: PinKind
    target_id: UUID | None
    date: CalendarDate
    title: str
