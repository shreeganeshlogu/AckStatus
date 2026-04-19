from datetime import datetime

from pydantic import BaseModel, Field


class OrderItem(BaseModel):
    type: str
    qty: int = Field(..., ge=1)
    price: float | None = None  # If not provided, uses shop item_type price


class OrderCreate(BaseModel):
    customer_phone: str = Field(..., pattern=r"^\d{10}$")
    customer_name: str = Field(..., min_length=1, max_length=255)
    items: list[OrderItem] | None = None
    items_note: str | None = None
    estimated_at: datetime | None = None


class OrderResponse(BaseModel):
    id: str
    order_code: str
    customer_name: str
    customer_phone: str | None = None
    items: list[dict] | None = None
    items_note: str | None = None
    items_summary: str | None = None
    subtotal: float = 0
    discount_type: str | None = None
    discount_value: float | None = None
    total: float = 0
    payment_status: str = "unpaid"
    payment_method: str | None = None
    current_step: int
    current_step_name: str
    total_steps: int
    status: str
    otp: str | None = None
    estimated_at: datetime | None = None
    created_at: datetime
    updated_at: datetime | None = None


class OrderListResponse(BaseModel):
    items: list[OrderResponse]
    total: int
    page: int
    per_page: int


class OrderDetailResponse(OrderResponse):
    steps: list[str]
    otp_required: bool
    status_log: list["StatusLogEntry"]


class StatusLogEntry(BaseModel):
    from_step: int
    to_step: int
    from_step_name: str
    to_step_name: str
    changed_by: str
    changed_at: datetime


class StepAdvanceResponse(BaseModel):
    order_code: str
    current_step: int
    current_step_name: str
    total_steps: int
    message: str


class PickupRequest(BaseModel):
    otp: str | None = None


class PickupResponse(BaseModel):
    order_code: str
    status: str
    completed_at: datetime
    message: str


class InternalStatusResponse(BaseModel):
    order_code: str
    status: str
    current_step: int | None = None
    current_step_name: str
    total_steps: int | None = None
    shop_name: str
    estimated_at: datetime | None = None
    completed_at: datetime | None = None
