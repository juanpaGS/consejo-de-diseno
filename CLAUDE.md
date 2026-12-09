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

## Cuando el usuario quiera cambiar algo que ya tiene (web, app, servicio)
Sigue [`skills/personalizar-proyecto/SKILL.md`](skills/personalizar-proyecto/SKILL.md): diagnóstico
(código, `python3 herramientas/analizar_web.py <url>`, capturas o plan del laboratorio) → dirección
(consejo en modo rápido) → plan de cambios más allá de lo visual → aplicación por pasos.

## Base de conocimiento
- `conocimiento/*.json`, esquema en [`conocimiento/ESQUEMA.md`](conocimiento/ESQUEMA.md).
- Búsqueda: `python3 herramientas/buscar.py "<consulta>" [--categoria X] [--agente Y] [--json]` (híbrida, ver `herramientas/busqueda.py`).
- Si tu herramienta admite MCP, usa el servidor `herramientas/mcp_servidor.py` (`buscar`, `ficha`, `analizar_web`, `exportar_tokens`, `aplicar_tokens`, `leer_tokens`, `revisar_accesibilidad`; las voces como prompts y las fichas como resources).
- Para llevar una propuesta al tema real de un proyecto: `python3 herramientas/aplicar_tokens.py <propuesta.json> <css|tailwind.config>` (diff; `--escribir` para guardar). Para revisar el diseño de un PR: `python3 herramientas/guardian.py --base origin/main`.

## Si modificas el repositorio
- Ejecuta `python3 herramientas/validar.py`, `python3 -m unittest discover -s tests` y `node --test tests/*.test.mjs` antes de terminar (deben salir sin errores).
- Las propuestas del consejo terminan en un bloque JSON `consejo-de-diseno/propuesta@1`; valídalo con `python3 herramientas/contrato.py <archivo>` (esquema en `docs/propuesta.schema.json`).
- Si tocas `conocimiento/` o `agents/`, regenera el explorador: `python3 herramientas/construir_explorador.py`.
- Si tocas `conocimiento/sitios-*.json`, regenera las skills de familia: `python3 herramientas/generar_skills_familias.py`.
- Piezas nuevas para el laboratorio: añade el `id` a `SOPORTE` en `laboratorio/index.html` y a `laboratorio/soportados.json`, con su CSS/JS (y su kit en `KITS` si es un estilo). `python3 herramientas/cobertura.py` dice qué falta; `tests/test_laboratorio_cobertura.py` lo vigila.
- El asistente del laboratorio (pestañas, importación, contenido, revisión, exportación) vive en `laboratorio/asistente.js` y `asistente.css`; usa la API `window.LAB` que expone `index.html`. La vista «Tu página» (el proyecto real del usuario con el diseño aplicado encima) vive en `laboratorio/tu-pagina.js`, y el motor que la rediseña desde dentro, aislado y por `postMessage`, en `laboratorio/tu-pagina-motor.js` (nunca accedas al documento del iframe desde el laboratorio; ver `SECURITY.md`). Si cambias archivos del laboratorio, ejecuta `python3 herramientas/versionar.py`: recalcula los `?v=` de caché por hash (también el del motor, en `tu-pagina.js`). Los tokens (CSS, DTCG, Tailwind v4, Figma) salen de un único generador, `laboratorio/tokens.js`.
- Las webs de ejemplo de la demo (flujo «Exprés», `?demo=<nombre>`) viven en `laboratorio/demos/`: marcas inventadas, sin scripts ni recursos externos; si añades una, regístrala en `DEMOS` de `asistente.js`. El GIF del README se graba con `node herramientas/grabar_demo.mjs` (Playwright, solo para grabar).
- Comunidad (postal, votos por enlace, torneo semanal, álbum y taller de fichas): la lógica pura vive en
  `laboratorio/comunidad.js` (probada en `tests/comunidad.test.mjs`); la postal en `laboratorio/postal.js`.
  Las reglas del taller deben coincidir con `herramientas/validar.py` (`tests/test_hito9.py` lo comprueba).
- Antes/después medible: `node herramientas/capturar.mjs` (Playwright, solo para capturar; `CANAL=chrome` usa tu Chrome)
  genera `galeria/` (no se versiona; Pages la publica) o, con ejecuciones de `ejemplos/`, `evals/capturas/` para
  `evals/juez.py --capturas`. Mide con la misma revisión que «Revisar tu página» (`LAB.tuPagina.auditar`).
- Daltonismo: `daltonismo`/`corregir_daltonismo` viven en `metricas.py` y `metricas.js` (gemelas, mismas matrices
  que el filtro «Ver como» de `index.html`; `tests/test_hito10.py` lo comprueba). Leer el tema de un proyecto:
  `python3 herramientas/leer_tokens.py <archivo>` (la lógica, en `aplicar_tokens.leer`).
- Si cambias el README, mantén `README.en.md` al día.
- Evaluaciones: `evals/metricas.py` y `laboratorio/metricas.js` son gemelas (cambia las dos; `tests/metricas.test.mjs` lo comprueba). Si añades o cambias una ejecución en `ejemplos/` (o las métricas), ejecuta `python3 evals/ejecutar.py` para regenerar `evals/resultados.json` y `ejemplos/RESULTADOS.md`; las ejecuciones no se sobrescriben, se añaden con otro nombre. Las E2E viven en `tests/e2e/` (Playwright y axe solo en el CI).
- Las voces artísticas se generan desde `herramientas/agentes.json` con `herramientas/generar_agentes.py`; no edites a mano sus `.md`.
- Consejo en vivo: `herramientas/consejo_vivo.py` (Ollama o Claude) y los `POST /api/consejo/*` de `servidor.py`. La clave de Claude nunca se guarda fuera de la memoria del servidor. Las consultas de referencia de la búsqueda están en `tests/test_hito5.py`: si cambias la búsqueda, deben seguir pasando.
- Anota los cambios visibles en `CHANGELOG.md`.
- Tono: siempre positivo, sin "debilidades" ni "contras"; nunca rechazar estilos.
