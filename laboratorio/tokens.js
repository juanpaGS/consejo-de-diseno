/* =====================================================================
 * Tokens de diseño: un único generador para todo el proyecto.
 *  · Formato W3C Design Tokens (DTCG): colores semánticos, tipografía con
 *    escala, espaciado, radio, sombra y movimiento, con modo claro y oscuro.
 *  · Exportaciones: CSS, Tailwind v4 (@theme) y Figma Variables.
 *  · Contrato del consejo «consejo-de-diseno/propuesta@1»: lo que entrega
 *    cada voz y lo que el laboratorio sabe aplicar.
 * Sin dependencias. En el navegador: window.TOKENS. En Node: require().
 * ===================================================================== */
(function (raiz, fabrica) {
  const T = fabrica();
  if (typeof module === "object" && module.exports) module.exports = T; else raiz.TOKENS = T;
})(typeof self !== "undefined" ? self : this, function () {
"use strict";
const FORMATO = "consejo-de-diseno/propuesta@1";

/* ---------- Color ---------- */
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
function rgb(hex) {
  if (!HEX.test(hex || "")) throw new Error(`Color no válido: «${hex}» (usa #rrggbb)`);
  let h = hex.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join("");
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
const aHex = c => "#" + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const luminancia = hex => { const [r, g, b] = rgb(hex); return .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b); };
/** Contraste WCAG 2.x entre dos colores (1–21). */
function contraste(a, b) { const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); }
const mezclar = (a, b, t) => aHex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const esOscuro = hex => luminancia(hex) < .18;
/** Acerca un color al blanco o al negro (lo que dé más contraste) hasta llegar al objetivo. */
function conContraste(color, fondo, objetivo = 4.5) {
  if (contraste(color, fondo) >= objetivo) return color.toLowerCase();
  const hacia = esOscuro(fondo) ? "#ffffff" : "#000000";
  for (let t = .05; t <= 1.001; t += .05) { const c = mezclar(color, hacia, t); if (contraste(c, fondo) >= objetivo) return c; }
  return hacia;
}
/** Texto legible sobre un color (blanco, negro o el que se indique). */
const sobre = (fondo, preferido) => [preferido, "#ffffff", "#111111"].filter(Boolean).sort((a, b) => contraste(b, fondo) - contraste(a, fondo))[0];

/** Colores semánticos de un modo, todos con contraste AA donde hay texto. */
function semanticos({ fondo, texto, acento, superficie, secundario }) {
  fondo = fondo.toLowerCase(); texto = conContraste(texto, fondo, 7);
  superficie = (superficie || mezclar(fondo, texto, .04)).toLowerCase();
  const acentoTexto = conContraste(acento, fondo, 4.5); // acento usado como texto o enlace
  return {
    fondo, superficie, texto,
    "texto-suave": conContraste(secundario || mezclar(texto, fondo, .35), fondo, 4.5),
    acento: acento.toLowerCase(), "acento-texto": acentoTexto,
    "sobre-acento": sobre(acento, fondo),
    borde: mezclar(fondo, texto, .16),
    foco: conContraste(acento, fondo, 3),
  };
}
/** El modo opuesto (claro ↔ oscuro) conservando el carácter de la paleta. */
function modoOpuesto(c) {
  const oscuro = esOscuro(c.fondo);
  const fondo = oscuro ? mezclar(c.texto, "#ffffff", .85) : mezclar(c.fondo, "#000000", .9);
  const texto = oscuro ? mezclar(c.fondo, "#000000", .3) : mezclar(c.texto, "#ffffff", .88);
  return semanticos({ fondo, texto, acento: c.acento, superficie: mezclar(fondo, texto, .06) });
}

/* ---------- Valores CSS → DTCG ---------- */
function familias(css) {
  const lista = String(css || "").split(",").map(f => f.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  return lista.length ? lista : ["system-ui", "sans-serif"];
}
const cssFamilias = l => l.map(f => /^[\w-]+$/.test(f) ? f : `"${f}"`).join(", ");
function dimension(v, defecto = 0) {
  const m = String(v ?? "").trim().match(/^(-?\d*\.?\d+)(px|rem)?$/);
  return m ? { value: +m[1], unit: m[2] || "px" } : { value: defecto, unit: "px" };
}
const cssDim = d => `${+d.value.toFixed(3)}${d.unit}`;
function curva(v) {
  const m = String(v || "").match(/cubic-bezier\(\s*([^)]+)\)/);
  const n = m ? m[1].split(",").map(Number) : [];
  return n.length === 4 && n.every(Number.isFinite) ? n : [0.16, 1, 0.3, 1];
}
/** Sombra CSS simple → objeto DTCG (o null si no hay o es múltiple). */
function sombra(css) {
  const s = String(css || "").trim(); if (!s || s === "none" || /,(?![^(]*\))/.test(s)) return null;
  const color = (s.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i) || ["#00000040"])[0];
  const nums = s.replace(color, "").trim().split(/\s+/).filter(x => /^-?\d*\.?\d+(px)?$/.test(x)).map(x => dimension(x));
  if (nums.length < 2) return null;
  const [offsetX, offsetY, blur = { value: 0, unit: "px" }, spread = { value: 0, unit: "px" }] = nums;
  return { color: aColorHex(color), offsetX, offsetY, blur, spread };
}
function aColorHex(c) {
  if (HEX.test(c)) return c.toLowerCase();
  if (/^#[0-9a-f]{8}$/i.test(c)) return c.toLowerCase();
  const m = String(c).match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?/i);
  if (!m) return "#00000040";
  const a = m[4] == null ? 1 : (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]);
  return aHex([+m[1], +m[2], +m[3]]) + (a < 1 ? Math.round(a * 255).toString(16).padStart(2, "0") : "");
}

/* ---------- Construir los tokens ---------- */
const tok = (type, value, description) => ({ $type: type, $value: value, ...(description ? { $description: description } : {}) });
/**
 * @param e { fondo, texto, acento, superficie?, secundario?, display, body, peso?, radio?, sombra?, easing?, kTit?, kTxt?, dens?, duraciones?: [min,max] }
 * @returns tokens DTCG con «color» (modo actual), «color-oscuro» o «color-claro» (el otro) y el resto de grupos.
 */
function construir(e) {
  const actual = semanticos(e), otro = modoOpuesto(actual), oscuro = esOscuro(actual.fondo);
  const kTit = +e.kTit || 1, kTxt = +e.kTxt || 1, dens = +e.dens || 1;
  const base = 16 * kTxt, ratio = 1.25;
  const escala = { pequeno: base / ratio, texto: base, grande: base * ratio, h3: base * ratio ** 2 * kTit, h2: base * ratio ** 3 * kTit, h1: base * ratio ** 5 * kTit };
  const [dMin, dMax] = e.duraciones || [180, 700];
  const colores = c => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, tok("color", v)]));
  const sombraDTCG = sombra(e.sombra);
  return {
    $description: "Tokens del Consejo de Diseño · formato W3C Design Tokens (DTCG)",
    color: { $description: `Modo ${oscuro ? "oscuro" : "claro"} (el elegido)`, ...colores(actual) },
    [oscuro ? "color-claro" : "color-oscuro"]: { $description: `Modo ${oscuro ? "claro" : "oscuro"}, derivado con contraste AA`, ...colores(otro) },
    fuente: {
      display: tok("fontFamily", familias(e.display)),
      texto: tok("fontFamily", familias(e.body)),
      mono: tok("fontFamily", ["JetBrains Mono", "ui-monospace", "monospace"]),
      "peso-titular": tok("fontWeight", +e.peso || 700),
    },
    tamano: Object.fromEntries(Object.entries(escala).map(([k, v]) => [k, tok("dimension", { value: +(v / 16).toFixed(3), unit: "rem" })])),
    espacio: Object.fromEntries([1, 2, 3, 4, 6, 8, 12, 16].map(n => [String(n), tok("dimension", { value: +(n * 4 * dens).toFixed(2), unit: "px" })])),
    radio: { base: tok("dimension", dimension(e.radio, 8)) },
    ...(sombraDTCG ? { sombra: { base: tok("shadow", sombraDTCG) } } : {}),
    movimiento: {
      easing: tok("cubicBezier", curva(e.easing)),
      corta: tok("duration", { value: dMin, unit: "ms" }),
      media: tok("duration", { value: Math.round((dMin + dMax) / 2), unit: "ms" }),
      larga: tok("duration", { value: dMax, unit: "ms" }),
    },
  };
}

/* ---------- Exportaciones ---------- */
const val = t => t.$value;
const cssValor = (tipo, v) => tipo === "dimension" ? cssDim(v) : tipo === "duration" ? `${v.value}${v.unit}` : tipo === "cubicBezier" ? `cubic-bezier(${v.join(", ")})`
  : tipo === "fontFamily" ? cssFamilias(v) : tipo === "shadow" ? `${cssDim(v.offsetX)} ${cssDim(v.offsetY)} ${cssDim(v.blur)} ${cssDim(v.spread)} ${v.color}` : String(v);
function variables(t, { prefijo = "", tailwind = false } = {}) {
  const nombres = tailwind ? { color: "color", fuente: "font", tamano: "text", espacio: "spacing", radio: "radius", sombra: "shadow", movimiento: "ease" } : null;
  const lineas = [];
  for (const [grupo, items] of Object.entries(t)) {
    if (grupo.startsWith("$") || /^color-(claro|oscuro)$/.test(grupo)) continue;
    for (const [k, v] of Object.entries(items)) {
      if (k.startsWith("$")) continue;
      let g = nombres ? nombres[grupo] : grupo;
      if (tailwind && grupo === "movimiento") g = v.$type === "duration" ? "duracion" : "ease";
      if (tailwind && grupo === "fuente" && k === "peso-titular") { lineas.push(`  --font-weight-titular: ${val(v)};`); continue; }
      lineas.push(`  --${prefijo}${g}-${k}: ${cssValor(v.$type, val(v))};`);
    }
  }
  return lineas;
}
const otroModo = t => t["color-oscuro"] ? ["oscuro", t["color-oscuro"]] : ["claro", t["color-claro"]];
const coloresCSS = (c, pre = "color") => Object.entries(c).filter(([k]) => !k.startsWith("$")).map(([k, v]) => `  --${pre}-${k}: ${v.$value};`);
function aCSS(t) {
  const [modo, c] = otroModo(t), consulta = modo === "oscuro" ? "dark" : "light";
  return `/* Tokens del Consejo de Diseño (generados) */\n:root {\n${variables(t).join("\n")}\n}\n\n/* Modo ${modo}: sigue al sistema o fuérzalo con data-tema="${modo}" */\n@media (prefers-color-scheme: ${consulta}) {\n  :root:not([data-tema]) {\n${coloresCSS(c).map(l => "  " + l).join("\n")}\n  }\n}\n:root[data-tema="${modo}"] {\n${coloresCSS(c).join("\n")}\n}\n`;
}
function aTailwind4(t) {
  const [modo, c] = otroModo(t), consulta = modo === "oscuro" ? "dark" : "light";
  return `/* Tailwind CSS v4 · pégalo en tu CSS principal */\n@import "tailwindcss";\n\n@theme {\n${variables(t, { tailwind: true }).join("\n")}\n}\n\n/* Modo ${modo} */\n@media (prefers-color-scheme: ${consulta}) {\n  :root {\n${coloresCSS(c).map(l => "  " + l).join("\n")}\n  }\n}\n`;
}
/** Figma Variables: colecciones, modos y variables (para importar con un plugin de variables o la API REST). */
function aFigma(t) {
  const [modo, otro] = otroModo(t), actual = modo === "oscuro" ? "Claro" : "Oscuro", segundo = modo === "oscuro" ? "Oscuro" : "Claro";
  const rgba = hex => { const h = hex.slice(1, 7), a = hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1; const [r, g, b] = rgb("#" + h); return { r: +(r / 255).toFixed(4), g: +(g / 255).toFixed(4), b: +(b / 255).toFixed(4), a: +a.toFixed(3) }; };
  const color = Object.keys(t.color).filter(k => !k.startsWith("$")).map(k => ({ name: `color/${k}`, type: "COLOR", values: { [actual]: rgba(t.color[k].$value), [segundo]: rgba(otro[k].$value) } }));
  const forma = [];
  for (const g of ["tamano", "espacio", "radio"]) for (const [k, v] of Object.entries(t[g] || {})) if (!k.startsWith("$")) forma.push({ name: `${g}/${k}`, type: "FLOAT", values: { Base: v.$value.unit === "rem" ? v.$value.value * 16 : v.$value.value } });
  for (const [k, v] of Object.entries(t.fuente)) forma.push({ name: `fuente/${k}`, type: v.$type === "fontWeight" ? "FLOAT" : "STRING", values: { Base: v.$type === "fontWeight" ? v.$value : v.$value[0] } });
  for (const [k, v] of Object.entries(t.movimiento)) if (v.$type === "duration") forma.push({ name: `movimiento/${k}`, type: "FLOAT", values: { Base: v.$value.value } });
  return { formato: "figma-variables@1", collections: [{ name: "Consejo · Color", modes: [actual, segundo], variables: color }, { name: "Consejo · Tipografía y forma", modes: ["Base"], variables: forma }] };
}

/* ---------- Contrato de propuesta ---------- */
/** Envuelve los tokens con lo que define una propuesta del consejo. */
function propuesta(t, meta = {}) {
  return { formato: FORMATO, voz: meta.voz || "laboratorio", nombre: meta.nombre || "Propuesta del laboratorio", concepto: meta.concepto || "",
    conceptos: (meta.conceptos || []).filter(Boolean), movimiento: meta.movimiento || {}, tokens: t };
}
const PREFIJOS = /^(est|mov|tra|int|efe|tip|col|lay|pro|sit|fue|glo)-[a-z0-9-]+$/;
/** Comprueba una propuesta. Devuelve una lista de problemas (vacía = válida). */
function validar(p, idsValidos) {
  const err = [];
  if (!p || typeof p !== "object") return ["No es un objeto JSON"];
  if (p.formato !== FORMATO) err.push(`«formato» debe ser «${FORMATO}»`);
  for (const k of ["voz", "nombre"]) if (typeof p[k] !== "string" || !p[k].trim()) err.push(`Falta «${k}»`);
  if (p.conceptos != null && !Array.isArray(p.conceptos)) err.push("«conceptos» debe ser una lista de id");
  for (const id of p.conceptos || []) { if (!PREFIJOS.test(id)) err.push(`id con forma extraña: «${id}»`); else if (idsValidos && !idsValidos.has(id)) err.push(`id que no existe en la base: «${id}»`); }
  const c = p.tokens?.color;
  if (!c) return [...err, "Faltan «tokens.color»"];
  for (const k of ["fondo", "texto", "acento"]) if (!HEX.test(c[k]?.$value || "")) err.push(`tokens.color.${k} debe ser {"$type":"color","$value":"#rrggbb"}`);
  if (err.length) return err;
  const par = (a, b, min, nombre) => { const r = contraste(c[a].$value, c[b].$value); if (r < min) err.push(`Contraste ${nombre} ${r.toFixed(2)}:1 (mínimo ${min}:1)`); };
  par("texto", "fondo", 4.5, "texto/fondo");
  if (c["sobre-acento"]) par("sobre-acento", "acento", 4.5, "sobre-acento/acento");
  if (c["texto-suave"]) par("texto-suave", "fondo", 4.5, "texto-suave/fondo");
  for (const [g, items] of Object.entries(p.tokens)) if (!g.startsWith("$") && items && typeof items === "object") for (const [k, v] of Object.entries(items)) {
    if (k.startsWith("$")) continue;
    if (!v || typeof v !== "object" || !("$value" in v)) err.push(`tokens.${g}.${k} no es un token DTCG (falta $value)`);
  }
  return err;
}
/** Lo que el laboratorio necesita para aplicar una propuesta (colores, fuentes, radio, sombra). */
function leer(p) {
  const e = validar(p); if (e.length) throw new Error(e.join(" · "));
  const t = p.tokens, c = t.color, f = t.fuente || {};
  return {
    bg: c.fondo.$value, fg: c.texto.$value, acc: c.acento.$value, sup: c.superficie?.$value || "", mut: c["texto-suave"]?.$value || "",
    display: f.display ? cssFamilias([].concat(f.display.$value)) : "", body: f.texto ? cssFamilias([].concat(f.texto.$value)) : "",
    radio: t.radio?.base ? (t.radio.base.$value.unit === "rem" ? t.radio.base.$value.value * 16 : t.radio.base.$value.value) : null,
    sombra: t.sombra?.base ? cssValor("shadow", t.sombra.base.$value) : "",
  };
}

return { FORMATO, contraste, conContraste, semanticos, modoOpuesto, construir, aCSS, aTailwind4, aFigma, propuesta, validar, leer, familias, sombra };
});
