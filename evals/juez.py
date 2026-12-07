"""Juez LLM a ciegas: valora el encaje con el brief, la originalidad y la coherencia de cada propuesta.

  python3 evals/juez.py ejemplos/2026-12-consejo ejemplos/2026-12-plano

Mezcla las propuestas de las ejecuciones que le pases, les quita la voz y la condición, y pide
notas de 1 a 5. No bloquea el CI (el gusto no es determinista): corre en el flujo `juez.yml`
a mano y guarda evals/juez-<fecha>.json. Necesita `pip install anthropic` y credenciales.
"""
import datetime
import json
import pathlib
import random
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "evals"))
import llm  # noqa: E402

CRITERIOS = ("encaje", "originalidad", "coherencia")
ESQUEMA = {
    "type": "object", "additionalProperties": False, "required": ["notas"],
    "properties": {"notas": {"type": "array", "items": {
        "type": "object", "additionalProperties": False,
        "required": ["clave", *CRITERIOS, "comentario"],
        "properties": {"clave": {"type": "string"}, "comentario": {"type": "string"},
                       **{c: {"type": "integer"} for c in CRITERIOS}}}}},
}
SISTEMA = ("Eres jurado de un concurso de dirección de arte. Valoras propuestas de diseño anónimas para un brief. "
           "Para cada una da notas enteras de 1 a 5: «encaje» (responde a lo que pide el brief y a su público), "
           "«originalidad» (se aleja de la interfaz genérica sin perder función) y «coherencia» (colores, tipografía, "
           "forma y movimiento cuentan la misma historia). Comentario de una frase, en positivo: qué la haría aún mejor.")
CAMPOS = ("nombre", "concepto", "fondo", "texto", "acento", "superficie", "display", "body", "peso", "radio_px",
          "sombra", "easing", "duracion_ms")


def main(carpetas, semilla=7):
    if not carpetas:
        print(__doc__.strip())
        return 2
    briefs = {b["id"]: b for b in json.loads((RAIZ / "evals" / "briefs.json").read_text(encoding="utf-8"))["briefs"]}
    por_brief = {}
    for c in carpetas:
        d = pathlib.Path(c)
        cond = json.loads((d / "manifest.json").read_text(encoding="utf-8"))["condicion"]
        for p in json.loads((d / "propuestas.json").read_text(encoding="utf-8")):
            por_brief.setdefault(p["brief"], []).append((d.name, cond, p))
    azar, cli, filas = random.Random(semilla), llm.cliente(), []
    for b, items in sorted(por_brief.items()):
        azar.shuffle(items)
        anonimas = {f"P{i + 1}": it for i, it in enumerate(items)}
        texto = "\n".join(f"{k}: {json.dumps({c: it[2].get(c) for c in CAMPOS}, ensure_ascii=False)}" for k, it in anonimas.items())
        datos, modelo = llm.pedir_json(SISTEMA, f"Brief: {briefs[b]['brief']}\n\nPropuestas:\n{texto}", ESQUEMA, cli=cli)
        for n in datos["notas"]:
            if n["clave"] in anonimas:
                run, cond, p = anonimas[n["clave"]]
                filas.append({"brief": b, "ejecucion": run, "condicion": cond, "nombre": p["nombre"], "juez": modelo,
                              **{c: n[c] for c in CRITERIOS}, "comentario": n["comentario"]})
        print(f"· {b}: {len(datos['notas'])} notas", flush=True)
    medias = {}
    for cond in sorted({f["condicion"] for f in filas}):
        sub = [f for f in filas if f["condicion"] == cond]
        medias[cond] = {c: round(sum(f[c] for f in sub) / len(sub), 2) for c in CRITERIOS}
    salida = RAIZ / "evals" / f"juez-{datetime.date.today().isoformat()}.json"
    salida.write_text(json.dumps({"medias": medias, "notas": filas}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for cond, m in medias.items():
        print(f"{cond:<8} " + "  ".join(f"{c} {v}" for c, v in m.items()))
    print(f"✓ {salida.relative_to(RAIZ)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
