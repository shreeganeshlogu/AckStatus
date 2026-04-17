import secrets

from passlib.hash import bcrypt


class OTPService:
    """Generate and verify OTPs."""

    def generate(self) -> tuple[str, str]:
        """Returns (plaintext_otp, bcrypt_hash)."""
        otp = f"{secrets.randbelow(1000000):06d}"
        hashed = bcrypt.hash(otp)
        return otp, hashed

    def verify(self, plaintext: str, hashed: str) -> bool:
        return bcrypt.verify(plaintext, hashed)


otp_service = OTPService()
