# AGENTS.md — Consejo de Diseño

Instrucciones para cualquier agente de IA (Claude Code, Codex, Cursor, Gemini CLI, Copilot…)
que trabaje con este repositorio o lo use para diseñar.

## Cuando el usuario pida diseñar, rediseñar, animar o dar estilo
Sigue el proceso de [`skills/consejo-de-diseno/SKILL.md`](skills/consejo-de-diseno/SKILL.md):

1. Lee [`docs/reglas-del-consejo.md`](docs/reglas-del-consejo.md) y [`docs/formato-propuesta.md`](docs/formato-propuesta.md).
2. Redacta el brief como lo haría [`agents/estratega-de-concepto.md`](agents/estratega-de-concepto.md).
3. Elige 3–5 voces de `agents/` con miradas opuestas (al menos una inesperada).
4. Si tu herramienta admite subagentes, lánzalos en paralelo con el archivo de cada voz como
   instrucciones. Si no, **adopta cada voz por turnos**, leyendo su archivo antes de escribir.
5. Haz la ronda de debate "Sí, y…" entre voces.
6. Especifica el movimiento como [`agents/ingeniero-de-movimiento.md`](agents/ingeniero-de-movimiento.md).
7. Sintetiza como [`agents/director-creativo.md`](agents/director-creativo.md).

## Cuando el usuario quiera el estilo de una web conocida
Sigue [`skills/adaptar-estilo/SKILL.md`](skills/adaptar-estilo/SKILL.md) (o `skills/estilo-<familia>/`
si nombra un tipo de estética). Contenido siempre original; nunca marca, logos ni textos ajenos.

## Base de conocimiento
- `conocimiento/*.json`, esquema en [`conocimiento/ESQUEMA.md`](conocimiento/ESQUEMA.md).
- Búsqueda: `python3 herramientas/buscar.py "<consulta>" [--categoria X] [--agente Y] [--json]`.

## Si modificas el repositorio
- Ejecuta `python3 herramientas/validar.py` antes de terminar (debe salir sin errores).
- Si tocas `conocimiento/` o `agents/`, regenera el explorador: `python3 herramientas/construir_explorador.py`.
- Si tocas `conocimiento/sitios-*.json`, regenera las skills de familia: `python3 herramientas/generar_skills_familias.py`.
- Piezas nuevas para el laboratorio: añade el `id` a `laboratorio/soportados.json` y su CSS/JS en `laboratorio/index.html`.
- Las voces artísticas se generan desde `herramientas/agentes.json` con `herramientas/generar_agentes.py`; no edites a mano sus `.md`.
- Tono: siempre positivo, sin "debilidades" ni "contras"; nunca rechazar estilos.
