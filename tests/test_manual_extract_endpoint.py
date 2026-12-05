import base64
import json
import os
import shutil
import threading
import unittest
import urllib.request
from pathlib import Path

from backend.server import create_server

REPO_ROOT = Path(__file__).resolve().parents[1]
ALEX_PDF = REPO_ROOT / "data/ikea_manuals/alex-drawer-unit-white/alex-drawer-unit-white.pdf"


class TestManualExtractEndpoint(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ["PASANG3D_QUIET_LOGS"] = "1"
        cls.server = create_server("127.0.0.1", 0)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def _post(self, payload: dict):
        req = urllib.request.Request(
            f"http://127.0.0.1:{self.port}/api/manual/extract",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        return req

    @unittest.skipUnless(
        shutil.which("pdfinfo") and shutil.which("pdftotext"),
        "poppler-utils (pdfinfo, pdftotext) not installed",
    )
    def test_extracts_real_alex_manual(self):
        pdf_b64 = base64.b64encode(ALEX_PDF.read_bytes()).decode("ascii")
        req = self._post({"pdfBase64": pdf_b64})
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        self.assertEqual(resp.status, 200)
        self.assertEqual(data["source"]["product"], "ALEX")
        self.assertEqual(data["source"]["articleNumber"], "2242840-5")
        hardware = {h["partNumber"]: h["quantity"] for h in data["hardware"]}
        self.assertEqual(hardware.get("118331"), 34)  # cam-lock screws
        self.assertEqual(hardware.get("100001"), 1)
        self.assertEqual(data["hardwareTotals"]["totalPieces"], 123)
        self.assertGreaterEqual(len(data["stepFlow"]), 15)

    def test_rejects_non_pdf_payload(self):
        req = self._post({"pdfBase64": base64.b64encode(b"not a pdf").decode("ascii")})
        try:
            urllib.request.urlopen(req, timeout=10)
            self.fail("expected HTTP 400")
        except urllib.error.HTTPError as exc:
            self.assertEqual(exc.code, 400)
            body = json.loads(exc.read().decode("utf-8"))
            self.assertEqual(body["code"], "bad_request")

    @unittest.skipIf(
        shutil.which("pdfinfo") and shutil.which("pdftotext"),
        "only meaningful when poppler-utils is missing",
    )
    def test_missing_poppler_returns_json_error(self):
        req = self._post({"pdfBase64": base64.b64encode(b"%PDF-1.4 stub").decode("ascii")})
        try:
            urllib.request.urlopen(req, timeout=10)
            self.fail("expected HTTP 500")
        except urllib.error.HTTPError as exc:
            self.assertEqual(exc.code, 500)
            body = json.loads(exc.read().decode("utf-8"))
            self.assertEqual(body["code"], "extraction_failed")
            self.assertIn("poppler", body["error"])

    def test_rejects_missing_payload(self):
        req = self._post({})
        try:
            urllib.request.urlopen(req, timeout=10)
            self.fail("expected HTTP 400")
        except urllib.error.HTTPError as exc:
            self.assertEqual(exc.code, 400)


if __name__ == "__main__":
    unittest.main()
