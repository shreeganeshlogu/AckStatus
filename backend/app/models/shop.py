from sqlalchemy import String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin


class Shop(Base, UUIDMixin, TimestampMixin):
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
        default=["T-Shirt", "Shirt", "Pants", "Shorts", "Saree", "Bedsheet", "Towel", "Blanket"],
    )

    users = relationship("User", back_populates="shop")
    orders = relationship("Order", back_populates="shop")
