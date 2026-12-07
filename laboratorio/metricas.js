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
    ids: ids.length, ids_validos: buenos.length, banderas: activas, genericidad: r3(activas.length / BANDERAS.length) };
}

function deGrupo(props) {
  const validas = props.filter(coloresOk);
  const dists = [];
  for (let i = 0; i < validas.length; i++)
    for (let j = i + 1; j < validas.length; j++)
      dists.push(COLORES.reduce((s, k) => s + deltaE(validas[i][k], validas[j][k]), 0) / 3);
  const familias = new Set(validas.map(p => familia(p.display)));
  return { n: props.length, divergencia: media(dists),
    diversidad_tipografica: validas.length ? r3(familias.size / validas.length) : null };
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
  return {
    propuestas: propuestas.length, briefs: g.length,
    validas: propuestas.length ? r3(ok.length / propuestas.length) : null,
    aa_texto: frac("aa_texto"), acento_visible: frac("acento_visible"),
    ids_validos: totalIds ? r3(ok.reduce((s, m) => s + m.ids_validos, 0) / totalIds) : null,
    divergencia: media(g.map(x => x.divergencia).filter(x => x != null)),
    diversidad_tipografica: media(g.map(x => x.diversidad_tipografica).filter(x => x != null)),
    genericidad: media(ok.map(m => m.genericidad)),
    banderas: frecuencia, por_brief: grupos,
  };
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

return { BANDERAS, compacta, contraste, oklab, oklch, deltaE, banderas, dePropuesta, deGrupo, resumen };
});
