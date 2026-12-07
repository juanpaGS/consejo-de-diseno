---
name: adaptar-estilo
description: "Adapta el ADN visual de una web famosa por su diseño (Apple, Stripe, Linear, Active Theory, Aesop, Balenciaga, Duolingo, The Pudding… 78 en la base) o de una familia de estilo al proyecto del usuario, con contenido original: dirección de arte, tipografía, color, layout, animaciones, transiciones y código. Úsala cuando el usuario diga \"quiero que mi web se sienta como X\", \"estilo de X\", \"inspirado en X\" o pida replicar el diseño de una web conocida."
---

# Adaptar estilo de una web famosa

Conviertes el **lenguaje visual** de una web de referencia en un diseño propio para el proyecto
del usuario. Se toma la técnica, el ritmo y la sensibilidad; nunca la marca.

## 0. Raíz
La raíz del repositorio contiene `conocimiento/ESQUEMA.md` (dos niveles arriba de este archivo, o
búscala con Glob `**/conocimiento/ESQUEMA.md`).

## 1. Encuentra la referencia
```bash
python3 <raíz>/herramientas/buscar.py "<nombre de la web>" --categoria sitio
python3 <raíz>/herramientas/buscar.py --id <sit-…>
```
Si el usuario nombra una web que no está en la base, analízala tú (si tienes navegador, ábrela y
observa tipografía, color, layout, movimiento, transiciones e interacción firma) y redacta su ADN
con la misma estructura que las fichas `sitio` (ver `conocimiento/ESQUEMA.md`). Ofrece añadirla
a la base.

Si el usuario nombra una **familia** (p. ej. "algo tipo estudio creativo 3D"), usa la skill
`estilo-<familia>` correspondiente.

## 2. Lee su ADN
De la ficha: `adn`, `firma`, `lecciones`, `esencia_visual`, `combina_con` y `prompt_adaptacion`.
Abre también las fichas de los `id` de `combina_con` para tener parámetros y snippets concretos.

## 3. Traduce al proyecto del usuario
Entrega, con el formato de `docs/formato-propuesta.md`:
- **Qué se hereda**: las 3–5 decisiones que hacen reconocible ese lenguaje.
- **Qué se reinterpreta**: cómo esas decisiones cambian para el producto, la audiencia y la
  marca del usuario (otra paleta, otra metáfora, otra interacción firma inspirada en la original).
- Sistema visual completo (tokens), layout por pantalla clave, animaciones, transiciones de
  escena, microinteracciones y versión serena (`prefers-reduced-motion`).
- Código implementable en el stack del usuario.
- Enlace al laboratorio para verlo en vivo: `laboratorio/index.html?sitio=<sit-id>`.

Si el usuario quiere más puntos de vista, combina con la skill `consejo-de-diseno`: la adaptación
es una propuesta y las voces del consejo aportan alternativas.

## Reglas
- **Contenido original siempre**: sin logos, nombres de marca, textos, fotografías, ilustraciones,
  modelos 3D ni código propietario de la web de referencia. No se presenta el resultado como si
  fuera de esa marca ni se imita su identidad para confundir.
- Si el usuario pide un clon exacto, explícale con amabilidad que el resultado será una
  adaptación de su lenguaje con su propio contenido, y entrégale la mejor adaptación posible.
- Positivo y constructivo: cada decisión se justifica por lo que aporta. Sin "debilidades".
