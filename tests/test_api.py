"""Проверки реальных HTTP-запросов на свободном локальном порту."""
import json
import socket
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

import uvicorn

from app.main import create_app


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.path = Path(temp.name) / "library.sqlite3"
        app = create_app(cls.path)
        listener = socket.socket()
        cls.addClassCleanup(listener.close)
        listener.bind(("127.0.0.1", 0))
        cls.base = f"http://127.0.0.1:{listener.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(app, log_level="error"))
        thread = Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
        thread.start()

        def stop():
            server.should_exit = True
            thread.join(timeout=5)

        cls.addClassCleanup(stop)
        deadline = time.monotonic() + 10
        while not server.started:
            if not thread.is_alive() or time.monotonic() >= deadline:
                raise RuntimeError("Тестовый сервер не запустился")
            time.sleep(0.02)

    def request(self, method, path, payload=None):
        data = json.dumps(payload).encode() if payload is not None else None
        request = Request(self.base + path, data=data, method=method)
        if data is not None:
            request.add_header("Content-Type", "application/json")
        try:
            response = build_opener(ProxyHandler({})).open(request, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            body = response.read()
            return response.status, json.loads(body) if body else None

    def test_health(self):
        self.assertEqual(self.request("GET", "/api/health"), (200, {"status": "ok"}))

    def test_create_and_read(self):
        status, item = self.request("POST", "/api/materials", {"title": "  Дроби  "})
        self.assertEqual(status, 201)
        self.assertEqual(item["title"], "Дроби")
        self.assertEqual(item["sources"], "")
        self.assertIn(item, self.request("GET", "/api/materials")[1])
        path = f"/api/materials/{item['id']}"
        self.assertEqual(self.request("GET", path), (200, item))

    def test_invalid_input(self):
        for data in ({"title": " "}, {"title": "x" * 201}, {"title": "x", "content": "y" * 16000}):
            self.assertEqual(self.request("POST", "/api/materials", data)[0], 422)
        self.assertEqual(self.request("GET", "/api/materials/99999")[0], 404)
        self.assertEqual(self.request("GET", "/api/materials/999999999999999999999")[0], 422)

    def test_length_boundary(self):
        item = {"title": "А", "content": "я" * 15998, "sources": "Б"}
        self.assertEqual(self.request("POST", "/api/materials", item)[0], 201)

    def test_concurrent_duplicate(self):
        data = {"title": "Предел", "content": "x → 0"}
        with ThreadPoolExecutor(max_workers=2) as pool:
            jobs = [pool.submit(self.request, "POST", "/api/materials", data) for _ in range(2)]
        self.assertEqual(sorted(job.result()[0] for job in jobs), [201, 409])
        self.assertEqual(self.request("GET", "/api/health")[0], 200)
        data["sources"] = "Глава 2"
        self.assertEqual(self.request("POST", "/api/materials", data)[0], 201)
