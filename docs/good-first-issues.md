# Primeras contribuciones (good first issue)

Tareas pequeñas y bien acotadas para empezar. Cada una se comprueba con los tests del repositorio.
Al publicar el repositorio se abren como issues con la etiqueta `good first issue`.

1. **Una entrada nueva en el atlas.** Elige un estilo, una transición o un efecto que falte, sigue
   `conocimiento/ESQUEMA.md` y comprueba con `python3 herramientas/validar.py --estricto`.
2. **Consultas de referencia para la búsqueda.** Añade a `REFERENCIA` de `tests/test_hito5.py` consultas reales
   (en español o inglés) con el id que deberían encontrar. Si alguna falla, ¡has encontrado algo que mejorar!
3. **Una web de ejemplo más para Exprés.** Una marca inventada en `laboratorio/demos/` (sin scripts ni
   recursos externos), registrada en `DEMOS` de `asistente.js`.
4. **Traducir una skill de familia al inglés** como guía, igual que `README.en.md`.
5. **Una métrica más.** Por ejemplo, la diversidad de radios o de easings entre propuestas, en
   `evals/metricas.py` y su gemela `laboratorio/metricas.js` (el test cruzado comprueba que coinciden).
6. **Una ejecución nueva en `ejemplos/`** con otro modelo (`evals/generar.py`) y la tabla regenerada.
7. **Accesibilidad de la batalla.** Revisa `laboratorio/batalla.html` con un lector de pantalla y
   propone mejoras en los textos alternativos de las paletas.
