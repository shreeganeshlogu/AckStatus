from decimal import Decimal


def calculate_order_total(
    items: list[dict] | None,
    discount_type: str | None = None,
    discount_value: float | None = None,
) -> tuple[Decimal, Decimal]:
    """Calculate subtotal and total for an order.

    Returns (subtotal, total) after applying discount.
    """
    if not items:
        return Decimal("0"), Decimal("0")

    subtotal = Decimal("0")
    for item in items:
        price = Decimal(str(item.get("price", 0)))
        qty = item.get("qty", 0)
        item_discount = Decimal(str(item.get("discount", 0)))
        subtotal += (price * qty) - item_discount

    total = subtotal

    if discount_type and discount_value:
        dv = Decimal(str(discount_value))
        if discount_type == "percentage":
            total = subtotal - (subtotal * dv / 100)
        elif discount_type == "flat":
            total = subtotal - dv

    total = max(total, Decimal("0"))
    return subtotal.quantize(Decimal("0.01")), total.quantize(Decimal("0.01"))
