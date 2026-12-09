# Cómo contribuir

¡Gracias! Este atlas crece con cada estilo, técnica y referencia que aportes.

## Añadir una entrada
La forma más rápida: el [taller «tu ficha en 10 minutos»](explorador/taller.html) (en la demo pública,
`explorador/taller.html`). Te guía en cinco pasos, revisa la ficha con las mismas reglas que
`validar.py` y la envía como issue. Si prefieres hacerlo a mano:

1. Elige el archivo de `conocimiento/` según la categoría.
2. Sigue [`conocimiento/ESQUEMA.md`](conocimiento/ESQUEMA.md): `id` único con prefijo, nombre en
   español e inglés, resumen, fortalezas, dónde brilla y etiquetas bilingües.
3. Escribe en positivo: por qué atrae, dónde brilla y cómo llevarlo a su mejor versión. Nada de
   "contras".
4. Incluye parámetros concretos (hex, fuentes libres, duraciones, easings) y, si puedes, un snippet.
5. Ejecuta:
   ```bash
   python3 herramientas/validar.py
   python3 herramientas/construir_explorador.py
   ```

## Añadir una voz artística
1. Añade un objeto a `herramientas/agentes.json` (copia uno existente como plantilla).
2. `python3 herramientas/generar_agentes.py`
3. Añade su `id` a la lista de `conocimiento/ESQUEMA.md`, a la skill y al README.
4. Asigna la voz como `agentes_afines` en las entradas que defendería.

## Añadir una fuente
Galerías, repos, libros o guías que recopilan buen diseño van en `conocimiento/fuentes.json`
con su `url` real.

## Añadir una web famosa por su diseño
1. Añade una entrada a `conocimiento/sitios-*.json` siguiendo la sección `sitio` de
   [`conocimiento/ESQUEMA.md`](conocimiento/ESQUEMA.md): `adn` (con ids de
   `laboratorio/soportados.json`), `firma`, `lecciones` y `prompt_adaptacion`.
2. Describe sólo el lenguaje visual públicamente observable. Nada de logos, textos ni assets.
3. Ejecuta:
   ```bash
   python3 herramientas/validar.py
   python3 herramientas/generar_skills_familias.py
   python3 herramientas/construir_explorador.py
   ```
