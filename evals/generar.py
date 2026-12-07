"""Genera una ejecución reproducible en ejemplos/<nombre>/ (consejo o prompt plano).

  python3 evals/generar.py --condicion consejo --salida ejemplos/2027-01-consejo
  python3 evals/generar.py --condicion plano   --salida ejemplos/2027-01-plano --briefs todos

Por defecto usa los briefs marcados como «experimento» en evals/briefs.json. Después:
  python3 evals/ejecutar.py     # mide y actualiza ejemplos/RESULTADOS.md
Necesita el SDK (pip install anthropic) y credenciales (`ant auth login` o ANTHROPIC_API_KEY).
"""
import argparse
import datetime
import json
import pathlib
import subprocess
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "evals"))
import llm  # noqa: E402

COLOR = {"type": "string", "pattern": "^#[0-9a-f]{6}$"}
PROPUESTA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["voz", "nombre", "concepto", "fondo", "texto", "acento", "superficie", "display", "body",
                 "peso", "radio_px", "sombra", "easing", "duracion_ms", "conceptos"],
    "properties": {
        "voz": {"type": "string"}, "nombre": {"type": "string"}, "concepto": {"type": "string"},
        "fondo": COLOR, "texto": COLOR, "acento": COLOR, "superficie": COLOR,
        "display": {"type": "string"}, "body": {"type": "string"},
        "peso": {"type": "integer"}, "radio_px": {"type": "number"},
        "sombra": {"type": "string"}, "easing": {"type": "string"},
        "duracion_ms": {"type": "array", "items": {"type": "integer"}},
        "conceptos": {"type": "array", "items": {"type": "string"}},
    },
}
ESQUEMA = {"type": "object", "additionalProperties": False, "required": ["propuestas"],
           "properties": {"propuestas": {"type": "array", "items": PROPUESTA}}}

FORMATO = ("Devuelve exactamente 3 propuestas. Colores en hex de 6 cifras en minúscula; «display» y «body» son "
           "familias tipográficas; «peso» es el peso de los titulares; «duracion_ms» es [mínimo, máximo]. "
           "Contenido original, sin marcas reales.")


def sistema_consejo():
    reglas = (RAIZ / "docs" / "reglas-del-consejo.md").read_text(encoding="utf-8")
    voces = json.loads((RAIZ / "herramientas" / "agentes.json").read_text(encoding="utf-8"))["artistas"]
    lineas = [f"- {v['id']}: {v['manifiesto']} Reglas duras: {json.dumps(v['reglas'], ensure_ascii=False)}" for v in voces]
    catalogo = []
    for f in sorted((RAIZ / "conocimiento").glob("*.json")):
        for e in json.loads(f.read_text(encoding="utf-8")).get("entradas", []):
            catalogo.append(f"{e['id']} · {e['nombre']}")
    return ("Eres el Consejo de Diseño. Sigue sus reglas:\n\n" + reglas +
            "\n\nVoces artísticas (respeta sus reglas duras: evita, exige, easing, duración, densidad, radio máximo, firma):\n"
            + "\n".join(lineas) +
            "\n\nPara cada brief: redáctalo como haría el estratega, elige 3 voces con miradas opuestas (al menos una "
            "inesperada) y que cada una proponga una dirección con su firma. El texto debe llegar a 4.5:1 sobre el fondo. "
            "En «voz» pon el id de la voz. En «conceptos» cita de 1 a 4 ids de este catálogo (solo ids que existan):\n"
            + "\n".join(catalogo))


SISTEMA_PLANO = "Eres diseñador o diseñadora de producto."


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--condicion", choices=["consejo", "plano"], required=True)
    ap.add_argument("--salida", required=True, help="carpeta nueva dentro de ejemplos/")
    ap.add_argument("--briefs", default="experimento", help="«experimento», «todos» o ids separados por comas")
    ap.add_argument("--modelo", default=llm.MODELO)
    a = ap.parse_args()

    todos = json.loads((RAIZ / "evals" / "briefs.json").read_text(encoding="utf-8"))["briefs"]
    if a.briefs == "experimento":
        briefs = [b for b in todos if b.get("experimento")]
    elif a.briefs == "todos":
        briefs = todos
    else:
        pedidos = set(a.briefs.split(","))
        briefs = [b for b in todos if b["id"] in pedidos]
    salida = pathlib.Path(a.salida)
    if salida.exists():
        raise SystemExit(f"{salida} ya existe: las ejecuciones no se sobrescriben, usa otro nombre")

    sistema = sistema_consejo() if a.condicion == "consejo" else SISTEMA_PLANO
    cli, propuestas, servido = llm.cliente(), [], set()
    for b in briefs:
        print(f"· {b['id']}…", flush=True)
        pedido = f"Brief: {b['brief']}\n\nPropón 3 direcciones de diseño visual distintas para su web o app. {FORMATO}"
        datos, modelo = llm.pedir_json(sistema, pedido, ESQUEMA, modelo=a.modelo, cli=cli)
        servido.add(modelo)
        for p in datos["propuestas"][:3]:
            if a.condicion == "plano":
                p["voz"], p["conceptos"] = "plano", []
            propuestas.append({"brief": b["id"], **p})

    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=RAIZ, capture_output=True, text=True).stdout.strip()
    salida.mkdir(parents=True)
    manifest = {
        "condicion": a.condicion, "modelo": ", ".join(sorted(servido)), "commit": commit or "?",
        "fecha": datetime.date.today().isoformat(), "briefs": [b["id"] for b in briefs],
        "metodo": ("Generado con evals/generar.py: reglas del consejo, voces con reglas duras y catálogo de ids en el sistema."
                   if a.condicion == "consejo" else
                   "Generado con evals/generar.py: prompt plano «propón 3 direcciones de diseño distintas», sin el repositorio."),
        "salida": "Formato compacto común (ver evals/metricas.py).",
    }
    (salida / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (salida / "propuestas.json").write_text(json.dumps(propuestas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ {len(propuestas)} propuestas en {salida}. Ahora: python3 evals/ejecutar.py")


if __name__ == "__main__":
    main()
