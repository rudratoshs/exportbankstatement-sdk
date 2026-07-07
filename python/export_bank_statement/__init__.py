"""Official Python client for the Export Bank Statement API.

Thin and dependency-free (standard library only). Tracks the OpenAPI spec at
https://www.exportbankstatement.com/api/v1/openapi.json.
"""
from __future__ import annotations

import json
import uuid
from typing import Any, Optional, Union
from urllib import error, request

__all__ = ["Client", "ApiError"]

DEFAULT_BASE_URL = "https://www.exportbankstatement.com/api/v1"


class ApiError(Exception):
    """Mirrors the API error envelope: {error, detail, requestId} + HTTP status."""

    def __init__(self, status: int, code: str, detail: str, request_id: Optional[str]):
        super().__init__(f"[{status} {code}] {detail}")
        self.status = status
        self.code = code
        self.detail = detail
        self.request_id = request_id


def _multipart(field_name: str, filename: str, content: bytes, content_type: str) -> tuple[bytes, str]:
    boundary = "----ebs" + uuid.uuid4().hex
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode() + content + f"\r\n--{boundary}--\r\n".encode()
    return body, boundary


def _filename(content_disposition: Optional[str]) -> Optional[str]:
    if not content_disposition:
        return None
    marker = 'filename="'
    i = content_disposition.find(marker)
    if i < 0:
        return None
    j = content_disposition.find('"', i + len(marker))
    return content_disposition[i + len(marker): j] if j > 0 else None


class Client:
    def __init__(self, api_key: str, base_url: str = DEFAULT_BASE_URL):
        if not api_key:
            raise ValueError("api_key is required")
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")

    def convert(
        self,
        file: Union[bytes, str, None] = None,
        *,
        format: str = "json",
        currency: Optional[str] = None,
        idempotency_key: Optional[str] = None,
        filename: str = "statement.pdf",
    ) -> Any:
        """Convert a statement PDF.

        `file` may be raw bytes or a path. Returns a dict for format="json", else
        a dict with `content_type`, `filename`, `bytes`, `request_id`.
        Test keys (ebs_test_) ignore the file and return a fixed sample.
        """
        content = file
        if isinstance(file, str):
            with open(file, "rb") as fh:
                content = fh.read()
        if content is None:
            content = b""

        qs = f"format={format}"
        if currency:
            qs += f"&currency={currency}"
        body, boundary = _multipart("file", filename, content, "application/pdf")
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        }
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key

        status, resp_headers, data = self._send("POST", f"{self.base_url}/convert?{qs}", headers, body)
        if status >= 400:
            self._raise(status, resp_headers, data)
        if "application/json" in resp_headers.get("content-type", ""):
            return json.loads(data)
        return {
            "content_type": resp_headers.get("content-type", ""),
            "filename": _filename(resp_headers.get("content-disposition")),
            "bytes": data,
            "request_id": resp_headers.get("x-request-id"),
        }

    def account(self) -> dict:
        """Plan, period, used, limit, remaining, reset for the calling key."""
        status, headers, data = self._send("GET", f"{self.base_url}/account", {"Authorization": f"Bearer {self.api_key}"}, None)
        if status >= 400:
            self._raise(status, headers, data)
        return json.loads(data)

    # ---- internals ----
    def _send(self, method: str, url: str, headers: dict, body: Optional[bytes]):
        req = request.Request(url, data=body, headers=headers, method=method)
        try:
            with request.urlopen(req) as resp:
                return resp.status, {k.lower(): v for k, v in resp.headers.items()}, resp.read()
        except error.HTTPError as e:
            return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read()

    def _raise(self, status: int, headers: dict, data: bytes):
        body = {}
        try:
            body = json.loads(data)
        except Exception:
            pass
        raise ApiError(status, body.get("error", "error"), body.get("detail", ""), body.get("requestId") or headers.get("x-request-id"))
