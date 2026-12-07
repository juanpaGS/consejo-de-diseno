---
name: estilo-producto-hardware
description: "Diseña en la familia de estilo «Producto y hardware» (productos físicos presentados como estrellas: scroll que revela el objeto, fotografía de estudio, tipografía precisa y storytelling técnico). Referentes en la base: Apple (páginas de producto), Nothing, Teenage Engineering, Opal Camera, Rivian, Porsche, Tesla, Dyson, Bang & Olufsen, Polestar. Úsala cuando el usuario quiera que su web o app se sienta como estas webs o pida ese tipo de estética."
---

# Familia de estilo: Producto y hardware

**Esencia:** productos físicos presentados como estrellas: scroll que revela el objeto, fotografía de estudio, tipografía precisa y storytelling técnico.

**Voces del consejo más afines:** `director-cinematico`, `tipografo-suizo`.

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

## Referentes (10)

### Apple (páginas de producto) (`sit-apple-paginas-producto`)
Conocido por sus páginas de producto donde el objeto es el protagonista absoluto: titulares enormes y concisos, fondos limpios y secuencias de imágenes que giran o desmontan el dispositivo al ritmo del scroll. Cada sección presenta una sola idea con mucho aire y una coreografía precisa.

- **Firma:** El producto que gira, se abre o se descompone en capas mientras haces scroll, sincronizado con titulares que aparecen uno a uno.
- Ligar secuencias de imágenes o vídeo al progreso del scroll
- Fijar una escena y cambiar sólo el texto que la explica
- Usar bento grids para resumir especificaciones
- Alternar fondos oscuros y claros para marcar capítulos
- Laboratorio: `laboratorio/index.html?sitio=sit-apple-paginas-producto`

### Nothing (`sit-nothing`)
Conocido por un lenguaje visual que mezcla transparencia industrial con una tipografía de matriz de puntos y una paleta casi monocroma con acentos rojos. Su web y su interfaz comparten la estética de los LEDs y los glifos, creando una marca tecnológica con aire retro-futurista.

- **Firma:** Titulares en matriz de puntos que se encienden como luces y producto transparente que deja ver su arquitectura interna.
- Construir identidad con una tipografía de display muy específica
- Mostrar el interior del producto como valor estético
- Usar retículas de puntos como textura de fondo
- Limitar la paleta a monocromo más un acento
- Laboratorio: `laboratorio/index.html?sitio=sit-nothing`

### Teenage Engineering (`sit-teenage-engineering`)
Conocido por una web que parece un manual técnico juguetón: fondos claros, tipografía pequeña y técnica, productos fotografiados como piezas de diseño industrial y detalles en colores primarios. Transmite precisión de ingeniería con sentido del humor.

- **Firma:** Catálogo de productos presentado como un manual de ingeniería lúdico, con detalles en naranja, azul y amarillo sobre gris claro.
- Tratar la ficha de producto como una lámina técnica
- Usar colores primarios sólo en detalles funcionales
- Combinar rigor tipográfico con guiños de humor
- Fotografiar el producto como objeto de colección
- Laboratorio: `laboratorio/index.html?sitio=sit-teenage-engineering`

### Opal Camera (`sit-opal-camera`)
Conocido por una web de producto muy cuidada para una webcam premium: fotografía de producto dramática, fondos oscuros y animaciones de scroll que acercan la cámara pieza a pieza. Comunica ingeniería óptica con la elegancia de una marca de lujo.

- **Firma:** La cámara que se acerca y se desmonta en la oscuridad mientras el scroll avanza, revelando lentes y materiales.
- Iluminar el producto como en una película
- Acercar la cámara al detalle con el scroll
- Mantener el texto mínimo y técnico
- Usar fondos oscuros para resaltar materiales
- Laboratorio: `laboratorio/index.html?sitio=sit-opal-camera`

### Rivian (`sit-rivian`)
Conocido por una web de vehículos eléctricos que mezcla fotografía de aventura a pantalla completa con una interfaz limpia y amable. Transmite tecnología y naturaleza a la vez, con tipografía clara y tonos cálidos y terrosos.

- **Firma:** El vehículo en un paisaje salvaje a pantalla completa, con una interfaz cálida que invita a explorar.
- Vender un estilo de vida antes que especificaciones
- Combinar paisajes a sangre con UI limpia
- Usar tonos tierra para comunicar sostenibilidad
- Diseñar configuradores con cambios suaves
- Laboratorio: `laboratorio/index.html?sitio=sit-rivian`

### Porsche (`sit-porsche`)
Conocido por una presencia digital que combina fotografía y vídeo de automoción de altísima calidad con un sistema de diseño riguroso y elegante. La interfaz es sobria y precisa, dejando que el automóvil y su herencia sean el espectáculo.

- **Firma:** El coche en movimiento a pantalla completa, enmarcado por una interfaz sobria de precisión casi suiza.
- Construir un sistema de diseño robusto para una marca premium
- Usar vídeo de producto como hero
- Combinar herencia y modernidad con tipografía sobria
- Hacer de la configuración una experiencia
- Laboratorio: `laboratorio/index.html?sitio=sit-porsche`

### Tesla (`sit-tesla`)
Conocido por su web ultraminimalista: cada modelo ocupa una pantalla completa con fotografía o vídeo, un nombre y apenas dos botones. La navegación es mínima y el scroll salta de producto en producto como diapositivas.

- **Firma:** Cada modelo como una diapositiva a pantalla completa con su nombre y dos llamadas a la acción.
- Reducir cada sección a imagen, nombre y acción
- Usar scroll snap para un ritmo de presentación
- Dejar la navegación en segundo plano
- Centrar la composición para máxima claridad
- Laboratorio: `laboratorio/index.html?sitio=sit-tesla`

### Dyson (`sit-dyson`)
Conocido por presentar sus aparatos como piezas de ingeniería: cortes transversales, diagramas de flujo de aire y fotografía de producto sobre fondos limpios. La web celebra la tecnología interna con una estética clara y técnica.

- **Firma:** Vistas de despiece y diagramas que muestran cómo el aire o la energía recorren el interior del aparato.
- Explicar el funcionamiento con diagramas animados
- Usar despieces como recurso narrativo
- Dividir pantalla entre producto y explicación
- Usar el color del producto como acento de la web
- Laboratorio: `laboratorio/index.html?sitio=sit-dyson`

### Bang & Olufsen (`sit-bang-olufsen`)
Conocido por una estética escandinava de lujo: fotografía de producto en interiores cuidados, materiales como aluminio, madera y tela, y una tipografía contenida. La web transmite calma, artesanía y sonido como experiencia sensorial.

- **Firma:** El producto en un interior escandinavo luminoso, con primeros planos de aluminio y tela.
- Contextualizar el producto en un espacio real
- Hacer protagonista al material
- Usar neutros cálidos para transmitir calma
- Ritmo editorial pausado
- Laboratorio: `laboratorio/index.html?sitio=sit-bang-olufsen`

### Polestar (`sit-polestar`)
Conocido por un minimalismo escandinavo riguroso aplicado a la automoción: fondos grises claros, tipografía limpia, fotografía arquitectónica del coche y acentos dorados o anaranjados. La web se siente como una galería de diseño.

- **Firma:** El coche fotografiado como escultura en espacios arquitectónicos grises, con una interfaz de galería.
- Tratar el producto como escultura
- Usar la arquitectura como fondo narrativo
- Aplicar una retícula suiza con calma escandinava
- Acentos de color mínimos y significativos
- Laboratorio: `laboratorio/index.html?sitio=sit-polestar`
