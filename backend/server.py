#!/usr/bin/env python3
"""Zero-dependency HTTP REST server for Pasang3D backend (Python 3.10–3.15).

Endpoints (full contract with examples: docs/BACKEND_API.md):
- GET  /api/health                      server status, Hi3D mode (live | mock | off), vision configured
- GET  /api/repairs                     the 3 verified demo repairs from manifest.json
- GET  /api/repairs/<id>/assets         files cached for a repair (from its assets.json)
- POST /api/analyze-repair              photo / text / error code -> diagnosis + repair session
- POST /api/hi3d/generate               start image-to-3D for a repair -> 202 + jobId
- POST /api/hi3d/split                  start a model split (joints for character splits) -> 202 + jobId
- GET  /api/jobs/<jobId>                poll a job; on success returns local /cache/... URLs
- GET  /api/hi3d/task?task_id=&kind=    raw Hi3D status (debugging)
"""

from __future__ import annotations

import json
import os
import sys
import urllib.parse
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

REPO_ROOT = str(Path(__file__).resolve().parents[1])
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

import base64
import binascii
import shutil
import subprocess
import tempfile

from backend.asset_cache import AssetCache, sanitize_segment
from backend.hi3d_client import Hi3DError
from backend.manual_scanner import scan_manual_pages
from backend.pipeline import JOBS, hi3d_mode, make_client, start_generate_job, start_split_job
from backend.repair_analyzer import analyze_repair_input, load_manifest
from scripts.extract_ikea_manual import extract_manual_reference


def extract_manual_from_bytes(pdf_bytes: bytes, hardware_page: int = 3) -> dict[str, Any]:
    """Persist uploaded PDF bytes to a temp file and run the IKEA-manual extractor.

    Returns the structured reference (product, article number, hardware list,
    step flow). Raises ValueError for bad input, RuntimeError for extraction
    failures (missing poppler, unreadable PDF).
    """
    missing = [tool for tool in ("pdfinfo", "pdftotext") if shutil.which(tool) is None]
    if missing:
        raise RuntimeError(
            f"PDF extraction needs poppler-utils ({', '.join(missing)} not found on PATH)"
        )
    with tempfile.TemporaryDirectory(prefix="pasang3d-manual-") as tmpdir:
        pdf_path = Path(tmpdir) / "uploaded.pdf"
        pdf_path.write_bytes(pdf_bytes)
        try:
            return extract_manual_reference(pdf_path, hardware_page=hardware_page)
        except (OSError, subprocess.CalledProcessError) as exc:
            raise RuntimeError(f"Could not read the PDF: {exc}") from exc


def decode_base64_payload(value: Any, field: str) -> bytes:
    """Accept raw base64 or a data: URL (data:image/png;base64,...) and return the bytes."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field} is required")
    text = value.split(",", 1)[1] if value.startswith("data:") else value
    try:
        return base64.b64decode(text, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError(f"{field} is not valid base64") from exc


def known_repair_ids() -> set[str]:
    return {s["id"] for s in load_manifest()}


def load_dotenv(env_path: Path | None = None) -> int:
    """Load KEY=VALUE pairs from .env into os.environ without overwriting existing vars."""
    target = env_path or (Path(REPO_ROOT) / ".env")
    if not target.is_file():
        return 0
    loaded = 0
    for raw_line in target.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val
            loaded += 1
    return loaded


class Pasang3DRequestHandler(BaseHTTPRequestHandler):
    server_version = "Pasang3D/1.0"

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        if length > 12 * 1024 * 1024:
            raise ValueError("Payload exceeds 12 MB limit")
        raw = self.rfile.read(length).decode("utf-8")
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise ValueError("JSON request body must be an object")
        return parsed

    def log_message(self, format: str, *args: Any) -> None:
        if os.getenv("PASANG3D_QUIET_LOGS") == "1":
            return
        super().log_message(format, *args)

    def do_OPTIONS(self) -> None:
        self._send_json(HTTPStatus.OK, {"ok": True})

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/api/health":
            sessions = load_manifest()
            mode = hi3d_mode()
            self._send_json(
                HTTPStatus.OK,
                {
                    "status": "ok",
                    "service": "pasang3d-backend",
                    "hi3dConfigured": mode != "off",
                    "hi3dMode": mode,
                    "visionConfigured": bool(os.getenv("VISION_API_KEY", "").strip()),
                    "cachedRepairs": len(sessions),
                },
            )
            return

        if path == "/api/repairs":
            sessions = load_manifest()
            self._send_json(HTTPStatus.OK, {"sessions": sessions})
            return

        if path.startswith("/api/repairs/") and path.endswith("/assets"):
            repair_id = path[len("/api/repairs/") : -len("/assets")]
            if repair_id not in known_repair_ids():
                self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown repair: {repair_id}", "code": "unknown_repair"})
                return
            self._send_json(HTTPStatus.OK, {"repairId": repair_id, "assets": AssetCache().list_assets(repair_id)})
            return

        if path.startswith("/api/jobs/"):
            job = JOBS.get(path[len("/api/jobs/") :])
            if job is None:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Unknown jobId", "code": "unknown_job"})
                return
            self._send_json(HTTPStatus.OK, job)
            return

        if path == "/api/hi3d/task":
            task_id = (qs.get("task_id") or [""])[0]
            kind = (qs.get("kind") or ["split"])[0]
            if not task_id:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "task_id query parameter is required"})
                return
            client = make_client()
            if not client.is_configured:
                self._send_json(
                    HTTPStatus.SERVICE_UNAVAILABLE,
                    {"error": "Hi3D keys not set in .env; use cached assets.", "code": "hi3d_not_configured"},
                )
                return
            try:
                self._send_json(HTTPStatus.OK, client.query_task(task_id=task_id, task_kind=kind))
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc), "code": "bad_request"})
            except Exception as exc:
                self._send_json(HTTPStatus.BAD_GATEWAY, {"error": str(exc), "code": "hi3d_error"})
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown route: {path}"})

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"

        try:
            body = self._read_json_body()
        except ValueError as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/manual/extract":
            # Flow 1: upload an assembly-instruction PDF -> structured 3D reference
            try:
                pdf_bytes = decode_base64_payload(body.get("pdfBase64"), "pdfBase64")
                if len(pdf_bytes) > 15 * 1024 * 1024:
                    raise ValueError("pdfBase64 exceeds the 15 MB limit")
                if not pdf_bytes.startswith(b"%PDF"):
                    raise ValueError("pdfBase64 is not a PDF document")
                hardware_page = int(body.get("hardwarePage", 3) or 3)
                result = extract_manual_from_bytes(pdf_bytes, hardware_page)
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc), "code": "bad_request"})
                return
            except RuntimeError as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc), "code": "extraction_failed"})
                return
            self._send_json(HTTPStatus.OK, result)
            return

        if path == "/api/manual/scan":
            # Flow 1 (photo path): photographs of a paper manual -> 3D manual session
            pages = body.get("pages")
            if not isinstance(pages, list) or not all(isinstance(p, str) and p.startswith("data:image/") for p in pages):
                self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"error": "pages must be a list of data:image/... URLs", "code": "bad_request"},
                )
                return
            if len(pages) > 12:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "at most 12 pages per scan", "code": "bad_request"})
                return
            try:
                result = scan_manual_pages(
                    pages,
                    hint=str(body.get("hint", ""))[:80],
                    lang=str(body.get("lang", "en")),
                )
            except Exception as exc:  # vision API outage -> degrade, don't crash the demo
                fallback = scan_manual_pages([], hint=str(body.get("hint", "")))
                fallback["matchedBy"] = "error-fallback-mock"
                fallback["warnings"] = [f"vision API failed: {exc}"]
                result = fallback
            self._send_json(HTTPStatus.OK, result)
            return

        if path == "/api/analyze-repair":
            result = analyze_repair_input(
                query_text=str(body.get("query", "")),
                error_code=str(body.get("errorCode", "")),
                image_name=str(body.get("imageName", "")),
                image_b64=body.get("imageBase64"),
                live_api=bool(body.get("liveApi", False)),
                lang=str(body.get("lang", "en")),
            )
            self._send_json(HTTPStatus.OK, result)
            return

        if path in ("/api/hi3d/generate", "/api/hi3d/split"):
            try:
                repair_id = sanitize_segment(str(body.get("repairId", "")), "repairId")
                if repair_id not in known_repair_ids():
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown repair: {repair_id}", "code": "unknown_repair"})
                    return
                if path == "/api/hi3d/generate":
                    job = start_generate_job(
                        repair_id,
                        decode_base64_payload(body.get("imageBase64"), "imageBase64"),
                        filename=str(body.get("imageName") or "input.png"),
                        model=str(body.get("model", "hitem3dv2.1")),
                        resolution=str(body.get("resolution", "1536fast")),
                        output_format=str(body.get("format", "glb")),
                    )
                else:
                    job = self._start_split(repair_id, body)
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc), "code": "bad_request"})
                return
            except Hi3DError as exc:
                self._send_json(HTTPStatus.BAD_GATEWAY, {"error": str(exc), "code": "hi3d_error"})
                return
            self._send_json(HTTPStatus.ACCEPTED, job)
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown route: {path}"})


    @staticmethod
    def _start_split(repair_id: str, body: dict[str, Any]) -> dict[str, Any]:
        """Split either a public https model URL or the newest GLB already cached for the repair."""
        options = {
            "split_type": str(body.get("splitType", "general")),
            "level": str(body.get("level", "medium")),
            "template": str(body.get("template", "a")),
            "joint": str(body.get("joint", "none")),
            "merge": str(body.get("merge", "yes")),
            "output_format": str(body.get("format", "stl")),
        }
        if body.get("modelUrl"):
            return start_split_job(repair_id, options, mesh_url=str(body["modelUrl"]))
        cache = AssetCache()
        cached = cache.find_asset(repair_id, "glb", include_mock=hi3d_mode() == "mock")
        if cached is None:
            raise ValueError(f"No cached GLB for {repair_id}; run /api/hi3d/generate first or pass modelUrl")
        mesh = cache.resolve_path(repair_id, cached["file"]).read_bytes()
        return start_split_job(repair_id, options, mesh_bytes=mesh, mesh_filename=cached["file"])


def create_server(host: str = "127.0.0.1", port: int = 8765) -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), Pasang3DRequestHandler)


def main() -> None:
    load_dotenv()
    host = os.getenv("PASANG3D_BACKEND_HOST", "127.0.0.1")
    port = int(os.getenv("PASANG3D_BACKEND_PORT", "8765"))
    server = create_server(host, port)
    print(f"Pasang3D backend listening on http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
