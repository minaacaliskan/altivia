"""Uç nokta davranışları: doğrulama, JWT, hız sınırı, önbellek."""

from app.schemas import LlmOutput
from tests.conftest import FakeLlm, make_token

LAPTOP = LlmOutput(category="laptop", budget_max=25000, purposes=["ders", "yazılım"], exclude=["oyun"])


def post(client, text="25 bine kadar laptop, ders için", headers=None, **extra):
    return client.post("/v1/analyze", json={"text": text, **extra}, headers=headers or {})


def test_health(client):
    r = client.get("/v1/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"
    assert client.get("/health").status_code == 200


def test_unknown_path_uses_error_format(client):
    r = client.get("/v1/yok")
    assert r.status_code == 404 and r.json()["error"]["code"] == "BULUNAMADI"


def test_text_too_long_is_422(client):
    r = post(client, "a" * 501)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "METIN_COK_UZUN"


def test_text_500_chars_ok(client):
    assert post(client, "laptop " + "a" * 493).status_code == 200


def test_empty_or_unknown_fields_rejected(client):
    assert post(client, "   ").status_code == 400
    r = client.post("/v1/analyze", json={"text": "laptop", "user_id": "baska-biri"})
    assert r.status_code == 400 and r.json()["error"]["code"] == "GECERSIZ_ISTEK"
    r = client.post("/v1/analyze", content=b"{bozuk", headers={"content-type": "application/json"})
    assert r.status_code == 400


def test_error_does_not_echo_input(client):
    secret = "GIZLI-" + "x" * 600
    r = post(client, secret)
    assert "GIZLI" not in r.text


def test_oversized_body_rejected(client):
    r = client.post("/v1/analyze", content=b"x" * 20000, headers={"content-type": "application/json"})
    assert r.status_code == 400


def test_rules_fallback_when_llm_unavailable(client):
    r = post(client, "Ders ve yazılım için 25.000 TL'ye laptop, oyun oynamıyorum")
    body = r.json()
    assert body["source"] == "rules" and body["cache_hit"] is False
    assert body["parsed"]["category"] == "laptop" and body["parsed"]["budget_max"] == 25000
    assert body["parsed"]["purposes"] == ["ders", "yazılım"]
    assert body["parsed"]["exclude"] == ["oyun"]
    labels = {c["field"]: c["label"] for c in body["chips"]}
    assert labels["budget_max"] == "≤ 25.000 TL" and labels["exclude"] == "oyun yok"
    assert body["clarification"] is None
    assert body["feature_weights"]["gpu"] == 0


def test_llm_result_used_and_cached(client, fake_llm):
    fake_llm.result = LAPTOP
    first = post(client).json()
    second = post(client, "  25 BİNE kadar   laptop, ders için ").json()
    assert first["source"] == "llm" and first["cache_hit"] is False
    assert second["cache_hit"] is True
    assert fake_llm.calls == 1


def test_rules_result_not_cached(client, fake_llm):
    post(client)
    post(client)
    assert fake_llm.calls == 2


def test_invalid_token_401(client):
    r = post(client, headers={"Authorization": "Bearer sahte.token.deger"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "OTURUM_GECERSIZ"
    assert post(client, headers={"Authorization": "Basic abc"}).status_code == 401
    expired = make_token(exp_delta=-10)
    assert post(client, headers={"Authorization": f"Bearer {expired}"}).status_code == 401
    wrong_key = make_token(secret="baska-bir-anahtar-baska-bir-anahtar-123")
    assert post(client, headers={"Authorization": f"Bearer {wrong_key}"}).status_code == 401
    wrong_aud = make_token(aud="anon")
    assert post(client, headers={"Authorization": f"Bearer {wrong_aud}"}).status_code == 401


def test_valid_token_ok(client):
    r = post(client, headers={"Authorization": f"Bearer {make_token()}"})
    assert r.status_code == 200


def test_rate_limit_per_ip_then_429(client):
    for _ in range(10):
        assert post(client).status_code == 200
    r = post(client)
    assert r.status_code == 429
    assert r.json()["error"]["code"] == "COK_FAZLA_ISTEK"
    assert int(r.headers["retry-after"]) >= 1


def test_rate_limit_is_per_user_when_logged_in(client):
    a = {"Authorization": f"Bearer {make_token('kullanici-a')}"}
    b = {"Authorization": f"Bearer {make_token('kullanici-b')}"}
    for _ in range(10):
        assert post(client, headers=a).status_code == 200
    assert post(client, headers=a).status_code == 429
    assert post(client, headers=b).status_code == 200  # başka kullanıcı etkilenmez


def test_health_has_no_rate_limit(client):
    for _ in range(30):
        assert client.get("/v1/health").status_code == 200


def test_context_followup_keeps_previous_criteria(client):
    first = post(client, "25 bine kadar laptop, ders için").json()["parsed"]
    r = post(client, "daha ucuz olsun", context=first).json()
    assert r["parsed"]["category"] == "laptop"
    assert r["parsed"]["budget_max"] == 20000
    assert r["parsed"]["purposes"] == ["ders"]


def test_supabase_headers_for_old_and_new_keys():
    from app.config import supabase_headers

    assert supabase_headers("sb_secret_abc") == {"apikey": "sb_secret_abc"}
    jwt_like = "eyJa.eyJb.sig"
    assert supabase_headers(jwt_like)["Authorization"] == f"Bearer {jwt_like}"
