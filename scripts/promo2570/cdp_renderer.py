"""Pure-stdlib Google Chrome Headless CDP renderer for deterministic 30fps HTML/CSS motion graphics."""

from __future__ import annotations

import base64
import functools
import http.server
import json
import os
import re
import shutil
import socket
import socketserver
import struct
import subprocess
import tempfile
import threading
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FFMPEG_BIN = "/opt/homebrew/bin/ffmpeg"

_DEVTOOLS_RE = re.compile(r"DevTools listening on (ws://\S+)")


def parse_devtools_ws_url(stderr_line: str) -> str | None:
    """Extract the DevTools WebSocket URL (IPv4 or IPv6) from a Chrome stderr line."""
    m = _DEVTOOLS_RE.search(stderr_line)
    return m.group(1).strip() if m else None


def build_ws_client_frame(payload: bytes, opcode: int = 0x1) -> bytes:
    """Construct a masked RFC-6455 client-to-server WebSocket frame."""
    first_byte = 0x80 | (opcode & 0x0F)
    length = len(payload)
    if length < 126:
        header = struct.pack("!BB", first_byte, 0x80 | length)
    elif length < 65536:
        header = struct.pack("!BBH", first_byte, 0x80 | 126, length)
    else:
        header = struct.pack("!BBQ", first_byte, 0x80 | 127, length)

    mask = os.urandom(4)
    masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
    return header + mask + masked


def _recv_exact(sock: socket.socket, n: int) -> bytes:
    chunks: list[bytes] = []
    remaining = n
    while remaining > 0:
        chunk = sock.recv(remaining)
        if not chunk:
            raise ConnectionError("WebSocket connection closed unexpectedly")
        chunks.append(chunk)
        remaining -= len(chunk)
    return b"".join(chunks)


def read_ws_message(sock: socket.socket) -> tuple[int, bytes]:
    """Read a complete RFC-6455 server message, reassembling fragmented frames and handling pings."""
    message_opcode: int | None = None
    fragments: list[bytes] = []

    while True:
        b0, b1 = _recv_exact(sock, 2)
        fin = bool(b0 & 0x80)
        opcode = b0 & 0x0F
        masked = bool(b1 & 0x80)
        length = b1 & 0x7F

        if length == 126:
            (length,) = struct.unpack("!H", _recv_exact(sock, 2))
        elif length == 127:
            (length,) = struct.unpack("!Q", _recv_exact(sock, 8))

        mask_key = _recv_exact(sock, 4) if masked else b""
        payload = _recv_exact(sock, length) if length > 0 else b""
        if masked:
            payload = bytes(b ^ mask_key[i % 4] for i, b in enumerate(payload))

        # Control frames (ping/pong/close) may be interleaved between fragments
        if opcode == 0x9:  # ping -> auto pong
            sock.sendall(build_ws_client_frame(payload, opcode=0xA))
            continue
        if opcode == 0xA:  # pong -> ignore
            continue
        if opcode == 0x8:  # close
            raise ConnectionError("WebSocket server sent close frame")

        if opcode != 0x0:
            message_opcode = opcode
        fragments.append(payload)

        if fin:
            return (message_opcode if message_opcode is not None else 0x1), b"".join(fragments)


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


class _ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


class LocalAssetServer:
    """Ephemeral local HTTP static server rooted at the workspace directory."""

    def __init__(self, root_dir: Path) -> None:
        self.root_dir = Path(root_dir).resolve()
        self._server: _ThreadingHTTPServer | None = None
        self._thread: threading.Thread | None = None
        self.port: int = 0

    @property
    def base_url(self) -> str:
        return f"http://127.0.0.1:{self.port}"

    def __enter__(self) -> "LocalAssetServer":
        handler = functools.partial(_QuietHandler, directory=str(self.root_dir))
        self._server = _ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.port = self._server.server_address[1]
        self._thread = threading.Thread(target=self._server.serve_forever, daemon=True)
        self._thread.start()
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        if self._server is not None:
            self._server.shutdown()
            self._server.server_close()
            self._server = None
        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None


class _CDPWebSocket:
    """Minimal synchronous CDP JSON-RPC client over an RFC-6455 socket."""

    def __init__(self, ws_url: str, timeout: float = 30.0) -> None:
        parsed = urllib.parse.urlparse(ws_url)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 80
        path = parsed.path or "/"
        if parsed.query:
            path = f"{path}?{parsed.query}"

        self._sock = socket.create_connection((host, port), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        host_hdr = f"[{host}]:{port}" if ":" in host else f"{host}:{port}"
        req = (
            f"GET {path} HTTP/1.1\r\n"
            f"Host: {host_hdr}\r\n"
            f"Upgrade: websocket\r\n"
            f"Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            f"Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self._sock.sendall(req.encode("ascii"))

        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self._sock.recv(4096)
            if not chunk:
                raise ConnectionError("Failed during WebSocket handshake")
            buf += chunk
        header_end = buf.index(b"\r\n\r\n") + 4
        headers = buf[:header_end].decode("latin-1")
        if "101" not in headers.splitlines()[0]:
            raise RuntimeError(f"WebSocket upgrade failed: {headers.splitlines()[0]}")
        # Note: CDP sends nothing until we send commands, so header_end == len(buf).
        self._next_id = 1
        self.events: list[dict[str, Any]] = []
        self.session_id: str | None = None

    def call(
        self,
        method: str,
        params: dict[str, Any] | None = None,
        session_id: str | None = None,
    ) -> dict[str, Any]:
        cmd_id = self._next_id
        self._next_id += 1
        msg: dict[str, Any] = {"id": cmd_id, "method": method, "params": params or {}}
        sid = session_id if session_id is not None else self.session_id
        if sid:
            msg["sessionId"] = sid
        self._sock.sendall(build_ws_client_frame(json.dumps(msg).encode("utf-8"), opcode=0x1))

        while True:
            opcode, data = read_ws_message(self._sock)
            if opcode != 0x1:
                continue
            payload = json.loads(data.decode("utf-8"))
            if payload.get("id") == cmd_id:
                if "error" in payload:
                    raise RuntimeError(f"CDP error for {method}: {payload['error']}")
                return payload.get("result", {})
            self.events.append(payload)

    def wait_for_event(self, method_name: str, timeout: float = 15.0) -> dict[str, Any]:
        for idx, ev in enumerate(self.events):
            if ev.get("method") == method_name:
                return self.events.pop(idx)

        deadline = time.monotonic() + timeout
        old_timeout = self._sock.gettimeout()
        try:
            while time.monotonic() < deadline:
                self._sock.settimeout(max(0.1, deadline - time.monotonic()))
                opcode, data = read_ws_message(self._sock)
                if opcode != 0x1:
                    continue
                payload = json.loads(data.decode("utf-8"))
                if payload.get("method") == method_name:
                    return payload
                self.events.append(payload)
            raise TimeoutError(f"Timed out waiting for CDP event {method_name}")
        finally:
            self._sock.settimeout(old_timeout)

    def close(self) -> None:
        try:
            self._sock.sendall(build_ws_client_frame(b"", opcode=0x8))
        except Exception:
            pass
        try:
            self._sock.close()
        except Exception:
            pass


class ChromeCDPRenderer:
    """Context manager managing one Chrome Headless process for deterministic frame capture."""

    def __init__(
        self,
        chrome_bin: str = CHROME_BIN,
        ffmpeg_bin: str = FFMPEG_BIN,
        width: int = 1920,
        height: int = 1080,
    ) -> None:
        self.chrome_bin = chrome_bin
        self.ffmpeg_bin = ffmpeg_bin
        self.width = width
        self.height = height
        self._tmp_dir: Path | None = None
        self._proc: subprocess.Popen[str] | None = None
        self._ws: _CDPWebSocket | None = None

    def __enter__(self) -> "ChromeCDPRenderer":
        self._tmp_dir = Path(tempfile.mkdtemp(prefix="promo2570_chrome_"))
        cmd = [
            self.chrome_bin,
            "--headless=new",
            "--remote-debugging-port=0",
            f"--user-data-dir={self._tmp_dir}",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            "--hide-scrollbars",
            "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding",
            f"--window-size={self.width},{self.height}",
            "about:blank",
        ]
        self._proc = subprocess.Popen(
            cmd,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1,
        )

        browser_ws_url: str | None = None
        stderr_lines: list[str] = []
        assert self._proc.stderr is not None
        deadline = time.monotonic() + 15.0
        while time.monotonic() < deadline:
            line = self._proc.stderr.readline()
            if not line:
                if self._proc.poll() is not None:
                    break
                time.sleep(0.05)
                continue
            stderr_lines.append(line.strip())
            parsed = parse_devtools_ws_url(line)
            if parsed:
                browser_ws_url = parsed
                break

        if not browser_ws_url:
            raise RuntimeError(
                f"Chrome DevTools failed to start. Stderr: {' | '.join(stderr_lines[-10:])}"
            )

        # Drain remaining stderr asynchronously so Chrome never blocks on stderr pipe
        def _drain_stderr(stream: Any) -> None:
            for _ in stream:
                pass

        threading.Thread(target=_drain_stderr, args=(self._proc.stderr,), daemon=True).start()

        # Connect straight to the browser WebSocket and attach to a Page target (flattened CDP session)
        self._ws = _CDPWebSocket(browser_ws_url, timeout=30.0)
        targets = self._ws.call("Target.getTargets").get("targetInfos", [])
        page_target_id: str | None = None
        for t in targets:
            if t.get("type") == "page":
                page_target_id = t.get("targetId")
                break
        if not page_target_id:
            page_target_id = self._ws.call("Target.createTarget", {"url": "about:blank"})["targetId"]

        session_id = self._ws.call(
            "Target.attachToTarget",
            {"targetId": page_target_id, "flatten": True},
        )["sessionId"]
        self._ws.session_id = session_id
        self._ws.call("Page.enable")
        self._ws.call("Runtime.enable")
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        if self._ws is not None:
            self._ws.close()
            self._ws = None
        if self._proc is not None:
            try:
                self._proc.terminate()
                self._proc.wait(timeout=5.0)
            except Exception:
                try:
                    self._proc.kill()
                    self._proc.wait(timeout=3.0)
                except Exception:
                    pass
            self._proc = None
        if self._tmp_dir is not None:
            shutil.rmtree(self._tmp_dir, ignore_errors=True)
            self._tmp_dir = None

    def _prepare_page(self, url: str, width: int, height: int, transparent: bool) -> None:
        assert self._ws is not None
        self._ws.events.clear()
        self._ws.call(
            "Emulation.setDeviceMetricsOverride",
            {
                "width": width,
                "height": height,
                "deviceScaleFactor": 1,
                "mobile": False,
            },
        )
        if transparent:
            self._ws.call(
                "Emulation.setDefaultBackgroundColorOverride",
                {"color": {"r": 0, "g": 0, "b": 0, "a": 0}},
            )
        else:
            self._ws.call("Emulation.setDefaultBackgroundColorOverride", {})

        self._ws.call("Page.navigate", {"url": url})
        self._ws.wait_for_event("Page.loadEventFired", timeout=20.0)

        readiness_js = """
        (async () => {
          if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
          }
          const imgs = Array.from(document.images || []);
          await Promise.all(imgs.map((img) => {
            if (img.complete && img.naturalWidth > 0) {
              return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
            }
            return new Promise((res) => {
              img.addEventListener('load', () => res(), { once: true });
              img.addEventListener('error', () => res(), { once: true });
            });
          }));
          return typeof window.seekTo === 'function';
        })()
        """
        res = self._ws.call(
            "Runtime.evaluate",
            {"expression": readiness_js, "awaitPromise": True, "returnByValue": True},
        )
        has_seek = res.get("result", {}).get("value", False)
        if not has_seek:
            raise RuntimeError(f"Scene at {url} does not expose window.seekTo(timeMs)")

    def _seek_and_capture(self, time_ms: float, fmt: str = "png", quality: int = 92, transparent: bool = True) -> bytes:
        assert self._ws is not None
        self._ws.call(
            "Runtime.evaluate",
            {
                "expression": f"window.seekTo({time_ms:.3f}); void document.body.offsetHeight;",
                "returnByValue": True,
            },
        )
        params: dict[str, Any] = {
            "format": fmt,
            "fromSurface": True,
            "omitBackground": transparent,
        }
        if fmt == "jpeg":
            params["quality"] = quality
        shot = self._ws.call("Page.captureScreenshot", params)
        return base64.b64decode(shot["data"])

    def render_scene_to_mov(
        self,
        url: str,
        duration_sec: float,
        fps: int,
        output_mov: Path,
        transparent: bool = True,
        width: int | None = None,
        height: int | None = None,
    ) -> Path:
        """Render a deterministic HTML/CSS kinetic scene into a lossless RGBA .mov (or opaque H.264 .mp4)."""
        w = width or self.width
        h = height or self.height
        output_mov = Path(output_mov)
        output_mov.parent.mkdir(parents=True, exist_ok=True)

        self._prepare_page(url, w, h, transparent=transparent)
        total_frames = max(1, round(duration_sec * fps))

        if transparent:
            enc_args = ["-c:v", "png", "-pix_fmt", "rgba"]
        else:
            enc_args = ["-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p"]

        ffmpeg_cmd = [
            self.ffmpeg_bin,
            "-y",
            "-v",
            "error",
            "-f",
            "image2pipe",
            "-vcodec",
            "png",
            "-framerate",
            str(fps),
            "-i",
            "-",
            *enc_args,
            str(output_mov),
        ]
        ff = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
        assert ff.stdin is not None
        try:
            for idx in range(total_frames):
                time_ms = (idx / fps) * 1000.0
                png_bytes = self._seek_and_capture(
                    time_ms, fmt="png", transparent=transparent
                )
                ff.stdin.write(png_bytes)
            ff.stdin.close()
            rc = ff.wait(timeout=120)
            if rc != 0:
                err = ff.stderr.read().decode("utf-8", errors="replace") if ff.stderr else ""
                raise RuntimeError(f"FFmpeg encode failed for {output_mov}: {err}")
        finally:
            if ff.poll() is None:
                ff.kill()
                ff.wait()

        return output_mov

    def render_still_image(
        self,
        url: str,
        time_ms: float,
        output_path: Path,
        transparent: bool = False,
        width: int | None = None,
        height: int | None = None,
        fmt: str = "jpeg",
        quality: int = 92,
    ) -> Path:
        """Render a single deterministic frame at time_ms to JPEG or PNG."""
        w = width or self.width
        h = height or self.height
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)

        self._prepare_page(url, w, h, transparent=transparent)
        img_bytes = self._seek_and_capture(
            time_ms, fmt=fmt, quality=quality, transparent=transparent
        )
        output_path.write_bytes(img_bytes)
        return output_path
