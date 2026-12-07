#!/usr/bin/env python3
"""Buscador de la base de conocimiento del Consejo de Diseño.

Sin dependencias: sólo Python 3.8+. La búsqueda es híbrida (ver busqueda.py).

Ejemplos:
  python3 herramientas/buscar.py "transicion cinematografica"
  python3 herramientas/buscar.py lujo --categoria estilo --limite 5
  python3 herramientas/buscar.py --agente retrofuturista
  python3 herramientas/buscar.py --id mov-scroll-parallax
  python3 herramientas/buscar.py --categorias
  python3 herramientas/buscar.py glitch --json
"""
import argparse
import json
import pathlib
import sys
import unicodedata

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import busqueda  # noqa: E402

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CONOCIMIENTO = RAIZ / "conocimiento"

# Peso de cada campo en la puntuación.
PESOS = {
    "id": 6, "nombre": 6, "nombre_en": 5, "etiquetas": 5, "subcategoria": 3,
    "resumen": 2, "esencia_visual": 2, "brilla_en": 2, "fortalezas": 1,
    "referentes": 1, "como_potenciarlo": 1, "implementacion": 1, "parametros": 1,
}

# Atajos de categoría aceptados en --categoria.
ALIAS = {
    "estilos": "estilo", "movimientos": "movimiento", "animacion": "movimiento",
    "animaciones": "movimiento", "transiciones": "transicion", "interacciones": "interaccion",
    "microinteracciones": "interaccion", "efectos": "efecto", "tipografias": "tipografia",
    "fuentes-tipograficas": "tipografia", "colores": "color", "paleta": "color",
    "paletas": "color", "layouts": "layout", "composicion": "layout", "productos": "producto",
    "fuentes": "fuente", "referencias": "fuente", "glosario": "concepto", "conceptos": "concepto",
}


def normalizar(texto):
    texto = unicodedata.normalize("NFKD", str(texto).lower())
    return "".join(c for c in texto if not unicodedata.combining(c))


def aplanar(valor):
    if isinstance(valor, dict):
        return " ".join(aplanar(v) for v in valor.values())
    if isinstance(valor, list):
        return " ".join(aplanar(v) for v in valor)
    return str(valor)


def cargar():
    entradas = []
    for archivo in sorted(CONOCIMIENTO.glob("*.json")):
        try:
            datos = json.loads(archivo.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            print(f"⚠ {archivo.name}: JSON inválido ({e})", file=sys.stderr)
            continue
        for e in datos.get("entradas", []):
            e.setdefault("categoria", datos.get("categoria", ""))
            e["_archivo"] = archivo.name
            entradas.append(e)
    return entradas


def puntuar(entrada, terminos, consulta_completa):
    total = 0
    for campo, peso in PESOS.items():
        if campo not in entrada:
            continue
        texto = normalizar(aplanar(entrada[campo]))
        if consulta_completa and consulta_completa in texto:
            total += peso * 3
        for t in terminos:
            if t in texto:
                total += peso
            elif len(t) > 6 and t[:6] in texto:  # raíz: cinematografica ≈ cinematico
                total += peso * 0.5
    return total


def formatear(e, detalle=False):
    lineas = [f"[{e['categoria']}] {e['nombre']} ({e.get('nombre_en', '')})  ·  id: {e['id']}"]
    lineas.append(f"   {e.get('resumen', '')}")
    if e.get("fortalezas"):
        lineas.append("   ✦ " + " | ".join(e["fortalezas"][:3]))
    if e.get("brilla_en"):
        lineas.append("   ◎ Brilla en: " + ", ".join(e["brilla_en"][:4]))
    if e.get("agentes_afines"):
        lineas.append("   ☺ Agentes: " + ", ".join(e["agentes_afines"]))
    if e.get("url"):
        lineas.append("   ↗ " + e["url"])
    if detalle:
        lineas.append(json.dumps({k: v for k, v in e.items() if not k.startswith("_")},
                                 ensure_ascii=False, indent=2))
    return "\n".join(lineas)


def main():
    ap = argparse.ArgumentParser(description="Busca en la base de conocimiento de diseño.")
    ap.add_argument("consulta", nargs="*", help="palabras a buscar (español o inglés)")
    ap.add_argument("--categoria", "-c", help="estilo, movimiento, transicion, interaccion, efecto, tipografia, color, layout, producto, concepto, fuente")
    ap.add_argument("--agente", "-a", help="filtra por agente afín (ej. minimalista-ma)")
    ap.add_argument("--id", help="muestra una entrada completa por id")
    ap.add_argument("--limite", "-n", type=int, default=10)
    ap.add_argument("--json", action="store_true", help="salida JSON (para agentes)")
    ap.add_argument("--categorias", action="store_true", help="lista categorías y conteos")
    args = ap.parse_args()

    entradas = cargar()

    if args.categorias:
        conteo = {}
        for e in entradas:
            conteo[e["categoria"]] = conteo.get(e["categoria"], 0) + 1
        for c, n in sorted(conteo.items()):
            print(f"{c:12} {n}")
        print(f"{'TOTAL':12} {len(entradas)}")
        return

    if args.id:
        for e in entradas:
            if e["id"] == args.id:
                if args.json:
                    print(json.dumps({k: v for k, v in e.items() if not k.startswith("_")}, ensure_ascii=False, indent=2))
                else:
                    print(formatear(e, detalle=True))
                return
        print(f"No existe el id «{args.id}».", file=sys.stderr)
        sys.exit(1)

    if args.categoria:
        cat = normalizar(args.categoria)
        cat = ALIAS.get(cat, cat)
        entradas = [e for e in entradas if normalizar(e["categoria"]) == cat]
    if args.agente:
        entradas = [e for e in entradas if args.agente in e.get("agentes_afines", [])]

    consulta = normalizar(" ".join(args.consulta)).strip()
    terminos = [t for t in consulta.split() if len(t) > 1]

    if terminos:
        # Búsqueda híbrida: BM25 + vectores de trigramas (+ embeddings de Ollama si los activas)
        elegidos = busqueda.Indice(entradas).buscar(consulta, args.limite)
    else:
        elegidos = entradas[: args.limite]

    if args.json:
        print(json.dumps([{k: v for k, v in e.items() if not k.startswith("_")} for e in elegidos],
                         ensure_ascii=False, indent=2))
        return
    if not elegidos:
        print("Sin resultados. Prueba sinónimos en inglés o --categorias para explorar.")
        return
    print("\n\n".join(formatear(e) for e in elegidos))


if __name__ == "__main__":
    main()
