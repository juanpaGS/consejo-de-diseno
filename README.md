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

## Qué contiene

```
agents/                  14 agentes (11 voces artísticas + estratega, ingeniero de movimiento, director)
skills/consejo-de-diseno Orquestación del consejo (brief → propuestas → debate → síntesis)
commands/                /disenar y /buscar-diseno
conocimiento/            Atlas de diseño en JSON (estilos, movimiento, transiciones, interacciones,
                         efectos, tipografía, color, layout, tipos de producto, glosario, fuentes)
herramientas/            buscar.py · validar.py · construir_explorador.py · generar_agentes.py
explorador/              Atlas visual navegable (HTML estático, apto para GitHub Pages)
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

### Explorar el atlas visual
```bash
python3 herramientas/construir_explorador.py
open explorador/index.html
```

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

¿Conoces un estilo, una técnica de animación o una galería que falta? Añádela. Ver
[CONTRIBUTING.md](CONTRIBUTING.md) y [`conocimiento/ESQUEMA.md`](conocimiento/ESQUEMA.md).
Para añadir una voz artística, edita `herramientas/agentes.json` y ejecuta
`python3 herramientas/generar_agentes.py`.

## Licencia

[MIT](LICENSE). Las marcas, obras y sitios citados como referentes pertenecen a sus autores; se
mencionan sólo como referencia educativa.
