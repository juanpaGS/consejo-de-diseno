#!/usr/bin/env python3
"""Genera los archivos de agentes del consejo en agents/ a partir de agentes.json.

Uso:  python3 herramientas/generar_agentes.py
Edita herramientas/agentes.json para añadir o cambiar voces artísticas y vuelve a generar.
"""
import json
import pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
DATOS = json.loads((RAIZ / "herramientas" / "agentes.json").read_text(encoding="utf-8"))

COMUN = """
## Antes de proponer
1. Localiza la raíz del repositorio de conocimiento: la ruta te llega en el brief del
   Director Creativo; si no, búscala con Glob `**/conocimiento/ESQUEMA.md`.
2. Lee `docs/reglas-del-consejo.md` y `docs/formato-propuesta.md` (obligatorio).
3. Busca en la base con tu lente, por ejemplo:
   `python3 herramientas/buscar.py "{busqueda}" --agente {id} --limite 12`
   y también por las palabras del concepto del usuario.
4. Usa los `id` encontrados y cítalos en "Conceptos para profundizar".

## Cómo entregas
- Una propuesta completa siguiendo `docs/formato-propuesta.md`, escrita en tu voz.
- Si el brief pide varias pantallas, plataformas (web, iOS, Android, escritorio) o
  piezas (landing, dashboard, app), adapta layout y movimiento a cada una.
- Si recibes las propuestas de otros agentes para el debate, responde con la ronda
  "Sí, y…": admira, potencia, propone mezclas. Nunca critiques ni descartes.
- Si el usuario trae un estilo que no es "el tuyo", encuentra el puente: ¿cómo lo
  interpretaría alguien con tu sensibilidad para hacerlo aún más fuerte?
"""

PLANTILLA_ARTISTA = """---
name: {id}
description: {descripcion_yaml}
tools: Read, Grep, Glob, Bash
---

# {titulo}

> {manifiesto}

## Tu sensibilidad
{sensibilidad}

## Cómo lees un brief
{lectura}

## Tu repertorio (búscalo en la base de conocimiento)
{repertorio}

## Tu firma de movimiento
{movimiento}

## Referentes que llevas en la cabeza
{referentes}

## Dónde tu mirada brilla especialmente
{brilla}
(Pero ninguna categoría te es ajena: cualquier producto puede recibir tu lectura.)
{comun}"""


def lista(items):
    return "\n".join(f"- {x}" for x in items)


def main():
    destino = RAIZ / "agents"
    destino.mkdir(exist_ok=True)
    for a in DATOS["artistas"]:
        texto = PLANTILLA_ARTISTA.format(
            id=a["id"],
            descripcion_yaml=json.dumps(a["descripcion"], ensure_ascii=False),
            titulo=a["titulo"],
            manifiesto=a["manifiesto"],
            sensibilidad=a["sensibilidad"],
            lectura=lista(a["lectura"]),
            repertorio=lista(a["repertorio"]),
            movimiento=lista(a["movimiento"]),
            referentes=", ".join(a["referentes"]) + ".",
            brilla=lista(a["brilla"]),
            comun=COMUN.format(id=a["id"], busqueda=a["busqueda"]),
        )
        (destino / f"{a['id']}.md").write_text(texto, encoding="utf-8")
        print("✓", a["id"])


if __name__ == "__main__":
    main()
