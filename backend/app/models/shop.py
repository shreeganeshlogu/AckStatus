from sqlalchemy import Boolean, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, AuditMixin, UUIDMixin

DEFAULT_ITEM_TYPES = [
    {"name": "T-Shirt", "price": 30},
    {"name": "Shirt", "price": 40},
    {"name": "Pants", "price": 40},
    {"name": "Shorts", "price": 30},
    {"name": "Saree", "price": 100},
    {"name": "Bedsheet", "price": 60},
    {"name": "Towel", "price": 30},
    {"name": "Blanket", "price": 150},
]


class Shop(Base, UUIDMixin, AuditMixin):
    __tablename__ = "shops"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20))
    address: Mapped[str | None] = mapped_column(Text)
    steps: Mapped[list] = mapped_column(
        JSONB,
        nullable=False,
        default=["Received", "In Progress", "Ready for Pickup"],
    )
    item_types: Mapped[list] = mapped_column(
        JSONB,
        nullable=False,
        default=DEFAULT_ITEM_TYPES,
    )
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="INR")
    owner_settings: Mapped[dict] = mapped_column(JSONB, nullable=False, default={})
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    users = relationship("User", back_populates="shop")
    orders = relationship("Order", back_populates="shop")
    customers = relationship("Customer", back_populates="shop")
    tenant_settings = relationship("TenantSettings", back_populates="shop", uselist=False)
    broadcasts = relationship("Broadcast", back_populates="shop")
