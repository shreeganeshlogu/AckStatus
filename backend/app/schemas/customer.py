from datetime import datetime

from pydantic import BaseModel


class CustomerResponse(BaseModel):
    id: str
    name: str
    phone: str | None = None
    notes: str | None = None
    telegram_chat_id: str | None = None
    total_orders: int
    first_order_at: datetime | None = None
    last_order_at: datetime | None = None


class CustomerLookupResponse(BaseModel):
    exists: bool
    customer: CustomerResponse | None = None


class CustomerNotesUpdate(BaseModel):
    notes: str
