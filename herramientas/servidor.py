#!/usr/bin/env python3
"""Servidor local del Consejo de Diseño: sirve el repositorio y permite analizar webs desde el laboratorio.

Los navegadores no dejan que una página lea otras webs (CORS). Este servidor, que sólo escucha
en tu propio equipo (127.0.0.1), descarga la página que pidas y se la entrega al laboratorio.

Uso:
  python3 herramientas/servidor.py            → http://localhost:8000/laboratorio/
  python3 herramientas/servidor.py --puerto 9000
  python3 herramientas/servidor.py --proyecto ~/mi-web --proyecto ~/mi-app/dist
      → además sirve esas carpetas en otro puerto (8001) para rediseñarlas en el laboratorio

Endpoints (sólo para el propio laboratorio):
  GET /api/pagina?url=https://…    → {"html": …, "css": …, "final": …}
  GET /api/analizar?url=https://…  → resumen JSON (colores, tipografías, estructura)
  GET /api/proyectos               → [{"nombre", "url", "origen", "carpeta"}]
  GET  /api/consejo/estado         → modelos de Ollama disponibles y si hay clave de Claude
  POST /api/consejo/clave          → guarda tu clave de Claude SOLO en la memoria de este proceso
  POST /api/consejo/proponer       → tres propuestas del consejo en vivo (Ollama o Claude, con captura opcional)

Seguridad (ver SECURITY.md):
  · Sólo escucha en 127.0.0.1 y sólo acepta la cabecera Host de este equipo (contra DNS rebinding).
  · Nunca sirve archivos ni carpetas ocultas (.git, .env…) ni listados de carpetas.
  · /api sólo responde a peticiones del propio laboratorio (no a otras webs que visites).
  · La clave de Claude vive solo en memoria: ni disco, ni navegador; se olvida al cerrar el servidor.
  · Tus proyectos se sirven en OTRO puerto, es decir, otro origen: su JavaScript no puede leer
    el laboratorio, su almacenamiento ni su API.
"""
import argparse
import functools
import http.server
import json
import os
import pathlib
import sys
import threading
import webbrowser
import urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import analizar_web  # noqa: E402
import consejo_vivo  # noqa: E402

RAIZ = pathlib.Path(__file__).resolve().parent.parent
MOTOR = RAIZ / "laboratorio" / "tu-pagina-motor.js"
PROYECTOS = {}  # nombre-en-url -> carpeta del usuario (sólo las que pasa con --proyecto)
HOSTS = ("localhost", "127.0.0.1", "::1")
PUERTOS = {"lab": 8000, "proyectos": 8001}
CLAVE = {"claude": None}  # solo en memoria, nunca en disco
MAX_CUERPO = 9_000_000


def nombre_url(carpeta):
    base = "".join(c if c.isalnum() else "-" for c in carpeta.name.lower()).strip("-") or "proyecto"
    nombre, n = base, 2
    while nombre in PROYECTOS:
        nombre, n = f"{base}-{n}", n + 1
    return nombre


def ruta_proyecto(ruta):
    """/proyecto/<nombre>/<resto> → archivo dentro de esa carpeta, o None si se sale de ella."""
    if not ruta.startswith("/proyecto/"):
        return None
    nombre, _, resto = ruta[len("/proyecto/"):].partition("/")
    carpeta = PROYECTOS.get(nombre)
    if not carpeta:
        return None
    destino = (carpeta / resto).resolve()
    if destino == carpeta or carpeta in destino.parents:  # nunca fuera de la carpeta elegida
        return destino
    return None


def inyectar_motor(html):
    """Añade el motor del laboratorio al principio de <head>: es lo que aplica el diseño dentro de tu página."""
    etiqueta = b'<script src="/__consejo/motor.js"></script>'
    bajo = html[:4096].lower()
    i = bajo.find(b"<head")
    if i >= 0:
        fin = html.find(b">", i)
        if fin > 0:
            return html[:fin + 1] + etiqueta + html[fin + 1:]
    return etiqueta + html


class Base(http.server.SimpleHTTPRequestHandler):
    """Comprobaciones comunes de los dos puertos."""

    def _host(self):
        return (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()

    def _permitido(self):
        # Contra «DNS rebinding»: sólo peticiones dirigidas a este equipo
        if self._host() not in HOSTS:
            self.send_error(403, "Solo se admiten peticiones a localhost")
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

    def do_POST(self):
        self.send_error(405)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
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


class Laboratorio(Base):
    """Puerto principal: el repositorio (laboratorio, explorador…) y la API."""

    def _mismo_origen(self):
        # Una web cualquiera que visites podría llamar a localhost: la API sólo atiende al laboratorio.
        sitio = self.headers.get("Sec-Fetch-Site")
        if sitio and sitio not in ("same-origin", "none"):
            return False
        origen = self.headers.get("Origin")
        if origen:
            o = urllib.parse.urlparse(origen)
            if o.hostname not in HOSTS or o.port != PUERTOS["lab"]:
                return False
        return True

    def do_GET(self):
        if not self._permitido():
            return
        partes = urllib.parse.urlparse(self.path)
        if partes.path.startswith("/proyecto/"):  # los proyectos viven en su propio puerto
            return self.send_error(404)
        if not partes.path.startswith("/api/"):
            return super().do_GET()
        if not self._mismo_origen():
            return self._json(403, {"error": "La API del laboratorio sólo responde al propio laboratorio"})
        try:
            if partes.path == "/api/consejo/estado":
                return self._json(200, {"ollama": consejo_vivo.modelos_ollama(), "claude": {
                    "sdk": _hay_sdk(), "clave": bool(CLAVE["claude"]) or bool(os.environ.get("ANTHROPIC_API_KEY"))}})
            if partes.path == "/api/proyectos":
                origen = f"http://{self._host() if self._host() != '::1' else 'localhost'}:{PUERTOS['proyectos']}"
                return self._json(200, [{"nombre": n, "url": f"{origen}/proyecto/{n}/", "origen": origen, "carpeta": c.name} for n, c in PROYECTOS.items()])
            if partes.path in ("/api/pagina", "/api/analizar"):
                url = urllib.parse.parse_qs(partes.query).get("url", [""])[0]
                if not url:
                    return self._json(400, {"error": "Falta la dirección (?url=https://…)"})
                try:
                    datos = analizar_web.traer_pagina(url)
                except analizar_web.ErrorAnalisis as e:
                    return self._json(502, {"error": str(e)})
                cuerpo = datos if partes.path == "/api/pagina" else analizar_web.analizar(datos["html"], datos["css"])
                return self._json(200, cuerpo)
            return self._json(404, {"error": "No existe ese punto de la API"})
        except Exception as e:  # nunca cortar la conexión con una traza
            sys.stderr.write(f"Error en {partes.path}: {e.__class__.__name__}\n")  # sin el detalle: puede llevar la URL consultada
            return self._json(500, {"error": "Error inesperado del servidor local"})


    def do_POST(self):
        if not self._permitido():
            return
        ruta = urllib.parse.urlparse(self.path).path
        if not ruta.startswith("/api/consejo/"):
            return self.send_error(405)
        # Escribir exige venir del propio laboratorio: Origin presente y JSON (las webs ajenas no pueden fingirlo sin CORS)
        if not self.headers.get("Origin") or not self._mismo_origen():
            return self._json(403, {"error": "La API del laboratorio sólo responde al propio laboratorio"})
        if not (self.headers.get("Content-Type") or "").startswith("application/json"):
            return self._json(415, {"error": "Se espera JSON"})
        try:
            largo = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            largo = -1
        if largo <= 0 or largo > MAX_CUERPO:
            return self._json(413, {"error": "Petición vacía o demasiado grande"})
        try:
            datos = json.loads(self.rfile.read(largo))
            if not isinstance(datos, dict):
                raise ValueError
        except ValueError:
            return self._json(400, {"error": "JSON no válido"})
        try:
            if ruta == "/api/consejo/clave":
                clave = str(datos.get("clave") or "").strip()
                if clave and not (clave.startswith("sk-ant-") and len(clave) < 300):
                    return self._json(400, {"error": "Eso no parece una clave de Claude (empieza por sk-ant-)"})
                CLAVE["claude"] = clave or None
                return self._json(200, {"clave": bool(clave)})
            if ruta == "/api/consejo/proponer":
                res = consejo_vivo.proponer(str(datos.get("proveedor", "")), str(datos.get("brief", "")),
                                            datos.get("imagen") or None, str(datos.get("modelo", "")) or None, CLAVE["claude"],
                                            por_voces=bool(datos.get("por_voces")))
                return self._json(200, res)
            return self._json(404, {"error": "No existe ese punto de la API"})
        except consejo_vivo.ErrorConsejo as e:
            return self._json(422, {"error": str(e)})
        except Exception as e:
            sys.stderr.write(f"Error en {ruta}: {e.__class__.__name__}\n")  # nunca la clave ni el cuerpo
            return self._json(500, {"error": "Error inesperado del servidor local"})


def _hay_sdk():
    try:
        import anthropic  # noqa: F401
        return True
    except ImportError:
        return False


class Proyectos(Base):
    """Segundo puerto: sólo tus carpetas (--proyecto) y el motor que aplica el diseño."""

    def _cors(self):
        # El laboratorio (otro puerto) puede leer tus archivos para analizarlos; ninguna otra web.
        origen = self.headers.get("Origin") or ""
        o = urllib.parse.urlparse(origen)
        if o.hostname in HOSTS and o.port == PUERTOS["lab"]:
            self.send_header("Access-Control-Allow-Origin", origen)
            self.send_header("Vary", "Origin")

    def end_headers(self):
        self._cors()
        super().end_headers()

    def translate_path(self, path):
        destino = ruta_proyecto(urllib.parse.unquote(urllib.parse.urlparse(path).path))
        return str(destino) if destino else str(RAIZ / "__no_existe__")

    def do_GET(self):
        if not self._permitido():
            return
        ruta = urllib.parse.unquote(urllib.parse.urlparse(self.path).path)
        if ruta == "/__consejo/motor.js":
            return self._archivo(MOTOR.read_bytes(), "text/javascript; charset=utf-8")
        destino = ruta_proyecto(ruta)
        if destino and destino.is_dir():
            if not ruta.endswith("/"):
                self.send_response(301)
                self.send_header("Location", ruta + "/")
                self.end_headers()
                return
            destino = destino / "index.html"
        if destino and destino.is_file() and destino.suffix.lower() in (".html", ".htm"):
            return self._archivo(inyectar_motor(destino.read_bytes()), "text/html; charset=utf-8")
        return super().do_GET()

    def _archivo(self, datos, tipo):
        self.send_response(200)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(datos)))
        self.end_headers()
        self.wfile.write(datos)


def main():
    ap = argparse.ArgumentParser(description="Sirve el laboratorio y analiza webs para él.")
    ap.add_argument("--puerto", type=int, default=8000)
    ap.add_argument("--puerto-proyectos", type=int, default=None, metavar="PUERTO",
                    help="puerto (otro origen) donde se sirven tus proyectos; por defecto, el siguiente")
    ap.add_argument("--proyecto", action="append", default=[], metavar="CARPETA",
                    help="carpeta de tu web o app (sin publicar) para verla y rediseñarla en el laboratorio; puedes repetirlo")
    ap.add_argument("--abrir", nargs="?", const="laboratorio", default=None, metavar="DEMO",
                    help="abre el laboratorio en el navegador; con un nombre (huerta, pulso, brujula) arranca con esa web de ejemplo en tres direcciones")
    args = ap.parse_args()
    PUERTOS["lab"] = args.puerto
    PUERTOS["proyectos"] = args.puerto_proyectos or args.puerto + 1
    for c in args.proyecto:
        carpeta = pathlib.Path(c).expanduser().resolve()
        if not carpeta.is_dir():
            sys.exit(f"No encuentro la carpeta {carpeta}")
        PROYECTOS[nombre_url(carpeta)] = carpeta
    servidor = http.server.ThreadingHTTPServer(("127.0.0.1", PUERTOS["lab"]), functools.partial(Laboratorio, directory=str(RAIZ)))
    print(f"✦ Consejo de Diseño en http://localhost:{PUERTOS['lab']}/  (laboratorio: /laboratorio/)")
    if PROYECTOS:
        aparte = http.server.ThreadingHTTPServer(("127.0.0.1", PUERTOS["proyectos"]), functools.partial(Proyectos, directory=str(RAIZ / "__no_existe__")))
        threading.Thread(target=aparte.serve_forever, daemon=True).start()
        for n, c in PROYECTOS.items():
            print(f"  Proyecto «{c.name}» en http://localhost:{PUERTOS['proyectos']}/proyecto/{n}/  → ábrelo en Importar · Desde tu ordenador")
    print("  Sólo accesible desde este equipo. Ctrl+C para parar.")
    if args.abrir:
        demo = "" if args.abrir == "laboratorio" else f"?demo={urllib.parse.quote(args.abrir)}"
        threading.Timer(.6, webbrowser.open, [f"http://localhost:{PUERTOS['lab']}/laboratorio/{demo}"]).start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nHasta pronto.")


if __name__ == "__main__":
    main()
