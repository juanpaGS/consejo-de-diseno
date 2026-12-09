# Hoja de ruta

Acordada por un consejo técnico de cuatro perfiles con criterios distintos:
- una ingeniera de software y arquitecta frontend;
- un ingeniero de IA y sistemas multiagente;
- una diseñadora de producto especializada en UX y accesibilidad;
- un responsable de DevRel y mantenimiento open source.

Cada perfil revisó el repositorio por su cuenta y después debatió con los demás en el formato «Sí, y…».
**Objetivo común:** que el Consejo de Diseño sea una herramienta útil, medible e innovadora, digna de un proyecto open source ambicioso.

Los cuatro coinciden en el orden: primero **confianza** (seguridad, tests y accesibilidad), después **contrato** (una salida estructurada y común), luego **vitrina** (la demo), a continuación **medición** (evals) y por último **ecosistema** (MCP y LLM en vivo).
Cada hito se apoya en el anterior. Por ejemplo, el modo con LLM real exige antes que el iframe esté aislado, y la galería pública se alimenta de las evals.

Impacto: alto, medio o bajo. Esfuerzo: S (pequeño), M (medio) o L (grande).

## Hito 1: base fiable, segura y accesible ✅

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| Aislar el iframe de «Tu página» en otro origen (o `postMessage` sin `allow-same-origin`) | alto | M |
| `analizar_web`: aceptar solo IP públicas (`ip.is_global`), conectar a la IP ya validada y bajar las hojas CSS en paralelo | medio | S |
| `/api/*`: códigos HTTP correctos (400/502/500 en JSON) y exigir que la petición venga del propio origen | medio | S |
| Alt+número no debe cambiar de pestaña al escribir (en teclado español, `@` y `#` se escriben con Alt); controles accesibles con teclado y con nombre; `prefers-reduced-motion` también en el panel | alto | S |
| CI en GitHub Actions: `validar.py`, `pytest` (`buscar`, `analizar_web`, URL e IP, `translate_path`), comprobar que los archivos generados están al día y `node --check` | alto | S–M |
| `SECURITY.md` con modelo de amenazas, nota de no afiliación con marcas y sin marcadores en la instalación | medio | S |

## Hito 2: contrato y entregable profesional ✅

Hecho: contrato `propuesta@1` con esquema, ejemplo y `herramientas/contrato.py`; una sola orquestación; reglas duras por voz; generador único `laboratorio/tokens.js` (DTCG, CSS, Tailwind v4, Figma) con tests `node:test`; `?v=` por hash con `herramientas/versionar.py`. Queda para más adelante: dividir `asistente.js` en módulos ES con Prettier y ESLint.

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| Cada propuesta termina en un JSON en formato DTCG validado con JSON Schema (`docs/formato-propuesta.md`) | alto | S |
| Una sola orquestación (skill y director creativo coherentes) y reglas duras por voz en `agentes.json`, visibles en la tarjeta como «Esta voz evita…» | alto | M |
| Exportar tokens DTCG completos (semánticos, escalas, modo oscuro), Tailwind v4 y Figma Variables desde un único generador probado | alto | M |
| Dividir `asistente.js` e `index.html` en módulos ES con Prettier y ESLint; el `?v=` de caché, calculado por hash | medio | L |

## Hito 3: el «momento wow» y la demo pública ✅

Hecho: **Exprés** (una URL o una web de ejemplo → tres direcciones lado a lado, sobre la página real), **Comparar** con deslizador antes/después y scroll sincronizado, **Ver como** (protanopia, deuteranopia, tritanopia, acromatopsia, baja visión y zoom al 200 %), flujo de GitHub Pages con el GIF grabado por Playwright, `servidor.py --abrir`, insignias y README en inglés. La demo se publica en cuanto el repositorio esté en GitHub con Pages activado.

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| Pegar una URL y ver 3 direcciones de diseño en 30 segundos | alto | M |
| Comparar el original y el rediseño con un deslizador antes/después | alto | M |
| Simular cómo lo ve alguien con daltonismo, baja visión o zoom al 200 % | alto | S–M |
| GitHub Pages desplegado desde el CI; GIF de cabecera grabado por Playwright; instalación en un comando; badges | alto | S |
| README bilingüe, sin perder la seña «nativo en español» | alto | M |

## Hito 4: el diferencial de IA, medido ✅

Hecho: `evals/briefs.json` (20 briefs fijos), métricas deterministas gemelas en Python y JS (`evals/metricas.py`, `laboratorio/metricas.js`) con umbrales que bloquean el CI, la primera tirada «consejo frente a prompt plano» en `ejemplos/` con su tabla pública, el generador por API y el juez LLM a ciegas (`juez.yml`, a mano), la batalla de voces compartible por `#hash` y las pruebas E2E con Playwright y axe (`e2e.yml`). Resultado honesto de la primera tirada: el consejo evita más tópicos; el prompt plano varía más el color. Siguiente paso natural: subir la divergencia del consejo dentro de cada brief.

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| `evals/`: unos 20 briefs fijos. Las métricas deterministas (divergencia OKLCH, genericidad, WCAG, `id` válidos) bloquean el CI; el juez LLM va en un workflow aparte | alto | M |
| `ejemplos/` reproducibles (brief, modelo, commit, salidas y puntuación) y tabla pública «Consejo frente a un prompt plano» | alto | S–M |
| Batalla de voces compartible por `#hash`: tres propuestas lado a lado con su puntuación | alto | M |
| Regresión visual y E2E con Playwright y axe, también recorriendo solo con teclado | alto | M |

## Hito 5: ecosistema y consejo en vivo ✅

Hecho: servidor MCP sin dependencias (`buscar`, `ficha`, `analizar_web`, `exportar_tokens`) sobre una búsqueda híbrida (BM25 + vectores de trigramas, con embeddings de Ollama opcionales); consejo en vivo en el laboratorio con Ollama o con la clave en la memoria del servidor; bucle de visión desde una captura; modo «voz a voz»; release 1.0 con CHANGELOG, plantillas y primeras contribuciones. El lanzamiento público espera a que el repositorio se publique.

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| Servidor MCP con `buscar`, `ficha`, `analizar_web` y `exportar_tokens`, sobre una búsqueda híbrida (BM25 + embeddings locales) | alto | M |
| «Consejo en vivo» en el laboratorio con Ollama en local o con la clave del usuario a través del servidor local. La clave nunca se guarda en `localStorage` | alto | L |
| Leer una captura con un modelo multimodal, proponer, renderizar y volver a comparar (bucle de visión) | medio | M |
| Release v1.0, CHANGELOG, plantillas de issues, `good first issue` y lanzamiento | alto | S |

## Hito 6: alcance, que cualquiera llegue al resultado ✅

Del consejo de innovación y utilidad (diciembre de 2026). Hecho: una sola puerta de entrada; Exprés sin
servidor pegando el código o con el marcador «Copiar mi página»; enlace completo en el `#hash`, saneado
al abrirse; recarga sin pérdida con «Deshacer»; «Llevar a mi IA» como único botón principal; correcciones
de accesibilidad y del consejo en vivo.

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| Una sola puerta («ya tengo web» / «parto de cero») y el consejo en vivo plegado | alto | M |
| Exprés en la demo pública: pegar código y marcador «Copiar mi página» | alto | M |
| Enlace completo (ajustes y textos) y recarga sin pérdida | alto | S |
| Un único botón principal en «Llevártelo» | medio | S |

## Hito 7: prueba, la calidad como argumento ✅

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| Sello de calidad 0–100 visible, con su desglose y la misma fórmula en `metricas.py` y `metricas.js` | alto | S |
| Divergencia multidimensional (color, tipografía, radio, movimiento) y un mínimo por brief, no solo la media | alto | S |
| Auditoría axe del resultado aplicado en «Tu página» | alto | M |
| «Pasaporte de diseño»: campo `evidencia` en `propuesta@1`, que cualquiera vuelve a medir | medio | M |

## Hito 8: plataforma, de la propuesta al código ✅

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| `aplicar_tokens` por MCP: un diff sobre el Tailwind o las variables CSS del proyecto | alto | M |
| MCP completo: voces como *prompts* y fichas como *resources* | alto | S |
| Instalación en un comando (`pyproject.toml` con *entry points*) | medio | M |
| GitHub Action «guardián de diseño» para los PR | medio | M |

## Hito 9: comunidad, que vuelvan y lo compartan ✅

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| Postal PNG del diseño para compartir | medio | S |
| Batalla con votos por enlace, sin servidor | medio | M |
| Álbum del atlas (piezas probadas) y taller «tu ficha en 10 minutos» | medio | M |
| Torneo semanal de voces | medio | M |

## Hito 10: cerrar el círculo, las ideas mixtas del debate ✅

| Tarea | Impacto | Esfuerzo |
|---|---|---|
| Antes/después medible: la misma captura como galería, prueba del CI y entrada del juez | alto | M |
| Accesibilidad asistida y comprobable: cada visión, su corrección mínima y la nueva medida | alto | M |
| MCP + DTCG de ida y vuelta: `leer_tokens` y `revisar_accesibilidad` | alto | S–M |

## Ideas mixtas que surgieron del debate (hechas en el Hito 10)
- **Antes/después medible:** la misma captura sirve como test de regresión en el CI, como galería del README y como entrada del juez de las evals.
- **Accesibilidad asistida y comprobable:** el modelo ve la captura con el filtro de daltonismo y propone correcciones, que después se miden.
- **MCP + DTCG:** cualquier agente puede leer y escribir los tokens del proyecto real.
