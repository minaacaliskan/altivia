"""ALTIVIA analiz servisi. Çalıştırma: `fastapi dev app/main.py` (api/ klasöründe)."""

import logging

from fastapi import APIRouter, Depends, FastAPI, Request

from app.analyze.catalog import SupabaseCatalog
from app.analyze.llm import LlmAnalyzer
from app.analyze.service import AnalyzeService
from app.auth import Identity
from app.cache import TTLCache
from app.config import API_VERSION, Settings, get_settings
from app.errors import error_response, install_error_handlers
from app.ratelimit import enforce_rate_limit
from app.recommend.catalog import SupabaseRecommendCatalog
from app.recommend.explain import LlmExplainer
from app.recommend.service import RecommendService
from app.schemas import AnalyzeRequest, AnalyzeResponse, RecommendRequest, RecommendResponse

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

MAX_BODY_BYTES = 16 * 1024  # 500 karakterlik metin + bağlam için fazlasıyla yeterli

_service: AnalyzeService | None = None
_recommend_service: RecommendService | None = None


def get_service(settings: Settings = Depends(get_settings)) -> AnalyzeService:
    global _service
    if _service is None:
        _service = AnalyzeService(
            llm=LlmAnalyzer(settings),
            catalog=SupabaseCatalog(settings),
            cache=TTLCache(settings.cache_ttl_seconds, settings.cache_max_items),
        )
    return _service


def get_recommend_service(
    settings: Settings = Depends(get_settings),
    analyzer: AnalyzeService = Depends(get_service),
) -> RecommendService:
    global _recommend_service
    if _recommend_service is None:
        _recommend_service = RecommendService(
            analyzer=analyzer,
            catalog=SupabaseRecommendCatalog(settings),
            explainer=LlmExplainer(settings),
        )
    return _recommend_service


v1 = APIRouter(prefix="/v1")


@v1.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "version": API_VERSION}


@v1.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    body: AnalyzeRequest,
    _identity: Identity = Depends(enforce_rate_limit),
    service: AnalyzeService = Depends(get_service),
) -> AnalyzeResponse:
    return await service.analyze(body)


@v1.post("/recommend", response_model=RecommendResponse)
async def recommend(
    body: RecommendRequest,
    _identity: Identity = Depends(enforce_rate_limit),
    service: RecommendService = Depends(get_recommend_service),
) -> RecommendResponse:
    return await service.recommend(body)


def create_app() -> FastAPI:
    app = FastAPI(title="ALTIVIA API", version=API_VERSION)
    install_error_handlers(app)

    @app.middleware("http")
    async def limit_body_size(request: Request, call_next):
        declared = request.headers.get("content-length")
        if declared and declared.isdigit() and int(declared) > MAX_BODY_BYTES:
            return error_response(
                400, "GECERSIZ_ISTEK", "İsteğin çok büyük. Mesajını kısaltıp tekrar dene."
            )
        return await call_next(request)

    app.include_router(v1)
    # Barındırma kontrolleri için kısa adres (sözleşmedeki asıl adres /v1/health).
    app.add_api_route("/health", health, methods=["GET"], include_in_schema=False)
    return app


app = create_app()
