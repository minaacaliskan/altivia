"""Türkçe metin yardımcıları."""

import re

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_PHONE = re.compile(r"(?<!\d)(?:\+?90|0)?[\s-]?\(?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)")


def tr_lower(text: str) -> str:
    """Python'un lower()'ı 'İ' ve 'I' harflerini Türkçe'ye uygun çevirmez; önce onları düzeltiriz."""
    return text.replace("İ", "i").replace("I", "ı").lower()


def normalize_space(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def redact_personal(text: str) -> str:
    """LLM'e kişisel veri (e-posta, telefon) gönderilmez."""
    return _PHONE.sub("[gizli]", _EMAIL.sub("[gizli]", text))


def money(amount: float) -> str:
    """25000 → '25.000' (Türkçe binlik ayracı)."""
    return f"{int(round(amount)):,}".replace(",", ".")
