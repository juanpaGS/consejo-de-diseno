# Consejo de Diseño

**Un consejo de agentes diseñadores con estilos artísticos distintos que debaten entre sí y te
proponen varios diseños de autor —con animaciones, transiciones de escena y microinteracciones—
para cualquier web, app o software.** Respaldado por un atlas abierto y buscable de conceptos de
diseño.

> *English:* A council of AI designer agents, each with a distinct artistic point of view, that
> debate internally and deliver several non-generic, professional design proposals (art
> direction, motion, scene transitions) for any website, app or software — backed by an open,
> searchable design knowledge base. Content is in Spanish; every entry has an English name and
> bilingual search tags.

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
  animación, transición, efecto o interacción sobre una web de demostración, al instante.
- **Aprende de las webs más famosas por su diseño.** 78 webs (Apple, Stripe, Linear, Active
  Theory, Aesop, Balenciaga, Duolingo, The Pudding…) con su ADN visual explicado, una vista
  previa de ese ADN en el laboratorio y un prompt para adaptarlo a tu proyecto.

## Qué contiene

```
agents/                  14 agentes (11 voces artísticas + estratega, ingeniero de movimiento, director)
skills/consejo-de-diseno Orquestación del consejo (brief → propuestas → debate → síntesis)
skills/adaptar-estilo    Adapta el ADN de una web famosa a tu proyecto, con contenido original
skills/estilo-*          10 skills, una por familia de estilo (cinemático 3D, precisión SaaS,
                         editorial de lujo, brutalista, lúdico, retro digital, minimal…)
commands/                /disenar · /buscar-diseno · /estilo-de
conocimiento/            Atlas en JSON: estilos, movimiento, transiciones, interacciones, efectos,
                         tipografía, color, layout, tipos de producto, glosario, fuentes y
                         webs famosas (553 entradas)
herramientas/            buscar.py · validar.py · construir_explorador.py · generar_*.py
explorador/              Atlas visual navegable (HTML estático, apto para GitHub Pages)
laboratorio/             Vista previa en vivo de cada pieza y del ADN de cada web famosa
docs/                    Reglas del consejo, formato de propuesta, plantilla de brief
```

## Uso

### Como plugin de Claude Code
```bash
/plugin marketplace add <usuario>/consejo-de-diseno
/plugin install consejo-de-diseno@consejo-de-diseno
```
Luego, dentro de cualquier proyecto:
```
/disenar app de reservas para un estudio de cerámica en Oaxaca, quiero que se sienta artesanal
/buscar-diseno transiciones cinematográficas
```
O simplemente pide en lenguaje natural "convoca al consejo de diseño para mi landing".

### Con cualquier otro agente (Codex, Cursor, Gemini CLI, Copilot…)
Clona el repo y apunta tu agente a [`AGENTS.md`](AGENTS.md): describe el proceso y los roles en
texto plano. Los agentes son Markdown y la base de conocimiento es JSON, sin dependencias.

### Buscar conceptos desde la terminal
```bash
python3 herramientas/buscar.py "transicion cinematografica"
python3 herramientas/buscar.py lujo --categoria estilo --limite 5
python3 herramientas/buscar.py --agente retrofuturista
python3 herramientas/buscar.py --id tra-view-transitions
python3 herramientas/buscar.py --categorias
```

### Explorar el atlas y el laboratorio en vivo
```bash
python3 herramientas/construir_explorador.py
python3 -m http.server 8000
```
Abre `http://localhost:8000/explorador/` (atlas) o `http://localhost:8000/laboratorio/`
(laboratorio). En el atlas, cada ficha con **▶ en vivo** se abre aplicada en el laboratorio.

En el laboratorio puedes:
- Elegir el **ADN de una web famosa** y verlo aplicado a una web ficticia (con su firma, lecciones
  y enlace a la original).
- Cambiar por separado estilo, tipografía, paleta (32), layout, animación de entrada, transición de
  escena (navega entre Inicio, Obra, Estudio y abre una pieza), efectos e interacciones.
- Activar la **versión serena** (`prefers-reduced-motion`).
- **Copiar el prompt** de la combinación para pegarlo en Claude (`/disenar …`), copiar los
  **tokens CSS** o compartir el **enlace** con la combinación exacta.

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

## Contribuir

¿Conoces un estilo, una técnica de animación, una galería o una web famosa por su diseño que falta? Añádela. Ver
[CONTRIBUTING.md](CONTRIBUTING.md) y [`conocimiento/ESQUEMA.md`](conocimiento/ESQUEMA.md).
Para añadir una voz artística, edita `herramientas/agentes.json` y ejecuta
`python3 herramientas/generar_agentes.py`.

## Licencia

[MIT](LICENSE). Las marcas, obras y sitios citados como referentes pertenecen a sus autores; se
mencionan sólo como referencia educativa.
