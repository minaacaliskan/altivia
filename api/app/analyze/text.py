"""Türkçe metin yardımcıları."""

import re

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_PHONE = re.compile(r"(?<!\d)(?:\+?90|0)?[\s-]?\(?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)")


def tr_lower(text: str) -> str:
    """Python'un lower()'ı 'İ' ve 'I' harflerini Türkçe'ye uygun çevirmez; önce onları düzeltiriz."""
    return text.replace("İ", "i").replace("I", "ı").lower()


_FOLD = str.maketrans("ıiğüşöçâîû", "iigusocaiu")


def fold(text: str) -> str:
    """Türkçe harfleri sadeleştirir (ı→i, ş→s, ğ→g, ü→u, ö→o, ç→c).

    Böylece Türkçe klavyesi olmayan ya da hızlı yazan kullanıcının "kulaklik", "oynamiyorum",
    "dizustu" gibi yazdıkları da anlaşılır. Önce tr_lower() uygulanmalıdır.
    """
    return text.translate(_FOLD)


def normalize_space(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def redact_personal(text: str) -> str:
    """LLM'e kişisel veri (e-posta, telefon) gönderilmez."""
    return _PHONE.sub("[gizli]", _EMAIL.sub("[gizli]", text))


def money(amount: float) -> str:
    """25000 → '25.000' (Türkçe binlik ayracı)."""
    return f"{int(round(amount)):,}".replace(",", ".")
