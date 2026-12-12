"""Unit and verification tests for the KMUTNB Innovation Awards 2570 promo video pipeline."""

import json
import os
import socket
import struct
import subprocess
import sys
import unittest
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import cdp_renderer  # noqa: E402


def _build_server_ws_frame(payload: bytes, opcode: int = 0x1, fin: bool = True) -> bytes:
    """Construct an unmasked RFC-6455 server-to-client WebSocket frame for testing."""
    first_byte = (0x80 if fin else 0x00) | (opcode & 0x0F)
    length = len(payload)
    if length < 126:
        header = struct.pack("!BB", first_byte, length)
    elif length < 65536:
        header = struct.pack("!BBH", first_byte, 126, length)
    else:
        header = struct.pack("!BBQ", first_byte, 127, length)
    return header + payload


class TestCDPRendererProtocol(unittest.TestCase):
    def test_parse_devtools_ws_url_ipv4_and_ipv6(self):
        self.assertEqual(
            cdp_renderer.parse_devtools_ws_url(
                "DevTools listening on ws://127.0.0.1:54321/devtools/browser/abc-123\n"
            ),
            "ws://127.0.0.1:54321/devtools/browser/abc-123",
        )
        self.assertEqual(
            cdp_renderer.parse_devtools_ws_url(
                "DevTools listening on ws://[::1]:54322/devtools/browser/def-456\r\n"
            ),
            "ws://[::1]:54322/devtools/browser/def-456",
        )
        self.assertIsNone(cdp_renderer.parse_devtools_ws_url("[INFO] random chrome log"))

    def test_ws_client_frame_masking_and_lengths(self):
        for size in (12, 125, 126, 1000, 70000):
            payload = (b"A" * size)
            frame = cdp_renderer.build_ws_client_frame(payload, opcode=0x1)
            b0, b1 = frame[0], frame[1]
            self.assertEqual(b0, 0x81)
            self.assertTrue(b1 & 0x80)
            len_code = b1 & 0x7F
            offset = 2
            if len_code == 126:
                (parsed_len,) = struct.unpack("!H", frame[2:4])
                offset = 4
            elif len_code == 127:
                (parsed_len,) = struct.unpack("!Q", frame[2:10])
                offset = 10
            else:
                parsed_len = len_code
            self.assertEqual(parsed_len, size)
            mask = frame[offset : offset + 4]
            masked_data = frame[offset + 4 :]
            unmasked = bytes(b ^ mask[i % 4] for i, b in enumerate(masked_data))
            self.assertEqual(unmasked, payload)

    def test_read_ws_message_small_medium_large_fragmented_and_ping(self):
        srv, cli = socket.socketpair()
        try:
            # 1. Small (<126)
            small = b'{"id":1,"result":{}}'
            srv.sendall(_build_server_ws_frame(small))
            opcode, data = cdp_renderer.read_ws_message(cli)
            self.assertEqual(opcode, 0x1)
            self.assertEqual(data, small)

            # 2. Medium (1,000 bytes, 126)
            medium = b"M" * 1000
            srv.sendall(_build_server_ws_frame(medium))
            opcode, data = cdp_renderer.read_ws_message(cli)
            self.assertEqual(opcode, 0x1)
            self.assertEqual(data, medium)

            # 3. Large (150,000 bytes, 127)
            large = os.urandom(150000)
            # Send in chunks from a background or non-blocking send? socketpair buffer can hold or sendall via thread
            import threading

            t = threading.Thread(target=lambda: srv.sendall(_build_server_ws_frame(large, opcode=0x2)))
            t.start()
            opcode, data = cdp_renderer.read_ws_message(cli)
            t.join(timeout=2)
            self.assertEqual(opcode, 0x2)
            self.assertEqual(data, large)

            # 4. Fragmented 2-part server message (fin=0 + continuation opcode=0x0 fin=1)
            part1 = b'{"hello":'
            part2 = b'"world"}'
            srv.sendall(_build_server_ws_frame(part1, opcode=0x1, fin=False))
            srv.sendall(_build_server_ws_frame(part2, opcode=0x0, fin=True))
            opcode, data = cdp_renderer.read_ws_message(cli)
            self.assertEqual(opcode, 0x1)
            self.assertEqual(data, part1 + part2)

            # 5. Server ping interleaved before text frame -> auto pong sent back to srv
            ping_payload = b"hb"
            expected_text = b'{"ok":true}'
            srv.sendall(_build_server_ws_frame(ping_payload, opcode=0x9, fin=True))
            srv.sendall(_build_server_ws_frame(expected_text, opcode=0x1, fin=True))
            opcode, data = cdp_renderer.read_ws_message(cli)
            self.assertEqual(opcode, 0x1)
            self.assertEqual(data, expected_text)
            # Verify cli wrote a masked pong frame (0x8A) to srv
            pong_hdr = srv.recv(6)
            self.assertEqual(pong_hdr[0], 0x8A)
            self.assertEqual(pong_hdr[1] & 0x7F, len(ping_payload))
        finally:
            srv.close()
            cli.close()


FORBIDDEN_STRINGS = (
    "ถ้วยพระราชทาน",
    "180,000",
    "12 รางวัล",
    "2 ระดับ",
    "#00F5A0",
    "#00D9F5",
    "#00f5a0",
    "#00d9f5",
    "26 มิถุนายน 2569",
)


class TestConfigAndScenesGuardrails(unittest.TestCase):
    def test_config_guardrails(self):
        cfg_path = SCRIPT_DIR / "config.json"
        self.assertTrue(cfg_path.exists(), f"Missing {cfg_path}")
        raw_cfg = cfg_path.read_text(encoding="utf-8")
        for bad in FORBIDDEN_STRINGS:
            self.assertNotIn(bad, raw_cfg, f"Forbidden string '{bad}' found in config.json")

        cfg = json.loads(raw_cfg)
        self.assertAlmostEqual(cfg["promo_duration_sec"], 42.0, places=3)

        acts = cfg["acts"]
        total_act_dur = sum(float(a["duration_sec"]) for a in acts)
        self.assertAlmostEqual(total_act_dur, 42.0, places=3)

        for act in acts:
            clip_sum = sum(float(c["duration_sec"]) for c in act["clips"])
            self.assertAlmostEqual(
                clip_sum,
                float(act["duration_sec"]),
                places=3,
                msg=f"Act {act['id']} clip durations ({clip_sum}) != act duration ({act['duration_sec']})",
            )
            for clip in act["clips"]:
                if clip.get("source") == "hilight69.mp4":
                    s = float(clip["start_sec"])
                    e = s + float(clip["duration_sec"])
                    # Must not overlap forbidden royal trophy ceremony [92.0, 108.0]
                    overlaps = (s < 108.0) and (e > 92.0)
                    self.assertFalse(
                        overlaps,
                        f"Clip in {act['id']} [{s}, {e}] overlaps forbidden [92.0, 108.0]",
                    )

        for seg in cfg["audio"]["segments"]:
            if seg.get("source") == "hilight69.mp4":
                self.assertLessEqual(
                    float(seg["end_sec"]),
                    84.8,
                    f"Audio segment {seg} enters MC speech zone >= 84.8s",
                )

    def test_scenes_expose_seek_and_thai_rules(self):
        scenes_dir = SCRIPT_DIR / "scenes"
        self.assertTrue(scenes_dir.is_dir(), f"Missing {scenes_dir}")

        css_path = scenes_dir / "common.css"
        self.assertTrue(css_path.exists(), "Missing scenes/common.css")
        css_text = css_path.read_text(encoding="utf-8")
        self.assertIn("letter-spacing: 0", css_text)
        self.assertNotIn("background-clip: text", css_text)
        for bad in FORBIDDEN_STRINGS:
            self.assertNotIn(bad, css_text, f"Forbidden string '{bad}' in common.css")

        expected_htmls = [
            "act1_hook.html",
            "act2_overlays.html",
            "act3_glory.html",
            "act4_stakes.html",
            "act5_cta.html",
            "hero_preview_intro.html",
            "hero_preview_stakes.html",
            "hero_preview_end.html",
            "poster.html",
        ]
        for fname in expected_htmls:
            p = scenes_dir / fname
            self.assertTrue(p.exists(), f"Missing scene {fname}")
            txt = p.read_text(encoding="utf-8")
            self.assertIn("window.seekTo", txt, f"Scene {fname} must expose window.seekTo")
            self.assertNotIn("background-clip: text", txt)
            for bad in FORBIDDEN_STRINGS:
                self.assertNotIn(bad, txt, f"Forbidden string '{bad}' in {fname}")


REPO_ROOT = SCRIPT_DIR.parent.parent


def _ffprobe(path: Path) -> dict:
    out = subprocess.check_output(
        [
            "/opt/homebrew/bin/ffprobe",
            "-v",
            "error",
            "-show_format",
            "-show_streams",
            "-of",
            "json",
            str(path),
        ],
        text=True,
    )
    return json.loads(out)


class TestBuiltMediaDeliverables(unittest.TestCase):
    def test_youtube_and_web_masters(self):
        for rel in (
            "output/KMUTNB-Innovation-Awards-2570-Promo.mp4",
            "client/public/promo-2570.mp4",
        ):
            p = REPO_ROOT / rel
            self.assertTrue(p.exists(), f"Missing deliverable {p}")
            info = _ffprobe(p)
            dur = float(info["format"]["duration"])
            self.assertGreaterEqual(dur, 41.5)
            self.assertLessEqual(dur, 42.5)
            vstreams = [s for s in info["streams"] if s["codec_type"] == "video"]
            astreams = [s for s in info["streams"] if s["codec_type"] == "audio"]
            self.assertEqual(len(vstreams), 1)
            self.assertEqual(len(astreams), 1)
            self.assertEqual(vstreams[0]["width"], 1920)
            self.assertEqual(vstreams[0]["height"], 1080)
            self.assertEqual(vstreams[0]["r_frame_rate"], "30/1")
            self.assertEqual(vstreams[0]["pix_fmt"], "yuv420p")

    def test_hero_preview_size_and_streams(self):
        p = REPO_ROOT / "client/public/hero-promo-2570-preview.mp4"
        self.assertTrue(p.exists(), f"Missing hero preview {p}")
        self.assertLessEqual(p.stat().st_size, 1_800_000)
        info = _ffprobe(p)
        dur = float(info["format"]["duration"])
        self.assertGreaterEqual(dur, 13.5)
        self.assertLessEqual(dur, 14.5)
        vstreams = [s for s in info["streams"] if s["codec_type"] == "video"]
        astreams = [s for s in info["streams"] if s["codec_type"] == "audio"]
        self.assertEqual(len(vstreams), 1)
        self.assertEqual(len(astreams), 0, "Hero preview must be muted (-an)")
        self.assertEqual(vstreams[0]["width"], 960)
        self.assertEqual(vstreams[0]["height"], 540)
        self.assertEqual(vstreams[0]["r_frame_rate"], "24/1")
        self.assertEqual(vstreams[0]["pix_fmt"], "yuv420p")

    def test_poster_image(self):
        p = REPO_ROOT / "client/public/promo-2570-poster.jpg"
        self.assertTrue(p.exists(), f"Missing poster {p}")
        self.assertLessEqual(p.stat().st_size, 350_000)
        info = _ffprobe(p)
        vstreams = [s for s in info["streams"] if s["codec_type"] == "video"]
        self.assertEqual(vstreams[0]["width"], 1920)
        self.assertEqual(vstreams[0]["height"], 1080)


if __name__ == "__main__":
    unittest.main()
