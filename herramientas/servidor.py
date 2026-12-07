#!/usr/bin/env python3
"""Servidor local del Consejo de Diseño: sirve el repositorio y permite analizar webs desde el laboratorio.

Los navegadores no dejan que una página lea otras webs (CORS). Este servidor, que sólo escucha
en tu propio equipo (127.0.0.1), descarga la página que pidas y se la entrega al laboratorio.

Uso:
  python3 herramientas/servidor.py            → http://localhost:8000/laboratorio/
  python3 herramientas/servidor.py --puerto 9000

Endpoints:
  GET /api/pagina?url=https://…    → {"html": …, "css": …, "final": …}
  GET /api/analizar?url=https://…  → resumen JSON (colores, tipografías, estructura)
"""
import argparse
import functools
import http.server
import json
import pathlib
import sys
import urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import analizar_web  # noqa: E402

RAIZ = pathlib.Path(__file__).resolve().parent.parent


class Manejador(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        partes = urllib.parse.urlparse(self.path)
        if partes.path in ("/api/pagina", "/api/analizar"):
            url = urllib.parse.parse_qs(partes.query).get("url", [""])[0]
            try:
                datos = analizar_web.traer_pagina(url)
                cuerpo = datos if partes.path == "/api/pagina" else analizar_web.analizar(datos["html"], datos["css"])
                return self._json(200, cuerpo)
            except analizar_web.ErrorAnalisis as e:
                return self._json(200, {"error": str(e)})
        return super().do_GET()

    def end_headers(self):
        if not self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache")  # siempre la última versión al editar
        super().end_headers()

    def _json(self, codigo, obj):
        datos = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(datos)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(datos)

    def log_message(self, formato, *args):
        if "/api/" in (args[0] if args else ""):
            sys.stderr.write("· " + (formato % args) + "\n")


def main():
    ap = argparse.ArgumentParser(description="Sirve el laboratorio y analiza webs para él.")
    ap.add_argument("--puerto", type=int, default=8000)
    args = ap.parse_args()
    servidor = http.server.ThreadingHTTPServer(("127.0.0.1", args.puerto), functools.partial(Manejador, directory=str(RAIZ)))
    print(f"✦ Consejo de Diseño en http://localhost:{args.puerto}/  (laboratorio: /laboratorio/)")
    print("  Sólo accesible desde este equipo. Ctrl+C para parar.")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nHasta pronto.")


if __name__ == "__main__":
    main()
