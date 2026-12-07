#!/usr/bin/env python3
"""Genera skills/estilo-<familia>/SKILL.md a partir de las webs famosas de la base.
Uso:  python3 herramientas/generar_skills_familias.py
"""
import json, pathlib, shutil

R = pathlib.Path(__file__).resolve().parent.parent
FAMILIAS = {
    "cinematico-3d": ("Cinemático 3D", "experiencias WebGL inmersivas, cámaras que viajan, mundos navegables y escenas de cine en tiempo real", ["arquitecto-espacial", "director-cinematico"]),
    "producto-hardware": ("Producto y hardware", "productos físicos presentados como estrellas: scroll que revela el objeto, fotografía de estudio, tipografía precisa y storytelling técnico", ["director-cinematico", "tipografo-suizo"]),
    "precision-saas": ("Precisión SaaS", "software presentado con oficio: modo oscuro refinado, brillos sutiles, la interfaz como objeto, bento grids y microinteracciones exactas", ["poeta-de-datos", "tipografo-suizo"]),
    "editorial-lujo": ("Editorial de lujo", "moda, cosmética y hospitalidad premium: fotografía protagonista, serifas de contraste, ritmo lento y mucho aire", ["alta-costura-editorial", "minimalista-ma"]),
    "brutalista-experimental": ("Brutalista y experimental", "webs que rompen convenciones: estructura cruda, tipografía extrema, humor, interfaces que sorprenden", ["brutalista-digital", "maximalista-pop"]),
    "ludico-ilustrado": ("Lúdico e ilustrado", "marcas queridas por su personalidad: ilustración propia, personajes, color, física y celebraciones", ["jugueton-ludico", "maximalista-pop", "artesano-organico"]),
    "retro-digital": ("Retro digital", "nostalgia de sistemas operativos, consolas y web temprana reinterpretada con oficio actual", ["retrofuturista", "jugueton-ludico"]),
    "minimal-sereno": ("Minimal sereno", "silencio, precisión y materiales: menos elementos, cada uno perfecto, con microinteracciones finísimas", ["minimalista-ma", "tipografo-suizo"]),
    "narrativa-datos": ("Narrativa de datos", "periodismo visual y explicaciones interactivas: scrollytelling, gráficos que se construyen y datos con emoción", ["poeta-de-datos", "director-cinematico"]),
    "estudio-creativo": ("Estudio creativo", "agencias y portfolios premiados: transiciones de página memorables, cursores, tipografía cinética y WebGL al servicio de la marca", ["director-cinematico", "brutalista-digital", "arquitecto-espacial"]),
}


def main():
    sitios = []
    for f in sorted((R / "conocimiento").glob("sitios-*.json")):
        sitios += json.loads(f.read_text(encoding="utf-8"))["entradas"]
    for d in (R / "skills").glob("estilo-*"):
        shutil.rmtree(d)
    for fam, (titulo, esencia, voces) in FAMILIAS.items():
        miembros = [s for s in sitios if s.get("subcategoria") == fam]
        if not miembros:
            continue
        nombres = ", ".join(s["nombre"] for s in miembros)
        fichas = "\n".join(
            f"### {s['nombre']} (`{s['id']}`)\n{s['resumen']}\n\n- **Firma:** {s.get('firma', '')}\n"
            + "".join(f"- {l}\n" for l in s.get("lecciones", []))
            + f"- Laboratorio: `laboratorio/index.html?sitio={s['id']}`\n"
            for s in miembros)
        texto = f"""---
name: estilo-{fam}
description: {json.dumps(f"Diseña en la familia de estilo «{titulo}» ({esencia}). Referentes en la base: {nombres}. Úsala cuando el usuario quiera que su web o app se sienta como estas webs o pida ese tipo de estética.", ensure_ascii=False)}
---

# Familia de estilo: {titulo}

**Esencia:** {esencia}.

**Voces del consejo más afines:** {", ".join(f"`{v}`" for v in voces)}.

## Cómo usar esta familia
1. Localiza la raíz del repositorio (carpeta con `conocimiento/ESQUEMA.md`).
2. Lee el brief del usuario y elige **1–3 referentes** de abajo cuyo ADN encaje con su concepto.
3. Para cada referente elegido, sigue la skill `adaptar-estilo` (lee su ficha completa con
   `python3 herramientas/buscar.py --id <id>`).
4. Propón **una mezcla propia**: lo mejor de cada referente reinterpretado para el proyecto, con
   el formato de `docs/formato-propuesta.md` (animaciones, transiciones y versión serena incluidas).
5. Si el usuario quiere contraste, invoca la skill `consejo-de-diseno` incluyendo las voces afines
   de esta familia y al menos una voz de otra familia.
6. Contenido siempre original: sin logos, textos, imágenes ni código de las marcas de referencia.

## Referentes ({len(miembros)})

{fichas}"""
        dest = R / "skills" / f"estilo-{fam}"
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "SKILL.md").write_text(texto, encoding="utf-8")
        print(f"✓ estilo-{fam} · {len(miembros)} referentes")


if __name__ == "__main__":
    main()
