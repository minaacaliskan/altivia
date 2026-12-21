"""Faz 9 · Fiyat alarmı bildirim işi (sahte veritabanı ve sahte Expo ile; ağ kullanılmaz)."""

from decimal import Decimal

import httpx
import pytest

from scripts.check_alerts import (
    EXPO_BATCH,
    DueAlert,
    ExpoPushSender,
    build_message,
    format_price,
    mask_token,
    run_check,
)


def alert(n: int = 1, **kw) -> DueAlert:
    base = dict(
        alert_id=f"a{n}",
        product_id=f"p{n}",
        product_name="Mira Ultra 256 GB",
        target_price=Decimal("20000"),
        current_price=Decimal("18499.90"),
        store_name="Örnek Mağaza",
        is_demo=False,
        push_token=f"ExponentPushToken[token{n:04d}xxxxxxxx]",
    )
    base.update(kw)
    return DueAlert(**base)


class FakeDb:
    def __init__(self, alerts):
        self.alerts = alerts
        self.unclaimed: list[str] = []
        self.cleared: list[str] = []
        self.claim_calls = 0

    def claim_due(self, limit):
        self.claim_calls += 1
        out, self.alerts = self.alerts[:limit], self.alerts[limit:]
        return out

    def unclaim(self, ids):
        self.unclaimed += ids

    def clear_tokens(self, tokens):
        self.cleared += tokens


class FakeSender:
    def __init__(self, tickets=None, error=None):
        self.tickets = tickets  # fonksiyon: mesaj → bilet
        self.error = error
        self.batches: list[list[dict]] = []

    def send(self, messages):
        self.batches.append(messages)
        if self.error:
            raise self.error
        return [self.tickets(m) if self.tickets else {"status": "ok", "id": "x"} for m in messages]


# ------------------------------------------------------------------ mesaj
def test_format_price_tr():
    assert format_price(Decimal("24999")) == "24.999 TL"
    assert format_price(Decimal("18499.90")) == "18.500 TL"
    assert format_price(Decimal("950")) == "950 TL"


def test_message_is_clear_turkish_and_carries_product():
    msg = build_message(alert())
    assert msg["title"] == "Fiyat alarmı"
    assert msg["body"].startswith("Mira Ultra 256 GB hedef fiyatının altına düştü: 18.500 TL (Örnek Mağaza).")
    assert "Hedefin: 20.000 TL." in msg["body"]
    assert msg["data"] == {"productId": "p1", "type": "price-alert"}
    assert msg["channelId"] == "fiyat-alarmi"
    assert "Demo" not in msg["body"]


def test_demo_price_is_labelled():
    assert "Demo veri" in build_message(alert(is_demo=True))["body"]


def test_long_name_is_shortened():
    msg = build_message(alert(product_name="A" * 200))
    assert "A" * 79 + "…" in msg["body"]
    assert "A" * 81 not in msg["body"]


def test_token_is_masked_in_logs():
    token = "ExponentPushToken[abcdefghijklmnopqrstuvwxyz]"
    assert mask_token(token) != token
    assert "xyz" not in mask_token(token)


# ------------------------------------------------------------------ iş
def test_sends_all_due_alerts():
    db = FakeDb([alert(1), alert(2)])
    sender = FakeSender()
    res = run_check(db, sender)
    assert (res.claimed, res.sent, res.failed) == (2, 2, 0)
    assert db.unclaimed == [] and db.cleared == []
    assert db.claim_calls == 1  # toplu: tek sorgu


def test_nothing_due_sends_nothing():
    sender = FakeSender()
    res = run_check(FakeDb([]), sender)
    assert res.claimed == 0 and sender.batches == []


def test_batches_of_100():
    db = FakeDb([alert(i) for i in range(EXPO_BATCH * 2 + 5)])
    sender = FakeSender()
    res = run_check(db, sender, limit=1000)
    assert [len(b) for b in sender.batches] == [100, 100, 5]
    assert res.sent == 205


def test_network_error_unclaims_batch_for_retry():
    db = FakeDb([alert(1), alert(2)])
    res = run_check(db, FakeSender(error=httpx.ConnectError("yok")))
    assert res.sent == 0 and res.failed == 2
    assert db.unclaimed == ["a1", "a2"]


def test_device_not_registered_clears_token_without_retry():
    dead = alert(1)

    def tickets(m):
        if m["to"] == dead.push_token:
            return {"status": "error", "message": "x", "details": {"error": "DeviceNotRegistered"}}
        return {"status": "ok", "id": "y"}

    db = FakeDb([dead, alert(2)])
    res = run_check(db, FakeSender(tickets))
    assert res.sent == 1 and res.tokens_cleared == 1
    assert db.cleared == [dead.push_token]
    assert db.unclaimed == []  # cihaz yok → tekrar denenmez


def test_other_ticket_error_is_retried_next_round():
    def tickets(m):
        return {"status": "error", "message": "x", "details": {"error": "MessageRateExceeded"}}

    db = FakeDb([alert(1)])
    res = run_check(db, FakeSender(tickets))
    assert db.unclaimed == ["a1"] and db.cleared == [] and res.failed == 1


def test_same_dead_token_cleared_once():
    token = "ExponentPushToken[ayni-cihaz-xxxxxxxx]"

    def tickets(m):
        return {"status": "error", "details": {"error": "DeviceNotRegistered"}}

    db = FakeDb([alert(1, push_token=token), alert(2, push_token=token)])
    run_check(db, FakeSender(tickets))
    assert db.cleared == [token]


def test_expo_sender_rejects_mismatched_reply(monkeypatch):
    transport = httpx.MockTransport(lambda req: httpx.Response(200, json={"data": []}))
    sender = ExpoPushSender()
    sender._client = httpx.Client(transport=transport)
    with pytest.raises(ValueError):
        sender.send([build_message(alert())])


def test_expo_sender_sends_access_token():
    seen = {}

    def handler(req: httpx.Request):
        seen["auth"] = req.headers.get("authorization")
        return httpx.Response(200, json={"data": [{"status": "ok", "id": "1"}]})

    sender = ExpoPushSender("gizli")
    sender._client = httpx.Client(transport=httpx.MockTransport(handler), headers=sender._client.headers)
    assert sender.send([build_message(alert())]) == [{"status": "ok", "id": "1"}]
    assert seen["auth"] == "Bearer gizli"
