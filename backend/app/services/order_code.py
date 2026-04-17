import secrets

CHARSET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


def generate_order_code() -> str:
    """Generate a human-readable order code like ACK-7X3M."""
    code = "".join(secrets.choice(CHARSET) for _ in range(4))
    return f"ACK-{code}"
