"""Tüm uç noktalarda aynı hata biçimi: {"error": {"code", "message"}} (API sözleşmesi, bölüm 1)."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("altivia.api")


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, headers: dict[str, str] | None = None):
        self.status = status
        self.code = code
        self.message = message
        self.headers = headers or {}


def error_response(status: int, code: str, message: str, headers: dict[str, str] | None = None):
    return JSONResponse(
        status_code=status,
        content={"error": {"code": code, "message": message}},
        headers=headers,
    )


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_: Request, exc: ApiError):
        return error_response(exc.status, exc.code, exc.message, exc.headers)

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError):
        # Girdi değerini asla cevaba yansıtmayız; yalnızca hata türüne bakarız.
        for err in exc.errors():
            if err.get("type") == "string_too_long" and err.get("loc", ())[-1:] == ("text",):
                return error_response(
                    422,
                    "METIN_COK_UZUN",
                    "Mesajın en fazla 500 karakter olabilir. Biraz kısaltıp tekrar dene.",
                )
        return error_response(
            400,
            "GECERSIZ_ISTEK",
            "İsteğin okunamadı. Mesajını yazıp tekrar dene.",
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_: Request, exc: StarletteHTTPException):
        if exc.status_code == 404:
            return error_response(404, "BULUNAMADI", "Aradığın adres bulunamadı.")
        if exc.status_code == 405:
            return error_response(405, "YONTEM_DESTEKLENMIYOR", "Bu adres bu yöntemle kullanılamaz.")
        return error_response(
            exc.status_code, "GECERSIZ_ISTEK", "İsteğin işlenemedi. Biraz sonra tekrar dene."
        )

    @app.exception_handler(Exception)
    async def _unexpected(_: Request, exc: Exception):
        # Ayrıntı kullanıcıya gösterilmez; yalnızca türü günlüğe yazılır (kullanıcı metni asla).
        log.error("beklenmeyen hata: %s", type(exc).__name__)
        return error_response(
            500, "SUNUCU_HATASI", "Bir şeyler ters gitti. Biraz sonra tekrar dene."
        )
