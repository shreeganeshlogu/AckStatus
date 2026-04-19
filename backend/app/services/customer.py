import hashlib

from app.services.encryption import encryption_service


def hash_phone(phone: str) -> str:
    """Create a consistent SHA-256 hash of a phone number for lookups."""
    return hashlib.sha256(phone.encode("utf-8")).hexdigest()
