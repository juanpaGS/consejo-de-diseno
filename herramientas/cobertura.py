#!/usr/bin/env python3
"""Cobertura del laboratorio: qué entradas del atlas se pueden ver en vivo y cuáles aún no.

    python3 herramientas/cobertura.py          # informe por categoría con las entradas sin demo
    python3 herramientas/cobertura.py --json

Lee SOPORTE y KITS de laboratorio/index.html (la fuente de verdad) y los compara con conocimiento/.
La prueba tests/test_laboratorio_cobertura.py usa estas funciones y vigila los mínimos.
"""
import json
import pathlib
import re
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CATEGORIAS = ["estilo", "tipografia", "color", "layout", "movimiento", "transicion", "efecto", "interaccion"]


def html():
    return (RAIZ / "laboratorio" / "index.html").read_text(encoding="utf-8")


def _bloque(texto, inicio):
    cuerpo = texto[texto.index(inicio):]
    return cuerpo[:cuerpo.index("};")]


def atlas():
    """{id: entrada} de toda la base de conocimiento."""
    out = {}
    for f in sorted((RAIZ / "conocimiento").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        for e in d.get("entradas", []):
            e.setdefault("categoria", d.get("categoria"))
            out[e["id"]] = e
    return out


def soporte(texto=None):
    """Piezas que el laboratorio sabe pintar, por categoría (el color: toda entrada con paleta)."""
    texto = texto or html()
    s = {g: json.loads(v) for g, v in re.findall(r"^\s*(\w+):\s*(\[[^\]]*\]),?$", _bloque(texto, "const SOPORTE = {"), re.M)}
    s["color"] = [i for i, e in atlas().items() if e["categoria"] == "color" and (e.get("parametros") or {}).get("paleta")]
    return s


def kits(texto=None):
    return {k: json.loads(v) for k, v in re.findall(r'^\s*"([a-z0-9-]+)":\s*(\[.*\]),$', _bloque(texto or html(), "const KITS = {"), re.M)}


def informe():
    a, s = atlas(), soporte()
    filas = []
    for g in CATEGORIAS:
        total = [i for i, e in a.items() if e["categoria"] == g]
        faltan = [i for i in total if i not in s[g]]
        filas.append({"categoria": g, "jugables": len(s[g]), "total": len(total), "cobertura": round(len(s[g]) / len(total), 3), "sin_demo": faltan})
    return filas


def main():
    filas = informe()
    if "--json" in sys.argv:
        print(json.dumps(filas, ensure_ascii=False, indent=2))
        return
    a = atlas()
    jug = sum(f["jugables"] for f in filas); tot = sum(f["total"] for f in filas)
    print(f"Laboratorio: {jug} de {tot} piezas visuales se ven en vivo ({jug / tot:.0%})\n")
    for f in filas:
        barra = "█" * round(f["cobertura"] * 20) + "·" * (20 - round(f["cobertura"] * 20))
        print(f"  {f['categoria']:<12} {barra} {f['jugables']:>3}/{f['total']:<3}")
        if f["sin_demo"]:
            print("               por hacer: " + ", ".join(a[i]["nombre"] for i in f["sin_demo"]))


if __name__ == "__main__":
    main()
