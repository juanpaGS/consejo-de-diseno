/* =====================================================================
 * Motor de «Tu página». Se ejecuta DENTRO de tu página, en un iframe
 * aislado (otro origen u origen opaco), y no toca nada del laboratorio.
 * El laboratorio sólo le envía, por postMessage, el diseño que hay que
 * aplicar: paleta, tipografías, radio, sombras, movimiento y efectos.
 *  · Recolorea cada color de tu CSS conservando su papel.
 *  · Añade la capa de estilo, la animación de entrada y los efectos.
 *  · Si tu app crea contenido después, lo vuelve a leer.
 * ===================================================================== */
(() => {
"use strict";
if (window.__consejoMotor || window.parent === window) return;
window.__consejoMotor = true;

// En un iframe de origen opaco, localStorage, sessionStorage y cookies lanzan
// errores: les damos un sustituto en memoria para que tu app siga funcionando.
for (const k of ["localStorage", "sessionStorage"]) {
  try { void window[k].length; } catch {
    const m = new Map();
    const s = { getItem: x => m.has(String(x)) ? m.get(String(x)) : null, setItem: (x, v) => { m.set(String(x), String(v)); }, removeItem: x => { m.delete(String(x)); },
      clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } };
    try { Object.defineProperty(window, k, { configurable: true, value: s }); } catch {}
  }
}
try { void document.cookie; } catch { let galleta = ""; try { Object.defineProperty(document, "cookie", { configurable: true, get: () => galleta, set: v => { galleta = String(v).split(";")[0]; } }); } catch {} }

const doc = document, win = window;
const $$ = (s, r = doc) => [...r.querySelectorAll(s)];

/* ---------- Colores ---------- */
let cx = null;
const cache = new Map();
function aRGBA(c) {
  if (cache.has(c)) return cache.get(c);
  if (!cx) { const l = doc.createElement("canvas"); l.width = l.height = 1; cx = l.getContext("2d", { willReadFrequently: true }); }
  cx.clearRect(0, 0, 1, 1); cx.fillStyle = "rgba(0,0,0,0)"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
  const d = cx.getImageData(0, 0, 1, 1).data, r = [d[0], d[1], d[2], d[3] / 255];
  if (cache.size > 4000) cache.clear(); cache.set(c, r); return r;
}
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const luz = ([r, g, b]) => Math.cbrt(.2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b)); // claridad perceptual 0–1
const sat = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx * (mx - mn > 28 ? 1 : 0); };
const mezcla = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const fmt = ([r, g, b], a = 1) => a >= .999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`;
const RE_COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\([^()]*(?:\([^()]*\)[^()]*)*\)|(?<![-\w])(?:white|black)(?![-\w])/gi;

// Traduce un color de tu página a la nueva paleta conservando su papel
function traducir(c, o, n) {
  const [r, g, b, a] = aRGBA(c); if (a === 0) return null; const rgb = [r, g, b];
  const l = luz(rgb), cerca = (x, y) => Math.abs(luz(x) - luz(y)) < .06 && Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 60;
  // Cromático de verdad (ni fondo teñido muy oscuro/claro, ni el propio fondo o texto) → familia del acento
  if (sat(rgb) > .3 && l > .32 && l < .9 && !cerca(rgb, o.bg) && !cerca(rgb, o.fg)) {
    const d = luz(rgb) - luz(o.acc); return fmt(d > 0 ? mezcla(n.acc, [255, 255, 255], Math.min(.85, d * 1.4)) : mezcla(n.acc, [0, 0, 0], Math.min(.85, -d * 1.4)), a);
  }
  const lb = luz(o.bg), lf = luz(o.fg), span = lf - lb;
  const t = Math.abs(span) < .08 ? (Math.abs(luz(rgb) - lb) > .5 ? 1 : 0) : Math.min(1, Math.max(0, (luz(rgb) - lb) / span));
  return fmt(mezcla(n.bg, n.fg, t), a);
}

/* ---------- Leer la página: reglas con color o radio y colores raíz ---------- */
const PROP_COLOR = /color|background|border|outline|fill|stroke|shadow|^--/i, PROP_RADIO = /radius|^--.*(radius|radio|rounded)/i;
let originales = [], raizOriginal = null, config = null;
function preparar() {
  originales = [];
  const anotar = s => { for (const p of [...s]) { const v = s.getPropertyValue(p); if (!v) continue; RE_COLOR.lastIndex = 0;
    if ((PROP_COLOR.test(p) && RE_COLOR.test(v)) || PROP_RADIO.test(p)) originales.push({ s, p, v, pr: s.getPropertyPriority(p) }); } };
  const visitar = (reglas, hoja) => { for (let i = reglas.length - 1; i >= 0; i--) { const r = reglas[i];
    if (r.media && /prefers-color-scheme\s*:\s*dark/i.test(r.media.mediaText)) { try { (r.parentRule || hoja).deleteRule(i); } catch {} continue; } // el modo oscuro lo decide el laboratorio
    if (r.style) anotar(r.style); if (r.cssRules) visitar(r.cssRules, r); } };
  for (const hoja of doc.styleSheets) { if (hoja.ownerNode?.id === "consejo-capa") continue; try { visitar(hoja.cssRules, hoja); } catch {} }
  for (const el of doc.querySelectorAll("[style]")) if (el.id !== "consejo-velo") anotar(el.style);
  // Colores en atributos de SVG (logos, iconos, ilustraciones)
  for (const el of doc.querySelectorAll("[fill], [stroke], [stop-color]")) for (const at of ["fill", "stroke", "stop-color"]) {
    const v = el.getAttribute(at); RE_COLOR.lastIndex = 0;
    if (v && RE_COLOR.test(v)) originales.push({ s: { setProperty: (p, val) => el.setAttribute(p, val) }, p: at, v, pr: "" });
  }
  // Superficies (tarjetas, paneles, cajas) detectadas por su aspecto, no por nombres de clase
  let nSup = 0;
  doc.querySelectorAll("[data-cd-sup]").forEach(e => e.removeAttribute("data-cd-sup"));
  if (doc.body) for (const e of doc.body.querySelectorAll("div, section, article, aside, li, form, a, label, details, fieldset")) {
    if (nSup > 400) break;
    const r = e.getBoundingClientRect(); if (r.width < 80 || r.height < 36 || r.width > win.innerWidth * .97) continue;
    const cs = win.getComputedStyle(e), bgc = aRGBA(cs.backgroundColor);
    const fondo = bgc[3] > .04 || (cs.backgroundImage !== "none" && !/url\(/.test(cs.backgroundImage));
    const forma = parseFloat(cs.borderTopLeftRadius) > 2 || cs.boxShadow !== "none" || parseFloat(cs.borderTopWidth) > 0;
    if (fondo && forma) { e.setAttribute("data-cd-sup", ""); nSup++; }
  }
  // Colores reales en pantalla (sin la capa): fondo, texto y acento más usado. Una vez por carga.
  if (raizOriginal || !doc.body) return;
  const csB = win.getComputedStyle(doc.body), csH = win.getComputedStyle(doc.documentElement);
  const fondoVis = [csB.backgroundColor, csH.backgroundColor].map(aRGBA).find(c => c[3] > .5);
  const cuenta = {};
  for (const o of originales) { RE_COLOR.lastIndex = 0; for (const m of o.v.match(RE_COLOR) || []) { const c = aRGBA(m); if (c[3] > .3 && sat(c) > .3 && luz(c) > .32 && luz(c) < .9) { const k = c.slice(0, 3).join(); cuenta[k] = (cuenta[k] || 0) + 1; } } }
  const acc = Object.entries(cuenta).sort((x, y) => y[1] - x[1])[0]?.[0].split(",").map(Number);
  raizOriginal = { bg: fondoVis || [255, 255, 255, 1], fg: aRGBA(csB.color), acc: acc || aRGBA(csB.color), bgDeclarado: !!fondoVis };
}

/* ---------- Pintar la capa de diseño ---------- */
function restaurar() { for (const o of originales) try { o.s.setProperty(o.p, o.v, o.pr); } catch {} }
function quitarCapa() { doc.getElementById("consejo-capa")?.remove(); doc.getElementById("consejo-velo")?.remove(); }
const esColor = v => Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every(x => Number.isFinite(x) && x >= 0 && x <= 255);
const limpio = v => String(v ?? "").replace(/[{}<>;\\]/g, "").slice(0, 300); // nada que pueda salir de su declaración CSS
function pintar(anim) {
  if (!config || !raizOriginal) return;
  restaurar(); quitarCapa();
  const rediseno = config.ver === "rediseno";
  if (anim || !rediseno) $$(".cd-r").forEach(e => e.classList.remove("cd-r", "cd-v"));
  $$("[data-cd-fs]").forEach(e => { e.style.fontSize = e.dataset.cdOrig || ""; });
  if (!rediseno) return;
  const n = config.paleta, o = raizOriginal;
  // Escala del titular: multiplica el tamaño real de cada encabezado
  if (n.kTit !== 1) $$("h1, h2").forEach(e => { if (!e.dataset.cdFs) { e.dataset.cdOrig = e.style.fontSize; e.dataset.cdFs = parseFloat(win.getComputedStyle(e).fontSize); } e.style.fontSize = (+e.dataset.cdFs * n.kTit).toFixed(1) + "px"; });
  for (const x of originales) {
    let v = x.v;
    if (PROP_COLOR.test(x.p)) { RE_COLOR.lastIndex = 0; v = v.replace(RE_COLOR, m => traducir(m, o, n) || m); }
    if (PROP_RADIO.test(x.p)) v = v.replace(/(\d*\.?\d+)(px|rem|em)\b/g, (m, num, u) => { const px = +num * (u === "px" ? 1 : 16); return px > 0 && px < 60 ? (n.radio >= 999 ? "999px" : Math.round(n.radio) + "px") : m; });
    if (v !== x.v) try { x.s.setProperty(x.p, v, x.pr); } catch {}
  }
  // Fuentes del laboratorio (sólo Google Fonts)
  for (const href of config.fuentes) if (/^https:\/\/fonts\.googleapis\.com\/css2?\?/.test(href) && !$$("link[data-cd-fuente]").some(l => l.href === href)) {
    const c = doc.createElement("link"); c.rel = "stylesheet"; c.href = href; c.dataset.cdFuente = ""; (doc.head || doc.documentElement).appendChild(c);
  }
  const conSombra = n.sombra && n.sombra !== "none", bordeGrueso = /^[3-9]px/.test(n.borde);
  const css = `
    html { ${o.bgDeclarado ? "" : `background:${fmt(n.bg)};`} ${n.kTxt !== 1 ? `font-size:${100 * n.kTxt}%;` : ""} }
    body { ${o.bgDeclarado ? "" : `color:${fmt(n.fg)};`} }
    body, p, li, td, th, label, input, select, textarea, button, a, span, small, blockquote { font-family:${n.body} !important; }
    h1, h2, h3, h4, [class*="title"], [class*="titulo"], [class*="heading"], [class*="display"], [class*="logo"], [class*="brand"] { font-family:${n.display} !important;
      ${n.tt && n.tt !== "none" ? `text-transform:${n.tt};` : ""} ${n.peso ? `font-weight:${n.peso} !important;` : ""} ${n.tracking ? `letter-spacing:${n.tracking};` : ""} }
    code, pre, kbd, samp { font-family:ui-monospace, "JetBrains Mono", monospace !important; }
    ${conSombra || bordeGrueso ? `[data-cd-sup], [class*="card"], [class*="tarjeta"], dialog, button, [class*="btn"], [role="button"], input, select, textarea {
      ${conSombra ? `box-shadow:${n.sombra} !important;` : ""} ${bordeGrueso ? `border:${n.borde} !important;` : ""} }` : ""}
    ${movimientoCSS(config.mov)}
    ${config.interaccion ? `a, button, [class*="btn"], [data-cd-sup], [class*="card"], [class*="tarjeta"] { transition:transform .3s cubic-bezier(.2,.8,.2,1), box-shadow .3s, background-color .3s, color .3s; }
      button:hover, [class*="btn"]:hover, [role="button"]:hover { transform:translateY(-2px); } [data-cd-sup]:hover, [class*="card"]:hover, [class*="tarjeta"]:hover { transform:translateY(-4px); }` : ""}
    @media (prefers-reduced-motion: reduce) { .cd-r { opacity:1 !important; transform:none !important; clip-path:none !important; filter:none !important; transition:none !important; } }`;
  const st = doc.createElement("style"); st.id = "consejo-capa"; st.textContent = css; (doc.head || doc.documentElement).appendChild(st);
  if (doc.body) efectos(config.efecto);
  if (anim) animarEntrada(config.mov.paso);
}
function movimientoCSS(m) {
  return `.cd-r { ${m.desde} transition:opacity ${m.dur}ms ${m.curva}, transform ${m.dur}ms ${m.curva}, clip-path ${m.dur}ms ${m.curva}, filter ${m.dur}ms ${m.curva}; transition-delay:calc(var(--cd-i, 0) * ${m.paso}ms); }
    .cd-r.cd-v { opacity:1; transform:none; clip-path:inset(0 0 0 0); filter:none; }`;
}

/* ---------- Animación de entrada ---------- */
let sondeo = 0;
function animarEntrada() {
  clearInterval(sondeo);
  const alto = win.innerHeight || 600;
  // Unidades que entran: tarjetas, titulares, párrafos, imágenes… (la más externa gana; nada más alto que la pantalla)
  const candidatos = new Set($$("h1, h2, h3, p, img, picture, video, figure, li, button, [class*='btn'], [class*='card'], [class*='tarjeta'], article, section > *")
    .filter(e => { if (e.closest("nav, header, footer, [role='dialog'], dialog")) return false; const r = e.getBoundingClientRect(); return r.height > 0 && r.height < alto * 1.1; }));
  const objetivos = [...candidatos].filter(e => { for (let p = e.parentElement; p; p = p.parentElement) if (candidatos.has(p)) return false; return true; }).slice(0, 220);
  const porPadre = new Map();
  for (const e of objetivos) { const i = porPadre.get(e.parentElement) || 0; porPadre.set(e.parentElement, i + 1); e.style.setProperty("--cd-i", Math.min(i, 8)); e.classList.add("cd-r"); }
  // Aparecen al entrar en la vista (sondeo: más fiable que IntersectionObserver dentro de iframes)
  const inicio = Date.now();
  sondeo = setInterval(() => {
    if (config?.ver !== "rediseno") return clearInterval(sondeo);
    const h = win.innerHeight; let quedan = 0;
    for (const e of objetivos) { if (e.classList.contains("cd-v")) continue; const r = e.getBoundingClientRect();
      if ((r.top < h * .94 && r.bottom > 0) || Date.now() - inicio > 20000) e.classList.add("cd-v"); else quedan++; }
    if (!quedan) clearInterval(sondeo);
  }, 120);
}

/* ---------- Efectos (grano, papel, CRT) ---------- */
function efectos(fx) {
  let fondo = "";
  if (/grano|ruido|noise/.test(fx)) fondo = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.5'/%3E%3C/svg%3E")`;
  else if (/papel|textura|paper/.test(fx)) fondo = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.04' numOctaves='5'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23p)' opacity='.35'/%3E%3C/svg%3E")`;
  else if (/crt|scan|retro/.test(fx)) fondo = "repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 1px, transparent 1px 3px)";
  if (!fondo) return;
  const v = doc.createElement("div"); v.id = "consejo-velo";
  v.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:2147483646;mix-blend-mode:multiply;opacity:.22;background:${fondo}`;
  doc.body.appendChild(v);
}

/* ---------- Apps que crean contenido después: volver a leer ---------- */
let espera = 0;
const propios = n => n.id === "consejo-capa" || n.id === "consejo-velo" || n.dataset?.cdFuente !== undefined;
function vigilar() {
  const mo = new MutationObserver(ms => {
    if (ms.every(m => [...m.addedNodes, ...m.removedNodes].every(propios))) return;
    clearTimeout(espera); espera = setTimeout(() => { restaurar(); quitarCapa(); preparar(); pintar(false); }, 400);
  });
  if (doc.head) mo.observe(doc.head, { childList: true });
  if (doc.body) mo.observe(doc.body, { childList: true, subtree: true });
}

/* ---------- Mensajes del laboratorio (y sólo de él) ---------- */
// El laboratorio sólo elige el tipo de entrada; el CSS vive aquí
const DESDE = {
  base: "opacity:0; transform:translateY(28px);",
  mascara: "opacity:0; clip-path:inset(0 0 100% 0); transform:translateY(12px);",
  muelle: "opacity:0; transform:scale(.9) translateY(20px);",
  texto: "opacity:0; transform:translateY(.7em); filter:blur(8px);",
  profundidad: "opacity:0; transform:translateY(70px);",
  fundido: "opacity:0;",
};
function validar(c) {
  if (!c || typeof c !== "object" || !c.paleta || !c.mov) return null;
  const p = c.paleta, m = c.mov;
  if (![p.bg, p.fg, p.acc].every(esColor)) return null;
  return {
    ver: ["original", "rediseno"].includes(c.ver) ? c.ver : "original",
    paleta: { bg: p.bg.slice(0, 3), fg: p.fg.slice(0, 3), acc: p.acc.slice(0, 3), display: limpio(p.display), body: limpio(p.body), radio: +p.radio || 0,
      sombra: limpio(p.sombra), borde: limpio(p.borde), tt: limpio(p.tt), peso: limpio(p.peso), tracking: limpio(p.tracking), kTit: +p.kTit || 1, kTxt: +p.kTxt || 1 },
    mov: { desde: DESDE[m.tipo] || DESDE.base, paso: Math.min(400, +m.paso || 0), dur: Math.min(3000, +m.dur || 600), curva: /^cubic-bezier\([\d.,\s-]+\)$/.test(m.curva) ? m.curva : "ease" },
    interaccion: !!c.interaccion, efecto: String(c.efecto || "").slice(0, 200),
    fuentes: Array.isArray(c.fuentes) ? c.fuentes.map(String).slice(0, 6) : [],
  };
}
/* ---------- Revisión de accesibilidad de la página ya rediseñada ----------
   Reglas al estilo de axe (WCAG 2.2 AA) que se pueden medir sin librerías: contraste de cada texto
   sobre su fondo real, imágenes con alternativa, controles y campos con nombre, títulos, idioma y
   zonas táctiles. Al laboratorio sólo viajan recuentos y fragmentos cortos de texto. */
const cr = (a, b) => { const L = ([r, g, bl]) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(bl); const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const corto = t => String(t || "").replace(/\s+/g, " ").trim().slice(0, 50);
const propio = el => el.closest?.("#consejo-velo, #consejo-capa");
function visible(el) {
  const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false;
  const cs = win.getComputedStyle(el); return cs.visibility !== "hidden" && cs.display !== "none";
}
function fondoDe(el) { // color de fondo compuesto; null si hay una imagen o un degradado detrás
  const capas = [];
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    const cs = win.getComputedStyle(e); if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
    const c = aRGBA(cs.backgroundColor); if (c[3] > 0) { capas.push(c); if (c[3] >= .999) break; }
  }
  let base = [255, 255, 255]; for (const c of capas.reverse()) base = mezcla(base, c.slice(0, 3), c[3]); return base;
}
function nombreDe(el) {
  if ((el.getAttribute("aria-label") || el.getAttribute("title") || "").trim()) return true;
  const ids = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
  if (ids.some(i => corto(doc.getElementById(i)?.textContent))) return true;
  if (corto(el.textContent)) return true;
  return [...el.querySelectorAll("img[alt], svg[aria-label], [aria-label]")].some(x => (x.getAttribute("alt") || x.getAttribute("aria-label") || "").trim());
}
async function auditar() {
  try { await Promise.race([Promise.all(doc.getAnimations().filter(a => isFinite(a.effect?.getComputedTiming?.().endTime)).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 2500))]); } catch {}
  const reglas = [], regla = (id, fallos, total, extra = {}) => reglas.push({ id, n: fallos.length, total, ejemplos: fallos.slice(0, 4), ...extra });
  // Contraste de cada texto
  const vistos = new Set(), malos = []; let textos = 0, sinFondo = 0;
  const tw = doc.createTreeWalker(doc.body || doc.documentElement, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(), i = 0; n && i < 3000; n = tw.nextNode(), i++) {
    const el = n.parentElement; if (!el || vistos.has(el) || !n.textContent.trim() || propio(el) || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(el.tagName)) continue;
    vistos.add(el); if (!visible(el)) continue;
    const cs = win.getComputedStyle(el), fondo = fondoDe(el); textos++;
    if (!fondo) { sinFondo++; continue; }
    const c = aRGBA(cs.color); if (c[3] === 0) continue;
    const tam = parseFloat(cs.fontSize) || 16, grande = tam >= 24 || (tam >= 18.66 && +cs.fontWeight >= 700), min = grande ? 3 : 4.5;
    const r = cr(mezcla(fondo, c.slice(0, 3), c[3]), fondo);
    if (r < min) malos.push({ texto: corto(n.textContent), ratio: Math.round(r * 100) / 100, min });
  }
  malos.sort((a, b) => a.ratio - b.ratio);
  regla("contraste", malos, textos, { sinFondo });
  const imgs = $$("img").filter(i => !propio(i) && visible(i));
  regla("imagenes", imgs.filter(i => !i.hasAttribute("alt") && i.getAttribute("role") !== "presentation").map(i => ({ texto: corto((i.getAttribute("src") || "").split("/").pop()) || "imagen" })), imgs.length);
  const ctrl = $$("a[href], button, [role=button], [role=link], summary").filter(e => !propio(e) && visible(e));
  regla("nombres", ctrl.filter(e => !nombreDe(e)).map(e => ({ texto: `<${e.tagName.toLowerCase()}> ${corto(e.className && String(e.className))}`.trim() })), ctrl.length);
  const campos = $$("input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]), select, textarea").filter(e => !propio(e) && visible(e));
  regla("campos", campos.filter(e => !(e.labels && e.labels.length) && !(e.getAttribute("aria-label") || e.getAttribute("title") || e.getAttribute("aria-labelledby") || "").trim())
    .map(e => ({ texto: `${e.tagName.toLowerCase()}${e.type ? " · " + e.type : ""}${e.placeholder ? " · «" + corto(e.placeholder) + "»" : ""}` })), campos.length);
  const hs = $$("h1, h2, h3, h4, h5, h6").filter(e => !propio(e) && visible(e)), saltos = [];
  hs.forEach((e, i) => { const nv = +e.tagName[1], prev = i ? +hs[i - 1].tagName[1] : 0; if (i && nv > prev + 1) saltos.push({ texto: `h${prev} → h${nv}: ${corto(e.textContent)}` }); });
  if (hs.length && !hs.some(e => e.tagName === "H1")) saltos.unshift({ texto: "no hay ningún h1" });
  regla("titulos", saltos, hs.length);
  regla("idioma", (doc.documentElement.getAttribute("lang") || "").trim() ? [] : [{ texto: "<html> sin lang" }], 1);
  const toques = $$("button, [role=button], input[type=checkbox], input[type=radio], select, a[href]").filter(e => !propio(e) && visible(e) && win.getComputedStyle(e).display !== "inline");
  regla("toque", toques.filter(e => { const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).map(e => ({ texto: `${corto(e.textContent) || e.tagName.toLowerCase()} (${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)} px)` })), toques.length);
  return { reglas, titulo: !!doc.title.trim() };
}
let listo = false;
/* ---------- Comparar antes/después: el scroll de una vista arrastra al de la otra ---------- */
let callarHasta = 0;
const alto = () => Math.max(1, doc.documentElement.scrollHeight - win.innerHeight);
win.addEventListener("scroll", () => {
  if (Date.now() < callarHasta) return;
  try { win.parent.postMessage({ consejo: "scroll", r: win.scrollY / alto() }, "*"); } catch {}
}, { passive: true });
win.addEventListener("message", e => {
  if (e.source !== win.parent || !e.data) return;
  if (e.data.consejo === "desplazar") { const r = +e.data.r; if (r >= 0 && r <= 1) { callarHasta = Date.now() + 120; win.scrollTo(0, r * alto()); } return; }
  if (e.data.consejo === "auditar") { const id = String(e.data.id || "").slice(0, 40);
    auditar().then(r => win.parent.postMessage({ consejo: "auditoria", id, r }, "*"), () => win.parent.postMessage({ consejo: "auditoria", id, r: null }, "*")); return; }
  if (e.data.consejo !== "pintar") return;
  const c = validar(e.data.config); if (!c) return;
  config = c;
  if (!listo) { listo = true; preparar(); vigilar(); pintar(true); } else pintar(!!e.data.anim);
});
function avisar() { try { win.parent.postMessage({ consejo: "listo" }, "*"); } catch {} }
if (doc.readyState === "complete") setTimeout(avisar, 60); else win.addEventListener("load", () => setTimeout(avisar, 60));
})();
