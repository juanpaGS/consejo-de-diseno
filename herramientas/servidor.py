#!/usr/bin/env python3
"""Servidor local del Consejo de Diseño: sirve el repositorio y permite analizar webs desde el laboratorio.

Los navegadores no dejan que una página lea otras webs (CORS). Este servidor, que sólo escucha
en tu propio equipo (127.0.0.1), descarga la página que pidas y se la entrega al laboratorio.

Uso:
  python3 herramientas/servidor.py            → http://localhost:8000/laboratorio/
  python3 herramientas/servidor.py --puerto 9000
  python3 herramientas/servidor.py --proyecto ~/mi-web --proyecto ~/mi-app/dist
      → además sirve esas carpetas en /proyecto/<nombre>/ para rediseñarlas en el laboratorio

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
PROYECTOS = {}  # nombre-en-url -> carpeta del usuario (sólo las que pasa con --proyecto)


def nombre_url(carpeta):
    base = "".join(c if c.isalnum() else "-" for c in carpeta.name.lower()).strip("-") or "proyecto"
    nombre, n = base, 2
    while nombre in PROYECTOS:
        nombre, n = f"{base}-{n}", n + 1
    return nombre


class Manejador(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        ruta = urllib.parse.unquote(urllib.parse.urlparse(path).path)
        if ruta.startswith("/proyecto/"):
            nombre, _, resto = ruta[len("/proyecto/"):].partition("/")
            carpeta = PROYECTOS.get(nombre)
            if carpeta:
                destino = (carpeta / resto).resolve()
                if destino == carpeta or carpeta in destino.parents:  # nunca fuera de la carpeta elegida
                    return str(destino)
            return str(RAIZ / "__no_existe__")
        return super().translate_path(path)

    def _permitido(self):
        # Contra «DNS rebinding»: sólo peticiones dirigidas a este equipo
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()
        if host not in ("localhost", "127.0.0.1", "::1"):
            self.send_error(403, "Sólo se admiten peticiones a localhost")
            return False
        # Nunca archivos ni carpetas ocultas (.git, .env, .claude…)
        ruta = urllib.parse.unquote(urllib.parse.urlparse(self.path).path)
        if any(p.startswith(".") for p in ruta.split("/") if p):
            self.send_error(404)
            return False
        return True

    def list_directory(self, path):  # sin listados de carpetas
        self.send_error(404)
        return None

    def do_HEAD(self):
        if self._permitido():
            super().do_HEAD()

    def do_GET(self):
        if not self._permitido():
            return
        partes = urllib.parse.urlparse(self.path)
        if partes.path == "/api/proyectos":
            return self._json(200, [{"nombre": n, "url": f"/proyecto/{n}/", "carpeta": c.name} for n, c in PROYECTOS.items()])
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
        if "/api/" in str(args[0] if args else ""):  # args[0] puede ser un código (int) en errores
            sys.stderr.write("· " + (formato % args) + "\n")


def main():
    ap = argparse.ArgumentParser(description="Sirve el laboratorio y analiza webs para él.")
    ap.add_argument("--puerto", type=int, default=8000)
    ap.add_argument("--proyecto", action="append", default=[], metavar="CARPETA",
                    help="carpeta de tu web o app (sin publicar) para verla y rediseñarla en el laboratorio; puedes repetirlo")
    args = ap.parse_args()
    for c in args.proyecto:
        carpeta = pathlib.Path(c).expanduser().resolve()
        if not carpeta.is_dir():
            sys.exit(f"No encuentro la carpeta {carpeta}")
        PROYECTOS[nombre_url(carpeta)] = carpeta
    servidor = http.server.ThreadingHTTPServer(("127.0.0.1", args.puerto), functools.partial(Manejador, directory=str(RAIZ)))
    print(f"✦ Consejo de Diseño en http://localhost:{args.puerto}/  (laboratorio: /laboratorio/)")
    for n, c in PROYECTOS.items():
        print(f"  Proyecto «{c.name}» en /proyecto/{n}/  → ábrelo en Importar · Desde tu ordenador")
    print("  Sólo accesible desde este equipo. Ctrl+C para parar.")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nHasta pronto.")


if __name__ == "__main__":
    main()
