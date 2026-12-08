"""Consejo en vivo: tres voces proponen para tu brief (y, si quieres, a partir de una captura).

Dos proveedores, elegidos desde el laboratorio:
  · Ollama, en tu ordenador (http://localhost:11434). Nada sale de tu equipo.
  · Claude, con tu clave. El servidor local la guarda solo en memoria mientras está abierto:
    nunca en disco ni en el navegador (ni localStorage, ni cookies).

Las propuestas vuelven en el formato compacto de evals/metricas.py. Los ids de concepto no se dejan
al azar del modelo: se buscan en la base con la búsqueda híbrida, así que siempre existen.
"""
import base64
import json
import os
import pathlib
import re
import sys
import urllib.error
import urllib.request

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
sys.path.insert(0, str(RAIZ / "evals"))
import busqueda  # noqa: E402

OLLAMA = os.environ.get("OLLAMA_HOST", "http://localhost:11434").rstrip("/")
HEX = re.compile(r"^#[0-9a-f]{6}$")
MAX_IMAGEN = 6_000_000  # bytes de la captura ya decodificada
TIPOS_IMAGEN = {"image/png", "image/jpeg", "image/webp", "image/gif"}


class ErrorConsejo(Exception):
    pass


COLOR = {"type": "string", "pattern": "^#[0-9a-fA-F]{6}$"}
PROPUESTA = {
    "type": "object", "additionalProperties": False,
    "required": ["voz", "nombre", "concepto", "fondo", "texto", "acento", "superficie", "display", "body",
                 "peso", "radio_px", "sombra", "easing", "duracion_ms", "por_que"],
    "properties": {
        "voz": {"type": "string"}, "nombre": {"type": "string"}, "concepto": {"type": "string"},
        "fondo": COLOR, "texto": COLOR, "acento": COLOR, "superficie": COLOR,
        "display": {"type": "string"}, "body": {"type": "string"}, "peso": {"type": "integer"},
        "radio_px": {"type": "number"}, "sombra": {"type": "string"}, "easing": {"type": "string"},
        "duracion_ms": {"type": "array", "items": {"type": "integer"}},
        "por_que": {"type": "string"},
    },
}
LECTURA = {
    "type": "object", "additionalProperties": False,
    "required": ["fondo", "texto", "acento", "tipografia", "lo_que_funciona", "a_potenciar"],
    "properties": {"fondo": COLOR, "texto": COLOR, "acento": COLOR, "tipografia": {"type": "string"},
                   "lo_que_funciona": {"type": "string"}, "a_potenciar": {"type": "array", "items": {"type": "string"}}},
}


def esquema(con_imagen):
    props = {"propuestas": {"type": "array", "items": PROPUESTA}}
    req = ["propuestas"]
    if con_imagen:
        props = {"lectura": LECTURA, **props}
        req = ["lectura", "propuestas"]
    return {"type": "object", "additionalProperties": False, "required": req, "properties": props}


def sistema():
    voces = json.loads((RAIZ / "herramientas" / "agentes.json").read_text(encoding="utf-8"))["artistas"]
    lineas = []
    for v in voces:
        r = v.get("reglas", {})
        lineas.append(f"- {v['id']}: {v['manifiesto']} Evita: {'; '.join(r.get('evita', [])[:3])}. "
                      f"Exige: {'; '.join(r.get('exige', [])[:3])}. Easing {r.get('easing')}, {r.get('duracion_ms')} ms, "
                      f"radio máximo {r.get('radio_max_px')} px. Firma: {r.get('firma')}.")
    return ("Eres el Consejo de Diseño: voces artísticas que proponen direcciones de autor, nunca la plantilla de siempre "
            "(centrado, Inter, degradado violeta, tres tarjetas). Tono siempre positivo: cada propuesta explica por qué "
            "funciona; no hay contras ni rechazos.\n\nVoces y sus reglas duras:\n" + "\n".join(lineas) +
            "\n\nPara el brief: elige 3 voces con miradas opuestas (la tercera, inesperada) y que cada una proponga "
            "una dirección con su firma, respetando sus reglas. El texto debe llegar a 4.5:1 de contraste sobre el fondo. "
            "En «voz» va el id exacto de la voz. Colores en hex #rrggbb. «display» y «body» son familias de Google Fonts. "
            "«duracion_ms» es [mínimo, máximo]. «por_que», una frase sobre por qué encaja con el brief. "
            "Contenido original, sin marcas reales. Responde en español.")


def pedido(brief, con_imagen):
    base = f"Brief: {brief.strip() or 'Rediseña esta interfaz.'}\n\nPropón 3 direcciones."
    if con_imagen:
        base += (" Antes, lee la captura adjunta en «lectura»: sus colores dominantes (fondo, texto, acento), su tipografía, "
                 "lo que ya funciona y qué potenciar. Las tres direcciones parten de esa lectura.")
    return base


def leer_imagen(data_url):
    """data:image/png;base64,… → (tipo, base64). Comprueba tipo y tamaño."""
    m = re.match(r"^data:(image/[a-z+]+);base64,([A-Za-z0-9+/=]+)$", data_url or "")
    if not m or m.group(1) not in TIPOS_IMAGEN:
        raise ErrorConsejo("La captura debe ser una imagen PNG, JPEG, WebP o GIF")
    if len(m.group(2)) * 3 // 4 > MAX_IMAGEN:
        raise ErrorConsejo("La captura es demasiado grande (máximo 6 MB)")
    base64.b64decode(m.group(2), validate=True)
    return m.group(1), m.group(2)


def elegir_voces(brief):
    """Tres voces para el brief sin preguntar al modelo: las dos más afines según la base y una inesperada."""
    global _indice
    _indice = _indice or busqueda.Indice()
    puntos = {v: 0.0 for v in voces()} 
    for i, e in enumerate(_indice.buscar(brief or "diseño", 25)):
        for v in e.get("agentes_afines", []):
            if v in puntos:
                puntos[v] += 1 / (i + 3)
    orden = sorted((v for v in puntos if v in ARTISTAS()), key=lambda v: (-puntos[v], v))
    return orden[:2] + [orden[-1]]


def ARTISTAS():
    return {v["id"] for v in json.loads((RAIZ / "herramientas" / "agentes.json").read_text(encoding="utf-8"))["artistas"]}


def pedido_voz(brief, voz, previas, con_imagen):
    base = pedido(brief, con_imagen).replace("Propón 3 direcciones.", f"Propón 1 dirección, solo con la voz «{voz}» y su firma.")
    if previas:
        base += ("\nLas otras voces ya propusieron: " + "; ".join(
            f"{p['voz']} → fondo {p['fondo']}, acento {p['acento']}, tipografía {p['display']}" for p in previas) +
                 ". La tuya tiene que ser claramente distinta: otra paleta (otro fondo y otro acento) y otra tipografía.")
    return base


# ---------- Ollama ----------
def _ollama(ruta, cuerpo=None, timeout=10):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(OLLAMA + ruta, data=datos, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def modelos_ollama():
    """[{nombre, vision}] o None si Ollama no está en marcha."""
    try:
        tags = _ollama("/api/tags", timeout=2)["models"]
    except (OSError, ValueError, KeyError):
        return None
    out = []
    for m in tags:
        nombre = m["name"]
        try:
            caps = _ollama("/api/show", {"model": nombre}, timeout=5).get("capabilities", [])
        except (OSError, ValueError):
            caps = []
        if "embedding" in caps and "completion" not in caps:
            continue
        out.append({"nombre": nombre, "vision": "vision" in caps})
    return out


def pedir_ollama(modelo, brief, imagen=None, texto=None):
    con_imagen = imagen is not None
    msg = {"role": "user", "content": texto or pedido(brief, con_imagen)}
    if con_imagen:
        msg["images"] = [imagen[1]]
    cuerpo = {"model": modelo, "stream": False, "think": False, "format": esquema(con_imagen),
              "options": {"num_ctx": 12288, "temperature": 0.8},
              "messages": [{"role": "system", "content": sistema()}, msg]}
    try:
        r = _ollama("/api/chat", cuerpo, timeout=600)
    except urllib.error.HTTPError as e:
        raise ErrorConsejo(f"Ollama respondió {e.code}: {e.read()[:200].decode(errors='ignore')}") from None
    except OSError:
        raise ErrorConsejo("No hay conexión con Ollama (¿está abierto? ollama serve)") from None
    try:
        return json.loads(r["message"]["content"]), modelo
    except (KeyError, ValueError):
        raise ErrorConsejo("El modelo local no devolvió JSON válido; prueba otra vez u otro modelo") from None


# ---------- Claude ----------
def pedir_claude(clave, brief, imagen=None, modelo=None, texto=None):
    try:
        import llm
        import anthropic  # noqa: F401
    except ImportError:
        raise ErrorConsejo("Para usar Claude instala el SDK en el servidor local: pip install anthropic") from None
    contenido = texto or pedido(brief, imagen is not None)
    if imagen:
        contenido = [{"type": "image", "source": {"type": "base64", "media_type": imagen[0], "data": imagen[1]}},
                     {"type": "text", "text": contenido}]
    try:
        return llm.pedir_json(sistema(), contenido, esquema(imagen is not None), modelo=modelo or llm.MODELO,
                              esfuerzo="medium", cli=llm.cliente(clave))
    except SystemExit as e:  # llm.py termina con mensajes pensados para la terminal
        raise ErrorConsejo(str(e)) from None


# ---------- Limpieza y fundamento ----------
_indice = None


def _ids(p):
    """Un estilo, una tipografía, un color y un movimiento de la base que encajan con la propuesta."""
    global _indice
    _indice = _indice or busqueda.Indice()
    consulta = " ".join([p["nombre"], p["concepto"], p["display"], p["voz"].replace("-", " ")])
    ids = []
    for cat in ("estilo", "tipografia", "color", "movimiento"):
        r = _indice.buscar(consulta, 1, categoria=cat, agente=p["voz"]) or _indice.buscar(consulta, 1, categoria=cat)
        if r:
            ids.append(r[0]["id"])
    return ids


def limpiar(datos, voces_validas):
    out = []
    for p in (datos.get("propuestas") or [])[:3]:
        try:
            q = {k: p[k] for k in PROPUESTA["required"]}
        except (KeyError, TypeError):
            continue
        for k in ("fondo", "texto", "acento", "superficie"):
            q[k] = str(q[k]).lower()
        if not all(HEX.match(q[k]) for k in ("fondo", "texto", "acento", "superficie")):
            continue
        if q["voz"] not in voces_validas:
            q["voz"] = "hibrido"
        d = q["duracion_ms"] if isinstance(q["duracion_ms"], list) else []
        q["duracion_ms"] = [int(d[0]) if d else 200, int(d[-1]) if d else 600]
        q["conceptos"] = _ids(q)
        out.append(q)
    if not out:
        raise ErrorConsejo("El modelo no devolvió propuestas utilizables; prueba otra vez")
    lectura = datos.get("lectura")
    if isinstance(lectura, dict) and not all(HEX.match(str(lectura.get(k, "")).lower()) for k in ("fondo", "texto", "acento")):
        lectura = None
    return {"propuestas": out, "lectura": lectura}


def voces():
    return {p.stem for p in (RAIZ / "agents").glob("*.md")}


def proponer(proveedor, brief, imagen_url=None, modelo=None, clave=None, por_voces=False):
    """Tres propuestas. Con `por_voces`, una llamada por voz y cada una ve lo que propusieron las anteriores:
    más lento, pero los modelos pequeños dejan de repetir la misma paleta tres veces."""
    if len(brief or "") > 4000:
        raise ErrorConsejo("El brief es demasiado largo (máximo 4000 caracteres)")
    imagen = leer_imagen(imagen_url) if imagen_url else None
    if proveedor == "ollama":
        if not modelo or not re.match(r"^[\w.:/-]{1,80}$", modelo):
            raise ErrorConsejo("Elige un modelo de Ollama")
        llamar = lambda texto=None: pedir_ollama(modelo, brief, imagen, texto)  # noqa: E731
    elif proveedor == "claude":
        if not clave and not os.environ.get("ANTHROPIC_API_KEY"):
            raise ErrorConsejo("Falta tu clave de Claude (o arranca el servidor con ANTHROPIC_API_KEY)")
        if modelo and not re.match(r"^[\w.:-]{1,80}$", modelo):
            raise ErrorConsejo("Ese nombre de modelo de Claude no es válido")
        llamar = lambda texto=None: pedir_claude(clave, brief, imagen, modelo=modelo, texto=texto)  # noqa: E731
    else:
        raise ErrorConsejo("Proveedor desconocido")
    if not por_voces:
        datos, servido = llamar()
    else:
        datos, previas = {"propuestas": []}, []
        for voz in elegir_voces(brief):
            parcial, servido = llamar(pedido_voz(brief, voz, previas, imagen is not None))
            p = next(iter(parcial.get("propuestas") or []), None)
            if p:
                p["voz"] = voz
                previas.append(p)
                datos["propuestas"].append(p)
            if parcial.get("lectura") and "lectura" not in datos:
                datos["lectura"] = parcial["lectura"]
    res = limpiar(datos, voces())
    res["modelo"] = servido
    return res
