"""Faz 8 · İzinli ürün/fiyat veri kaynakları (adaptörler).

Her kaynak aynı arayüzü uygular: `fetch_offers(product) -> list[SourceOffer]` (bkz. `base.py`).
Adaptörler yalnızca arka plan işinde (`python -m scripts.update_prices`) çalışır; kullanıcı isteği beklemez.
Yeni kaynak eklemeden önce: docs/analiz/08-veri-kaynaklari.md → kullanım şartları okunur ve belgelenir.
"""
