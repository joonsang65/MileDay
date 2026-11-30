from uuid import UUID

from fastapi import APIRouter, Depends

from core.auth import require_current_user_id
from schemas.common import SuccessResponse
from schemas.pin_schemas import Pin, PinRequest
from services.pin_service import PinService, get_pin_service


router = APIRouter(prefix="/pins", tags=["pins"])


@router.get("", response_model=SuccessResponse[list[Pin]])
def list_pins(
    user_id: str = Depends(require_current_user_id),
    service: PinService = Depends(get_pin_service),
):
    return {"success": True, "data": service.list_active(user_id=user_id)}


@router.put("", response_model=SuccessResponse[Pin])
def save_pin(
    body: PinRequest,
    user_id: str = Depends(require_current_user_id),
    service: PinService = Depends(get_pin_service),
):
    return {"success": True, "data": service.put(user_id=user_id, body=body)}


@router.delete("/{pin_id}", response_model=SuccessResponse[None])
def remove_pin(
    pin_id: UUID,
    user_id: str = Depends(require_current_user_id),
    service: PinService = Depends(get_pin_service),
):
    service.remove(user_id=user_id, pin_id=str(pin_id))
    return {"success": True, "data": None}
