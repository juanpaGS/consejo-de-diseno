#!/usr/bin/env python3
"""Servidor MCP del Consejo de Diseño (stdio, JSON-RPC 2.0, sin dependencias).

Da a cualquier agente compatible con MCP (Claude Code, Claude Desktop, Cursor, Codex…):

Herramientas
  buscar           búsqueda híbrida en las 553 entradas de la base de conocimiento
  ficha            la entrada completa de un id (implementación, parámetros, referentes…)
  analizar_web     ADN visual de una web pública (colores, tipografías, radios, movimiento, estructura)
  exportar_tokens  tokens DTCG, CSS, Tailwind v4 o Figma Variables desde una propuesta (usa Node y tokens.js)
  aplicar_tokens   diff sobre las variables CSS, el @theme de Tailwind v4, el tailwind.config o el SCSS del proyecto
  leer_tokens      el camino inverso: lee el tema del proyecto (CSS, Tailwind, SCSS o DTCG) y lo mide
  revisar_accesibilidad  la paleta con protanopia, deuteranopia, tritanopia y sin color, y su corrección medida
Prompts
  consejo          el proceso completo del consejo para un brief
  <voz>            cada una de las voces de agents/ (minimalista-ma, alta-costura-editorial…)
Resources
  consejo://ficha/{id}   cada entrada de la base, en JSON
  consejo://doc/{nombre} reglas del consejo, formato de propuesta y su esquema

Configuración (Claude Code lo hace solo con el plugin, vía .mcp.json):
  {"mcpServers": {"consejo-de-diseno": {"command": "python3", "args": ["/ruta/al/repo/herramientas/mcp_servidor.py"]}}}
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
import busqueda  # noqa: E402
import analizar_web  # noqa: E402
import aplicar_tokens  # noqa: E402
from aplicar_tokens import metricas  # noqa: E402

VERSION = "1.1.0"
PROTOCOLOS = ("2025-06-18", "2025-03-26", "2024-11-05")
CATEGORIAS = ["estilo", "movimiento", "transicion", "interaccion", "efecto", "tipografia", "color", "layout",
              "producto", "concepto", "fuente", "sitio"]

HERRAMIENTAS = [
    {
        "name": "buscar",
        "title": "Buscar en el atlas de diseño",
        "description": ("Busca estilos, animaciones, transiciones, interacciones, efectos, tipografías, paletas, layouts, "
                        "tipos de producto, webs famosas y glosario en la base del Consejo de Diseño (español o inglés). "
                        "Devuelve id, nombre, categoría y resumen; usa «ficha» para el detalle."),
        "inputSchema": {"type": "object", "additionalProperties": False, "required": ["consulta"], "properties": {
            "consulta": {"type": "string", "description": "qué buscas, p. ej. «transición cinematográfica» o «luxury serif»"},
            "categoria": {"type": "string", "description": "filtra por categoría: " + ", ".join(CATEGORIAS)},
            "agente": {"type": "string", "description": "filtra por voz afín, p. ej. minimalista-ma"},
            "limite": {"type": "integer", "minimum": 1, "maximum": 30, "default": 8},
        }},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "ficha",
        "title": "Ficha completa de un concepto",
        "description": "Devuelve la entrada completa de un id de la base (p. ej. mov-scroll-parallax): esencia visual, implementación, parámetros, combinaciones y referentes.",
        "inputSchema": {"type": "object", "additionalProperties": False, "required": ["id"], "properties": {
            "id": {"type": "string", "pattern": "^[a-z]{3}-[a-z0-9-]+$"}}},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "analizar_web",
        "title": "Analizar el ADN visual de una web",
        "description": ("Descarga una web pública (sin ejecutar su JavaScript ni seguir redes privadas) y resume su ADN visual: "
                        "colores más usados, tipografías, radios, animaciones, tecnologías, título, encabezados y botones."),
        "inputSchema": {"type": "object", "additionalProperties": False, "required": ["url"], "properties": {
            "url": {"type": "string", "description": "https://…"}}},
        "annotations": {"readOnlyHint": True, "openWorldHint": True},
    },
    {
        "name": "exportar_tokens",
        "title": "Exportar tokens de diseño",
        "description": ("Convierte una propuesta en tokens. Acepta una propuesta «consejo-de-diseno/propuesta@1» o una compacta "
                        "({fondo, texto, acento, superficie?, display, body, peso?, radio_px?, sombra?, easing?, duracion_ms?}). "
                        "Corrige el contraste a AA y genera modo claro y oscuro. Formatos: dtcg, css, tailwind, figma, propuesta."),
        "inputSchema": {"type": "object", "additionalProperties": False, "required": ["propuesta"], "properties": {
            "propuesta": {"type": "object"},
            "formato": {"type": "string", "enum": ["dtcg", "css", "tailwind", "figma", "propuesta"], "default": "css"}}},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "aplicar_tokens",
        "title": "Aplicar una propuesta al tema del proyecto",
        "description": ("Devuelve un diff que aplica una propuesta a los estilos del proyecto: variables CSS (:root, .dark, "
                        "[data-theme], prefers-color-scheme), @theme de Tailwind v4, theme.extend de tailwind.config (v3) o variables "
                        "SCSS. Reconoce cada variable por su nombre (background, foreground, primary, card, muted, border, ring, "
                        "radius, font-heading…) y conserva su formato (hex, canales HSL, rgb, oklch). No escribe nada: pásale el "
                        "contenido del archivo y aplica tú el diff."),
        "inputSchema": {"type": "object", "additionalProperties": False, "required": ["propuesta", "contenido"], "properties": {
            "propuesta": {"type": "object", "description": "propuesta «consejo-de-diseno/propuesta@1» o compacta"},
            "contenido": {"type": "string", "description": "el texto completo del archivo de estilos o del tailwind.config"},
            "archivo": {"type": "string", "description": "su nombre, p. ej. app/globals.css o tailwind.config.js", "default": "estilos.css"}}},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "leer_tokens",
        "title": "Leer el tema del proyecto",
        "description": ("El camino inverso de «aplicar_tokens»: lee el tema que ya tiene el proyecto (variables CSS, @theme de "
                        "Tailwind v4, tailwind.config v3, SCSS o un archivo de tokens DTCG .json) y devuelve su paleta clara y "
                        "oscura, tipografías, radio y easing, la propuesta compacta equivalente y sus métricas: contraste WCAG, "
                        "tópicos y cómo aguanta cada visión (protanopia, deuteranopia, tritanopia y sin color), con la corrección "
                        "mínima ya medida si alguna la pide. Pásale el contenido del archivo; no escribe nada."),
        "inputSchema": {"type": "object", "additionalProperties": False, "required": ["contenido"], "properties": {
            "contenido": {"type": "string", "description": "el texto completo del archivo de estilos, del tailwind.config o de los tokens"},
            "archivo": {"type": "string", "description": "su nombre, p. ej. app/globals.css, tailwind.config.js o tokens.json", "default": "estilos.css"}}},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "revisar_accesibilidad",
        "title": "Revisar una paleta con daltonismo",
        "description": ("Mide una propuesta (compacta o propuesta@1) con las mismas simulaciones que «Ver como» del laboratorio: "
                        "contraste del texto y del acento y si el acento se distingue del texto con protanopia, deuteranopia, "
                        "tritanopia y sin color. Si alguna visión lo pide, devuelve la corrección mínima (solo cambia la claridad "
                        "del acento o del texto: el tono se queda) y la vuelve a medir. Si propones tu propia corrección, pásala "
                        "aquí otra vez: la medida decide."),
        "inputSchema": {"type": "object", "additionalProperties": False, "required": ["propuesta"], "properties": {
            "propuesta": {"type": "object", "description": "{fondo, texto, acento, …} en #rrggbb, o una propuesta «consejo-de-diseno/propuesta@1»"}}},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
]

_indice = None


def indice():
    global _indice
    if _indice is None:
        _indice = busqueda.Indice()
    return _indice


class ErrorHerramienta(Exception):
    pass


def h_buscar(a):
    consulta = str(a.get("consulta", "")).strip()
    if not consulta:
        raise ErrorHerramienta("Falta «consulta»")
    try:
        limite = max(1, min(30, int(a.get("limite") or 8)))
    except (TypeError, ValueError):
        raise ErrorHerramienta("«limite» debe ser un número entero entre 1 y 30") from None
    res = indice().buscar(consulta, limite, categoria=a.get("categoria"), agente=a.get("agente"))
    if not res:
        return "Sin resultados. Prueba con sinónimos en inglés o sin filtros.", []
    lista = [{"id": e["id"], "nombre": e["nombre"], "nombre_en": e.get("nombre_en", ""), "categoria": e["categoria"],
              "resumen": e.get("resumen", ""), "agentes_afines": e.get("agentes_afines", [])} for e in res]
    texto = "\n".join(f"· {e['id']} — {e['nombre']} [{e['categoria']}]: {e['resumen']}" for e in lista)
    return texto, {"resultados": lista}


def h_ficha(a):
    i = str(a.get("id", ""))
    for e in indice().entradas:
        if e["id"] == i:
            return json.dumps(e, ensure_ascii=False, indent=2), {"entrada": e}
    raise ErrorHerramienta(f"No existe el id «{i}». Usa «buscar» para encontrarlo.")


def h_analizar(a):
    url = str(a.get("url", "")).strip()
    if not url.startswith(("http://", "https://")):
        raise ErrorHerramienta("La dirección debe empezar por https://")
    try:
        datos = analizar_web.traer_pagina(url)
    except analizar_web.ErrorAnalisis as e:
        raise ErrorHerramienta(str(e)) from None
    r = analizar_web.analizar(datos["html"], datos["css"])
    return analizar_web.informe(r), {"analisis": r}


NODE_TOKENS = r"""
const T = require(process.argv[1]);
let d = ""; process.stdin.on("data", c => d += c).on("end", () => {
  const { propuesta: p, formato } = JSON.parse(d);
  let t;
  if (p.formato === T.FORMATO) { const e = T.validar(p); if (e.length) throw new Error(e.join(" · ")); t = p.tokens; }
  else t = T.construir({ fondo: p.fondo, texto: p.texto, acento: p.acento, superficie: p.superficie, display: p.display, body: p.body,
    peso: p.peso, radio: p.radio_px != null ? p.radio_px + "px" : undefined, sombra: p.sombra, easing: p.easing, duraciones: p.duracion_ms });
  const out = formato === "css" ? T.aCSS(t) : formato === "tailwind" ? T.aTailwind4(t) : formato === "figma" ? JSON.stringify(T.aFigma(t), null, 2)
    : formato === "propuesta" ? JSON.stringify(T.propuesta(t, { voz: p.voz, nombre: p.nombre, concepto: p.concepto, conceptos: p.conceptos }), null, 2)
    : JSON.stringify(t, null, 2);
  process.stdout.write(out);
});
"""


def h_exportar(a):
    p, formato = a.get("propuesta"), a.get("formato") or "css"
    if not isinstance(p, dict):
        raise ErrorHerramienta("«propuesta» debe ser un objeto")
    if formato not in ("dtcg", "css", "tailwind", "figma", "propuesta"):
        raise ErrorHerramienta("Formato no válido")
    node = shutil.which("node")
    if not node:
        raise ErrorHerramienta("Hace falta Node.js para exportar tokens (usa el mismo generador que el laboratorio)")
    r = subprocess.run([node, "-e", NODE_TOKENS, str(RAIZ / "laboratorio" / "tokens.js")],
                       input=json.dumps({"propuesta": p, "formato": formato}), capture_output=True, text=True, timeout=20)
    if r.returncode != 0:
        linea = next((l for l in r.stderr.splitlines() if l.startswith("Error")), r.stderr.strip()[-300:])
        raise ErrorHerramienta(f"No se pudo exportar: {linea}")
    return r.stdout, None


def h_aplicar(a):
    nombre = pathlib.PurePosixPath(str(a.get("archivo") or "estilos.css")).name[:120] or "estilos.css"
    try:
        r = aplicar_tokens.aplicar(a.get("propuesta"), a.get("contenido"), nombre)
    except aplicar_tokens.ErrorTokens as e:
        raise ErrorHerramienta(str(e)) from None
    texto = aplicar_tokens.resumen(r, nombre) + ("\n\n" + r["diff"] if r["diff"] else "")
    return texto, {k: r[k] for k in ("tipo", "cambios", "añadidos", "diff", "contenido")}


def h_leer(a):
    nombre = pathlib.PurePosixPath(str(a.get("archivo") or "estilos.css")).name[:120] or "estilos.css"
    try:
        r = aplicar_tokens.leer(a.get("contenido"), nombre)
    except aplicar_tokens.ErrorTokens as e:
        raise ErrorHerramienta(str(e)) from None
    r["metricas"] = aplicar_tokens.medir(r["compacta"])
    return aplicar_tokens.informe_lectura(r, nombre), r


VISIONES = {"protanopia": "sin rojo", "deuteranopia": "sin verde", "tritanopia": "sin azul", "acromatopsia": "sin color"}


def h_revisar(a):
    p = a.get("propuesta")
    if not isinstance(p, dict):
        raise ErrorHerramienta("«propuesta» debe ser un objeto")
    if p.get("formato") == "consejo-de-diseno/propuesta@1":
        p = metricas.compacta(p)
    if not all(isinstance(p.get(k), str) and metricas.HEX.match(p[k]) for k in ("fondo", "texto", "acento")):
        raise ErrorHerramienta("Hacen falta «fondo», «texto» y «acento» en #rrggbb")
    d, cor = metricas.daltonismo(p), metricas.corregir_daltonismo(p)
    lineas = [f"· {VISIONES[k]} ({k}): texto {v['contraste_texto']}:1 · acento {v['contraste_acento']}:1 · distinción {v['distincion']} ΔE"
              + (" ✓" if v["ok"] else " → pide ajuste") for k, v in d.items()]
    if cor is None:
        lineas.append("Funciona con las cuatro visiones: no hay nada que ajustar.")
    elif cor["cambios"]:
        lineas.append("Corrección: " + " · ".join(f"{k} {p[k]} → {v}" for k, v in cor["cambios"].items())
                      + (" (medida de nuevo: funciona con las cuatro)" if cor["distinguible"] else " (mejora, pero aún pide otro paso)"))
    return "\n".join(lineas), {"daltonismo": d, "correccion": cor, "umbral_distincion": metricas.DISTINCION_MIN}


MANEJADORES = {"buscar": h_buscar, "ficha": h_ficha, "analizar_web": h_analizar, "exportar_tokens": h_exportar,
               "aplicar_tokens": h_aplicar, "leer_tokens": h_leer, "revisar_accesibilidad": h_revisar}


# ---------- Prompts: el consejo y cada una de sus voces ----------
def _frontmatter(texto):
    m = re.match(r"---\n(.*?)\n---\n?(.*)", texto, re.S)
    if not m:
        return {}, texto
    meta = {}
    for linea in m.group(1).splitlines():
        if ":" in linea:
            k, v = linea.split(":", 1)
            meta[k.strip()] = v.strip().strip('"')
    return meta, m.group(2)


def voces():
    out = {}
    for f in sorted((RAIZ / "agents").glob("*.md")):
        meta, cuerpo = _frontmatter(f.read_text(encoding="utf-8"))
        out[f.stem] = {"descripcion": meta.get("description", ""), "cuerpo": cuerpo}
    return out


ARG_BRIEF = {"name": "brief", "description": "qué quieres diseñar: producto, público, sensación, restricciones", "required": True}


def prompts():
    lista = [{"name": "consejo", "title": "Consejo de Diseño completo",
              "description": "Convoca 3–5 voces opuestas, debaten «Sí, y…» y el director creativo sintetiza, con tokens propuesta@1.",
              "arguments": [ARG_BRIEF]}]
    for nombre, v in voces().items():
        lista.append({"name": nombre, "title": nombre.replace("-", " ").capitalize(), "description": v["descripcion"][:400],
                      "arguments": [ARG_BRIEF]})
    return lista


def prompt(nombre, args):
    brief = str((args or {}).get("brief", "")).strip()[:4000]
    if not brief:
        raise ValueError("Falta el argumento «brief»")
    reglas = (RAIZ / "docs" / "reglas-del-consejo.md").read_text(encoding="utf-8")
    formato = (RAIZ / "docs" / "formato-propuesta.md").read_text(encoding="utf-8")
    if nombre == "consejo":
        _, skill = _frontmatter((RAIZ / "skills" / "consejo-de-diseno" / "SKILL.md").read_text(encoding="utf-8"))
        texto = (f"{skill}\n\n---\n\n# Reglas del consejo\n\n{reglas}\n\n# Formato de propuesta\n\n{formato}\n\n---\n\n"
                 f"Las voces están disponibles como prompts de este servidor y la base, con las herramientas «buscar» y «ficha».\n\n"
                 f"## Brief\n\n{brief}")
        return {"description": "Consejo de Diseño completo", "messages": [{"role": "user", "content": {"type": "text", "text": texto}}]}
    v = voces().get(nombre)
    if not v:
        raise KeyError(nombre)
    texto = (f"Adopta esta voz del Consejo de Diseño y propón un diseño para el brief.\n\n{v['cuerpo']}\n\n---\n\n"
             f"# Formato de propuesta\n\n{formato}\n\nFundamenta con ids reales (herramientas «buscar» y «ficha»).\n\n## Brief\n\n{brief}")
    return {"description": v["descripcion"][:400], "messages": [{"role": "user", "content": {"type": "text", "text": texto}}]}


# ---------- Resources: cada ficha de la base y los documentos del contrato ----------
DOCS = {"reglas-del-consejo": ("docs/reglas-del-consejo.md", "text/markdown"),
        "formato-propuesta": ("docs/formato-propuesta.md", "text/markdown"),
        "propuesta-schema": ("docs/propuesta.schema.json", "application/json"),
        "esquema-conocimiento": ("conocimiento/ESQUEMA.md", "text/markdown")}
POR_PAGINA = 100


def recursos(cursor=None):
    todos = [{"uri": f"consejo://doc/{k}", "name": k, "title": k.replace("-", " ").capitalize(), "mimeType": m}
             for k, (_, m) in DOCS.items()]
    todos += [{"uri": f"consejo://ficha/{e['id']}", "name": e["id"], "title": e.get("nombre", e["id"]),
               "description": f"[{e.get('categoria', '')}] {e.get('resumen', '')}"[:300], "mimeType": "application/json"}
              for e in indice().entradas]
    try:
        desde = max(0, int(cursor or 0))
    except ValueError:
        desde = 0
    pagina = {"resources": todos[desde:desde + POR_PAGINA]}
    if desde + POR_PAGINA < len(todos):
        pagina["nextCursor"] = str(desde + POR_PAGINA)
    return pagina


def recurso(uri):
    uri = str(uri or "")
    if uri.startswith("consejo://doc/") and uri[14:] in DOCS:
        ruta, mime = DOCS[uri[14:]]
        return {"contents": [{"uri": uri, "mimeType": mime, "text": (RAIZ / ruta).read_text(encoding="utf-8")}]}
    if uri.startswith("consejo://ficha/"):
        for e in indice().entradas:
            if e["id"] == uri[16:]:
                return {"contents": [{"uri": uri, "mimeType": "application/json", "text": json.dumps(e, ensure_ascii=False, indent=2)}]}
    return None


PLANTILLAS = [{"uriTemplate": "consejo://ficha/{id}", "name": "ficha", "title": "Ficha de la base",
               "description": "Una entrada de la base por su id (p. ej. mov-scroll-parallax)", "mimeType": "application/json"}]


def responder(msg):
    """Atiende un mensaje JSON-RPC. Devuelve la respuesta (o None para notificaciones)."""
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0":
        return {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "Petición no válida"}}
    metodo, ident, params = msg.get("method"), msg.get("id"), msg.get("params") or {}
    if ident is None:  # notificación (notifications/initialized, cancelled…)
        return None

    def ok(resultado):
        return {"jsonrpc": "2.0", "id": ident, "result": resultado}

    if metodo == "initialize":
        pedido = params.get("protocolVersion")
        return ok({"protocolVersion": pedido if pedido in PROTOCOLOS else PROTOCOLOS[0],
                   "capabilities": {"tools": {"listChanged": False}, "prompts": {"listChanged": False},
                                    "resources": {"listChanged": False, "subscribe": False}},
                   "serverInfo": {"name": "consejo-de-diseno", "title": "Consejo de Diseño", "version": VERSION},
                   "instructions": ("Atlas de diseño en español con nombres en inglés. Usa «buscar» y luego «ficha» para "
                                    "fundamentar propuestas con ids reales; «analizar_web» para partir de una web existente; "
                                    "«exportar_tokens» para entregar tokens con contraste AA y «aplicar_tokens» para llevarlos "
                                    "al tema real del proyecto. Las voces del consejo están como prompts y cada ficha como resource.")})
    if metodo == "ping":
        return ok({})
    if metodo == "tools/list":
        return ok({"tools": HERRAMIENTAS})
    if metodo == "prompts/list":
        return ok({"prompts": prompts()})
    if metodo == "prompts/get":
        try:
            return ok(prompt(params.get("name"), params.get("arguments")))
        except KeyError:
            return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32602, "message": f"Prompt desconocido: {params.get('name')}"}}
        except ValueError as e:
            return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32602, "message": str(e)}}
    if metodo == "resources/list":
        return ok(recursos(params.get("cursor")))
    if metodo == "resources/templates/list":
        return ok({"resourceTemplates": PLANTILLAS})
    if metodo == "resources/read":
        r = recurso(params.get("uri"))
        if r is None:
            return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32002, "message": f"Recurso no encontrado: {params.get('uri')}"}}
        return ok(r)
    if metodo == "tools/call":
        nombre, args = params.get("name"), params.get("arguments") or {}
        if nombre not in MANEJADORES:
            return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32602, "message": f"Herramienta desconocida: {nombre}"}}
        try:
            texto, estructurado = MANEJADORES[nombre](args)
            res = {"content": [{"type": "text", "text": texto}], "isError": False}
            if isinstance(estructurado, dict):
                res["structuredContent"] = estructurado
            return ok(res)
        except ErrorHerramienta as e:
            return ok({"content": [{"type": "text", "text": str(e)}], "isError": True})
        except Exception as e:  # nunca tumbar el servidor por una llamada
            return ok({"content": [{"type": "text", "text": f"Error inesperado: {e.__class__.__name__}"}], "isError": True})
    return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32601, "message": f"Método no soportado: {metodo}"}}


def main():
    for linea in sys.stdin:
        linea = linea.strip()
        if not linea:
            continue
        try:
            msg = json.loads(linea)
        except json.JSONDecodeError:
            r = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "JSON no válido"}}
        else:
            r = [x for x in map(responder, msg) if x] if isinstance(msg, list) else responder(msg)
        if r:
            sys.stdout.write(json.dumps(r, ensure_ascii=False) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
