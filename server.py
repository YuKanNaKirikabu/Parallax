import argparse
import json
import os
import pathlib
import threading
import time
import webbrowser
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def build_handler(project_dir: pathlib.Path):
    content_path = project_dir / "content.json"

    class ParallaxHandler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(project_dir), **kwargs)

        def _send_json(self, payload, status=HTTPStatus.OK):
            data = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path == "/api/content":
                if not content_path.exists():
                    self._send_json({"error": "content.json not found"}, status=HTTPStatus.NOT_FOUND)
                    return

                try:
                    payload = json.loads(content_path.read_text(encoding="utf-8"))
                except json.JSONDecodeError:
                    self._send_json({"error": "Invalid JSON in content.json"}, status=HTTPStatus.INTERNAL_SERVER_ERROR)
                    return

                self._send_json(payload)
                return

            super().do_GET()

        def do_POST(self):
            if self.path != "/api/content":
                self._send_json({"error": "Not found"}, status=HTTPStatus.NOT_FOUND)
                return

            content_length = self.headers.get("Content-Length")
            if not content_length:
                self._send_json({"error": "Missing Content-Length"}, status=HTTPStatus.BAD_REQUEST)
                return

            try:
                length = int(content_length)
            except ValueError:
                self._send_json({"error": "Invalid Content-Length"}, status=HTTPStatus.BAD_REQUEST)
                return

            try:
                raw_body = self.rfile.read(length).decode("utf-8")
                payload = json.loads(raw_body)
            except (UnicodeDecodeError, json.JSONDecodeError):
                self._send_json({"error": "Invalid JSON body"}, status=HTTPStatus.BAD_REQUEST)
                return

            if not isinstance(payload, dict) or "chapters" not in payload or not isinstance(payload["chapters"], list):
                self._send_json({"error": "Invalid payload format"}, status=HTTPStatus.BAD_REQUEST)
                return

            content_path.write_text(
                json.dumps(payload, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )

            self._send_json({"ok": True})

    return ParallaxHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="Local server for Parallax project")
    parser.add_argument("--host", default="127.0.0.1", help="Host to bind (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=5500, help="Port to bind (default: 5500)")
    parser.add_argument("--no-open", action="store_true", help="Do not open browser automatically")
    args = parser.parse_args()

    project_dir = pathlib.Path(__file__).resolve().parent
    index_file = project_dir / "index.html"

    if not index_file.exists():
        raise SystemExit(f"index.html not found in {project_dir}")

    handler = build_handler(project_dir)

    with ReusableThreadingHTTPServer((args.host, args.port), handler) as httpd:
        url = f"http://{args.host}:{args.port}/index.html"

        print(f"Serving: {project_dir}")
        print(f"URL: {url}")
        print("Press Ctrl+C to stop")

        def open_browser() -> None:
            if args.no_open:
                return
            time.sleep(0.35)
            webbrowser.open(url)

        threading.Thread(target=open_browser, daemon=True).start()

        previous_cwd = pathlib.Path.cwd()
        try:
            os.chdir(project_dir)
            httpd.serve_forever(poll_interval=0.2)
        except KeyboardInterrupt:
            print("\nServer stopped")
        finally:
            httpd.shutdown()
            os.chdir(previous_cwd)


if __name__ == "__main__":
    main()
