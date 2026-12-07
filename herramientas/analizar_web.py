#!/usr/bin/env python3
"""Analiza una web (o un archivo HTML/CSS local) y resume su ADN visual y su contenido.

Sin dependencias: sólo Python 3.8+. Lo usan el servidor del laboratorio (herramientas/servidor.py)
y los agentes del consejo (skill personalizar-proyecto) para partir de lo que el usuario ya tiene.

Uso:
  python3 herramientas/analizar_web.py https://tu-web.com
  python3 herramientas/analizar_web.py ruta/a/index.html --css ruta/a/estilos.css
  python3 herramientas/analizar_web.py https://tu-web.com --json

Qué extrae: colores más usados (fondo, texto, acentos), tipografías, radio de esquinas,
cantidad de animaciones y transiciones, tecnologías reconocibles, título, encabezados,
menú y botones. No guarda nada ni ejecuta el JavaScript de la página.
"""
import argparse
import collections
import concurrent.futures
import http.client
import ipaddress
import json
import pathlib
import re
import socket
import sys
import urllib.parse
import urllib.request
from html.parser import HTMLParser

MAX_HTML = 3_000_000
MAX_CSS = 1_500_000
MAX_HOJAS = 8
AGENTE = "ConsejoDeDiseno-Analizador/1.0 (+herramienta local)"


class ErrorAnalisis(Exception):
    pass


def ip_publica(host, puerto):
    """Resuelve el dominio y devuelve una IP pública. Rechaza la red local, CGNAT, loopback…"""
    try:
        infos = socket.getaddrinfo(host, puerto, type=socket.SOCK_STREAM)
    except socket.gaierror:
        raise ErrorAnalisis(f"No encuentro el dominio «{host}»")
    ips = []
    for info in infos:
        ip = ipaddress.ip_address(info[4][0].split("%")[0])
        mapeada = getattr(ip, "ipv4_mapped", None)
        if not ip.is_global or ip.is_multicast or (mapeada and not mapeada.is_global):
            raise ErrorAnalisis("Por seguridad, sólo se analizan webs públicas de internet")
        ips.append(str(ip))
    if not ips:
        raise ErrorAnalisis(f"No encuentro el dominio «{host}»")
    return ips[0]


def comprobar_url(url):
    """Sólo http(s) y sólo direcciones públicas (evita leer servicios de tu red local)."""
    partes = urllib.parse.urlparse(url)
    if partes.scheme not in ("http", "https") or not partes.hostname:
        raise ErrorAnalisis("La dirección debe empezar por http:// o https://")
    ip_publica(partes.hostname, partes.port or (443 if partes.scheme == "https" else 80))
    return url


# La conexión va a la IP ya comprobada (no se vuelve a resolver el dominio: evita el «DNS rebinding»).
# El nombre se mantiene en la cabecera Host y en el certificado TLS.
class _ConexionHTTP(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.create_connection((ip_publica(self.host, self.port), self.port), self.timeout)


class _ConexionHTTPS(http.client.HTTPSConnection):
    def connect(self):
        crudo = socket.create_connection((ip_publica(self.host, self.port), self.port), self.timeout)
        self.sock = self._context.wrap_socket(crudo, server_hostname=self.host)


class _ManejadorHTTP(urllib.request.HTTPHandler):
    def http_open(self, req):
        return self.do_open(_ConexionHTTP, req)


class _ManejadorHTTPS(urllib.request.HTTPSHandler):
    def https_open(self, req):
        return self.do_open(_ConexionHTTPS, req, context=self._context)


class RedireccionSegura(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        comprobar_url(newurl)  # cada salto también debe ser una web pública
        return super().redirect_request(req, fp, code, msg, headers, newurl)


# Sin proxies del sistema: la comprobación de IP debe aplicarse a la conexión real
ABRIDOR = urllib.request.build_opener(urllib.request.ProxyHandler({}), _ManejadorHTTP, _ManejadorHTTPS, RedireccionSegura)


def descargar(url, limite):
    comprobar_url(url)
    pet = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Accept": "text/html,text/css,*/*;q=0.8"})
    try:
        with ABRIDOR.open(pet, timeout=12) as r:
            final = r.geturl()
            comprobar_url(final)
            datos = r.read(limite + 1)[:limite]
            juego = r.headers.get_content_charset() or "utf-8"
    except ErrorAnalisis:
        raise
    except Exception as e:  # red, certificados, 403…
        raise ErrorAnalisis(f"No pude descargar la página ({e.__class__.__name__}: {e})")
    return datos.decode(juego, errors="replace"), final


class Lector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.hojas, self.estilos, self.metas, self.fuentes_gf, self.scripts = [], [], {}, [], []
        self.textos = collections.defaultdict(list)
        self.pila, self.imagenes, self._buf, self._en = [], 0, [], None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and "stylesheet" in (a.get("rel") or "").lower() and a.get("href"):
            self.hojas.append(a["href"])
            if "fonts.googleapis.com" in a["href"]:
                self.fuentes_gf.append(a["href"])
        if tag == "meta":
            clave = (a.get("name") or a.get("property") or "").lower()
            if clave and a.get("content"):
                self.metas[clave] = a["content"].strip()
        if tag == "script" and a.get("src"):
            self.scripts.append(a["src"].lower())
        if tag == "img":
            self.imagenes += 1
        if a.get("style"):
            self.estilos.append(a["style"])
        if tag in ("nav", "header"):
            self.pila.append(tag)
        if tag in ("title", "h1", "h2", "h3", "button", "a", "style"):
            self._en, self._buf = (tag, a.get("class") or ""), []

    def handle_endtag(self, tag):
        if tag in ("nav", "header") and tag in self.pila:
            self.pila.remove(tag)
        if self._en and tag == self._en[0]:
            texto = re.sub(r"\s+", " ", "".join(self._buf)).strip()
            if tag == "style":
                self.estilos.append("".join(self._buf))
            elif texto:
                if tag == "a":
                    if self.pila and 1 < len(texto) < 22:
                        self.textos["menu"].append(texto)
                    if re.search(r"btn|button|cta", self._en[1], re.I) and len(texto) < 28:
                        self.textos["botones"].append(texto)
                else:
                    self.textos["botones" if tag == "button" else tag].append(texto)
            self._en = None

    def handle_data(self, data):
        if self._en:
            self._buf.append(data)


RE_COLOR = re.compile(r"#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\([^)]*\)|hsla?\([^)]*\)")
GENERICAS = re.compile(r"^(inherit|initial|unset|serif|sans-serif|monospace|cursive|system-ui|ui-\w+|-apple-system|blinkmacsystemfont|segoe ui.*|roboto|helvetica.*|arial|.*emoji.*|var\(.*)$", re.I)


def a_hex(c):
    c = c.strip().lower()
    if c.startswith("#"):
        h = c[1:]
        if len(h) in (3, 4):
            h = "".join(x * 2 for x in h[:3])
        return "#" + h[:6]
    m = re.findall(r"[\d.]+%?", c)
    if c.startswith("rgb") and len(m) >= 3:
        if len(m) >= 4 and float(m[3].rstrip("%")) == 0:
            return None
        return "#" + "".join(f"{min(255, round(float(v[:-1]) * 2.55 if v.endswith('%') else float(v))):02x}" for v in m[:3])
    if c.startswith("hsl") and len(m) >= 3:
        import colorsys
        h, s, l = float(m[0]) / 360, float(m[1].rstrip("%")) / 100, float(m[2].rstrip("%")) / 100
        r, g, b = colorsys.hls_to_rgb(h, l, s)
        return "#" + "".join(f"{round(v * 255):02x}" for v in (r, g, b))
    return None


def analizar(html, css=""):
    lector = Lector()
    lector.feed(html)
    estilos = css + "\n" + "\n".join(lector.estilos)
    colores, fondos, textos = collections.Counter(), collections.Counter(), collections.Counter()
    for prop, valor in re.findall(r"(background(?:-color)?|color|fill|border(?:-color)?|--[\w-]+)\s*:\s*([^;}{]+)", estilos, re.I):
        for c in RE_COLOR.findall(valor):
            hx = a_hex(c)
            if not hx:
                continue
            colores[hx] += 1
            if prop.lower().startswith("background"):
                fondos[hx] += 1
            if prop.lower() == "color":
                textos[hx] += 1
    if lector.metas.get("theme-color"):
        hx = a_hex(lector.metas["theme-color"])
        if hx:
            colores[hx] += 3
    fuentes = collections.Counter()
    for decl in re.findall(r"font-family\s*:\s*([^;}{]+)", estilos, re.I):
        for f in decl.split(","):
            f = f.strip().strip("'\"")
            if f and not GENERICAS.match(f):
                fuentes[f] += 1
                break
    for href in lector.fuentes_gf:
        for fam in re.findall(r"family=([^:&]+)", href):
            fuentes[urllib.parse.unquote(fam).replace("+", " ")] += 2
    radios = sorted(float(n) * (16 if u == "rem" else 1) for n, u in re.findall(r"border-radius\s*:\s*([\d.]+)(px|rem)", estilos, re.I))
    radios = [r for r in radios if r < 200]
    todo = (html[:400_000] + " ".join(lector.scripts)).lower()
    tecnologias = [n for k, n in [("gsap", "GSAP"), ("lenis", "Lenis"), ("three", "Three.js"), ("framer", "Framer"), ("lottie", "Lottie"),
                                  ("webflow", "Webflow"), ("_next", "Next.js"), ("tailwind", "Tailwind"), ("shopify", "Shopify"),
                                  ("wp-content", "WordPress"), ("swiper", "Swiper")] if k in todo]
    titulo = (lector.textos.get("title") or [""])[0]
    return {
        "titulo": titulo,
        "marca": lector.metas.get("og:site_name") or re.split(r"\s[|–—-]\s", titulo)[0],
        "descripcion": lector.metas.get("description") or lector.metas.get("og:description", ""),
        "h1": (lector.textos.get("h1") or [""])[0],
        "encabezados": (lector.textos.get("h2", []) + lector.textos.get("h3", []))[:12],
        "menu": list(dict.fromkeys(lector.textos.get("menu", [])))[:6],
        "botones": list(dict.fromkeys(lector.textos.get("botones", [])))[:5],
        "colores": [c for c, _ in colores.most_common(10)],
        "fondos": [c for c, _ in fondos.most_common(4)],
        "textos": [c for c, _ in textos.most_common(4)],
        "tipografias": [f for f, _ in fuentes.most_common(4)],
        "radio_habitual_px": radios[len(radios) // 2] if radios else None,
        "animaciones": len(re.findall(r"@keyframes", estilos, re.I)),
        "transiciones": len(re.findall(r"transition\s*:", estilos, re.I)),
        "tecnologias": tecnologias,
        "imagenes": lector.imagenes,
        "hojas_de_estilo": lector.hojas[:MAX_HOJAS],
    }


def traer_pagina(url):
    """Devuelve {html, css, final}: el HTML y el CSS enlazado (hasta MAX_HOJAS hojas)."""
    html, final = descargar(url, MAX_HTML)
    lector = Lector()
    lector.feed(html)
    # Las hojas se descargan en paralelo y con un tiempo total máximo
    urls = [urllib.parse.urljoin(final, href) for href in lector.hojas[:MAX_HOJAS]]
    css = [""] * len(urls)
    if urls:
        grupo = concurrent.futures.ThreadPoolExecutor(max_workers=4)
        tareas = {grupo.submit(descargar, u, MAX_CSS): i for i, u in enumerate(urls)}
        try:
            for t in concurrent.futures.as_completed(tareas, timeout=20):
                try:
                    css[tareas[t]] = t.result()[0]
                except ErrorAnalisis:
                    pass
        except concurrent.futures.TimeoutError:
            pass  # lo que no llegó a tiempo se queda fuera
        grupo.shutdown(wait=False, cancel_futures=True)
    return {"html": html, "css": "\n".join(c for c in css if c), "final": final}


def informe(a):
    lineas = [f"# {a['marca'] or a['titulo'] or 'Página analizada'}", ""]
    if a["h1"]:
        lineas.append(f"Titular: «{a['h1']}»")
    if a["descripcion"]:
        lineas.append(f"Descripción: {a['descripcion']}")
    lineas += ["", "## ADN visual",
               f"- Colores: {', '.join(a['colores']) or 'sin colores declarados'}",
               f"- Fondos probables: {', '.join(a['fondos']) or '—'} · textos: {', '.join(a['textos']) or '—'}",
               f"- Tipografías: {', '.join(a['tipografias']) or 'del sistema'}",
               f"- Radio habitual: {a['radio_habitual_px']} px" if a["radio_habitual_px"] is not None else "- Radio habitual: —",
               f"- Movimiento: {a['animaciones']} animaciones y {a['transiciones']} transiciones en su CSS",
               f"- Tecnologías: {', '.join(a['tecnologias']) or '—'}",
               "", "## Estructura",
               f"- Menú: {' · '.join(a['menu']) or '—'}",
               f"- Botones: {' · '.join(a['botones']) or '—'}",
               f"- Encabezados: {' · '.join(a['encabezados'][:8]) or '—'}",
               f"- Imágenes: {a['imagenes']}"]
    return "\n".join(lineas)


def main():
    ap = argparse.ArgumentParser(description="Analiza el ADN visual y el contenido de una web o de un HTML local.")
    ap.add_argument("origen", help="URL (https://…) o ruta a un archivo .html")
    ap.add_argument("--css", action="append", default=[], help="hoja de estilos local adicional (repetible)")
    ap.add_argument("--json", action="store_true", help="salida JSON (para agentes)")
    args = ap.parse_args()
    try:
        if re.match(r"^https?://", args.origen):
            datos = traer_pagina(args.origen)
            html, css = datos["html"], datos["css"]
        else:
            ruta = pathlib.Path(args.origen)
            html = ruta.read_text(encoding="utf-8", errors="replace")
            css = ""
            if ruta.suffix.lower() == ".css":
                html, css = "", html
        css += "\n".join(pathlib.Path(c).read_text(encoding="utf-8", errors="replace") for c in args.css)
        resultado = analizar(html, css)
    except (ErrorAnalisis, OSError) as e:
        print(f"✗ {e}", file=sys.stderr)
        sys.exit(1)
    print(json.dumps(resultado, ensure_ascii=False, indent=2) if args.json else informe(resultado))


if __name__ == "__main__":
    main()
