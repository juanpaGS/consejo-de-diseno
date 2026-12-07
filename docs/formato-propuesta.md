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
```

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
