from pydantic import BaseModel


class SuperadminLogin(BaseModel):
    username: str
    password: str


class ShopCreate(BaseModel):
    name: str
    phone: str | None = None
    address: str | None = None
    owner_username: str
    owner_password: str
    plan: str = "standard"


class ShopListItem(BaseModel):
    id: str
    name: str
    phone: str | None = None
    is_active: bool
    plan: str
    agent_count: int
    order_count: int


class TenantSettingsUpdate(BaseModel):
    features_enabled: dict | None = None
    plan: str | None = None
    max_agents: int | None = None
    max_orders_per_day: int | None = None
