---
name: estilo-narrativa-datos
description: "Diseña en la familia de estilo «Narrativa de datos» (periodismo visual y explicaciones interactivas: scrollytelling, gráficos que se construyen y datos con emoción). Referentes en la base: Snow Fall (The New York Times), The Pudding, Our World in Data, Stripe Press, Bloomberg Graphics, Reuters Graphics. Úsala cuando el usuario quiera que su web o app se sienta como estas webs o pida ese tipo de estética."
---

# Familia de estilo: Narrativa de datos

**Esencia:** periodismo visual y explicaciones interactivas: scrollytelling, gráficos que se construyen y datos con emoción.

**Voces del consejo más afines:** `poeta-de-datos`, `director-cinematico`.

## Cómo usar esta familia
1. Localiza la raíz del repositorio (carpeta con `conocimiento/ESQUEMA.md`).
2. Lee el brief del usuario y elige **1–3 referentes** de abajo cuyo ADN encaje con su concepto.
3. Para cada referente elegido, sigue la skill `adaptar-estilo` (lee su ficha completa con
   `python3 herramientas/buscar.py --id <id>`).
4. Propón **una mezcla propia**: lo mejor de cada referente reinterpretado para el proyecto, con
   el formato de `docs/formato-propuesta.md` (animaciones, transiciones y versión serena incluidas).
5. Si el usuario quiere contraste, invoca la skill `consejo-de-diseno` incluyendo las voces afines
   de esta familia y al menos una voz de otra familia.
6. Contenido siempre original: sin logos, textos, imágenes ni código de las marcas de referencia.

## Referentes (6)

### Snow Fall (The New York Times) (`sit-snow-fall`)
Conocido como el reportaje multimedia de 2012 que popularizó el scrollytelling periodístico: texto largo combinado con vídeo, mapas animados y gráficos que aparecen al hacer scroll. Marcó un antes y un después en el periodismo digital.

- **Firma:** El texto que se funde con vídeo y mapas animados mientras se desciende por la historia.
- Integrar multimedia en la lectura
- Usar el scroll como avance narrativo
- Columnas estrechas para lectura larga
- Mapas animados para contexto
- Laboratorio: `laboratorio/index.html?sitio=sit-snow-fall`

### The Pudding (`sit-the-pudding`)
Conocido por ensayos visuales que explican temas culturales con datos, gráficos interactivos y un estilo editorial lúdico. Cada historia tiene una dirección de arte propia, unida por la curiosidad y el rigor.

- **Firma:** Gráficos que se transforman paso a paso mientras el texto avanza, como un ensayo vivo.
- Ensayos visuales con datos
- Gráfico fijado y texto que cambia
- Una dirección de arte por historia
- Tono curioso
- Laboratorio: `laboratorio/index.html?sitio=sit-the-pudding`

### Our World in Data (`sit-our-world-in-data`)
Conocido por gráficos claros y consistentes sobre los grandes problemas del mundo, con una estética sobria de publicación académica. Su sistema de visualización prioriza la claridad, la comparabilidad y la reutilización.

- **Firma:** Gráficos interactivos limpios donde puedes cambiar países, años y métricas con total claridad.
- Sistema de visualización consistente
- Etiquetado directo
- Mapas y líneas temporales comparables
- Datos abiertos
- Laboratorio: `laboratorio/index.html?sitio=sit-our-world-in-data`

### Stripe Press (`sit-stripe-press`)
Conocido por una web editorial que presenta sus libros como objetos de colección, con portadas en 3D, tipografía serif clásica y una atmósfera elegante. Une la tradición del libro impreso con interacción digital refinada.

- **Firma:** Libros que giran en 3D como objetos de colección sobre una página de aire editorial.
- Productos como objetos 3D
- Serif clásica y editorial
- Atmósfera reflexiva
- Interacciones sutiles
- Laboratorio: `laboratorio/index.html?sitio=sit-stripe-press`

### Bloomberg Graphics (`sit-bloomberg-graphics`)
Conocido por visualizaciones de datos audaces y experimentales, con colores intensos, tipografía fuerte y piezas interactivas que convierten la economía en historias visuales. Algunas de sus piezas son referencia de diseño digital.

- **Firma:** Gráficos audaces y coloridos que hacen de la economía un espectáculo visual.
- Gráficos experimentales a medida
- Tipografía fuerte en datos
- Color con significado
- Scrollytelling audaz
- Laboratorio: `laboratorio/index.html?sitio=sit-bloomberg-graphics`

### Reuters Graphics (`sit-reuters-graphics`)
Conocido por reportajes gráficos rigurosos que combinan mapas, satélite, ilustración 3D y datos para explicar acontecimientos globales. Su lenguaje es claro, sobrio y muy didáctico.

- **Firma:** Mapas y modelos 3D que se acercan al lugar de la noticia paso a paso con anotaciones claras.
- Mapas y satélite para contexto
- 3D explicativo
- Anotaciones directas
- Explicación paso a paso
- Laboratorio: `laboratorio/index.html?sitio=sit-reuters-graphics`
