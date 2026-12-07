# Esquema de la base de conocimiento

Cada archivo `conocimiento/*.json` tiene esta forma:

```json
{
  "categoria": "estilo",
  "titulo": "Estilos y movimientos visuales",
  "descripcion": "Qué contiene este archivo.",
  "entradas": [ { ...entrada... } ]
}
```

## Entrada

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | string kebab-case | sí | Único en todo el repo. Prefijo de categoría recomendado (`est-`, `mov-`, `tra-`, `int-`, `efe-`, `tip-`, `col-`, `lay-`, `glo-`, `fue-`, `pro-`). |
| `nombre` | string | sí | Nombre en español. |
| `nombre_en` | string | sí | Nombre en inglés (como se busca en la industria). |
| `categoria` | string | sí | Igual a la del archivo. |
| `subcategoria` | string | no | Agrupación interna. |
| `resumen` | string | sí | 1–3 frases. Qué es y qué sensación produce. |
| `esencia_visual` | string[] | no | Rasgos reconocibles (formas, ritmo, materiales, tipografía…). |
| `fortalezas` | string[] | sí | Por qué resulta atractivo. **Siempre en positivo.** |
| `brilla_en` | string[] | sí | Tipos de producto, sectores o momentos donde luce más. |
| `como_potenciarlo` | string[] | no | Condiciones de oficio para que brille (rendimiento, accesibilidad, `prefers-reduced-motion`, contraste…). Se redactan como consejos de maestro, nunca como "debilidades". |
| `implementacion` | object | no | `{ "tecnicas": [], "librerias": [], "snippet": "" }` — CSS, GSAP, Framer Motion, View Transitions API, Three.js, Lottie, Rive, SwiftUI, Flutter… |
| `parametros` | object | no | Valores concretos: duraciones, easings, tamaños, paletas hex, fuentes. |
| `combina_con` | string[] | no | `id`s de otras entradas (de cualquier archivo) con las que hace sinergia. |
| `referentes` | string[] | no | Movimientos, diseñadores, estudios, obras o sitios de referencia. |
| `etiquetas` | string[] | sí | Sinónimos y palabras de búsqueda en español e inglés, en minúsculas. |
| `agentes_afines` | string[] | no | `id`s de agentes del consejo (ver `agents/`). |
| `url` | string | no | Sólo en `fuentes.json` y referencias. |

## IDs de agentes válidos

Voces artísticas: `tipografo-suizo`, `director-cinematico`, `brutalista-digital`, `minimalista-ma`,
`maximalista-pop`, `arquitecto-espacial`, `artesano-organico`, `retrofuturista`,
`alta-costura-editorial`, `poeta-de-datos`, `jugueton-ludico`.

Soporte: `director-creativo`, `estratega-de-concepto`, `ingeniero-de-movimiento`.

## Principio editorial

Ninguna entrada describe "puntos débiles". Todo estilo es válido en el contexto adecuado:
la base explica **por qué atrae**, **dónde brilla** y **cómo llevarlo a su mejor versión**.

## Campos extra de `sitio` (webs famosas por su diseño)

Archivos `conocimiento/sitios-*.json`, categoría `sitio`, prefijo `sit-`.

| Campo | Descripción |
|---|---|
| `subcategoria` | Familia de estilo (una de: `cinematico-3d`, `producto-hardware`, `precision-saas`, `editorial-lujo`, `brutalista-experimental`, `ludico-ilustrado`, `retro-digital`, `minimal-sereno`, `narrativa-datos`, `estudio-creativo`). |
| `url` | Sitio oficial. |
| `adn` | `{estilo, tipografia, color, layout, movimiento, transicion, efecto, interaccion}`: un `id` por clave, elegido de `laboratorio/soportados.json` (color: cualquier `col-`). Es la aproximación que el laboratorio renderiza en vivo. |
| `firma` | La interacción o el momento por el que el sitio es famoso. |
| `lecciones` | Qué aprender de su diseño (técnicas transferibles). |
| `prompt_adaptacion` | Prompt listo para adaptar su ADN a otro proyecto; usa `{MI_PROYECTO}` como hueco. |
| `combina_con` | `id`s de la base con las técnicas que usa. |

**Ética:** describimos el lenguaje visual y las técnicas, públicamente observables, para
*inspirar adaptaciones con contenido propio*. Nunca se copian logos, marcas, textos,
fotografías ni código propietario, ni se presenta una adaptación como si fuera de la marca.
Los sitios cambian con el tiempo: las fichas describen el lenguaje por el que se les conoce.
