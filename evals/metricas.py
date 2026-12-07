"""Métricas deterministas del consejo (sin dependencias).

Miden lo que se puede medir sin opinar: si las propuestas son válidas, si se leen (WCAG),
si se parecen entre sí (divergencia en OKLab) y si caen en los tópicos de siempre (genericidad).
La gemela en JavaScript es `laboratorio/metricas.js`; los tests comprueban que dan lo mismo.

Una «propuesta compacta» es un dict con: brief, voz, nombre, concepto, fondo, texto, acento,
superficie, display, body, peso, radio_px, sombra, easing, duracion_ms, conceptos.
"""
import itertools
import math
import re

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
PREFIJOS = re.compile(r"^(est|mov|tra|int|efe|tip|col|lay|pro|sit|fue|glo)-[a-z0-9-]+$")
FUENTES_GENERICAS = {"inter", "roboto", "arial", "helvetica", "helvetica neue", "system-ui",
                     "-apple-system", "sans-serif", "open sans", "segoe ui", "poppins"}
EASINGS_POR_DEFECTO = {"", "ease", "ease-in", "ease-out", "ease-in-out", "linear",
                       "cubic-bezier(0.4,0,0.2,1)", "cubic-bezier(.4,0,.2,1)"}
BANDERAS = ("fuente_generica", "acento_violeta", "fondo_blanco", "radio_tipico", "easing_por_defecto")


def _rgb(h):
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def _lin(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def contraste(a, b):
    def lum(h):
        r, g, bl = (_lin(v) for v in _rgb(h))
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


def oklab(h):
    r, g, b = (_lin(v) for v in _rgb(h))
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)


def oklch(h):
    L, a, b = oklab(h)
    return L, math.hypot(a, b), math.degrees(math.atan2(b, a)) % 360


def delta_e(a, b):
    """Distancia OKLab ×100 (≈ 2 es apenas perceptible; > 20 es claramente otro color)."""
    return 100 * math.dist(oklab(a), oklab(b))


def _familia(f):
    return str(f or "").split(",")[0].strip().strip("'\"").lower()


def _r(x):
    return None if x is None else round(x, 3)


def banderas(p):
    """Tópicos de la interfaz «por defecto»: cada uno vale 1."""
    L, C, H = oklch(p["acento"])
    Lf, Cf, _ = oklch(p["fondo"])
    radio = p.get("radio_px")
    easing = re.sub(r"\s+", "", str(p.get("easing") or "")).lower()
    return {
        "fuente_generica": _familia(p.get("display")) in FUENTES_GENERICAS,
        "acento_violeta": 255 <= H <= 300 and C > 0.12,
        "fondo_blanco": Lf > 0.99 and Cf < 0.01,
        "radio_tipico": isinstance(radio, (int, float)) and 8 <= radio <= 16,
        "easing_por_defecto": easing in EASINGS_POR_DEFECTO,
    }


def de_propuesta(p, ids_validos=None):
    """Métricas de una propuesta suelta."""
    colores_ok = all(isinstance(p.get(k), str) and HEX.match(p[k]) for k in ("fondo", "texto", "acento"))
    if not colores_ok:
        return {"valida": False, "motivo": "colores que no son #rrggbb"}
    ids = p.get("conceptos") or []
    buenos = [i for i in ids if isinstance(i, str) and PREFIJOS.match(i) and (ids_validos is None or i in ids_validos)]
    b = banderas(p)
    ct = contraste(p["texto"], p["fondo"])
    ca = contraste(p["acento"], p["fondo"])
    return {
        "valida": True,
        "contraste_texto": _r(ct),
        "aa_texto": ct >= 4.5,
        "contraste_acento": _r(ca),
        "acento_visible": ca >= 3,
        "ids": len(ids),
        "ids_validos": len(buenos),
        "banderas": [k for k in BANDERAS if b[k]],
        "genericidad": _r(sum(b.values()) / len(BANDERAS)),
    }


def de_grupo(props):
    """Métricas de las propuestas de un mismo brief: ¿de verdad son distintas?"""
    validas = [p for p in props if all(isinstance(p.get(k), str) and HEX.match(p[k]) for k in ("fondo", "texto", "acento"))]
    pares = list(itertools.combinations(validas, 2))
    div = (sum(sum(delta_e(a[k], b[k]) for k in ("fondo", "texto", "acento")) / 3 for a, b in pares) / len(pares)) if pares else None
    familias = {_familia(p.get("display")) for p in validas}
    return {
        "n": len(props),
        "divergencia": _r(div),
        "diversidad_tipografica": _r(len(familias) / len(validas)) if validas else None,
    }


def resumen(propuestas, ids_validos=None):
    """Agrega una ejecución entera (todas las propuestas de todos los briefs)."""
    por_brief = {}
    for p in propuestas:
        por_brief.setdefault(p.get("brief", "?"), []).append(p)
    sueltas = [de_propuesta(p, ids_validos) for p in propuestas]
    ok = [m for m in sueltas if m["valida"]]
    grupos = {b: de_grupo(ps) for b, ps in sorted(por_brief.items())}
    divs = [g["divergencia"] for g in grupos.values() if g["divergencia"] is not None]
    tips = [g["diversidad_tipografica"] for g in grupos.values() if g["diversidad_tipografica"] is not None]
    total_ids = sum(m["ids"] for m in ok)
    media = lambda xs: _r(sum(xs) / len(xs)) if xs else None
    frecuencia = {k: sum(k in m["banderas"] for m in ok) for k in BANDERAS}
    return {
        "propuestas": len(propuestas),
        "briefs": len(grupos),
        "validas": _r(len(ok) / len(propuestas)) if propuestas else None,
        "aa_texto": _r(sum(m["aa_texto"] for m in ok) / len(ok)) if ok else None,
        "acento_visible": _r(sum(m["acento_visible"] for m in ok) / len(ok)) if ok else None,
        "ids_validos": _r(sum(m["ids_validos"] for m in ok) / total_ids) if total_ids else None,
        "divergencia": media(divs),
        "diversidad_tipografica": media(tips),
        "genericidad": media([m["genericidad"] for m in ok]),
        "banderas": frecuencia,
        "por_brief": grupos,
    }
