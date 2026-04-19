from pydantic import BaseModel, Field


class ItemType(BaseModel):
    name: str
    price: float = 0


class ShopResponse(BaseModel):
    id: str
    name: str
    phone: str | None = None
    address: str | None = None
    steps: list[str]
    item_types: list[ItemType]
    currency: str = "INR"
    otp_required: bool
    auto_archive_days: int
    telegram_bot_username: str | None = None
    features_enabled: dict | None = None


class StepsUpdateRequest(BaseModel):
    steps: list[str] = Field(..., min_length=2, max_length=10)


class StepsUpdateResponse(BaseModel):
    steps: list[str]
    message: str


class ItemTypesUpdateRequest(BaseModel):
    item_types: list[ItemType] = Field(..., min_length=1, max_length=30)


class ItemTypesUpdateResponse(BaseModel):
    item_types: list[ItemType]
    message: str
