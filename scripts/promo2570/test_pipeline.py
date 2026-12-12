"""Unit and verification tests for the KMUTNB Innovation Awards 2570 promo video pipeline."""

import os
import socket
import struct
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


if __name__ == "__main__":
    unittest.main()
