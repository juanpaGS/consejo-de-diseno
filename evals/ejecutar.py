"""Mide las ejecuciones guardadas en ejemplos/ y publica la tabla «Consejo frente a un prompt plano».

Uso:
  python3 evals/ejecutar.py              # recalcula evals/resultados.json y ejemplos/RESULTADOS.md
  python3 evals/ejecutar.py --comprobar  # CI: umbrales para las ejecuciones del consejo y tabla al día

Cada ejecución es una carpeta ejemplos/<nombre>/ con:
  manifest.json    condición (consejo | plano), modelo, commit, fecha, briefs y método
  propuestas.json  lista de propuestas compactas (ver evals/metricas.py)
"""
import json
import pathlib
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "evals"))
sys.path.insert(0, str(RAIZ / "herramientas"))
import metricas  # noqa: E402
import contrato  # noqa: E402

EJEMPLOS = RAIZ / "ejemplos"
RESULTADOS = RAIZ / "evals" / "resultados.json"
TABLA = EJEMPLOS / "RESULTADOS.md"

# Lo mínimo que tiene que cumplir el consejo. Bloquea el CI.
UMBRALES = {
    "validas": (">=", 1.0),
    "aa_texto": (">=", 1.0),
    "ids_validos": (">=", 1.0),
    "divergencia": (">=", 15.0),
    "genericidad": ("<=", 0.3),
    "distinguible": (">=", 0.9),
    "divergencia_minima": (">=", 0.5),
    "sello": (">=", 85),
}

FILAS = [
    ("sello", "Sello de calidad (0–100)", "int", "más es mejor"),
    ("validas", "Propuestas válidas", "%", "más es mejor"),
    ("aa_texto", "Texto legible (WCAG AA ≥ 4.5:1)", "%", "más es mejor"),
    ("acento_visible", "Acento visible sobre el fondo (≥ 3:1)", "%", "más es mejor"),
    ("distinguible", "Acento distinguible con daltonismo (protanopia, deuteranopia, tritanopia y sin color)", "%", "más es mejor"),
    ("ids_validos", "Conceptos citados que existen en la base", "%", "más es mejor"),
    ("divergencia", "Divergencia entre propuestas (ΔE OKLab medio)", "num", "más es mejor"),
    ("diversidad_tipografica", "Diversidad tipográfica (familias distintas / propuestas)", "%", "más es mejor"),
    ("genericidad", "Genericidad (tópicos por propuesta, 0–1)", "num", "menos es mejor"),
    ("divergencia_multi", "Divergencia multidimensional (color, tipografía, radio, movimiento; 0–1)", "num", "más es mejor"),
    ("divergencia_minima", "Divergencia del brief que menos diverge (0–1)", "num", "más es mejor"),
]


def valor(resumen, k):
    return resumen["sello"]["total"] if k == "sello" else resumen[k]


def ejecuciones():
    ids = contrato.ids_de_la_base()
    for d in sorted(p for p in EJEMPLOS.iterdir() if (p / "manifest.json").is_file()):
        manifest = json.loads((d / "manifest.json").read_text(encoding="utf-8"))
        props = json.loads((d / "propuestas.json").read_text(encoding="utf-8"))
        yield d.name, manifest, metricas.resumen(props, ids)


def _fmt(v, tipo):
    if v is None:
        return "—"
    if tipo == "int":
        return str(v)
    return f"{v * 100:.0f} %" if tipo == "%" else f"{v:.2f}"


def tabla(runs):
    consejo = [r for r in runs if r["manifest"]["condicion"] == "consejo"]
    plano = [r for r in runs if r["manifest"]["condicion"] == "plano"]
    out = ["# Consejo frente a un prompt plano", "",
           "Generado por `python3 evals/ejecutar.py`; no lo edites a mano. Métricas deterministas de",
           "[`evals/metricas.py`](../evals/metricas.py): no opinan sobre el gusto, solo miden si las propuestas",
           "son válidas, legibles, distintas entre sí y si caen en los tópicos de la interfaz por defecto",
           "(Inter/Roboto, acento violeta, fondo blanco puro, radio de 8–16 px, easing por defecto).", ""]
    pares = [(c, p) for c in consejo for p in plano if c["manifest"]["briefs"] == p["manifest"]["briefs"]]
    for c, p in pares:
        mc, mp = c["manifest"], p["manifest"]
        out += [f"## {mc['fecha']} · {len(mc['briefs'])} briefs · {mc['modelo']} · commit `{mc['commit']}`", "",
                f"| Métrica | Consejo (`{c['nombre']}`) | Prompt plano (`{p['nombre']}`) | |",
                "|---|---|---|---|"]
        for k, etiqueta, tipo, sentido in FILAS:
            out.append(f"| {etiqueta} | {_fmt(valor(c['resumen'], k), tipo)} | {_fmt(valor(p['resumen'], k), tipo)} | {sentido} |")
        out += ["", "Desglose del sello (legibilidad /35 · originalidad /25 · divergencia /25 · rigor /15):", "",
                "| Parte | Consejo | Plano |", "|---|---|---|"]
        for k in metricas.PESOS:
            out.append(f"| {k} | {c['resumen']['sello']['desglose'][k]} | {p['resumen']['sello']['desglose'][k]} |")
        out += ["", "Tópicos encontrados (número de propuestas):", "",
                "| Tópico | Consejo | Plano |", "|---|---|---|"]
        for k in metricas.BANDERAS:
            out.append(f"| `{k}` | {c['resumen']['banderas'][k]} | {p['resumen']['banderas'][k]} |")
        out += ["", "Divergencia por brief (ΔE OKLab medio de color · divergencia multidimensional 0–1):", "",
                "| Brief | Consejo | Plano |", "|---|---|---|"]
        for b in mc["briefs"]:
            gc = c["resumen"]["por_brief"].get(b, {})
            gp = p["resumen"]["por_brief"].get(b, {})
            out.append(f"| `{b}` | {_fmt(gc.get('divergencia'), 'num')} · {_fmt(gc.get('divergencia_multi'), 'num')} "
                       f"| {_fmt(gp.get('divergencia'), 'num')} · {_fmt(gp.get('divergencia_multi'), 'num')} |")
        out += ["", f"**Consejo:** {mc['metodo']}  ", f"**Plano:** {mp['metodo']}", ""]
    out += ["## Cómo leerlo", "",
            "- El sello suma legibilidad (35), originalidad (25), divergencia (25, la del brief que menos diverge) y",
            "  rigor (15, conceptos citados que existen en la base). La misma fórmula vive en `evals/metricas.py` y",
            "  `laboratorio/metricas.js`, y el laboratorio la enseña en cada propuesta.",
            "- Es una muestra pequeña (5 briefs × 3 propuestas por condición, una sola tirada): indica una tendencia,",
            "  no demuestra nada por sí sola. Las dos condiciones usan el mismo modelo, los mismos briefs y el mismo",
            "  formato de salida; solo cambia el proceso.",
            "- Las propuestas en bruto están en cada carpeta, para que cualquiera pueda revisarlas o volver a medirlas.",
            "- El gusto lo valora aparte un juez LLM (`evals/juez.py`, flujo `juez.yml`), que no bloquea el CI.",
            "- Repite el experimento con otro modelo: `python3 evals/generar.py --condicion consejo --salida ejemplos/<nombre>`.", ""]
    return "\n".join(out)


def calcular():
    runs = [{"nombre": n, "manifest": m, "resumen": r} for n, m, r in ejecuciones()]
    return runs, tabla(runs)


def comprobar(runs, texto):
    fallos = []
    for r in runs:
        if r["manifest"]["condicion"] != "consejo":
            continue
        for k, (op, lim) in UMBRALES.items():
            v = valor(r["resumen"], k)
            ok = v is not None and (v >= lim if op == ">=" else v <= lim)
            if not ok:
                fallos.append(f"{r['nombre']}: {k} = {v} (umbral {op} {lim})")
    if not TABLA.is_file() or TABLA.read_text(encoding="utf-8") != texto:
        fallos.append("ejemplos/RESULTADOS.md no está al día: ejecuta python3 evals/ejecutar.py")
    return fallos


def main(args):
    runs, texto = calcular()
    if "--comprobar" in args:
        fallos = comprobar(runs, texto)
        for f in fallos:
            print("✗", f)
        if not fallos:
            print(f"✓ {sum(r['manifest']['condicion'] == 'consejo' for r in runs)} ejecución(es) del consejo dentro de los umbrales")
        return 1 if fallos else 0
    RESULTADOS.write_text(json.dumps(runs, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    TABLA.write_text(texto, encoding="utf-8")
    for r in runs:
        s = r["resumen"]
        print(f"{r['nombre']:<22} divergencia {s['divergencia']}  genericidad {s['genericidad']}  AA {s['aa_texto']}  ids {s['ids_validos']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
