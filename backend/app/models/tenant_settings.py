import uuid

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, AuditMixin, UUIDMixin

DEFAULT_FEATURES = {
    "pricing": True,
    "discounts_percentage": True,
    "discounts_flat": True,
    "discounts_per_item": False,
    "receipts": True,
    "customer_history": True,
    "analytics": True,
    "broadcasts": True,
    "otp": False,
    "agent_management": True,
    "telegram": True,
}


class TenantSettings(Base, UUIDMixin, AuditMixin):
    __tablename__ = "tenant_settings"

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("shops.id"), unique=True, nullable=False
    )
    plan: Mapped[str] = mapped_column(String(20), nullable=False, default="standard")
    features_enabled: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=DEFAULT_FEATURES
    )
    max_agents: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    max_orders_per_day: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    shop = relationship("Shop", back_populates="tenant_settings")
