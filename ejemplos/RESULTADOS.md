# Consejo frente a un prompt plano

Generado por `python3 evals/ejecutar.py`; no lo edites a mano. Métricas deterministas de
[`evals/metricas.py`](../evals/metricas.py): no opinan sobre el gusto, solo miden si las propuestas
son válidas, legibles, distintas entre sí y si caen en los tópicos de la interfaz por defecto
(Inter/Roboto, acento violeta, fondo blanco puro, radio de 8–16 px, easing por defecto).

## 2026-12-07 · 5 briefs · claude-opus-5-5 · commit `745b775`

| Métrica | Consejo (`2026-12-consejo`) | Prompt plano (`2026-12-plano`) | |
|---|---|---|---|
| Sello de calidad (0–100) | 98 | 73 | más es mejor |
| Propuestas válidas | 100 % | 100 % | más es mejor |
| Texto legible (WCAG AA ≥ 4.5:1) | 100 % | 100 % | más es mejor |
| Acento visible sobre el fondo (≥ 3:1) | 100 % | 87 % | más es mejor |
| Acento distinguible con daltonismo (protanopia, deuteranopia, tritanopia y sin color) | 100 % | 60 % | más es mejor |
| Conceptos citados que existen en la base | 100 % | — | más es mejor |
| Divergencia entre propuestas (ΔE OKLab medio) | 24.05 | 31.22 | más es mejor |
| Diversidad tipográfica (familias distintas / propuestas) | 100 % | 100 % | más es mejor |
| Genericidad (tópicos por propuesta, 0–1) | 0.07 | 0.23 | menos es mejor |
| Divergencia multidimensional (color, tipografía, radio, movimiento; 0–1) | 0.74 | 0.60 | más es mejor |
| Divergencia del brief que menos diverge (0–1) | 0.62 | 0.49 | más es mejor |

Desglose del sello (legibilidad /35 · originalidad /25 · divergencia /25 · rigor /15):

| Parte | Consejo | Plano |
|---|---|---|
| legibilidad | 35.0 | 33.7 |
| originalidad | 23.3 | 19.3 |
| divergencia | 25.0 | 20.3 |
| rigor | 15.0 | 0.0 |

Tópicos encontrados (número de propuestas):

| Tópico | Consejo | Plano |
|---|---|---|
| `fuente_generica` | 0 | 0 |
| `acento_violeta` | 2 | 2 |
| `fondo_blanco` | 0 | 2 |
| `radio_tipico` | 3 | 6 |
| `easing_por_defecto` | 0 | 7 |

Divergencia por brief (ΔE OKLab medio de color · divergencia multidimensional 0–1):

| Brief | Consejo | Plano |
|---|---|---|
| `b01-ceramica` | 7.96 · 0.78 | 37.82 · 0.76 |
| `b02-fintech-jovenes` | 47.06 · 0.83 | 47.87 · 0.60 |
| `b03-clinica` | 42.16 · 0.81 | 9.39 · 0.49 |
| `b04-festival` | 11.51 · 0.69 | 13.87 · 0.53 |
| `b05-devtool` | 11.54 · 0.62 | 47.16 · 0.63 |

**Consejo:** Proceso del consejo en modo compacto: brief del estratega, 3 voces opuestas por brief leyendo sus archivos y reglas duras, ids buscados en la base con buscar.py.  
**Plano:** Prompt plano: «propón 3 direcciones de diseño distintas» para cada brief, sin acceso al repositorio ni a la web.

## Cómo leerlo

- El sello suma legibilidad (35), originalidad (25), divergencia (25, la del brief que menos diverge) y
  rigor (15, conceptos citados que existen en la base). La misma fórmula vive en `evals/metricas.py` y
  `laboratorio/metricas.js`, y el laboratorio la enseña en cada propuesta.
- Es una muestra pequeña (5 briefs × 3 propuestas por condición, una sola tirada): indica una tendencia,
  no demuestra nada por sí sola. Las dos condiciones usan el mismo modelo, los mismos briefs y el mismo
  formato de salida; solo cambia el proceso.
- Las propuestas en bruto están en cada carpeta, para que cualquiera pueda revisarlas o volver a medirlas.
- El gusto lo valora aparte un juez LLM (`evals/juez.py`, flujo `juez.yml`), que no bloquea el CI.
- Repite el experimento con otro modelo: `python3 evals/generar.py --condicion consejo --salida ejemplos/<nombre>`.
