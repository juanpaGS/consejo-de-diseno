# Formato de propuesta

Cada agente artístico entrega su propuesta con esta estructura (Markdown):

```markdown
## «Nombre evocador de la propuesta» — por <agente>

**Concepto en una frase:** …
**Metáfora / mundo:** …
**Emoción que provoca:** …

### Dirección de arte
- Estilo base: <id de conocimiento> (+ mezclas)
- Referentes: …
- Imagen e iconografía: …

### Sistema visual
| Token | Valor |
|---|---|
| Fondo | #… |
| Texto | #… |
| Acento | #… |
| Display | Fuente (fuente libre) |
| Texto | Fuente |
| Escala | ratio, tamaños clamp() |
| Retícula | … |
| Radios / bordes | … |

### Layout por pantalla clave
- Inicio / hero: …
- Pantalla 2: …
- Pantalla 3: …

### Movimiento
- Lenguaje de movimiento (easing firma, duraciones): …
- Animación de entrada: …
- Animaciones de scroll: …
- Transiciones de escena / página: …
- Microinteracciones (hover, clic, formularios, carga): …
- Interacción firma: …
- Versión serena (`prefers-reduced-motion`): …

### Por qué es atractiva (fortalezas)
1. …
2. …
3. …

### Cómo llevarla a su mejor versión
- …

### Implementación
- Stack sugerido: …
- Snippet clave:
```css/js
…
```

### Conceptos para profundizar
`est-…`, `mov-…`, `tra-…`, `int-…`, `efe-…`, `tip-…`, `col-…`, `lay-…`

### Tokens (contrato)
```json
{ "formato": "consejo-de-diseno/propuesta@1", "voz": "<agente>", "nombre": "…", … }
```
```

## Bloque JSON final (contrato `consejo-de-diseno/propuesta@1`)

Toda propuesta termina con un bloque ```` ```json ```` que traduce su sistema visual a
**tokens DTCG** (formato W3C Design Tokens). Es lo que permite que el laboratorio la aplique a
la página real, que se exporte a CSS, Tailwind v4 o Figma Variables y que las evals la midan.

- Esquema: [`docs/propuesta.schema.json`](propuesta.schema.json).
- Ejemplo válido: [`docs/ejemplos/propuesta-ejemplo.json`](ejemplos/propuesta-ejemplo.json).
- Validación: `python3 herramientas/contrato.py <archivo.json|archivo.md>` comprueba el formato,
  que la voz exista, que los `id` de `conceptos` estén en la base y el contraste AA
  (texto/fondo, sobre-acento/acento y texto-suave/fondo). Si la propuesta trae `evidencia`, la
  vuelve a medir con `evals/metricas.py`: cualquiera puede comprobar lo que dice.

Campos:

| Campo | Qué contiene |
|---|---|
| `formato` | Siempre `consejo-de-diseno/propuesta@1` |
| `voz` | Nombre del archivo de `agents/` sin `.md`; `hibrido` (con `origen: [voces]`) para las mezclas |
| `nombre`, `concepto` | El nombre evocador y el concepto en una frase |
| `conceptos` | Los `id` de la base que usa la propuesta |
| `movimiento` | `easing`, `duracion_ms` [mín, máx], `entrada` y `reducido` (versión serena) |
| `tokens.color` | Al menos `fondo`, `texto` y `acento`; idealmente también `superficie`, `texto-suave`, `sobre-acento`, `borde` y `foco` |
| `tokens.color-oscuro` / `color-claro` | El modo opuesto, con los mismos nombres |
| `tokens.fuente`, `tamano`, `espacio`, `radio`, `sombra`, `movimiento` | Grupos DTCG: cada token es `{"$type": …, "$value": …}` |
| `evidencia` (opcional) | El **pasaporte de diseño**: `metodo` (`consejo-de-diseno/metricas@1`), `contraste_texto`, `contraste_acento`, `banderas`, `genericidad` y `sello` (0–100). `contrato.py` lo vuelve a medir y avisa si algo no coincide |

Atajo: en el laboratorio, **Exportar → Propuesta .json** genera este bloque desde los ajustes
actuales, y **Importar .json** aplica cualquier propuesta válida a «Tu página».

## Debate interno (ronda "Sí, y…")

Tras ver las demás propuestas, cada agente responde en 3–5 líneas:

```markdown
**<agente> sobre «propuesta X»:** Lo que más admiro es … Sí, y si le sumamos … de mi
propuesta, el resultado ganaría … Para este concepto de usuario, su punto más fuerte es …
```

## Síntesis del Director Creativo

```markdown
# Consejo de Diseño — <proyecto>

## Lectura del concepto
## Propuestas (3–5, cada una con su voz)
## Debate del consejo (extracto)
## Híbridos sugeridos (1–2 mezclas nacidas del debate)
## Mapa para decidir: "si quieres que el usuario sienta X → propuesta Y"
## Próximos pasos (prototipo, moodboard, tokens)
```
