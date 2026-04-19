from datetime import datetime

from pydantic import BaseModel


class BroadcastCreate(BaseModel):
    message: str
    audience: dict  # {"days_since_last_order": 30}


class BroadcastResponse(BaseModel):
    id: str
    message: str
    audience_filter: dict
    total_recipients: int
    sent_count: int
    failed_count: int
    status: str
    created_at: datetime


class BroadcastListResponse(BaseModel):
    items: list[BroadcastResponse]
    total: int
