#!/usr/bin/env python3
"""Empaqueta conocimiento/*.json y los agentes en explorador/datos.js
para que explorador/index.html funcione incluso abierto como archivo local.

Uso:  python3 herramientas/construir_explorador.py
"""
import json
import pathlib
import re

RAIZ = pathlib.Path(__file__).resolve().parent.parent


def main():
    categorias = []
    for archivo in sorted((RAIZ / "conocimiento").glob("*.json")):
        datos = json.loads(archivo.read_text(encoding="utf-8"))
        categorias.append(datos)
    voces = json.loads((RAIZ / "herramientas" / "agentes.json").read_text(encoding="utf-8"))["artistas"]
    REGLAS = {v["id"]: v.get("reglas", {}) for v in voces}  # se muestran en el laboratorio («Esta voz evita…»)
    agentes = []
    for md in sorted((RAIZ / "agents").glob("*.md")):
        texto = md.read_text(encoding="utf-8")
        titulo = re.search(r"^# (.+)$", texto, re.M)
        manifiesto = re.search(r"^> (.+)$", texto, re.M)
        reglas = REGLAS.get(md.stem, {})
        agentes.append({
            "id": md.stem,
            "titulo": titulo.group(1) if titulo else md.stem,
            "manifiesto": manifiesto.group(1) if manifiesto else "",
            **({"evita": reglas["evita"], "exige": reglas["exige"], "firma": reglas["firma"]} if reglas else {}),
        })
    salida = RAIZ / "explorador" / "datos.js"
    salida.write_text(
        "window.DATOS = " + json.dumps({"categorias": categorias, "agentes": agentes}, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )
    total = sum(len(c.get("entradas", [])) for c in categorias)
    print(f"✓ {salida.relative_to(RAIZ)} · {total} entradas · {len(agentes)} agentes")


if __name__ == "__main__":
    main()
