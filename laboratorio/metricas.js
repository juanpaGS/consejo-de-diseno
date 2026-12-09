/* Métricas deterministas del consejo · gemela de evals/metricas.py (los tests comprueban que dan lo mismo).
   Validez, contraste WCAG, divergencia en OKLab entre propuestas y genericidad (tópicos de la interfaz por defecto).
   UMD: en el navegador queda como window.METRICAS; en Node, require/import. */
(function (raiz, fabrica) {
  const M = fabrica();
  if (typeof module === "object" && module.exports) module.exports = M; else raiz.METRICAS = M;
})(typeof self !== "undefined" ? self : this, function () {
"use strict";

const HEX = /^#[0-9a-fA-F]{6}$/;
const PREFIJOS = /^(est|mov|tra|int|efe|tip|col|lay|pro|sit|fue|glo)-[a-z0-9-]+$/;
const FUENTES_GENERICAS = new Set(["inter", "roboto", "arial", "helvetica", "helvetica neue", "system-ui",
  "-apple-system", "sans-serif", "open sans", "segoe ui", "poppins"]);
const EASINGS_POR_DEFECTO = new Set(["", "ease", "ease-in", "ease-out", "ease-in-out", "linear",
  "cubic-bezier(0.4,0,0.2,1)", "cubic-bezier(.4,0,.2,1)"]);
const BANDERAS = ["fuente_generica", "acento_violeta", "fondo_blanco", "radio_tipico", "easing_por_defecto"];
const COLORES = ["fondo", "texto", "acento"];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const r3 = x => x == null ? null : Math.round(x * 1000) / 1000;
const esHex = v => typeof v === "string" && HEX.test(v);
const coloresOk = p => COLORES.every(k => esHex(p[k]));
const familia = f => String(f || "").split(",")[0].trim().replace(/^['"]|['"]$/g, "").toLowerCase();
const media = xs => xs.length ? r3(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

function contraste(a, b) {
  const lum = h => { const [r, g, bl] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

function oklab(h) {
  const [r, g, b] = rgb(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
          1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
          0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}

function oklch(h) {
  const [L, a, b] = oklab(h);
  return [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180 / Math.PI) % 360 + 360) % 360];
}

/** Distancia OKLab ×100 (≈ 2 apenas perceptible; > 20 claramente otro color). */
function deltaE(a, b) { const p = oklab(a), q = oklab(b); return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }

function banderas(p) {
  const [, C, H] = oklch(p.acento);
  const [Lf, Cf] = oklch(p.fondo);
  const radio = p.radio_px;
  const easing = String(p.easing || "").replace(/\s+/g, "").toLowerCase();
  return {
    fuente_generica: FUENTES_GENERICAS.has(familia(p.display)),
    acento_violeta: H >= 255 && H <= 300 && C > 0.12,
    fondo_blanco: Lf > 0.99 && Cf < 0.01,
    radio_tipico: typeof radio === "number" && radio >= 8 && radio <= 16,
    easing_por_defecto: EASINGS_POR_DEFECTO.has(easing),
  };
}

function dePropuesta(p, idsValidos) {
  if (!coloresOk(p)) return { valida: false, motivo: "colores que no son #rrggbb" };
  const ids = p.conceptos || [];
  const buenos = ids.filter(i => typeof i === "string" && PREFIJOS.test(i) && (!idsValidos || idsValidos.has(i)));
  const b = banderas(p);
  const ct = contraste(p.texto, p.fondo), ca = contraste(p.acento, p.fondo);
  const activas = BANDERAS.filter(k => b[k]);
  return { valida: true, contraste_texto: r3(ct), aa_texto: ct >= 4.5, contraste_acento: r3(ca), acento_visible: ca >= 3,
    ids: ids.length, ids_validos: buenos.length, banderas: activas, genericidad: r3(activas.length / BANDERAS.length), distinguible: todasOk(daltonismo(p)) };
}

/* ---------- Daltonismo: las mismas matrices que el filtro «Ver como» (en sRGB) ---------- */
const SIMULACIONES = {
  protanopia: [[0.567, 0.433, 0], [0.558, 0.442, 0], [0, 0.242, 0.758]],
  deuteranopia: [[0.625, 0.375, 0], [0.7, 0.3, 0], [0, 0.3, 0.7]],
  tritanopia: [[0.95, 0.05, 0], [0, 0.433, 0.567], [0, 0.475, 0.525]],
  acromatopsia: [[0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722]],
};
const DISTINCION_MIN = 12; // ΔE OKLab ×100 entre acento y texto: por debajo, un enlace se confunde con el texto
const aHex = (r, g, b) => "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, "0")).join("");

/** El color tal como lo ve alguien con esa visión (o sin color, en «acromatopsia»). */
function simular(h, tipo) { const c = rgb(h); return aHex(...SIMULACIONES[tipo].map(f => f[0] * c[0] + f[1] * c[1] + f[2] * c[2])); }

/** OKLCH → #rrggbb. Si no cabe en sRGB, baja el croma (mismo tono y claridad). */
function desdeOklch(L, C, H) {
  const aRgb = c => {
    const a = c * Math.cos(H * Math.PI / 180), b = c * Math.sin(H * Math.PI / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
      s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  };
  const dentro = v => v.every(x => x >= -1e-4 && x <= 1 + 1e-4);
  let v = aRgb(C);
  if (!dentro(v)) {
    let bajo = 0, alto = C;
    for (let i = 0; i < 24; i++) { const medio = (bajo + alto) / 2; if (dentro(aRgb(medio))) bajo = medio; else alto = medio; }
    v = aRgb(bajo);
  }
  const gam = x => x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  return aHex(...v.map(x => gam(Math.max(0, Math.min(1, x)))));
}

/** Cómo aguanta la paleta cada visión: contraste del texto, del acento y si el acento se distingue del texto. */
function daltonismo(p) {
  const out = {};
  for (const tipo of Object.keys(SIMULACIONES)) {
    const [f, t, a] = COLORES.map(k => simular(p[k], tipo));
    const ct = contraste(t, f), ca = contraste(a, f), d = deltaE(a, t);
    out[tipo] = { contraste_texto: r3(ct), contraste_acento: r3(ca), distincion: r3(d), ok: ct >= 4.5 && ca >= 3 && d >= DISTINCION_MIN };
  }
  return out;
}
const todasOk = d => Object.values(d).every(v => v.ok);

function mover(p, clave, valida) {
  const [L, C, H] = oklch(p[clave]);
  for (let paso = 1; paso <= 80; paso++)
    for (const signo of [1, -1]) {
      const L2 = L + signo * paso * 0.01;
      if (L2 >= 0 && L2 <= 1) { const c = desdeOklch(L2, C, H); if (valida({ ...p, [clave]: c })) return c; }
    }
  return null;
}

/** Corrección mínima para que la paleta funcione con las cuatro visiones, o null si ya funciona.
 *  Solo mueve la claridad del acento (y, si hace falta, la del texto): el tono y la personalidad se quedan. */
function corregirDaltonismo(p) {
  const antes = daltonismo(p);
  if (todasOk(antes)) return null;
  const q = { ...p }, cambios = {};
  if (Object.values(antes).some(v => v.contraste_texto < 4.5)) {
    const t = mover(q, "texto", x => Object.keys(SIMULACIONES).every(k => contraste(simular(x.texto, k), simular(x.fondo, k)) >= 4.5));
    if (t) q.texto = cambios.texto = t;
  }
  if (!todasOk(daltonismo(q))) {
    const a = mover(q, "acento", x => todasOk(daltonismo(x)));
    if (a) q.acento = cambios.acento = a;
  }
  const despues = daltonismo(q);
  return { cambios, antes, despues, distinguible: todasOk(despues) };
}

const DIMENSIONES = ["color", "tipografia", "radio", "movimiento"];
const numero = (x, d) => typeof x === "number" && Number.isFinite(x) ? x : d;
const curva = e => String(e || "").replace(/\s+/g, "").toLowerCase() || "ease";
const duraciones = p => { const d = Array.isArray(p.duracion_ms) ? p.duracion_ms : []; return [numero(d[0], 200), numero(d[1], 600)]; };

/** Lo distintas que son dos propuestas en cada dimensión, de 0 (iguales) a 1 (otro mundo). */
function dimensiones(a, b) {
  const color = COLORES.reduce((s, k) => s + deltaE(a[k], b[k]), 0) / 3;
  const da = duraciones(a), db = duraciones(b);
  return {
    color: Math.min(1, color / 30),
    tipografia: 0.7 * (familia(a.display) !== familia(b.display)) + 0.3 * Math.min(1, Math.abs(numero(a.peso, 700) - numero(b.peso, 700)) / 300),
    radio: Math.min(1, Math.abs(numero(a.radio_px, 0) - numero(b.radio_px, 0)) / 16),
    movimiento: 0.5 * (curva(a.easing) !== curva(b.easing)) + 0.5 * Math.min(1, (Math.abs(da[0] - db[0]) + Math.abs(da[1] - db[1])) / 600),
  };
}

function deGrupo(props) {
  const validas = props.filter(coloresOk);
  const dists = [], dims = [];
  for (let i = 0; i < validas.length; i++)
    for (let j = i + 1; j < validas.length; j++) {
      dists.push(COLORES.reduce((s, k) => s + deltaE(validas[i][k], validas[j][k]), 0) / 3);
      dims.push(dimensiones(validas[i], validas[j]));
    }
  const familias = new Set(validas.map(p => familia(p.display)));
  const porDim = dims.length ? Object.fromEntries(DIMENSIONES.map(k => [k, media(dims.map(d => d[k]))])) : null;
  return { n: props.length, divergencia: media(dists),
    diversidad_tipografica: validas.length ? r3(familias.size / validas.length) : null,
    divergencia_dims: porDim,
    divergencia_multi: dims.length ? media(dims.map(d => DIMENSIONES.reduce((s, k) => s + d[k], 0) / DIMENSIONES.length)) : null };
}

/** Sello de calidad 0–100 con su desglose. Lo que no se puede medir (la divergencia de una sola propuesta) no cuenta.
 *  Legibilidad 35 · Originalidad 25 · Divergencia 25 (la del brief que menos diverge; 0,6 o más es la nota entera) · Rigor 15 (válidas y con conceptos de la base). */
const PESOS = { legibilidad: 35, originalidad: 25, divergencia: 25, rigor: 15 };
function sello(r) {
  const parte = (v, max) => v == null ? null : Math.round(Math.max(0, Math.min(1, v)) * max * 10) / 10;
  const d = {
    legibilidad: r.aa_texto == null ? null : parte((25 * r.aa_texto + 10 * (r.acento_visible ?? 0)) / 35, PESOS.legibilidad),
    originalidad: r.genericidad == null ? null : parte(1 - r.genericidad, PESOS.originalidad),
    divergencia: r.divergencia_minima == null ? null : parte(r.divergencia_minima / 0.6, PESOS.divergencia),
    rigor: r.validas == null ? null : parte(r.validas * (r.ids_validos ?? 0), PESOS.rigor),
  };
  const cuentan = Object.keys(d).filter(k => d[k] != null);
  const max = cuentan.reduce((s, k) => s + PESOS[k], 0);
  return { total: max ? Math.round(100 * cuentan.reduce((s, k) => s + d[k], 0) / max) : null, desglose: d };
}

function resumen(propuestas, idsValidos) {
  const porBrief = {};
  for (const p of propuestas) (porBrief[p.brief || "?"] ||= []).push(p);
  const ok = propuestas.map(p => dePropuesta(p, idsValidos)).filter(m => m.valida);
  const grupos = {};
  for (const b of Object.keys(porBrief).sort()) grupos[b] = deGrupo(porBrief[b]);
  const g = Object.values(grupos);
  const totalIds = ok.reduce((s, m) => s + m.ids, 0);
  const frac = k => ok.length ? r3(ok.filter(m => m[k]).length / ok.length) : null;
  const frecuencia = Object.fromEntries(BANDERAS.map(k => [k, ok.filter(m => m.banderas.includes(k)).length]));
  const out = {
    propuestas: propuestas.length, briefs: g.length,
    validas: propuestas.length ? r3(ok.length / propuestas.length) : null,
    aa_texto: frac("aa_texto"), acento_visible: frac("acento_visible"), distinguible: frac("distinguible"),
    ids_validos: totalIds ? r3(ok.reduce((s, m) => s + m.ids_validos, 0) / totalIds) : null,
    divergencia: media(g.map(x => x.divergencia).filter(x => x != null)),
    diversidad_tipografica: media(g.map(x => x.diversidad_tipografica).filter(x => x != null)),
    genericidad: media(ok.map(m => m.genericidad)),
    divergencia_multi: media(g.map(x => x.divergencia_multi).filter(x => x != null)),
    divergencia_minima: g.some(x => x.divergencia_multi != null) ? Math.min(...g.map(x => x.divergencia_multi).filter(x => x != null)) : null,
    banderas: frecuencia, por_brief: grupos,
  };
  out.sello = sello(out);
  return out;
}

/** Pasa una propuesta completa (consejo-de-diseno/propuesta@1) al formato compacto que se mide y se comparte. */
function compacta(p, brief = "") {
  const t = p.tokens || {}, c = t.color || {}, v = x => x && x.$value;
  const fam = x => Array.isArray(v(x)) ? v(x)[0] : v(x) || "";
  const s = v(t.sombra && t.sombra.base), dim = d => d ? `${d.value}${d.unit}` : "0";
  const e = v(t.movimiento && t.movimiento.easing), mv = t.movimiento || {};
  return { brief, voz: p.voz || "laboratorio", nombre: p.nombre || "", concepto: p.concepto || "",
    fondo: v(c.fondo), texto: v(c.texto), acento: v(c.acento), superficie: v(c.superficie) || v(c.fondo),
    display: fam(t.fuente && t.fuente.display), body: fam(t.fuente && t.fuente.texto),
    peso: +v(t.fuente && t.fuente["peso-titular"]) || 700, radio_px: (v(t.radio && t.radio.base) || {}).value ?? 0,
    sombra: s ? `${dim(s.offsetX)} ${dim(s.offsetY)} ${dim(s.blur)} ${dim(s.spread)} ${s.color}` : "none",
    easing: Array.isArray(e) ? `cubic-bezier(${e.join(", ")})` : "ease",
    duracion_ms: [(v(mv.corta) || {}).value || 200, (v(mv.larga) || {}).value || 600], conceptos: p.conceptos || [] };
}

/** «Pasaporte de diseño»: lo que cualquiera puede volver a medir de una propuesta@1 con estas métricas. */
const METODO = "consejo-de-diseno/metricas@1";
function evidencia(p) {
  const c = compacta(p, p.brief || ""), m = dePropuesta(c);
  if (!m.valida) return null;
  return { metodo: METODO, contraste_texto: m.contraste_texto, contraste_acento: m.contraste_acento,
    banderas: m.banderas, genericidad: m.genericidad, sello: sello(resumen([c])).total };
}

return { BANDERAS, DIMENSIONES, METODO, SIMULACIONES, DISTINCION_MIN, simular, desdeOklch, daltonismo, corregirDaltonismo, compacta, dimensiones, sello, evidencia, contraste, oklab, oklch, deltaE, banderas, dePropuesta, deGrupo, resumen };
});
