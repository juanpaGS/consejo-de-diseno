# Consejo de Diseño

**Español** · [English](README.en.md)

[![CI](https://github.com/juanpaGS/consejo-de-diseno/actions/workflows/ci.yml/badge.svg)](https://github.com/juanpaGS/consejo-de-diseno/actions/workflows/ci.yml)
[![Demo en vivo](https://img.shields.io/badge/demo-en%20vivo-ff3d00.svg)](https://juanpags.github.io/consejo-de-diseno/laboratorio/?demo=brujula)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)
![Sin dependencias](https://img.shields.io/badge/dependencias-0-brightgreen.svg)
![Tokens W3C DTCG](https://img.shields.io/badge/tokens-W3C%20DTCG-6b4fbb.svg)

**Un consejo de agentes diseñadores con estilos artísticos distintos que debaten entre sí y te
proponen varios diseños de autor —con animaciones, transiciones de escena y microinteracciones—
para cualquier web, app o software.** Respaldado por un atlas abierto y buscable de conceptos de
diseño.

![Una web de ejemplo en tres direcciones del consejo, el deslizador antes/después y la simulación de daltonismo](docs/demo.gif)

## Pruébalo en 30 segundos

- **En el navegador, sin instalar nada:** abre la [demo en vivo](https://juanpags.github.io/consejo-de-diseno/laboratorio/?demo=brujula),
  elige una web de ejemplo y mira tres direcciones de diseño sobre ella, lado a lado.
- **Con cualquier web (también la tuya), en un comando:**
  ```bash
  git clone https://github.com/juanpaGS/consejo-de-diseno && python3 consejo-de-diseno/herramientas/servidor.py --abrir
  ```
  Pega una dirección en **Exprés** y pulsa *Rediseñar*. Solo hace falta Python 3; ninguna dependencia.
- **En Claude Code:** `/plugin marketplace add juanpaGS/consejo-de-diseno` (más abajo, el detalle).

Después: **Comparar** para el antes y después con un deslizador, **Ver como** para verla con
daltonismo, baja visión o zoom al 200 %, y **Llevártelo** para exportar los tokens.

---

## Por qué existe

Los generadores de interfaces tienden a la misma página: hero centrado, Inter, gradiente violeta y
tres tarjetas. Este repositorio hace lo contrario:

- **Varias propuestas, varias miradas.** 11 voces artísticas (suiza, cinematográfica, brutalista,
  minimalista japonesa, maximalista pop, espacial 3D, artesanal, retrofuturista, alta costura,
  poeta de datos y lúdica) proponen en paralelo.
- **Debate interno "Sí, y…".** Cada voz lee a las demás, admira, potencia y propone mezclas. Nadie
  descarta ideas: así nacen los híbridos.
- **Nunca se rechaza un diseño.** Cada propuesta explica *por qué atrae* y *cómo llevarla a su
  mejor versión*. Ninguna lista de "contras".
- **Diseño completo, en movimiento.** Tipografía, color (hex), layout, iconografía, animaciones,
  transiciones de escena, microinteracciones, interacción firma y versión serena
  (`prefers-reduced-motion`), con código implementable.
- **Adaptado a tu idea.** Un estratega convierte tu concepto en un brief creativo antes de que
  nadie proponga nada.
- **Míralo en vivo.** Un laboratorio aplica cualquier estilo, tipografía, paleta, layout,
  animación, transición, efecto o interacción sobre una web de demostración, al instante: 57 de los
  65 estilos del atlas y sus 31 layouts se pueden probar, cada estilo con su combinación de piezas.
  `python3 herramientas/cobertura.py` dice qué queda por hacer jugable.
- **Aprende de las webs más famosas por su diseño.** 78 webs (Apple, Stripe, Linear, Active
  Theory, Aesop, Balenciaga, Duolingo, The Pudding…) con su ADN visual explicado, una vista
  previa de ese ADN en el laboratorio y un prompt para adaptarlo a tu proyecto.
- **Trae lo tuyo y personalízalo.** Importa tu web (URL), tu app o cualquier imagen (capturas,
  moodboard, fotos), escribe tus textos y sube tus fotos: el laboratorio aprovecha sus colores,
  tipografías y contenido, y te propone direcciones sobre *tu* proyecto.
- **Para cualquier nivel.** Modo guiado (tres preguntas y tres propuestas) o modo profesional
  (colores exactos, radios, escala, densidad, Google Fonts). Deshacer/rehacer, proyectos
  guardados, vista escritorio/tablet/móvil, atajos de teclado y panel accesible.
- **Más allá de lo visual.** Revisión en vivo de contraste y legibilidad con arreglos de un clic,
  simulación de daltonismo, baja visión y zoom al 200 %, y un plan de cambios de experiencia,
  accesibilidad y contenido que tu IA aplica en tu código con `/personalizar`.
- **Un contrato, no solo texto.** Cada propuesta termina en un JSON `consejo-de-diseno/propuesta@1`
  con tokens en formato W3C (DTCG), validado con contraste AA. El laboratorio lo aplica a tu página
  y lo exporta a CSS, Tailwind v4 y Figma Variables desde un único generador probado.
- **Úsalo desde cualquier agente o en vivo.** Servidor MCP propio (buscar, ficha, analizar una web,
  exportar tokens y **aplicarlos a tu CSS o Tailwind con un diff**; las voces como prompts y las fichas
  como resources), un comando `consejo` que se instala en una línea, un **guardián de diseño** para tus
  PR y un consejo en vivo en el laboratorio con Ollama en tu equipo o con Claude, que
  también lee una captura de tu web y parte de ella.
- **Medido, no prometido.** 20 briefs fijos y métricas deterministas (contraste WCAG, divergencia de
  color en OKLab entre propuestas, tópicos de la interfaz por defecto, `id` válidos) que bloquean el CI.
  La tabla pública [«Consejo frente a un prompt plano»](ejemplos/RESULTADOS.md) compara las dos con el
  mismo modelo y los mismos briefs, y la **batalla de voces** pone tres propuestas lado a lado en un
  enlace que se comparte.

## Qué contiene

```
agents/                  14 agentes (11 voces artísticas + estratega, ingeniero de movimiento, director)
skills/consejo-de-diseno Orquestación del consejo (brief → propuestas → debate → síntesis)
skills/adaptar-estilo    Adapta el ADN de una web famosa a tu proyecto, con contenido original
skills/personalizar-proyecto  Cambia un proyecto existente (código, URL, capturas o plan del lab)
skills/estilo-*          10 skills, una por familia de estilo (cinemático 3D, precisión SaaS,
                         editorial de lujo, brutalista, lúdico, retro digital, minimal…)
commands/                /disenar · /personalizar · /buscar-diseno · /estilo-de
conocimiento/            Atlas en JSON: estilos, movimiento, transiciones, interacciones, efectos,
                         tipografía, color, layout, tipos de producto, glosario, fuentes y
                         webs famosas (553 entradas)
herramientas/            buscar.py · busqueda.py · cobertura.py · mcp_servidor.py · consejo_vivo.py · analizar_web.py ·
                         aplicar_tokens.py · guardian.py · servidor.py · validar.py · contrato.py · versionar.py ·
                         grabar_demo.mjs · construir_explorador.py · generar_*.py
explorador/              Atlas visual navegable (HTML estático, apto para GitHub Pages)
laboratorio/             Laboratorio y asistente: vista previa en vivo, importación, contenido propio,
                         ajustes finos, revisión de accesibilidad y exportación
docs/                    Reglas del consejo, formato y esquema de propuesta, ejemplos, hoja de ruta
evals/                   20 briefs fijos, métricas deterministas, generador por API y juez LLM
ejemplos/                Ejecuciones reproducibles (manifiesto, propuestas) y la tabla de resultados
consejo_de_diseno/       El comando `consejo` (pyproject.toml); action.yml es el guardián de diseño
```

## Uso

### En un comando
```bash
pipx install git+https://github.com/juanpaGS/consejo-de-diseno   # o: uv tool install git+https://…
consejo buscar "transición cinematográfica"
consejo laboratorio                                  # http://localhost:8000/laboratorio/
consejo leer app/globals.css                         # lee y mide tu tema (y su ajuste para daltonismo)
consejo aplicar propuesta.json app/globals.css       # diff sobre tu tema; --escribir para guardarlo
consejo guardian --base origin/main                  # revisa el diseño de lo que cambia tu rama
consejo config-mcp                                   # la configuración para tu cliente MCP
```
La base, las voces y el laboratorio viajan dentro del paquete. Sin dependencias: Python 3.10+ y,
para los tokens, Node.

### Como plugin de Claude Code
```bash
/plugin marketplace add juanpaGS/consejo-de-diseno
/plugin install consejo-de-diseno@consejo-de-diseno
```
Luego, dentro de cualquier proyecto:
```
/disenar app de reservas para un estudio de cerámica en Oaxaca, quiero que se sienta artesanal
/personalizar mejora el diseño de esta app y hazla más accesible
/personalizar https://mi-web.com — quiero que se sienta más premium
/buscar-diseno transiciones cinematográficas
```
O simplemente pide en lenguaje natural "convoca al consejo de diseño para mi landing".

### Con cualquier otro agente (Codex, Cursor, Gemini CLI, Copilot…)
Clona el repo y apunta tu agente a [`AGENTS.md`](AGENTS.md): describe el proceso y los roles en
texto plano. Los agentes son Markdown y la base de conocimiento es JSON, sin dependencias.

### Como servidor MCP (Claude Desktop, Cursor, Codex o cualquier cliente MCP)
El plugin lo registra solo. En otros clientes, añade a su configuración (con el comando instalado):
```json
{"mcpServers": {"consejo-de-diseno": {"command": "consejo-mcp"}}}
```
o, desde el repositorio clonado, `{"command": "python3", "args": ["/ruta/a/consejo-de-diseno/herramientas/mcp_servidor.py"]}`.

- **Herramientas:** `buscar` (búsqueda híbrida en las 553 entradas), `ficha` (la entrada completa de un id),
  `analizar_web` (ADN visual de una web pública), `exportar_tokens` (DTCG, CSS, Tailwind v4 o Figma
  Variables con contraste AA) y `aplicar_tokens`: un **diff** sobre las variables CSS de tu proyecto
  (`:root`, `.dark`, `[data-theme]`), el `@theme` de Tailwind v4, el `tailwind.config` v3 o tu SCSS.
  Reconoce cada variable por su nombre (`--background`, `--primary`, `--card`, `--muted-foreground`,
  `--ring`, `--radius`…), conserva su formato (hex, canales HSL de shadcn, `oklch()`) y da a los bloques
  oscuros la paleta oscura. No escribe nada: tu agente aplica el diff.
  `leer_tokens` hace el camino inverso: lee el tema que ya tienes (también un archivo de tokens DTCG),
  lo mide y te dice cómo aguanta cada visión; `revisar_accesibilidad` mide una paleta con protanopia,
  deuteranopia, tritanopia y sin color, y devuelve la corrección mínima ya medida de nuevo.
- **Prompts:** `consejo` (el proceso completo) y cada voz (`minimalista-ma`, `alta-costura-editorial`…).
- **Resources:** cada ficha como `consejo://ficha/{id}` y los documentos del contrato (`consejo://doc/…`).

### Guardián de diseño en tus PR
Una Action que revisa las líneas nuevas de cada PR (colores sin nombre, contraste AA, foco visible,
movimiento con versión serena, texto de menos de 12 px, imágenes sin `alt`, tipografía por defecto),
lo resume en el PR y anota cada línea. Con `tokens`, sugiere el token más cercano a cada color.
```yaml
on: pull_request
permissions: { contents: read, pull-requests: write }
jobs:
  guardian:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: juanpaGS/consejo-de-diseno@main
        with:
          tokens: diseno/propuesta.json   # opcional
          comentar: "true"                # opcional: deja el informe como comentario
          estricto: "false"               # "true" para que falle con mejoras de accesibilidad
```
En local: `consejo guardian --base origin/main` o `python3 herramientas/guardian.py src/`.

### Buscar conceptos desde la terminal
```bash
python3 herramientas/buscar.py "transicion cinematografica"
python3 herramientas/buscar.py lujo --categoria estilo --limite 5
python3 herramientas/buscar.py --agente retrofuturista
python3 herramientas/buscar.py --id tra-view-transitions
python3 herramientas/buscar.py --categorias
```
La búsqueda es **híbrida**: BM25 sobre palabras y vectores de trigramas de caracteres (toleran erratas
y mezclas de español e inglés), fusionados por rango recíproco. Con `CONSEJO_EMBEDDINGS=ollama` suma
embeddings semánticos de un modelo local.

### El laboratorio: tu asistente de diseño en el navegador
```bash
python3 herramientas/servidor.py
```
Abre `http://localhost:8000/` (portada), `/laboratorio/` o `/explorador/` (atlas). El servidor solo
escucha en tu equipo y permite que el laboratorio lea webs por URL (los navegadores no lo dejan
hacer directamente). Sin él, todo lo demás funciona igual, también publicado en GitHub Pages.

Con `--abrir` se abre solo en el navegador (`--abrir brujula` arranca con una web de ejemplo en
tres direcciones).

**Consejo en vivo.** En ① Empezar, tres voces proponen de verdad para tu brief con un modelo de IA:
con [Ollama](https://ollama.com) todo ocurre en tu equipo, sin conexión ni claves; con Claude, la clave
se queda solo en la memoria del servidor local (ni disco ni navegador) y se olvida al cerrarlo
(`pip install anthropic`). Si subes una **captura** de tu web o app, el consejo la lee (paleta,
tipografía, lo que ya funciona), propone tres direcciones a partir de ella, las pinta sobre tu página
y compara contraste y color con el original. El modo **voz a voz** hace una llamada por voz para que
los modelos pequeños no repitan la misma paleta. El laboratorio se organiza en siete pasos, con un **modo guiado** para empezar y un **modo
profesional** con todo el control:

| Pestaña | Qué haces |
|---|---|
| ① Empezar | Una sola puerta: «Ya tengo web o app» o «Parto de cero». **Exprés:** pegas una URL, el código de tu página (o usas el marcador *Copiar mi página*, que funciona también en la demo pública) o eliges un ejemplo, y ves tu página en tres direcciones de voces distintas, lado a lado. O eliges qué quieres diseñar (32 tipos de proyecto) y qué sensación buscas, y recibes tres propuestas con su debate «Sí, y…». |
| ② Importar | Traes tu web (URL), tu app o imágenes: extrae paleta, tipografías, radios, movimiento, tecnologías y, si es tuya, sus textos. También lee **proyectos sin publicar de tu ordenador** (elige la carpeta o los archivos `.html`, `.css`, `.jsx`, `.vue`…; se procesan en tu navegador, nada sale del equipo) y admite pegar HTML/CSS. Puedes superponer una captura como referencia. |
| ③ Contenido | Plantillas por tipo (tienda, SaaS, app, portfolio, restaurante, hotel, salud, educación, evento, ONG, medio) y edición de todos los textos; sube tus fotos. |
| ④ Diseño | Estilo, paleta, tipografía, layout, animación, transición, efectos, interacciones y ADN de 78 webs famosas. |
| ⑤ Ajustes finos | Color exacto, radio, escala de titular y texto, espaciado, sombras, bordes y cualquier fuente de Google Fonts. |
| ⑥ Revisar | **Sello de calidad 0–100** con su desglose; **revisión de tu página ya rediseñada** (contraste de cada texto, imágenes, botones, campos, títulos, idioma y zonas táctiles); contraste WCAG, tamaño de lectura, tipografía, movimiento y móvil en vivo, con arreglos automáticos; **ver como** alguien con protanopia, deuteranopia, tritanopia, acromatopsia, baja visión o zoom al 200 %; ideas de experiencia según tu tipo de proyecto. |
| ⑦ Llevártelo | **Llevar a mi IA** en un clic y un **enlace completo** al diseño (ajustes y textos en el `#hash`). Además: plan de cambios (Markdown), prompts para tu IA (`/personalizar` o `/disenar`), tokens con modo claro y oscuro en CSS, JSON DTCG (W3C), Tailwind v4 y Figma Variables, la propuesta en `.json` (se puede volver a importar) y proyectos guardados o exportados. Con **＋ Proyecto nuevo** varias personas (o varios encargos) trabajan en el mismo navegador, cada una con su proyecto guardado. |

### Tu página, rediseñada (no una plantilla)
En cuanto importas tu proyecto, la vista previa muestra **tu propia página o app** —su HTML, su
CSS y su JavaScript— con el diseño elegido aplicado encima. Arriba de la vista cambias entre
**Original**, **Rediseño**, **Comparar** (un deslizador antes/después con el scroll sincronizado),
**Tres** (las tres direcciones del consejo a la vez) y **Maqueta** (la página de ejemplo). Sobre tu
página, el laboratorio:

- traduce cada color de tu CSS (también variables y SVG) a la nueva paleta **conservando su papel**:
  fondos, superficies, bordes, textos secundarios y acentos siguen siendo lo que eran;
- cambia tipografías, estilo de titulares, radios, y en estilos con carácter (neo-brutalismo,
  Bauhaus, Memphis, glass…) añade sus bordes y sombras a las tarjetas que detecta por su aspecto;
- añade el movimiento de entrada, los efectos (grano, papel, CRT) y las interacciones elegidas;
- funciona con cada estilo, propuesta del consejo o ajuste fino, al momento, y en escritorio, tablet o móvil.

Tres formas de traerla:

| Desde | Cómo | Qué se ve |
|---|---|---|
| **Carpeta de tu ordenador** | ② Importar → *Elegir carpeta* | Todo, incluido su JavaScript (también módulos ES). Se lee en tu navegador. |
| **Servidor local** | `python3 herramientas/servidor.py --proyecto ~/mi-web --proyecto ~/mi-app/dist` | Igual, servida como una web real en su propio puerto; aparece como botón en ② Importar y se recuerda al guardar el proyecto. |
| **Web publicada** | ② Importar → *Desde una web* (con `servidor.py`) | Su HTML y CSS (sin sus scripts, por seguridad). |

Tu página corre **aislada**: nunca comparte origen con el laboratorio, y el diseño le llega por
`postMessage` a un pequeño motor que se ejecuta dentro de ella. Detalles en [SECURITY.md](SECURITY.md).

Si tu app usa un framework que se compila (React, Vue, Svelte…), ejecuta `npm run build` y elige
la carpeta `dist` o `build`. Cada proyecto guardado en *Tus proyectos* recuerda su página.

Además: vista **escritorio/tablet/móvil**, **deshacer/rehacer** (Ctrl/⌘+Z), autoguardado,
tamaño de texto del panel, panel claro u oscuro, ayuda con atajos (`?`) y versión serena.
Tus imágenes y textos no salen de tu navegador.

### Analizar una web desde la terminal
```bash
python3 herramientas/analizar_web.py https://tu-web.com          # informe legible
python3 herramientas/analizar_web.py https://tu-web.com --json   # para agentes
```

### Adaptar el estilo de una web famosa
```
/estilo-de Stripe para la web de mi estudio de arquitectura
/estilo-de estudio creativo para mi portfolio de fotografía
```
O en lenguaje natural: "quiero que mi app se sienta como Linear". Cada ficha de web famosa trae un
`prompt_adaptacion` listo para usar con cualquier IA.

> **Ética:** se adapta el *lenguaje visual* (técnicas, ritmo, tipografía, movimiento), nunca la
> marca: sin logos, textos, imágenes ni código de las webs de referencia, y sin presentar el
> resultado como si fuera de ellas.
>
> **Sin afiliación:** las webs y marcas citadas pertenecen a sus titulares. Este proyecto no tiene
> relación con ellas ni cuenta con su respaldo; se mencionan solo como referencia educativa.

## El consejo

| Voz | Mirada |
|---|---|
| `tipografo-suizo` | Retícula, rigor, tipografía como imagen |
| `director-cinematico` | Scroll como película, escenas y cortes |
| `brutalista-digital` | Material web crudo, anti-plantilla, carácter |
| `minimalista-ma` | Silencio, aire, wabi-sabi |
| `maximalista-pop` | Color, collage, energía |
| `arquitecto-espacial` | 3D, WebGL, profundidad, inmersión |
| `artesano-organico` | Hecho a mano, papel, arte popular |
| `retrofuturista` | Y2K, cyber, terminal, glitch |
| `alta-costura-editorial` | Lujo editorial, serifas, fotografía |
| `poeta-de-datos` | Datos, generativo, sistemas |
| `jugueton-ludico` | Juego, física, personajes |

Soporte: `estratega-de-concepto` (brief), `ingeniero-de-movimiento` (tokens y código de
animación), `director-creativo` (síntesis).

## ¿Funciona? Evaluaciones

El consejo se mide con [`evals/`](evals): 20 briefs fijos y métricas que no opinan sobre el gusto,
solo sobre lo que se puede comprobar. La primera tirada (5 briefs, 3 propuestas cada uno, mismo
modelo en las dos condiciones) está en [ejemplos/RESULTADOS.md](ejemplos/RESULTADOS.md): el consejo
cae en menos tópicos (genericidad 0,07 frente a 0,23), todos sus acentos se ven sobre el fondo y
todos los conceptos que cita existen en la base; el prompt plano, en cambio, varía más el color
entre sus tres propuestas. Es una muestra pequeña: cuenta una tendencia, no una conclusión.

```bash
python3 evals/ejecutar.py                                    # mide ejemplos/ y regenera la tabla
pip install anthropic && ant auth login                      # solo para generar o juzgar (o ANTHROPIC_API_KEY)
python3 evals/generar.py --condicion consejo --salida ejemplos/2027-01-consejo
python3 evals/juez.py ejemplos/2026-12-consejo ejemplos/2026-12-plano   # juez LLM a ciegas (no bloquea)
```

La **batalla de voces** ([`laboratorio/batalla.html`](laboratorio/batalla.html)) enseña tres
propuestas lado a lado con su contraste, su divergencia y los tópicos que evitan. Desde el flujo
Exprés, *Compartir batalla* crea un enlace con todo dentro del `#hash` (comprimido, sin servidor).

## Antes y después, medido

La misma captura sirve para tres cosas: una **galería** que puedes enseñar, una **prueba** que el CI repite y
la **entrada del juez** de las evaluaciones.

<p><img src="https://juanpags.github.io/consejo-de-diseno/galeria/brujula/antes.png" alt="Academia Brújula, una web de ejemplo, tal como es" width="49%">
<img src="https://juanpags.github.io/consejo-de-diseno/galeria/brujula/2.png" alt="La misma web con una de las tres direcciones del consejo" width="49%"></p>

- **[Galería antes/después](https://juanpags.github.io/consejo-de-diseno/galeria/)**: cada web de ejemplo tal como es y con las tres direcciones, capturada
  en cada despliegue por `node herramientas/capturar.mjs`. Las cifras salen de la página ya pintada, con la
  misma revisión que «Revisar tu página»: qué parte de sus textos llega a AA y, si alguno no llega, cuánto
  mejora con «Reforzar contraste».
- **En el CI**, Playwright comprueba que cada dirección se pinta tal como se propone (fondo, texto y
  tipografía) y que elegir otra columna no arrastra los ajustes de la anterior.
- **El juez ve lo que se ve:** `python3 evals/juez.py … --capturas` le pasa a Claude la captura de cada
  propuesta aplicada, además de su JSON.

**Accesibilidad asistida y comprobable.** En «Revisar», tu paleta se mide con las mismas simulaciones
que «Ver como»: contraste del texto, del acento y cuánto se distingue el acento del texto con cada visión.
Si alguna lo pide, propone la corrección mínima (solo cambia la claridad: el tono se queda), la aplica y la
vuelve a medir. Es la misma cuenta en el navegador, en las evaluaciones (nueva fila «Acento distinguible
con daltonismo»: consejo 100 %, prompt plano 60 %) y en el MCP, para que tu agente proponga y la medida decida.

## Comunidad: que vuelvan y lo compartan

Todo sin servidor: lo compartido viaja en el enlace y lo propio se queda en tu navegador.

| | Qué es |
|---|---|
| **Postal** | Un PNG de 1200×630 con tu diseño (o la batalla entera, con sus votos), listo para cualquier chat o red. En «Llevártelo», en el Exprés, en la batalla y en el torneo. |
| **Votos en la batalla** | Votas, pasas el enlace y cada persona suma el suyo. Si el enlace se ha bifurcado, pega otro de la misma batalla y se juntan: cada persona cuenta una vez. |
| **[Torneo de la semana](laboratorio/torneo.html)** | Ocho voces con propuestas reales, siete duelos y tu campeona. El cuadro lo fija la semana (igual para todo el mundo) y la clasificación se rehace con los cuadros del enlace. |
| **[Tu álbum](explorador/#album)** | Cada pieza que pruebas en el laboratorio se pega en el álbum del atlas; las que faltan, a un clic. |
| **[Taller «tu ficha en 10 minutos»](explorador/taller.html)** | Cinco pasos, vista previa y las mismas reglas que `validar.py`; al final, la ficha sale como issue, JSON o PR. |

La lógica (votos, semana ISO, cuadro, álbum y reglas de fichas) vive en [`laboratorio/comunidad.js`](laboratorio/comunidad.js)
y se prueba en `tests/comunidad.test.mjs`.

## Calidad y seguridad

```bash
python3 herramientas/validar.py --estricto      # base de conocimiento, agentes, skills y ejemplos
python3 -m unittest discover -s tests -v        # tests de Python (sin dependencias)
node --test tests/*.test.mjs                    # tests del generador de tokens (node:test)
python3 herramientas/contrato.py docs/ejemplos/*.json   # valida propuestas del consejo
python3 evals/ejecutar.py --comprobar           # métricas del consejo dentro de los umbrales
```
El [CI](.github/workflows/ci.yml) ejecuta todo en cada cambio, comprueba que los archivos generados
(agentes, skills y explorador) y las versiones de caché (`?v=` por hash) están al día y revisa la
sintaxis del JavaScript. [Pages](.github/workflows/pages.yml) publica la demo y graba el GIF con
Playwright (`node herramientas/grabar_demo.mjs`). [E2E](.github/workflows/e2e.yml) abre el laboratorio
en un navegador real: accesibilidad con axe, recorrido solo con teclado, flujo exprés, batalla
compartida con votos, torneo, taller y una captura de regresión visual (`tests/e2e/`). El modelo de
amenazas y cómo informar de un problema están en [SECURITY.md](SECURITY.md). La
[hoja de ruta](docs/hoja-de-ruta.md) recoge lo que viene.

## Contribuir

¿Conoces un estilo, una técnica de animación, una galería o una web famosa por su diseño que falta? Añádela: el
[taller «tu ficha en 10 minutos»](explorador/taller.html) te guía paso a paso. Ver
[CONTRIBUTING.md](CONTRIBUTING.md) y [`conocimiento/ESQUEMA.md`](conocimiento/ESQUEMA.md).
Para añadir una voz artística, edita `herramientas/agentes.json` y ejecuta
`python3 herramientas/generar_agentes.py`.

## Licencia

[MIT](LICENSE). Las marcas, obras y sitios citados como referentes pertenecen a sus autores; se
mencionan sólo como referencia educativa.
