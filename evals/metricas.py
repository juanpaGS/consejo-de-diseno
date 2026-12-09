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
        "distinguible": all(v["ok"] for v in daltonismo(p).values()),
    }


# ---------- Daltonismo: lo mismo que el filtro «Ver como» del laboratorio (mismas matrices, en sRGB) ----------
SIMULACIONES = {
    "protanopia": ((0.567, 0.433, 0), (0.558, 0.442, 0), (0, 0.242, 0.758)),
    "deuteranopia": ((0.625, 0.375, 0), (0.7, 0.3, 0), (0, 0.3, 0.7)),
    "tritanopia": ((0.95, 0.05, 0), (0, 0.433, 0.567), (0, 0.475, 0.525)),
    "acromatopsia": ((0.2126, 0.7152, 0.0722),) * 3,
}
DISTINCION_MIN = 12  # ΔE OKLab ×100 entre el acento y el texto: por debajo, un enlace se confunde con el texto


def _hex(r, g, b):
    return "#" + "".join(f"{max(0, min(255, _redondeo(v * 255))):02x}" for v in (r, g, b))


def simular(h, tipo):
    """El color tal como lo ve alguien con esa visión (o sin color, en «acromatopsia»)."""
    c = _rgb(h)
    return _hex(*(sum(f[i] * c[i] for i in range(3)) for f in SIMULACIONES[tipo]))


def desde_oklch(L, C, H):
    """OKLCH → #rrggbb. Si el color no cabe en sRGB, baja el croma (mismo tono y claridad)."""
    def a_rgb(c):
        a, b = c * math.cos(math.radians(H)), c * math.sin(math.radians(H))
        l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
        m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
        s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
        return (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
    dentro = lambda v: all(-1e-4 <= x <= 1 + 1e-4 for x in v)  # noqa: E731
    v = a_rgb(C)
    if not dentro(v):
        bajo, alto = 0.0, C
        for _ in range(24):
            medio = (bajo + alto) / 2
            bajo, alto = (medio, alto) if dentro(a_rgb(medio)) else (bajo, medio)
        v = a_rgb(bajo)
    gam = lambda x: 12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055  # noqa: E731
    return _hex(*(gam(max(0.0, min(1.0, x))) for x in v))


def daltonismo(p):
    """Cómo aguanta la paleta cada visión: contraste del texto, del acento y si el acento se distingue del texto."""
    out = {}
    for tipo in SIMULACIONES:
        f, t, a = (simular(p[k], tipo) for k in ("fondo", "texto", "acento"))
        ct, ca, d = contraste(t, f), contraste(a, f), delta_e(a, t)
        out[tipo] = {"contraste_texto": _r(ct), "contraste_acento": _r(ca), "distincion": _r(d),
                     "ok": ct >= 4.5 and ca >= 3 and d >= DISTINCION_MIN}
    return out


def _mover(p, clave, valida):
    """El color más parecido al de `clave` (mismo tono y croma, otra claridad) que cumple `valida`."""
    L, C, H = oklch(p[clave])
    for paso in range(1, 81):
        for signo in (1, -1):
            L2 = L + signo * paso * 0.01
            if 0 <= L2 <= 1:
                c = desde_oklch(L2, C, H)
                if valida({**p, clave: c}):
                    return c
    return None


def corregir_daltonismo(p):
    """Corrección mínima para que la paleta funcione con las cuatro visiones, o None si ya funciona.

    Mueve solo la claridad del acento (y, si hiciera falta, la del texto): el tono y la personalidad se quedan.
    Devuelve {cambios, antes, despues, distinguible}: lo propuesto y lo que se vuelve a medir.
    """
    antes = daltonismo(p)
    if all(v["ok"] for v in antes.values()):
        return None
    q, cambios = dict(p), {}
    if any(v["contraste_texto"] < 4.5 for v in antes.values()):
        t = _mover(q, "texto", lambda x: all(contraste(simular(x["texto"], k), simular(x["fondo"], k)) >= 4.5 for k in SIMULACIONES))
        if t:
            q["texto"] = cambios["texto"] = t
    if not all(v["ok"] for v in daltonismo(q).values()):
        a = _mover(q, "acento", lambda x: all(v["ok"] for v in daltonismo(x).values()))
        if a:
            q["acento"] = cambios["acento"] = a
    despues = daltonismo(q)
    return {"cambios": cambios, "antes": antes, "despues": despues, "distinguible": all(v["ok"] for v in despues.values())}


DIMENSIONES = ("color", "tipografia", "radio", "movimiento")
PESOS = {"legibilidad": 35, "originalidad": 25, "divergencia": 25, "rigor": 15}
METODO = "consejo-de-diseno/metricas@1"


def _num(x, d):
    return x if isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x) else d


def _curva(e):
    return re.sub(r"\s+", "", str(e or "")).lower() or "ease"


def _duraciones(p):
    d = p.get("duracion_ms") if isinstance(p.get("duracion_ms"), list) else []
    return [_num(d[0] if len(d) > 0 else None, 200), _num(d[1] if len(d) > 1 else None, 600)]


def _redondeo(x):
    """Redondeo como Math.round de JavaScript (la mitad, hacia arriba)."""
    return math.floor(x + 0.5)


def dimensiones(a, b):
    """Lo distintas que son dos propuestas en cada dimensión, de 0 (iguales) a 1 (otro mundo)."""
    color = sum(delta_e(a[k], b[k]) for k in ("fondo", "texto", "acento")) / 3
    da, db = _duraciones(a), _duraciones(b)
    return {
        "color": min(1, color / 30),
        "tipografia": 0.7 * (_familia(a.get("display")) != _familia(b.get("display")))
        + 0.3 * min(1, abs(_num(a.get("peso"), 700) - _num(b.get("peso"), 700)) / 300),
        "radio": min(1, abs(_num(a.get("radio_px"), 0) - _num(b.get("radio_px"), 0)) / 16),
        "movimiento": 0.5 * (_curva(a.get("easing")) != _curva(b.get("easing")))
        + 0.5 * min(1, (abs(da[0] - db[0]) + abs(da[1] - db[1])) / 600),
    }


def de_grupo(props):
    """Métricas de las propuestas de un mismo brief: ¿de verdad son distintas?"""
    validas = [p for p in props if all(isinstance(p.get(k), str) and HEX.match(p[k]) for k in ("fondo", "texto", "acento"))]
    pares = list(itertools.combinations(validas, 2))
    div = (sum(sum(delta_e(a[k], b[k]) for k in ("fondo", "texto", "acento")) / 3 for a, b in pares) / len(pares)) if pares else None
    dims = [dimensiones(a, b) for a, b in pares]
    familias = {_familia(p.get("display")) for p in validas}
    return {
        "n": len(props),
        "divergencia": _r(div),
        "diversidad_tipografica": _r(len(familias) / len(validas)) if validas else None,
        "divergencia_dims": {k: _r(sum(d[k] for d in dims) / len(dims)) for k in DIMENSIONES} if dims else None,
        "divergencia_multi": _r(sum(sum(d[k] for k in DIMENSIONES) / len(DIMENSIONES) for d in dims) / len(dims)) if dims else None,
    }


def sello(r):
    """Sello de calidad 0–100 con su desglose. Lo que no se puede medir no cuenta.

    Legibilidad 35 · Originalidad 25 · Divergencia 25 (la del brief que menos diverge; 0,6 o más es la nota entera) · Rigor 15
    (válidas y con conceptos de la base).
    """
    def parte(v, maximo):
        return None if v is None else _redondeo(max(0, min(1, v)) * maximo * 10) / 10
    d = {
        "legibilidad": None if r.get("aa_texto") is None
        else parte((25 * r["aa_texto"] + 10 * (r.get("acento_visible") or 0)) / 35, PESOS["legibilidad"]),
        "originalidad": None if r.get("genericidad") is None else parte(1 - r["genericidad"], PESOS["originalidad"]),
        "divergencia": None if r.get("divergencia_minima") is None else parte(r["divergencia_minima"] / 0.6, PESOS["divergencia"]),
        "rigor": None if r.get("validas") is None
        else parte(r["validas"] * (r.get("ids_validos") or 0), PESOS["rigor"]),
    }
    cuentan = [k for k in d if d[k] is not None]
    maximo = sum(PESOS[k] for k in cuentan)
    return {"total": _redondeo(100 * sum(d[k] for k in cuentan) / maximo) if maximo else None, "desglose": d}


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
    multis = [g["divergencia_multi"] for g in grupos.values() if g["divergencia_multi"] is not None]
    out = {
        "propuestas": len(propuestas),
        "briefs": len(grupos),
        "validas": _r(len(ok) / len(propuestas)) if propuestas else None,
        "aa_texto": _r(sum(m["aa_texto"] for m in ok) / len(ok)) if ok else None,
        "acento_visible": _r(sum(m["acento_visible"] for m in ok) / len(ok)) if ok else None,
        "distinguible": _r(sum(m["distinguible"] for m in ok) / len(ok)) if ok else None,
        "ids_validos": _r(sum(m["ids_validos"] for m in ok) / total_ids) if total_ids else None,
        "divergencia": media(divs),
        "diversidad_tipografica": media(tips),
        "genericidad": media([m["genericidad"] for m in ok]),
        "divergencia_multi": media(multis),
        "divergencia_minima": min(multis) if multis else None,
        "banderas": frecuencia,
        "por_brief": grupos,
    }
    out["sello"] = sello(out)
    return out


def compacta(p, brief=""):
    """Pasa una propuesta completa (consejo-de-diseno/propuesta@1) al formato compacto que se mide."""
    t = p.get("tokens") or {}
    c = t.get("color") or {}
    v = lambda x: x.get("$value") if isinstance(x, dict) else None  # noqa: E731
    fuente = t.get("fuente") or {}
    mv = t.get("movimiento") or {}

    def fam(x):
        val = v(x)
        return (val[0] if val else "") if isinstance(val, list) else (val or "")

    def dim(d):
        return f"{_js(d['value'])}{d['unit']}" if d else "0"
    s = v((t.get("sombra") or {}).get("base"))
    e = v(mv.get("easing"))
    try:
        peso = float(v(fuente.get("peso-titular")))
        peso = int(peso) if peso.is_integer() else peso
    except (TypeError, ValueError):
        peso = 0
    radio = (v((t.get("radio") or {}).get("base")) or {}).get("value")
    return {
        "brief": brief, "voz": p.get("voz") or "laboratorio", "nombre": p.get("nombre") or "", "concepto": p.get("concepto") or "",
        "fondo": v(c.get("fondo")), "texto": v(c.get("texto")), "acento": v(c.get("acento")),
        "superficie": v(c.get("superficie")) or v(c.get("fondo")),
        "display": fam(fuente.get("display")), "body": fam(fuente.get("texto")),
        "peso": peso or 700, "radio_px": 0 if radio is None else radio,
        "sombra": f"{dim(s.get('offsetX'))} {dim(s.get('offsetY'))} {dim(s.get('blur'))} {dim(s.get('spread'))} {s.get('color')}" if s else "none",
        "easing": f"cubic-bezier({', '.join(_js(x) for x in e)})" if isinstance(e, list) else "ease",
        "duracion_ms": [(v(mv.get("corta")) or {}).get("value") or 200, (v(mv.get("larga")) or {}).get("value") or 600],
        "conceptos": p.get("conceptos") or [],
    }


def _js(x):
    """Número escrito como lo escribe JavaScript (1.0 → 1)."""
    return str(int(x)) if isinstance(x, float) and x.is_integer() else str(x)


def evidencia(p):
    """«Pasaporte de diseño»: lo que cualquiera puede volver a medir de una propuesta@1."""
    c = compacta(p, p.get("brief") or "")
    m = de_propuesta(c)
    if not m["valida"]:
        return None
    return {"metodo": METODO, "contraste_texto": m["contraste_texto"], "contraste_acento": m["contraste_acento"],
            "banderas": m["banderas"], "genericidad": m["genericidad"], "sello": resumen([c])["sello"]["total"]}
