# Cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones [SemVer](https://semver.org/lang/es/).

## [Sin publicar]

El laboratorio, jugable: lo que el atlas cuenta, ahora se puede ver. Y el Hito 6, «alcance»: cualquiera
llega al resultado sin instalar nada. Y el Hito 7, «prueba»: la calidad se mide y se enseña. Y el Hito 8, «plataforma»: de la propuesta
al código de tu proyecto. Y el Hito 9, «comunidad»: que vuelvan y lo compartan. Y el Hito 10, «cerrar el
círculo»: antes/después medible, accesibilidad asistida y comprobable, y los tokens del proyecto de ida y vuelta.

### Añadido
- **Galería antes/después** (`node herramientas/capturar.mjs`, publicada en Pages en `galeria/`): cada web de
  ejemplo tal como es y con las tres direcciones, medida en la página ya pintada con la revisión de «Revisar tu
  página» y, si algún texto no llega a AA, otra vez tras «Reforzar contraste».
- **El juez ve las capturas:** `evals/juez.py --capturas` (y el flujo `juez.yml`) le pasa a Claude la imagen de
  cada propuesta aplicada a la maqueta, además de su JSON.
- **Accesibilidad asistida** en «Revisar»: tu paleta con protanopia, deuteranopia, tritanopia y sin color
  (contraste del texto, del acento y distinción entre acento y texto), con la corrección mínima, que solo toca
  la claridad, y la nueva medida al aplicarla.
- **Daltonismo en las métricas** (`metricas.py` y su gemela JS): `daltonismo`, `corregir_daltonismo` y la fila
  «Acento distinguible con daltonismo» en las evaluaciones (consejo 100 %, prompt plano 60 %), con umbral en el CI.
- **`leer_tokens`** (MCP y `consejo leer`): lee el tema de tu proyecto (variables CSS, Tailwind v4 y v3, SCSS o
  tokens DTCG), resuelve `var(--x)`, lo mide y propone el ajuste para daltonismo. Y **`revisar_accesibilidad`**
  (MCP): tu agente propone una paleta y la medida decide.
- **E2E:** cada dirección se pinta tal como se propone (fondo, texto y tipografía) y la accesibilidad asistida,
  con axe.
- **Postal PNG** (1200×630) de tu diseño o de la batalla entera con sus votos, en «Llevártelo», el Exprés,
  la batalla y el torneo. Se dibuja en tu navegador; no se sube nada.
- **Votos en la batalla, sin servidor:** cada persona vota y pasa el enlace; «Juntar votos» une enlaces
  de la misma batalla sin contar a nadie dos veces.
- **Torneo de la semana** (`laboratorio/torneo.html`): ocho voces con propuestas reales en un cuadro que
  fija la semana, siete duelos, tu campeona y la clasificación de tu gente por enlace.
- **Tu álbum del atlas:** cada pieza que pruebas en el laboratorio se pega en `explorador/#album`, con el
  progreso por categoría y un «Pruébala ▶» para las que faltan.
- **Taller «tu ficha en 10 minutos»** (`explorador/taller.html`): cinco pasos, vista previa, las reglas de
  `validar.py` (en positivo, con alternativas) y la ficha lista como issue, JSON o PR.
- **`aplicar_tokens`** (MCP y `consejo aplicar`): un diff que lleva una propuesta a las variables CSS de tu
  proyecto, al `@theme` de Tailwind v4, al `tailwind.config` v3 o a tu SCSS. Reconoce cada variable por su
  nombre, conserva su formato (hex, canales HSL, `oklch()`), respeta el modo oscuro y solo añade lo que falta.
- **MCP completo:** las voces del consejo como *prompts* (y `consejo`, el proceso entero) y las 553 fichas y
  los documentos del contrato como *resources* (`consejo://ficha/{id}`).
- **Instalación en un comando:** `pipx install git+https://github.com/juanpaGS/consejo-de-diseno` deja los
  comandos `consejo` (buscar, laboratorio, analizar, aplicar, contrato, guardian, config-mcp) y `consejo-mcp`.
- **Guardián de diseño:** Action (`uses: juanpaGS/consejo-de-diseno@main`) y `herramientas/guardian.py`, que
  revisan las líneas nuevas de un PR (colores sin nombre, contraste, foco, movimiento sereno, texto diminuto,
  `alt`, tipografía por defecto), lo resumen y anotan cada línea, en tono de ideas.
- **Sello de calidad 0–100** con su desglose (legibilidad 35, originalidad 25, divergencia 25 y rigor 15)
  en el Exprés, en «Revisar», en el consejo en vivo, en la batalla y en el plan de cambios. La misma fórmula
  vive en `evals/metricas.py` y `laboratorio/metricas.js`; el consejo saca 98 y el prompt plano 73.
- **Divergencia multidimensional:** las propuestas se comparan en color, tipografía, radio y movimiento, y
  el CI exige un mínimo en el brief que menos diverge, no solo la media.
- **Revisión de tu página ya rediseñada** en «Revisar»: contraste de cada texto sobre su fondo real,
  imágenes, botones y enlaces, campos, títulos, idioma y zonas táctiles (WCAG 2.2). La hace el motor dentro
  de tu página y solo devuelve recuentos; «Reforzar el contraste» ajusta por rondas y vuelve a revisar.
- **Pasaporte de diseño:** campo opcional `evidencia` en `propuesta@1` (contrastes, tópicos, genericidad y
  sello). El laboratorio lo añade al exportar y `herramientas/contrato.py` lo vuelve a medir.
- **Una sola puerta de entrada** en «Empezar»: «Ya tengo web o app» o «Parto de cero», y la elección se
  recuerda. Los ejemplos funcionan siempre y el consejo en vivo queda plegado como opción.
- **Exprés también sin servidor:** pega el código de tu página (o usa el marcador **Copiar mi página**,
  que copia su HTML con sus estilos sin enviar nada) y la ves en tres direcciones, también en la demo pública.
- **Enlace completo a un diseño:** «Copiar enlace» lleva ajustes, colores y textos comprimidos en el
  `#hash` (sin servidor). Lo que llega por enlace o por `.json` se sanea antes de aplicarse.
- **Recargar sin perder nada:** al volver, tu último trabajo se recupera solo, con un aviso «Deshacer».
- **«Llevar a mi IA»**: un único botón principal en «Llevártelo» que elige el prompt adecuado; el resto
  de exportaciones, con verbos claros («Copiar…», «Descargar…»).
- **41 estilos nuevos en el laboratorio** (de 16 a 57 de 65): constructivismo, art nouveau, pop art,
  psicodelia, wabi-sabi, escandinavo, white cube, OS retro, vaporwave, cyberpunk, glitch, pixel 8-bit,
  neumorfismo, liquid glass, aurora, Material You, isométrico, blueprint, cartografía, HUD, dark academia,
  kawaii, mediterráneo, solarpunk, arte popular latinoamericano y más. Cada uno con su kit (tipografía,
  paleta, layout, movimiento, transición, efectos e interacciones).
- **Los 31 layouts del atlas** (antes 8): retícula modular, masonry, scroll horizontal, lienzo infinito
  que se arrastra, columna narrativa, barra lateral fija, patrones Z/F, capas, pila de tarjetas sticky,
  carrusel 3D, dashboard denso, proporción áurea, regla de tercios, radial, diagonal, container queries,
  zona del pulgar, tab bar, scrollytelling, subgrid, índice con vista previa, layout intrínseco y
  passe-partout. Todos con versión estrecha para móvil.
- `herramientas/cobertura.py`: qué entradas del atlas se ven en vivo y cuáles no, por categoría.
- `tests/test_laboratorio_cobertura.py`: cada pieza jugable existe en el atlas, tiene CSS y kit válido,
  `soportados.json` refleja el laboratorio y la cobertura no baja de los mínimos.

### Mejorado
- El asistente «Empezar» tiene en cuenta los estilos nuevos en cada sensación.
- «Continuar donde lo dejaste» dice qué recupera (marca, estilo y fecha).
- Los avisos cuando una web no se deja leer son los mismos en Exprés e Importar y ofrecen todos los caminos.
- Accesibilidad: el botón × de las miniaturas mide 24 px, el salto a la vista previa mueve el foco y el
  chip de movimiento reducido se llama «Menos movimiento».

### Corregido
- Elegir una columna en «Tres» después de «Reforzar contraste» arrastraba el texto reforzado de la dirección
  anterior (en algún caso, texto claro sobre fondo claro). Ahora cada columna da exactamente lo que enseñaba.
- El consejo en vivo con Claude usa el modelo elegido (antes, siempre el predeterminado).
- `?tab=` con un valor desconocido ya no deja el panel vacío.
- Una caché de embeddings dañada ya no detiene la búsqueda: sigue con BM25 y trigramas.
- `buscar` del MCP explica el error si `limite` no es un número; el servidor ya no escribe en el registro
  el detalle de los errores de lectura de webs.
- Las decoraciones que sobresalen ya no crean scroll lateral en la vista previa.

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
