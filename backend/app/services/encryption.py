import base64
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import settings


class EncryptionService:
    """AES-256-GCM encryption for PII fields."""

    def __init__(self):
        key_b64 = settings.ENCRYPTION_KEY
        if not key_b64:
            self._aesgcm = None
            return
        self._aesgcm = AESGCM(base64.b64decode(key_b64))

    def encrypt(self, plaintext: str) -> bytes:
        if not self._aesgcm:
            return plaintext.encode("utf-8")
        nonce = os.urandom(12)
        ciphertext = self._aesgcm.encrypt(nonce, plaintext.encode("utf-8"), None)
        return nonce + ciphertext

    def decrypt(self, data: bytes) -> str:
        if not self._aesgcm:
            return data.decode("utf-8")
        nonce = data[:12]
        ciphertext = data[12:]
        return self._aesgcm.decrypt(nonce, ciphertext, None).decode("utf-8")


encryption_service = EncryptionService()
