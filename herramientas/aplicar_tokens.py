#!/usr/bin/env python3
"""Aplica una propuesta del consejo a los estilos de un proyecto real y devuelve un diff.

Entiende cuatro formas de guardar un tema:
  · variables CSS en `:root`, `html`, `.dark`, `[data-theme=…]` o dentro de `@media (prefers-color-scheme: dark)`
  · Tailwind CSS v4: el bloque `@theme { … }`
  · Tailwind CSS v3: `theme.extend` de `tailwind.config.{js,cjs,mjs,ts}`
  · variables SCSS (`$primary: …;`)

Cada variable existente se reconoce por su nombre (background, foreground, primary, card, muted, border,
ring, radius, font-heading…) y recibe el valor de su papel, en el mismo formato que ya usaba (hex, canales
HSL «222 47% 11%», rgb, hsl() u oklch()). Los bloques oscuros reciben la paleta oscura. Lo que el proyecto
no tenía se añade con los nombres del consejo (--color-fondo…), sin tocar nada más.

Uso:
  python3 herramientas/aplicar_tokens.py <propuesta.json> <archivo> [--escribir]
Sin --escribir solo muestra el diff: nunca cambia nada sin pedirlo.
"""
import colorsys
import difflib
import json
import pathlib
import re
import shutil
import subprocess
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "evals"))
import metricas  # noqa: E402

LIMITE = 400_000  # bytes de un archivo de estilos


class ErrorTokens(Exception):
    pass


# ---------- Tokens: el mismo generador que el laboratorio (laboratorio/tokens.js) ----------
NODE_VALORES = r"""
const T = require(process.argv[1]);
let d = ""; process.stdin.on("data", c => d += c).on("end", () => {
  const p = JSON.parse(d);
  let t;
  if (p.formato === T.FORMATO) { const e = T.validar(p); if (e.length) throw new Error(e.join(" · ")); t = p.tokens; }
  else t = T.construir({ fondo: p.fondo, texto: p.texto, acento: p.acento, superficie: p.superficie, display: p.display, body: p.body,
    peso: p.peso, radio: p.radio_px != null ? p.radio_px + "px" : undefined, sombra: p.sombra, easing: p.easing, duraciones: p.duracion_ms });
  const plano = g => Object.fromEntries(Object.entries(g || {}).filter(([k, v]) => !k.startsWith("$") && v && typeof v.$value === "string").map(([k, v]) => [k, v.$value]));
  const fam = x => { const v = x && x.$value; return Array.isArray(v) ? v.map(f => /\s/.test(f) && !/^["']/.test(f) ? `"${f}"` : f).join(", ") : v || ""; };
  const dim = x => { const v = x && x.$value; return v && typeof v === "object" ? `${v.value}${v.unit}` : v || ""; };
  const e = t.movimiento && t.movimiento.easing && t.movimiento.easing.$value;
  const baseOscura = !!t["color-claro"];
  process.stdout.write(JSON.stringify({ base: plano(t.color), opuesta: plano(t["color-oscuro"] || t["color-claro"]), baseOscura,
    display: fam(t.fuente && t.fuente.display), body: fam(t.fuente && t.fuente.texto), radio: dim(t.radio && t.radio.base),
    easing: Array.isArray(e) ? `cubic-bezier(${e.join(", ")})` : "", css: T.aCSS(t), tailwind: T.aTailwind4(t) }));
});
"""


def valores(propuesta):
    """Valores por papel (paleta clara, oscura, fuentes, radio, easing) y los bloques generados."""
    if not isinstance(propuesta, dict):
        raise ErrorTokens("«propuesta» debe ser un objeto")
    node = shutil.which("node")
    if not node:
        raise ErrorTokens("Hace falta Node.js: los tokens salen del mismo generador que el laboratorio")
    r = subprocess.run([node, "-e", NODE_VALORES, str(RAIZ / "laboratorio" / "tokens.js")],
                       input=json.dumps(propuesta), capture_output=True, text=True, timeout=20)
    if r.returncode != 0:
        linea = next((x for x in r.stderr.splitlines() if x.startswith("Error")), r.stderr.strip()[-300:])
        raise ErrorTokens(f"La propuesta no es válida: {linea}")
    v = json.loads(r.stdout)
    v["clara"], v["oscura"] = (v["opuesta"], v["base"]) if v["baseOscura"] else (v["base"], v["opuesta"] or v["base"])
    return v


# ---------- Qué papel tiene cada variable, por su nombre ----------
REGLAS = [  # (patrón sobre el nombre normalizado, papel). El orden importa: lo específico primero.
    (r"(primary|accent|brand|acento|cta)[-_]?(foreground|fg|contrast|text|content|on)$|^on[-_]?(primary|accent)", "sobre-acento"),
    (r"(muted|subtle|secondary)[-_]?(foreground|fg|text)$|^(text|fg)[-_]?(muted|subtle|secondary|soft)$|texto[-_]suave", "texto-suave"),
    (r"^(ring|focus|foco|outline)([-_]color)?$", "foco"),
    (r"^(border|borde|line|divider|input)([-_]color)?$", "borde"),
    (r"^(card|surface|superficie|panel|popover|elevated)([-_]?(bg|background))?$", "superficie"),
    (r"^(primary|accent|brand|acento|cta|link)([-_]?(color|500|600|default|base))?$", "acento"),
    (r"^(background|bg|fondo|page|body[-_]bg|canvas|base[-_]?100)([-_]color)?$", "fondo"),
    (r"^(foreground|fg|text|texto|ink|body[-_]color|base[-_]content)([-_]color)?$", "texto"),
    (r"^(radius|radio|rounded|border[-_]radius)([-_]?(base|default|md))?$", "radio"),
    (r"^((font|fuente)[-_]?)?(display|heading|headings|titular|title|serif)([-_]?font)?$", "display"),
    (r"^((font|fuente)[-_]?)?(sans|body|base|texto|text)([-_]?font)?$", "body"),
    (r"^(ease|easing|transition[-_]timing|movimiento[-_]easing)([-_]?(base|default|out))?$", "easing"),
]
COLOR = {"fondo", "texto", "acento", "superficie", "texto-suave", "sobre-acento", "borde", "foco"}


def papel(nombre, contexto=""):
    n = nombre.lower().lstrip("-$")
    n = re.sub(r"^(color|colors|tw|cd|app|theme|clr)[-_]", "", n)
    if contexto == "fuente" or n.startswith("font-"):
        n2 = re.sub(r"^font[-_]", "", n)
        for patron, p in REGLAS:
            if p in ("display", "body") and re.search(patron, n2):
                return p
    for patron, p in REGLAS:
        if re.search(patron, n):
            return p
    return None


# ---------- Mismo formato que ya usaba la variable ----------
def _rgb(h):
    return [int(h[i:i + 2], 16) for i in (1, 3, 5)]


def _num(x, d=1):
    s = f"{x:.{d}f}".rstrip("0").rstrip(".")
    return s or "0"


def en_formato(hexa, anterior):
    """Escribe `hexa` como estaba escrito el valor anterior."""
    a = anterior.strip()
    r, g, b = _rgb(hexa)
    hh, ll, ss = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if re.fullmatch(r"-?[\d.]+(deg)?\s+[\d.]+%\s+[\d.]+%(\s*/\s*[\d.]+%?)?", a):  # canales HSL (shadcn)
        return f"{_num(hh * 360)} {_num(ss * 100)}% {_num(ll * 100)}%"
    if re.fullmatch(r"\d{1,3}\s+\d{1,3}\s+\d{1,3}", a):  # canales RGB
        return f"{r} {g} {b}"
    if re.fullmatch(r"\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}", a):
        return f"{r}, {g}, {b}"
    if a.lower().startswith("oklch("):
        L, C, H = metricas.oklch(hexa)
        return f"oklch({_num(L * 100, 2)}% {_num(C, 4)} {_num(H, 2)})"
    if a.lower().startswith("hsl"):
        return f"hsl({_num(hh * 360)} {_num(ss * 100)}% {_num(ll * 100)}%)"
    if a.lower().startswith("rgb"):
        return f"rgb({r} {g} {b})"
    return hexa


def _es_color(v):
    v = v.strip().lower()
    return bool(re.fullmatch(r"#[0-9a-f]{3,8}|(rgb|hsl|oklch|oklab|lab|lch|hwb|color)a?\(.*\)|-?[\d.]+(deg)?\s+[\d.]+%\s+[\d.]+%.*|\d{1,3}[\s,]+\d{1,3}[\s,]+\d{1,3}", v)) \
        or v in ("white", "black")


def valor_para(rol, anterior, v, oscuro):
    pal = v["oscura"] if oscuro else v["clara"]
    if rol in COLOR:
        if not _es_color(anterior):  # p. ej. --primary: var(--blue-600): no se pisa una referencia
            return None
        destino = pal.get(rol) or (pal.get("acento") if rol == "foco" else None)
        return en_formato(destino, anterior) if destino else None
    if rol == "radio" and v["radio"] and not anterior.strip().startswith("var("):
        return v["radio"]
    if rol in ("display", "body") and v[rol] and not anterior.strip().startswith("var("):
        generico = "serif" if rol == "display" and "serif" in anterior and "sans" not in anterior else "sans-serif"
        return f"{v[rol]}, {generico}" if not v[rol].endswith(("serif", "monospace")) else v[rol]
    if rol == "easing" and v["easing"]:
        return v["easing"]
    return None


# ---------- Leer los bloques de un CSS ----------
def _sin_comentarios(texto):
    """Mismo largo, con los comentarios en blanco: así las posiciones siguen valiendo."""
    return re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group()), texto, flags=re.S)


def bloques(texto):
    """[(selector, inicio_cuerpo, fin_cuerpo, padres)] de cada bloque { … } del CSS."""
    limpio, pila, out, inicio_sel = _sin_comentarios(texto), [], [], 0
    for i, c in enumerate(limpio):
        if c == "{":
            sel = limpio[inicio_sel:i].strip().split(";")[-1].strip()
            pila.append((sel, i + 1))
            inicio_sel = i + 1
        elif c == "}":
            if pila:
                sel, ini = pila.pop()
                out.append((sel, ini, i, [s for s, _ in pila]))
            inicio_sel = i + 1
        elif c == ";" and not pila:
            inicio_sel = i + 1
    return out


SEL_TEMA = re.compile(r"^(:root|html|:host|body|@theme(\s+\w+)?|\.dark|\.light|\[data-[\w-]+(=[^\]]+)?\]|:root\s*[.\[:][^,{]*|html\s*[.\[][^,{]*)(\s*,\s*(:root|html|:host|\.dark|\.light|\[data-[\w-]+(=[^\]]+)?\])[^,{]*)*$", re.I)
DECL = re.compile(r"(?<![\w-])(--[\w-]+)\s*:\s*([^;{}]+?)\s*(?=;|}|$)")


def _es_oscuro(sel, padres):
    return bool(re.search(r"dark|oscur|night", sel, re.I)) or any(re.search(r"prefers-color-scheme\s*:\s*dark", p, re.I) for p in padres)


def _cuerpo_directo(texto, ini, fin):
    """Tramos del cuerpo que no están dentro de bloques anidados."""
    tramos, prof, desde = [], 0, ini
    for i in range(ini, fin):
        if texto[i] == "{":
            if prof == 0:
                tramos.append((desde, i))
            prof += 1
        elif texto[i] == "}":
            prof -= 1
            if prof == 0:
                desde = i + 1
    tramos.append((desde, fin))
    return tramos


def cambios_css(texto, v):
    limpio = _sin_comentarios(texto)
    cambios, vistos = [], set()
    for sel, ini, fin, padres in bloques(texto):
        if not SEL_TEMA.match(sel):
            continue
        oscuro = _es_oscuro(sel, padres)
        for a, b in _cuerpo_directo(limpio, ini, fin):
            for m in DECL.finditer(limpio, a, b):
                nombre, anterior = m.group(1), m.group(2)
                rol = papel(nombre)
                if not rol:
                    continue
                nuevo = valor_para(rol, texto[m.start(2):m.end(2)], v, oscuro)
                if nuevo and nuevo != anterior.strip():
                    cambios.append({"inicio": m.start(2), "fin": m.end(2), "nombre": nombre, "papel": rol, "antes": anterior.strip(),
                                    "despues": nuevo, "modo": "oscuro" if oscuro else "claro"})
                vistos.add(rol)
    return cambios, vistos


def cambios_scss(texto, v):
    cambios, vistos = [], set()
    for m in re.finditer(r"^[ \t]*(\$[\w-]+)\s*:\s*([^;\n]+?)\s*(!default)?\s*;", _sin_comentarios(texto), re.M):
        rol = papel(m.group(1))
        if not rol:
            continue
        oscuro = bool(re.search(r"dark|oscur", m.group(1), re.I))
        nuevo = valor_para(rol, m.group(2), v, oscuro)
        if nuevo and nuevo != m.group(2).strip():
            cambios.append({"inicio": m.start(2), "fin": m.end(2), "nombre": m.group(1), "papel": rol, "antes": m.group(2).strip(),
                            "despues": nuevo, "modo": "oscuro" if oscuro else "claro"})
        vistos.add(rol)
    return cambios, vistos


def _aplicar(texto, cambios):
    for c in sorted(cambios, key=lambda c: c["inicio"], reverse=True):
        texto = texto[:c["inicio"]] + c["despues"] + texto[c["fin"]:]
    return texto


# ---------- Lo que falta: se añade con los nombres del consejo ----------
def _lineas_bloque(generado, selector):
    m = re.search(re.escape(selector) + r"\s*\{(.*?)\}", generado, re.S)
    return [x.strip() for x in m.group(1).splitlines() if x.strip()] if m else []


def _faltan(texto, lineas, vistos=()):
    """Las líneas que el proyecto no tiene. Si ya tenía su tema, solo los papeles que le faltan (sin ruido)."""
    presentes = set(re.findall(r"(--[\w-]+)\s*:", texto))
    nuevas = [x for x in lineas if x.split(":")[0].strip() not in presentes]
    if vistos:
        nuevas = [x for x in nuevas if (papel(x.split(":")[0].strip()) or "") not in set(vistos) | {""}]
    return nuevas


def _insertar_en_bloque(texto, selector_re, lineas, sangria="  "):
    """Añade las líneas al final del primer bloque cuyo selector casa con selector_re."""
    for sel, ini, fin, padres in bloques(texto):
        if re.fullmatch(selector_re, sel, re.I) and all(x.startswith("@layer") for x in padres):
            cuerpo = [x for x in texto[ini:fin].splitlines() if x.strip()]
            dentro = re.match(r"[ \t]*", cuerpo[0]).group() if cuerpo else sangria
            cierre = texto[texto.rfind("\n", 0, fin) + 1:fin]
            cierre = cierre if not cierre.strip() else ""
            antes = texto[:fin].rstrip()
            if not antes.endswith((";", "{", "*/")):
                antes += ";"
            extra = "\n" + dentro + "/* Consejo de Diseño */\n" + "\n".join(dentro + x for x in lineas) + "\n" + cierre
            return antes + extra + texto[fin:]
    return None


def aplicar_css(texto, v, tailwind4):
    cambios, vistos = cambios_css(texto, v)
    nuevo = _aplicar(texto, cambios)
    añadidos = []
    if tailwind4:
        lineas = _faltan(nuevo, _lineas_bloque(v["tailwind"], "@theme"), vistos)
        if lineas:
            r = _insertar_en_bloque(nuevo, r"@theme(\s+\w+)?", lineas)
            nuevo = r if r is not None else nuevo.rstrip() + "\n\n@theme {\n" + "\n".join("  " + x for x in lineas) + "\n}\n"
            añadidos = lineas
    else:
        lineas = _faltan(nuevo, _lineas_bloque(v["css"], ":root"), vistos)
        if lineas:
            r = _insertar_en_bloque(nuevo, r":root", lineas)
            nuevo = r if r is not None else ":root {\n" + "\n".join("  " + x for x in lineas) + "\n}\n\n" + nuevo
            añadidos = lineas
        tiene_oscuro = any(c["modo"] == "oscuro" for c in cambios) or re.search(r"prefers-color-scheme\s*:\s*dark|\.dark\b|data-tema", nuevo)
        if not tiene_oscuro:
            bloque = v["css"][v["css"].find("/* Modo oscuro"):].strip()
            if bloque.startswith("/*"):
                nuevo = nuevo.rstrip() + "\n\n" + bloque + "\n"
                añadidos.append("modo oscuro (prefers-color-scheme y data-tema=\"oscuro\")")
    return nuevo, cambios, añadidos


def aplicar_tailwind3(texto, v):
    """Añade colores, fuentes, radio y easing en theme.extend de un tailwind.config (v3)."""
    c = v["clara"]
    clave = lambda k: k if re.fullmatch(r"[A-Za-z_]\w*", k) else json.dumps(k)  # noqa: E731
    lista = lambda pila: "[" + ", ".join(json.dumps(x.strip().strip('"')) for x in pila.split(",")) + "]"  # noqa: E731
    grupos = {
        "colors": [f"{clave(k)}: {json.dumps(c[k])}" for k in ("fondo", "superficie", "texto", "texto-suave", "acento", "sobre-acento", "borde", "foco") if k in c],
        "fontFamily": [x for x in (f"display: {lista(v['display'])}" if v["display"] else "", f"texto: {lista(v['body'])}" if v["body"] else "") if x],
        "borderRadius": [f"consejo: {json.dumps(v['radio'])}"] if v["radio"] else [],
        "transitionTimingFunction": [f"consejo: {json.dumps(v['easing'])}"] if v["easing"] else [],
    }
    nuevo, añadidos = texto, []
    if not re.search(r"\bextend\s*:\s*\{", nuevo):
        m_th = re.search(r"\btheme\s*:\s*\{", nuevo)
        if not m_th:
            raise ErrorTokens("No encuentro «theme» en el tailwind.config: añade `theme: { extend: {} }` y vuelve a probar")
        nuevo = nuevo[:m_th.end()] + "\n    extend: {},\n" + nuevo[m_th.end():]
    for k, lineas in grupos.items():
        if not lineas:
            continue
        m_ext = re.search(r"\bextend\s*:\s*\{", nuevo)
        linea_ext = nuevo[nuevo.rfind("\n", 0, m_ext.start()) + 1:]
        sangria = re.match(r"[ \t]*", linea_ext).group() + "  "
        m_g = re.compile(rf"\b{k}\s*:\s*\{{").search(nuevo, m_ext.end())
        if m_g:  # ya hay un grupo: las entradas van dentro, para no pisarlo
            resto = nuevo[m_g.end():]
            nuevo = nuevo[:m_g.end()] + "\n" + "".join(f"{sangria}  {x},\n" for x in lineas) + (sangria + "  " + resto.lstrip(" \n") if resto.lstrip(" \n")[:1] != "}" else sangria + resto.lstrip(" \n"))
        else:
            nuevo = nuevo[:m_ext.end()] + f"\n{sangria}{k}: {{\n" + "".join(f"{sangria}  {x},\n" for x in lineas) + f"{sangria}}}," + nuevo[m_ext.end():]
        añadidos.append(f"theme.extend.{k}")
    return nuevo, [], añadidos


# ---------- Entrada única ----------
def tipo_de(nombre, texto):
    n = nombre.lower()
    if re.search(r"tailwind\.config\.(js|cjs|mjs|ts)$", n):
        return "tailwind3"
    if n.endswith((".scss", ".sass")) and re.search(r"^\s*\$[\w-]+\s*:", texto, re.M) and not re.search(r"--[\w-]+\s*:", texto):
        return "scss"
    if re.search(r"@theme\b|@import\s+[\"']tailwindcss[\"']", texto):
        return "tailwind4"
    return "css"


def aplicar(propuesta, texto, nombre="estilos.css"):
    """Devuelve {tipo, cambios, añadidos, diff, contenido} sin escribir nada."""
    if not isinstance(texto, str):
        raise ErrorTokens("«contenido» debe ser texto")
    if len(texto.encode("utf-8")) > LIMITE:
        raise ErrorTokens(f"El archivo es demasiado grande (más de {LIMITE // 1000} kB)")
    v = valores(propuesta)
    tipo = tipo_de(nombre, texto)
    if tipo == "tailwind3":
        nuevo, cambios, añadidos = aplicar_tailwind3(texto, v)
    elif tipo == "scss":
        cambios, _ = cambios_scss(texto, v)
        nuevo, añadidos = _aplicar(texto, cambios), []
    else:
        nuevo, cambios, añadidos = aplicar_css(texto, v, tipo == "tailwind4")
    diff = "".join(difflib.unified_diff(texto.splitlines(True), nuevo.splitlines(True), f"a/{nombre}", f"b/{nombre}"))
    limpios = [{k: c[k] for k in ("nombre", "papel", "modo", "antes", "despues")} for c in cambios]
    return {"tipo": tipo, "cambios": limpios, "añadidos": añadidos, "diff": diff, "contenido": nuevo}


# ---------- Leer el tema que ya tiene el proyecto (el camino inverso) ----------
NOMBRES = {"white": "#ffffff", "black": "#000000"}


def _canal(x, maximo=255):
    x = x.strip()
    return float(x[:-1]) / 100 if x.endswith("%") else float(x) / maximo


def a_hex(valor):
    """Cualquier color de CSS que se pueda leer sin navegador → #rrggbb (o None)."""
    v = str(valor or "").strip().lower()
    v = re.sub(r"\s*!important$", "", v)
    if v in NOMBRES:
        return NOMBRES[v]
    m = re.fullmatch(r"#([0-9a-f]{3,8})", v)
    if m:
        x = m.group(1)
        if len(x) in (3, 4):
            return "#" + "".join(c * 2 for c in x[:3])
        return "#" + x[:6] if len(x) in (6, 8) else None
    try:
        m = re.fullmatch(r"rgba?\(\s*([^)]+)\)", v) or re.fullmatch(r"(\d{1,3}[\s,]+\d{1,3}[\s,]+\d{1,3})", v)
        if m:
            r, g, b = re.split(r"[\s,/]+", m.group(1).strip())[:3]
            return metricas._hex(*(max(0, min(1, _canal(c))) for c in (r, g, b)))
        m = re.fullmatch(r"hsla?\(\s*([^)]+)\)", v) or re.fullmatch(r"(-?[\d.]+(?:deg)?\s+[\d.]+%\s+[\d.]+%)(?:\s*/\s*[\d.]+%?)?", v)
        if m:
            hh, ss, ll = re.split(r"[\s,/]+", m.group(1).strip())[:3]
            r, g, b = colorsys.hls_to_rgb(float(hh.replace("deg", "")) % 360 / 360, _canal(ll, 1), _canal(ss, 1))
            return metricas._hex(r, g, b)
        m = re.fullmatch(r"oklch\(\s*([^)]+)\)", v)
        if m:
            L, C, H = re.split(r"[\s,/]+", m.group(1).strip())[:3]
            L = float(L[:-1]) / 100 if L.endswith("%") else float(L)
            C = float(C[:-1]) * 0.004 if C.endswith("%") else float(C)
            return metricas.desde_oklch(L, C, 0 if H == "none" else float(H.replace("deg", "")))
    except (ValueError, TypeError):
        return None
    return None


def _px(v):
    m = re.fullmatch(r"\s*([\d.]+)\s*(px|rem|em)?\s*", str(v or ""))
    if not m:
        return None
    n = float(m.group(1)) * (16 if m.group(2) in ("rem", "em") else 1)
    return int(n) if n.is_integer() else round(n, 2)


def _familia_de(v):
    if isinstance(v, list):
        v = v[0] if v else ""
    return str(v or "").split(",")[0].strip().strip("'\"")


def _resolver(valor, todas, prefijo="--", saltos=6):
    """Sigue var(--x) o $x hasta el valor final, si está en el mismo archivo."""
    for _ in range(saltos):
        m = re.fullmatch(r"\s*var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)\s*", valor) if prefijo == "--" else re.fullmatch(r"\s*(\$[\w-]+)\s*", valor)
        if not m:
            return valor
        valor = todas.get(m.group(1)) or (m.group(2) if prefijo == "--" and m.lastindex == 2 and m.group(2) else valor)
        if valor is None:
            return None
    return valor


def _variables_css(texto):
    limpio, out = _sin_comentarios(texto), []
    for sel, ini, fin, padres in bloques(texto):
        if not SEL_TEMA.match(sel):
            continue
        oscuro = _es_oscuro(sel, padres)
        for a, b in _cuerpo_directo(limpio, ini, fin):
            for m in DECL.finditer(limpio, a, b):
                out.append((m.group(1), m.group(2).strip(), oscuro))
    return out


def _variables_scss(texto):
    return [(m.group(1), m.group(2).strip(), bool(re.search(r"dark|oscur", m.group(1), re.I)))
            for m in re.finditer(r"^[ \t]*(\$[\w-]+)\s*:\s*([^;\n]+?)\s*(?:!default)?\s*;", _sin_comentarios(texto), re.M)]


def _variables_tailwind3(texto):
    """Pares clave: valor de theme / theme.extend (colores, fontFamily, borderRadius, transitionTimingFunction)."""
    out = []
    limpio = re.sub(r"//[^\n]*", "", _sin_comentarios(texto))
    for grupo, prefijo in (("colors", "--color-"), ("fontFamily", "--font-"), ("borderRadius", "--radius-"), ("transitionTimingFunction", "--ease-")):
        for mg in re.finditer(rf"\b{grupo}\s*:\s*\{{", limpio):
            prof, i = 1, mg.end()
            while i < len(limpio) and prof:
                prof += {"{": 1, "}": -1}.get(limpio[i], 0)
                i += 1
            cuerpo = limpio[mg.end():i - 1]
            # Un color con tonos ({ DEFAULT: …, 500: … }) vale por su DEFAULT (o su 500/600)
            for m in re.finditer(r"[\"']?([\w-]+)[\"']?\s*:\s*\{([^{}]*)\}", cuerpo):
                tonos = dict((k.strip("\"'"), v) for k, v in re.findall(r"[\"']?([\w-]+)[\"']?\s*:\s*[\"']([^\"']*)[\"']", m.group(2)))
                elegido = next((tonos[k] for k in ("DEFAULT", "500", "600") if k in tonos), None)
                if elegido:
                    out.append((prefijo + m.group(1), elegido, False))
            cuerpo = re.sub(r"\{[^{}]*\}", "{}", cuerpo)
            for m in re.finditer(r"[\"']?([\w-]+)[\"']?\s*:\s*(\[[^\]]*\]|[\"'][^\"']*[\"'])", cuerpo):
                bruto = m.group(2)
                valor = ", ".join(x.strip().strip("\"'") for x in bruto.strip("[]").split(",")) if bruto.startswith("[") else bruto.strip("\"'")
                nombre = m.group(1)
                if grupo == "fontFamily":
                    nombre = "font-" + ("display" if re.search(r"display|heading|serif|titular", nombre) else "body" if re.search(r"sans|body|texto|base", nombre) else nombre)
                if grupo == "borderRadius" and nombre == "DEFAULT":
                    nombre = "base"
                out.append((prefijo + nombre if grupo != "fontFamily" else "--" + nombre, valor, False))
    return out


def _variables_dtcg(datos):
    """Hojas {$value} de un archivo de tokens DTCG (o de una propuesta@1): el nombre es su ruta."""
    if isinstance(datos, dict) and datos.get("formato") == "consejo-de-diseno/propuesta@1":
        datos = datos.get("tokens") or {}
    out = []

    def andar(nodo, ruta):
        if not isinstance(nodo, dict):
            return
        if "$value" in nodo:
            v = nodo["$value"]
            if isinstance(v, dict) and "value" in v:
                v = f"{v['value']}{v.get('unit', '')}"
            elif isinstance(v, list) and len(v) == 4 and all(isinstance(x, (int, float)) for x in v):
                v = f"cubic-bezier({', '.join(metricas._js(float(x)) for x in v)})"
            elif isinstance(v, list):
                v = ", ".join(map(str, v))
            oscuro = any(re.search(r"dark|oscur", r, re.I) for r in ruta)
            grupo = ruta[0].lower() if ruta else ""
            hoja = ruta[-1]
            if grupo.startswith(("color", "colour")) or grupo.startswith(("movimiento", "motion", "easing")) or len(ruta) == 1:
                nombre = hoja
            elif grupo.startswith(("fuente", "font", "typography", "tipografia")):
                nombre = "font-" + hoja
            elif grupo.startswith(("radio", "radius", "radii", "rounded")):
                nombre = "radius" if hoja.lower() in ("base", "default", "md") else "radius-" + hoja
            else:
                nombre = grupo + "-" + hoja  # tamaños, espacios…: no tienen papel en el tema
            out.append(("--" + nombre, str(v), oscuro))
            return
        for k, hijo in nodo.items():
            if not k.startswith("$"):
                andar(hijo, ruta + [k])
    andar(datos, [])
    return out


def leer(texto, nombre="estilos.css"):
    """Lee el tema de un proyecto: {tipo, variables, claro, oscuro, compacta, faltan}. No escribe nada."""
    if not isinstance(texto, str):
        raise ErrorTokens("«contenido» debe ser texto")
    if len(texto.encode("utf-8")) > LIMITE:
        raise ErrorTokens(f"El archivo es demasiado grande (más de {LIMITE // 1000} kB)")
    if nombre.lower().endswith(".json"):
        try:
            crudas, tipo = _variables_dtcg(json.loads(texto)), "dtcg"
        except json.JSONDecodeError as e:
            raise ErrorTokens(f"El JSON no se puede leer: {e.msg} (línea {e.lineno})") from None
        prefijo = "--"
    else:
        tipo = tipo_de(nombre, texto)
        crudas = {"tailwind3": _variables_tailwind3, "scss": _variables_scss}.get(tipo, _variables_css)(texto)
        prefijo = "$" if tipo == "scss" else "--"
    todas = {}
    for n, v, _ in crudas:
        todas.setdefault(n, v)
    variables, modos = [], {"claro": {}, "oscuro": {}}
    for n, v, oscuro in crudas:
        contexto = "fuente" if n.startswith("--font-") else ""
        rol = papel(n, contexto)
        if not rol:
            continue
        final = _resolver(v, todas, prefijo)
        if rol in COLOR:
            leido = a_hex(final)
        elif rol in ("display", "body"):
            leido = _familia_de(final) if final and not str(final).startswith(("var(", "$")) else None
        elif rol == "radio":
            leido = _px(final)
        else:
            leido = final if final and "(" in final or (final or "").startswith("ease") else None
        variables.append({"nombre": n, "papel": rol, "modo": "oscuro" if oscuro else "claro", "valor": v, "leido": leido})
        if leido is not None:
            modos["oscuro" if oscuro else "claro"].setdefault(rol, leido)
    c = modos["claro"] or modos["oscuro"]
    compacta = {k: c[k] for k in ("fondo", "texto", "acento") if k in c}
    for k, rol in (("superficie", "superficie"), ("display", "display"), ("body", "body"), ("radio_px", "radio"), ("easing", "easing")):
        if rol in c:
            compacta[k] = c[rol]
    faltan = [k for k in ("fondo", "texto", "acento") if k not in compacta]
    return {"tipo": tipo, "variables": variables, "claro": modos["claro"], "oscuro": modos["oscuro"], "compacta": compacta, "faltan": faltan}


def medir(compacta):
    """Las métricas del consejo sobre el tema leído, con la corrección para daltonismo si hace falta."""
    if any(k not in compacta for k in ("fondo", "texto", "acento")):
        return None
    p = {"display": "", "radio_px": None, "easing": "", **compacta}
    m = metricas.de_propuesta(p)
    return {**m, "daltonismo": metricas.daltonismo(p), "correccion": metricas.corregir_daltonismo(p)}


def informe_lectura(r, nombre):
    out = [f"{nombre} · {TIPOS.get(r['tipo'], 'tokens DTCG')}: {len(r['variables'])} variable(s) con papel reconocido"]
    for modo in ("claro", "oscuro"):
        if r[modo]:
            out.append(f"  {modo}: " + " · ".join(f"{k} {v}" for k, v in r[modo].items()))
    if r["faltan"]:
        out.append("  No encuentro: " + ", ".join(r["faltan"]) + " (nómbralos como background, foreground y primary, o pásalos tú)")
    m = r.get("metricas")
    if m:
        out.append(f"  Contraste del texto {m['contraste_texto']}:1 · acento {m['contraste_acento']}:1 · "
                   + ("se distingue con las cuatro visiones" if m["distinguible"] else "con alguna visión el acento pide un pequeño ajuste"))
        cor = m.get("correccion")
        if cor and cor["cambios"]:
            out.append("  Propuesta para daltonismo: " + " · ".join(f"{k} {r['compacta'][k]} → {v}" for k, v in cor["cambios"].items())
                       + (" (medido de nuevo: funciona con las cuatro)" if cor["distinguible"] else ""))
    return "\n".join(out)


TIPOS = {"css": "variables CSS", "tailwind4": "Tailwind v4 (@theme)", "tailwind3": "tailwind.config (v3)", "scss": "variables SCSS", "dtcg": "tokens DTCG"}


def resumen(r, nombre):
    out = [f"{nombre} · {TIPOS[r['tipo']]}: {len(r['cambios'])} variable(s) actualizada(s)"
           + (f", {len(r['añadidos'])} añadido(s)" if r["añadidos"] else "")]
    out += [f"  · {c['nombre']} ({c['papel']}{', oscuro' if c['modo'] == 'oscuro' else ''}): {c['antes']} → {c['despues']}" for c in r["cambios"][:40]]
    if not r["diff"]:
        out.append("Ya estaba al día: no hay nada que cambiar.")
    return "\n".join(out)


def main(args):
    escribir = "--escribir" in args
    rutas = [a for a in args if not a.startswith("--")]
    if len(rutas) != 2:
        print(__doc__.strip())
        return 2
    try:
        propuesta = json.loads(pathlib.Path(rutas[0]).read_text(encoding="utf-8"))
        archivo = pathlib.Path(rutas[1])
        r = aplicar(propuesta, archivo.read_text(encoding="utf-8"), archivo.name)
    except (OSError, json.JSONDecodeError, ErrorTokens) as e:
        print(f"✗ {e}")
        return 1
    print(resumen(r, archivo.name))
    if r["diff"]:
        print()
        print(r["diff"])
        if escribir:
            archivo.write_text(r["contenido"], encoding="utf-8")
            print(f"✓ Escrito {archivo}")
        else:
            print("(solo vista previa: añade --escribir para guardarlo)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
