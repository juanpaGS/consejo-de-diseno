#!/usr/bin/env python3
"""Servidor MCP del Consejo de Diseño (stdio, JSON-RPC 2.0, sin dependencias).

Da a cualquier agente compatible con MCP (Claude Code, Claude Desktop, Cursor, Codex…) cuatro herramientas:
  buscar           búsqueda híbrida en las 553 entradas de la base de conocimiento
  ficha            la entrada completa de un id (implementación, parámetros, referentes…)
  analizar_web     ADN visual de una web pública (colores, tipografías, radios, movimiento, estructura)
  exportar_tokens  tokens DTCG, CSS, Tailwind v4 o Figma Variables desde una propuesta (usa Node y tokens.js)

Configuración (Claude Code lo hace solo con el plugin, vía .mcp.json):
  {"mcpServers": {"consejo-de-diseno": {"command": "python3", "args": ["/ruta/al/repo/herramientas/mcp_servidor.py"]}}}
"""
import json
import pathlib
import shutil
import subprocess
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
import busqueda  # noqa: E402
import analizar_web  # noqa: E402

VERSION = "1.0.0"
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


MANEJADORES = {"buscar": h_buscar, "ficha": h_ficha, "analizar_web": h_analizar, "exportar_tokens": h_exportar}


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
                   "capabilities": {"tools": {"listChanged": False}},
                   "serverInfo": {"name": "consejo-de-diseno", "title": "Consejo de Diseño", "version": VERSION},
                   "instructions": ("Atlas de diseño en español con nombres en inglés. Usa «buscar» y luego «ficha» para "
                                    "fundamentar propuestas con ids reales; «analizar_web» para partir de una web existente; "
                                    "«exportar_tokens» para entregar tokens con contraste AA.")})
    if metodo == "ping":
        return ok({})
    if metodo == "tools/list":
        return ok({"tools": HERRAMIENTAS})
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
