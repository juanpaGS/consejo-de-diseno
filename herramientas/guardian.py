#!/usr/bin/env python3
"""Guardián de diseño: revisa el diseño de unos archivos o de lo que cambia un PR.

Sin dependencias. Mira lo que se puede comprobar en el código, en tono de idea y no de reproche:
  · colores sueltos (y, con --tokens, el token más cercano de tu propuesta)
  · contraste entre color y fondo declarados en la misma regla (WCAG AA)
  · foco visible (outline: none sin :focus-visible)
  · movimiento sin su versión serena (prefers-reduced-motion)
  · texto de menos de 12 px
  · imágenes sin alt
  · tipografía por defecto (Inter, Roboto, Arial…) como primera familia

Uso:
  python3 herramientas/guardian.py [rutas…]                  revisa archivos o carpetas enteros
  python3 herramientas/guardian.py --base origin/main         solo las líneas que añade la rama
  opciones: --tokens propuesta.json · --md informe.md · --estricto (sale con 1 si hay mejoras) · --json
En GitHub Actions escribe el resumen del trabajo y anota las líneas del PR.
"""
import json
import os
import pathlib
import re
import subprocess
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "evals"))
sys.path.insert(0, str(RAIZ / "herramientas"))
import metricas  # noqa: E402
import aplicar_tokens  # noqa: E402

ESTILOS = {".css", ".scss", ".sass", ".less", ".pcss"}
MARCADO = {".html", ".htm", ".jsx", ".tsx", ".vue", ".svelte", ".astro"}
IGNORAR = {"node_modules", ".git", "dist", "build", "vendor", ".next", ".nuxt", "coverage", ".cache", "__pycache__"}
MAX_ARCHIVO = 600_000
COLOR = re.compile(r"#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|\b(?:rgba?|hsla?)\([^()]*\)")
GENERICAS = {"inter", "roboto", "arial", "helvetica", "helvetica neue", "open sans", "segoe ui", "poppins"}

REGLAS = {
    "color-suelto": ("idea", "Colores con nombre", "Los colores salen de variables o tokens: cambiar de tema es tocar un solo sitio."),
    "contraste": ("mejora", "Contraste AA", "El texto y su fondo declarados juntos se leen bien (4,5:1)."),
    "foco": ("mejora", "Foco visible", "Quien navega con teclado ve siempre dónde está."),
    "movimiento-sereno": ("mejora", "Movimiento con versión serena", "Las animaciones tienen su versión para prefers-reduced-motion."),
    "texto-diminuto": ("idea", "Texto legible", "Ningún texto baja de 12 px."),
    "img-alt": ("mejora", "Imágenes con alternativa", "Cada imagen lleva su alt (vacío si es decorativa)."),
    "tipografia": ("idea", "Tipografía con carácter", "La primera familia no es la de siempre."),
}


# ---------- Qué archivos y qué líneas ----------
def _git(*args):
    r = subprocess.run(["git", *args], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or "git falló")
    return r.stdout


def lineas_nuevas(base):
    """{archivo: set(líneas añadidas)} de lo que cambia HEAD respecto a base."""
    salida = _git("diff", "--unified=0", "--no-color", "--diff-filter=AM", f"{base}...HEAD")
    out, actual = {}, None
    for l in salida.splitlines():
        if l.startswith("+++ "):
            actual = l[6:] if l.startswith("+++ b/") else None
            if actual:
                out.setdefault(actual, set())
        elif l.startswith("@@") and actual:
            m = re.search(r"\+(\d+)(?:,(\d+))?", l)
            ini, n = int(m.group(1)), int(m.group(2) or 1)
            out[actual].update(range(ini, ini + n))
    return out


def archivos(rutas):
    for r in rutas:
        p = pathlib.Path(r)
        if p.is_file():
            yield p
        elif p.is_dir():
            for raiz, dirs, nombres in os.walk(p):
                dirs[:] = sorted(d for d in dirs if d not in IGNORAR and not d.startswith("."))
                for n in sorted(nombres):
                    if not n.endswith((".min.css", ".min.js")):
                        yield pathlib.Path(raiz) / n


def revisable(p):
    return p.suffix.lower() in ESTILOS | MARCADO


# ---------- Reglas ----------
def _linea(texto, pos):
    return texto.count("\n", 0, pos) + 1


def _hex(c):
    c = c.strip()
    if c.startswith("#"):
        return "#" + "".join(x * 2 for x in c[1:]) if len(c) == 4 else c.lower()
    m = re.match(r"rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)", c)
    return "#%02x%02x%02x" % tuple(min(255, int(x)) for x in m.groups()) if m else None


def paleta(propuesta):
    if not propuesta:
        return {}
    c = (propuesta.get("tokens") or {}).get("color") or {}
    if c:
        return {k: v["$value"].lower() for k, v in c.items() if isinstance(v, dict) and isinstance(v.get("$value"), str) and v["$value"].startswith("#")}
    return {k: propuesta[k].lower() for k in ("fondo", "texto", "acento", "superficie") if isinstance(propuesta.get(k), str)}


def revisar_texto(nombre, texto, nuevas, tokens, hay_serena):
    """Hallazgos de un archivo. `nuevas`: líneas a mirar (None = todas)."""
    out = []
    mira = (lambda n: True) if nuevas is None else (lambda n: n in nuevas)
    ext = pathlib.Path(nombre).suffix.lower()
    limpio = aplicar_tokens._sin_comentarios(texto) if ext in ESTILOS else texto

    def anota(regla, pos, que, sugerencia=""):
        n = _linea(limpio, pos)
        if mira(n):
            out.append({"regla": regla, "nivel": REGLAS[regla][0], "archivo": nombre, "linea": n, "que": que, "sugerencia": sugerencia})

    if ext in ESTILOS:
        # Colores sueltos (fuera de las definiciones de variables), declaración a declaración
        for sel, ini_b, fin_b, _ in aplicar_tokens.bloques(limpio):
            for a, b in aplicar_tokens._cuerpo_directo(limpio, ini_b, fin_b):
                for m in re.finditer(r"(?<![\w-])(?!--)([a-z-]+)\s*:\s*([^;{}]+)", limpio[a:b]):
                    for c in COLOR.finditer(m.group(2)):
                        h = _hex(c.group())
                        sug = "usa una variable (var(--…)) en lugar del valor"
                        if tokens and h:
                            nombre_t, dist = min(((k, metricas.delta_e(h, v)) for k, v in tokens.items()), key=lambda x: x[1])
                            sug = (f"es tu token «{nombre_t}»: usa var(--color-{nombre_t})" if dist < 2
                                   else f"no está en tu paleta; el más cercano es «{nombre_t}» ({tokens[nombre_t]})")
                        anota("color-suelto", a + m.start(2) + c.start(), c.group(), sug)
        # Contraste en la misma regla, foco y texto diminuto
        for sel, ini, fin, _ in aplicar_tokens.bloques(limpio):
            cuerpo = limpio[ini:fin]
            fg = re.search(r"(?<![-\w])color\s*:\s*([^;}]+)", cuerpo)
            bg = re.search(r"background(?:-color)?\s*:\s*([^;}]+)", cuerpo)
            if fg and bg:
                mbg = COLOR.search(bg.group(1))
                a, b = _hex(fg.group(1)), _hex(mbg.group()) if mbg else None
                if a and b and "url(" not in bg.group(1) and "gradient" not in bg.group(1):
                    r = metricas.contraste(a, b)
                    tam = re.search(r"font-size\s*:\s*([\d.]+)(px|rem)", cuerpo)
                    px = float(tam.group(1)) * (16 if tam and tam.group(2) == "rem" else 1) if tam else 16
                    minimo = 3 if px >= 24 else 4.5
                    if r < minimo:
                        anota("contraste", ini + fg.start(), f"{sel[:60]}: {a} sobre {b} = {r:.2f}:1",
                              f"sube a {minimo}:1 (oscurece el texto o aclara el fondo)")
            if re.search(r"outline\s*:\s*(none|0)\b", cuerpo) and ":focus-visible" not in limpio and re.search(r":focus|button|a\b|input", sel):
                anota("foco", ini + re.search(r"outline\s*:", cuerpo).start(), f"{sel[:60]}: outline: none",
                      "añade un estilo :focus-visible (p. ej. outline: 2px solid var(--color-foco))")
            for t in re.finditer(r"font-size\s*:\s*([\d.]+)(px|rem|em)\b", cuerpo):
                px = float(t.group(1)) * (16 if t.group(2) in ("rem", "em") else 1)
                if 0 < px < 12:
                    anota("texto-diminuto", ini + t.start(), f"{sel[:60]}: font-size {t.group(1)}{t.group(2)}", "12 px o más (mejor 14–16 para leer)")
            fam = re.search(r"font-family\s*:\s*([^;}]+)", cuerpo)
            if fam and metricas._familia(fam.group(1)) in GENERICAS:
                anota("tipografia", ini + fam.start(), f"{sel[:60]}: {fam.group(1).strip()[:50]}",
                      "prueba una familia con más carácter para titulares (consejo buscar \"tipografía\")")
        if not hay_serena:
            for m in re.finditer(r"(?<![-\w])(animation|transition)\s*:\s*(?!none)[^;}]*\d+m?s|@keyframes\s+[\w-]+", limpio):
                anota("movimiento-sereno", m.start(), m.group()[:60],
                      "añade @media (prefers-reduced-motion: reduce) con una versión breve o sin desplazamiento")
                break
    if ext in MARCADO:
        for m in re.finditer(r"<img\b[^>]*>", texto, re.I | re.S):
            if not re.search(r"\balt\s*=", m.group(), re.I) and not re.search(r"\{\.\.\.", m.group()):
                anota("img-alt", m.start(), m.group()[:70].replace("\n", " "), 'alt="lo que muestra la imagen" (alt="" si es decorativa)')
        for m in re.finditer(r"style\s*=\s*[\"'{][^>]*?(?:color|background)\s*:[^>]*?>", texto, re.I | re.S):
            for c in COLOR.finditer(m.group()):
                anota("color-suelto", m.start() + c.start(), c.group(), "lleva el color a una variable del tema")
    return out


def revisar(rutas=(".",), base=None, tokens=None):
    nuevas_por = None
    if base:
        try:
            nuevas_por = lineas_nuevas(base)
        except (RuntimeError, OSError) as e:
            print(f"(No he podido comparar con {base}: {e}. Reviso los archivos enteros.)", file=sys.stderr)
    lista = [pathlib.Path(f) for f in nuevas_por] if nuevas_por is not None else list(archivos(rutas))
    lista = [f for f in lista if revisable(f) and f.is_file() and f.stat().st_size <= MAX_ARCHIVO]
    # ¿Hay ya una versión serena en el proyecto? (basta con que exista en algún estilo)
    hay_serena = any("prefers-reduced-motion" in f.read_text(encoding="utf-8", errors="ignore")
                     for f in list(archivos(["."] if base else rutas))[:4000] if f.suffix.lower() in ESTILOS | MARCADO | {".js", ".ts"}
                     and f.stat().st_size <= MAX_ARCHIVO)
    hallazgos, total_lineas = [], 0
    for f in lista:
        texto = f.read_text(encoding="utf-8", errors="ignore")
        nuevas = nuevas_por.get(str(f).replace(os.sep, "/")) if nuevas_por is not None else None
        total_lineas += len(nuevas) if nuevas is not None else texto.count("\n") + 1
        hallazgos += revisar_texto(str(f), texto, nuevas, paleta(tokens), hay_serena)
    return {"archivos": len(lista), "lineas": total_lineas, "modo": "pr" if nuevas_por is not None else "completo",
            "hallazgos": hallazgos, "sello": metricas.evidencia(tokens)["sello"] if tokens and tokens.get("tokens") and metricas.evidencia(tokens) else None}


# ---------- Informe ----------
def markdown(r):
    h = r["hallazgos"]
    que = "líneas nuevas" if r["modo"] == "pr" else "líneas"
    out = ["## 🎨 Guardián de diseño", "",
           f"Revisados **{r['archivos']}** archivo(s) de estilos y marcado ({r['lineas']} {que})."
           + (f" Sello de calidad de la propuesta: **{r['sello']}/100**." if r.get("sello") is not None else ""), ""]
    con = {x["regla"] for x in h}
    brilla = [REGLAS[k][2] for k in REGLAS if k not in con]
    if brilla and r["archivos"]:
        out += ["### Lo que ya brilla", ""] + [f"- ✓ {b}" for b in brilla] + [""]
    if h:
        out += [f"### Ideas para pulir ({len(h)})", "", "| | Dónde | Qué | Sugerencia |", "|---|---|---|---|"]
        for x in h[:60]:
            marca = "↗" if x["nivel"] == "mejora" else "◆"
            out.append(f"| {marca} {REGLAS[x['regla']][1]} | `{x['archivo']}:{x['linea']}` | `{x['que'].replace('|', '/')}` | {x['sugerencia']} |")
        if len(h) > 60:
            out.append(f"\n…y {len(h) - 60} más.")
        out += ["", "↗ mejora de accesibilidad · ◆ idea de diseño. Para llevar un tema completo a tu CSS: "
                "`consejo aplicar propuesta.json app/globals.css`."]
    elif r["archivos"]:
        out.append("Todo en verde: nada que pulir en lo revisado. ✨")
    else:
        out.append("No hay archivos de estilos ni de marcado que revisar.")
    return "\n".join(out) + "\n"


def anotaciones(r):
    for x in r["hallazgos"][:50]:
        tipo = "warning" if x["nivel"] == "mejora" else "notice"
        msg = f"{REGLAS[x['regla']][1]}: {x['que']} → {x['sugerencia']}".replace("%", "%25").replace("\n", " ")
        print(f"::{tipo} file={x['archivo']},line={x['linea']},title=Guardián de diseño::{msg}")


def main(args):
    opciones, rutas, i = {}, [], 0
    while i < len(args):
        a = args[i]
        if a in ("--base", "--tokens", "--md"):
            if i + 1 >= len(args):
                print(f"Falta el valor de {a}")
                return 2
            opciones[a], i = args[i + 1], i + 2
            continue
        if a in ("-h", "--help"):
            print(__doc__.strip())
            return 0
        if a.startswith("--"):
            opciones[a] = True
        else:
            rutas.append(a)
        i += 1
    tokens = None
    if opciones.get("--tokens"):
        try:
            tokens = json.loads(pathlib.Path(opciones["--tokens"]).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as e:
            print(f"✗ No puedo leer los tokens: {e}")
            return 2
    r = revisar(rutas or ["."], opciones.get("--base"), tokens)
    if opciones.get("--json"):
        print(json.dumps(r, ensure_ascii=False, indent=2))
    else:
        texto = markdown(r)
        print(texto)
        if opciones.get("--md"):
            pathlib.Path(opciones["--md"]).write_text(texto, encoding="utf-8")
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
                f.write(texto)
        if os.environ.get("GITHUB_ACTIONS") == "true":
            anotaciones(r)
    mejoras = sum(x["nivel"] == "mejora" for x in r["hallazgos"])
    return 1 if opciones.get("--estricto") and mejoras else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
