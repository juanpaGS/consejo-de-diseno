# Cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones [SemVer](https://semver.org/lang/es/).

## [1.0.0] — 2026-12-07

La primera versión estable: el consejo se puede usar desde cualquier agente, en vivo en el laboratorio
y se mide a sí mismo.

### Añadido
- **Servidor MCP** (`herramientas/mcp_servidor.py`, sin dependencias) con `buscar`, `ficha`, `analizar_web`
  y `exportar_tokens`; se registra solo con el plugin (`.mcp.json`).
- **Búsqueda híbrida** (`herramientas/busqueda.py`): BM25 y vectores de trigramas fusionados por rango
  recíproco, con embeddings de Ollama opcionales. `buscar.py` y el servidor MCP la usan.
- **Consejo en vivo** en el laboratorio: tres voces proponen con Ollama (en tu equipo) o con Claude
  (la clave vive solo en la memoria del servidor local). Modo «voz a voz» para modelos pequeños.
- **Bucle de visión**: sube una captura, el consejo la lee (paleta, tipografía, lo que funciona), propone
  tres direcciones a partir de ella, las pinta sobre tu página y compara contraste y color con el original.
- Plantillas de issues y de pull request, `CHANGELOG.md` y `docs/good-first-issues.md`.

### Mejorado
- Accesibilidad que encontró axe en el primer E2E: el subtítulo del selector de modo pasa AA (5,3:1),
  «A−»/«A+» incluyen su texto visible en el nombre accesible y el «♥» de la vista previa es un botón
  con `aria-pressed` cuyo nombre lleva el número.
- CI y E2E se pueden lanzar a mano (`workflow_dispatch`); el informe de axe dice qué elementos revisar.

## [0.4.0] — Hito 4: el diferencial de IA, medido
- `evals/` con 20 briefs fijos y métricas deterministas gemelas en Python y JS que bloquean el CI.
- Primera tirada «consejo frente a prompt plano» en `ejemplos/` y su tabla pública.
- Generador por API y juez LLM a ciegas (flujo aparte, no bloquea).
- Batalla de voces compartible por `#hash`.
- Pruebas E2E con Playwright y axe, también solo con teclado.

## [0.3.0] — Hito 3: el «momento wow» y la demo pública
- Exprés (una web en tres direcciones), comparar antes/después con scroll sincronizado, simulador de
  visión, flujo de GitHub Pages con GIF grabado y README en inglés.

## [0.2.0] — Hito 2: un contrato, no solo texto
- Contrato `consejo-de-diseno/propuesta@1` con tokens DTCG, reglas duras por voz, generador único de
  tokens (CSS, Tailwind v4, Figma Variables) y versionado de caché por hash.

## [0.1.0] — Hito 1: cimientos
- «Tu página» aislada en su propio origen, servidor local endurecido, accesibilidad, tests y CI.
- Antes: agentes artísticos, skill de orquestación, atlas de conceptos, buscador, explorador y laboratorio.
