/* =====================================================================
 * Vista «Tu página»: tu proyecto real (su HTML, su CSS y su JavaScript)
 * con el diseño elegido aplicado encima. No usa la maqueta de ejemplo:
 *  · Recolorea cada color de tu CSS con la nueva paleta conservando la
 *    jerarquía (fondos, superficies, bordes, textos secundarios, acentos).
 *  · Cambia tipografías, radios, sombras, bordes y estilo de titulares.
 *  · Añade el movimiento de entrada, los efectos y las interacciones.
 *  · Original ↔ Rediseño ↔ Maqueta para comparar.
 * Usa window.LAB (index.html) y lo que expone asistente.js.
 * ===================================================================== */
(() => {
"use strict";
const L = window.LAB; if (!L) return;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { estado, marco, h } = L;

/* ---------- Interfaz: marco con iframe e interruptor de vista ---------- */
const caja = document.createElement("div");
caja.id = "marco-tp"; caja.hidden = true;
caja.innerHTML = `<iframe id="tp" title="Tu página con el diseño elegido"></iframe><p class="tp-aviso" id="tp-aviso" hidden></p>`;
marco.after(caja);
const ifr = $("#tp", caja), aviso = $("#tp-aviso", caja);
const modo = document.createElement("div");
modo.className = "disp vista-modo"; modo.hidden = true;
modo.setAttribute("role", "radiogroup"); modo.setAttribute("aria-label", "Qué ver en la vista previa");
modo.innerHTML = `<button role="radio" data-ver="original" title="Tu página tal y como es">Original</button><button role="radio" data-ver="rediseno" title="Tu página con el diseño elegido">Rediseño</button><button role="radio" data-ver="maqueta" title="La página de ejemplo del laboratorio">Maqueta</button>`;
$(".barra .disp").before(modo);

let proyecto = null;   // { nombre, dominio, tipo, src | srcdoc, scripts }
let ver = "maqueta";
let doc = null;        // documento del iframe ya cargado
let originales = [];   // { s: CSSStyleDeclaration, p, v, pr }
let raizOriginal = null; // colores reales del proyecto: { bg, fg, acc, bgDeclarado }

function ponerVista(v) {
  if (!proyecto && v !== "maqueta") v = "maqueta";
  ver = v;
  $$("[data-ver]", modo).forEach(b => b.setAttribute("aria-checked", b.dataset.ver === v));
  const tu = v !== "maqueta";
  caja.hidden = !tu; marco.hidden = tu;
  $("#url-demo").textContent = tu ? proyecto.dominio + "/" + (v === "original" ? "  · original" : "  · rediseño") : estado.contenido.dominio + "/";
  if (tu) pintarCapa();
}
modo.addEventListener("click", e => { const b = e.target.closest("[data-ver]"); if (b) ponerVista(b.dataset.ver); });
modo.addEventListener("keydown", e => {
  if (!/Arrow(Left|Right)/.test(e.key)) return; const bs = $$("[data-ver]", modo), i = bs.findIndex(b => b.dataset.ver === ver);
  const n = bs[(i + (e.key === "ArrowRight" ? 1 : bs.length - 1)) % bs.length]; ponerVista(n.dataset.ver); n.focus();
});

/* ---------- Cargar un proyecto en el iframe ---------- */
function cargar(p) {
  proyecto = p; doc = null; originales = []; raizOriginal = null;
  L.guardarSesion?.();
  modo.hidden = false; aviso.hidden = true;
  // Código propio: puede ejecutar sus scripts. Webs ajenas: sin scripts (sólo HTML y CSS).
  ifr.setAttribute("sandbox", p.scripts ? "allow-same-origin allow-scripts allow-forms allow-modals allow-popups" : "allow-same-origin");
  if (p.src) { ifr.removeAttribute("srcdoc"); ifr.src = p.src; } else { ifr.removeAttribute("src"); ifr.srcdoc = p.srcdoc; }
  ponerVista("rediseno");
}
ifr.addEventListener("load", () => {
  try { doc = ifr.contentDocument; } catch { doc = null; }
  if (!doc) { aviso.hidden = false; aviso.textContent = "No puedo leer esta página para rediseñarla."; return; }
  originales = []; raizOriginal = null;
  setTimeout(() => { if (ifr.contentDocument === doc) { preparar(); pintarCapa(); vigilar(); } }, 120);
});

/* ---------- Colores ---------- */
const lienzo = document.createElement("canvas"); lienzo.width = lienzo.height = 1;
const cx = lienzo.getContext("2d", { willReadFrequently: true });
const cache = new Map();
function aRGBA(c) {
  if (cache.has(c)) return cache.get(c);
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

function rolNuevo(nombre) {
  const sonda = document.createElement("span"); sonda.style.cssText = `color:var(${nombre});display:none`;
  marco.appendChild(sonda); const c = getComputedStyle(sonda).color; sonda.remove(); return aRGBA(c);
}
function paletaNueva() {
  const cs = getComputedStyle(marco), v = n => cs.getPropertyValue(n).trim();
  return {
    bg: rolNuevo("--bg"), fg: rolNuevo("--fg"), acc: rolNuevo("--acc"), sup: rolNuevo("--sup"),
    display: v("--display"), body: v("--body"), radio: parseFloat(v("--radio")) || 0, radioTxt: v("--radio"),
    sombra: v("--sombra"), borde: v("--borde"), tt: v("--tt-titular"), peso: v("--peso-titular"), tracking: v("--tracking-titular"),
    kTit: +v("--k-tit") || 1, kTxt: +v("--k-txt") || 1,
  };
}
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

/* ---------- Leer el proyecto: reglas con color o radio y colores raíz ---------- */
const PROP_COLOR = /color|background|border|outline|fill|stroke|shadow|^--/i, PROP_RADIO = /radius|^--.*(radius|radio|rounded)/i;
function preparar() {
  originales = [];
  const anotar = s => { for (const p of [...s]) { const v = s.getPropertyValue(p); if (!v) continue; RE_COLOR.lastIndex = 0;
    if ((PROP_COLOR.test(p) && RE_COLOR.test(v)) || PROP_RADIO.test(p)) originales.push({ s, p, v, pr: s.getPropertyPriority(p) }); } };
  const visitar = (reglas, hoja) => { for (let i = reglas.length - 1; i >= 0; i--) { const r = reglas[i];
    if (r.media && /prefers-color-scheme\s*:\s*dark/i.test(r.media.mediaText)) { try { (r.parentRule || hoja).deleteRule(i); } catch {} continue; } // el modo oscuro lo decide el laboratorio
    if (r.style) anotar(r.style); if (r.cssRules) visitar(r.cssRules, r); } };
  for (const hoja of doc.styleSheets) { try { visitar(hoja.cssRules, hoja); } catch {} }
  for (const el of doc.querySelectorAll("[style]")) anotar(el.style);
  // Colores en atributos de SVG (logos, iconos, ilustraciones)
  for (const el of doc.querySelectorAll("[fill], [stroke], [stop-color]")) for (const at of ["fill", "stroke", "stop-color"]) {
    const v = el.getAttribute(at); RE_COLOR.lastIndex = 0;
    if (v && RE_COLOR.test(v)) originales.push({ s: { setProperty: (p, val) => el.setAttribute(p, val) }, p: at, v, pr: "" });
  }
  // Superficies (tarjetas, paneles, cajas) detectadas por su aspecto, no por nombres de clase
  const win = doc.defaultView; let nSup = 0;
  doc.querySelectorAll("[data-cd-sup]").forEach(e => e.removeAttribute("data-cd-sup"));
  if (doc.body) for (const e of doc.body.querySelectorAll("div, section, article, aside, li, form, a, label, details, fieldset")) {
    if (nSup > 400) break;
    const r = e.getBoundingClientRect(); if (r.width < 80 || r.height < 36 || r.width > win.innerWidth * .97) continue;
    const cs = win.getComputedStyle(e), bgc = aRGBA(cs.backgroundColor);
    const fondo = bgc[3] > .04 || (cs.backgroundImage !== "none" && !/url\(/.test(cs.backgroundImage));
    const forma = parseFloat(cs.borderTopLeftRadius) > 2 || cs.boxShadow !== "none" || parseFloat(cs.borderTopWidth) > 0;
    if (fondo && forma) { e.setAttribute("data-cd-sup", ""); nSup++; }
  }
  // Colores reales en pantalla (sin la capa): fondo, texto y acento más usado
  const csB = doc.defaultView.getComputedStyle(doc.body), csH = doc.defaultView.getComputedStyle(doc.documentElement);
  const fondoVis = [csB.backgroundColor, csH.backgroundColor].map(aRGBA).find(c => c[3] > .5);
  const cuenta = {};
  for (const o of originales) { RE_COLOR.lastIndex = 0; for (const m of o.v.match(RE_COLOR) || []) { const c = aRGBA(m); if (c[3] > .3 && sat(c) > .3 && luz(c) > .32 && luz(c) < .9) { const k = c.slice(0, 3).join(); cuenta[k] = (cuenta[k] || 0) + 1; } } }
  const acc = Object.entries(cuenta).sort((x, y) => y[1] - x[1])[0]?.[0].split(",").map(Number);
  raizOriginal ||= { bg: fondoVis || [255, 255, 255, 1], fg: aRGBA(csB.color), acc: acc || aRGBA(csB.color), bgDeclarado: !!fondoVis };
}

/* ---------- Pintar la capa de diseño ---------- */
function restaurar() { for (const o of originales) try { o.s.setProperty(o.p, o.v, o.pr); } catch {} }
function pintarCapa(anim = true) {
  if (!doc || !raizOriginal) return;
  const capa = doc.getElementById("consejo-capa"), velo = doc.getElementById("consejo-velo");
  restaurar(); capa?.remove(); velo?.remove();
  if (anim || ver !== "rediseno") $$(".cd-r", doc).forEach(e => e.classList.remove("cd-r", "cd-v"));
  $$("[data-cd-fs]", doc).forEach(e => { e.style.fontSize = e.dataset.cdOrig || ""; });
  if (ver !== "rediseno") return;
  const n = paletaNueva(), o = raizOriginal;
  // Escala del titular: multiplica el tamaño real de cada encabezado
  if (n.kTit !== 1) $$("h1, h2", doc).forEach(e => { if (!e.dataset.cdFs) { e.dataset.cdOrig = e.style.fontSize; e.dataset.cdFs = parseFloat(doc.defaultView.getComputedStyle(e).fontSize); } e.style.fontSize = (+e.dataset.cdFs * n.kTit).toFixed(1) + "px"; });
  for (const x of originales) {
    let v = x.v;
    if (PROP_COLOR.test(x.p)) { RE_COLOR.lastIndex = 0; v = v.replace(RE_COLOR, m => traducir(m, o, n) || m); }
    if (PROP_RADIO.test(x.p)) v = v.replace(/(\d*\.?\d+)(px|rem|em)\b/g, (m, num, u) => { const px = +num * (u === "px" ? 1 : 16); return px > 0 && px < 60 ? (n.radio >= 999 ? "999px" : Math.round(n.radio) + "px") : m; });
    if (v !== x.v) try { x.s.setProperty(x.p, v, x.pr); } catch {}
  }
  // Fuentes del laboratorio dentro del iframe
  for (const l of $$('link[href*="fonts.googleapis.com/css"]')) if (!doc.querySelector(`link[href="${l.href}"]`)) { const c = doc.createElement("link"); c.rel = "stylesheet"; c.href = l.href; doc.head.appendChild(c); }
  const mov = movimiento(), conSombra = n.sombra && n.sombra !== "none", bordeGrueso = /^[3-9]px/.test(n.borde);
  const css = `
    html { ${o.bgDeclarado ? "" : `background:${fmt(n.bg)};`} ${n.kTxt !== 1 ? `font-size:${100 * n.kTxt}%;` : ""} }
    body { ${o.bgDeclarado ? "" : `color:${fmt(n.fg)};`} }
    body, p, li, td, th, label, input, select, textarea, button, a, span, small, blockquote { font-family:${n.body} !important; }
    h1, h2, h3, h4, [class*="title"], [class*="titulo"], [class*="heading"], [class*="display"], [class*="logo"], [class*="brand"] { font-family:${n.display} !important;
      ${n.tt && n.tt !== "none" ? `text-transform:${n.tt};` : ""} ${n.peso ? `font-weight:${n.peso} !important;` : ""} ${n.tracking ? `letter-spacing:${n.tracking};` : ""} }
    code, pre, kbd, samp { font-family:ui-monospace, "JetBrains Mono", monospace !important; }
    ${conSombra || bordeGrueso ? `[data-cd-sup], [class*="card"], [class*="tarjeta"], dialog, button, [class*="btn"], [role="button"], input, select, textarea {
      ${conSombra ? `box-shadow:${n.sombra} !important;` : ""} ${bordeGrueso ? `border:${n.borde} !important;` : ""} }` : ""}
    ${mov.css}
    ${estado.interaccion.length ? `a, button, [class*="btn"], [data-cd-sup], [class*="card"], [class*="tarjeta"] { transition:transform .3s cubic-bezier(.2,.8,.2,1), box-shadow .3s, background-color .3s, color .3s; }
      button:hover, [class*="btn"]:hover, [role="button"]:hover { transform:translateY(-2px); } [data-cd-sup]:hover, [class*="card"]:hover, [class*="tarjeta"]:hover { transform:translateY(-4px); }` : ""}
    @media (prefers-reduced-motion: reduce) { .cd-r { opacity:1 !important; transform:none !important; clip-path:none !important; filter:none !important; transition:none !important; } }`;
  const st = doc.createElement("style"); st.id = "consejo-capa"; st.textContent = css; (doc.head || doc.documentElement).appendChild(st);
  if (doc.body) efectos();
  if (anim) animarEntrada();
}

/* ---------- Movimiento de entrada según la elección ---------- */
function movimiento() {
  const id = estado.movimiento || "", serena = estado.serena;
  const curva = /muelle|fisica|spring|rebote|elast/.test(id) ? "cubic-bezier(.34,1.56,.64,1)" : "cubic-bezier(.16,1,.3,1)";
  let desde = "opacity:0; transform:translateY(28px);", paso = 70, dur = 800;
  if (/mask|cortina|wipe|clip|revel/.test(id)) desde = "opacity:0; clip-path:inset(0 0 100% 0); transform:translateY(12px);";
  if (/muelle|fisica|spring|rebote|elast/.test(id)) desde = "opacity:0; transform:scale(.9) translateY(20px);";
  if (/split|texto|letra|tipogr/.test(id)) desde = "opacity:0; transform:translateY(.7em); filter:blur(8px);";
  if (/stagger|cascada|escalon/.test(id)) paso = 120;
  if (/parallax|scroll|profund/.test(id)) { desde = "opacity:0; transform:translateY(70px);"; dur = 1100; }
  if (/fade|fundido|sutil|ninguno|none/.test(id)) desde = "opacity:0;";
  if (serena) { desde = "opacity:0;"; paso = 0; dur = 400; }
  return { paso, css: `.cd-r { ${desde} transition:opacity ${dur}ms ${curva}, transform ${dur}ms ${curva}, clip-path ${dur}ms ${curva}, filter ${dur}ms ${curva}; transition-delay:calc(var(--cd-i, 0) * ${paso}ms); }
    .cd-r.cd-v { opacity:1; transform:none; clip-path:inset(0 0 0 0); filter:none; }` };
}
let sondeo = 0;
function animarEntrada() {
  clearInterval(sondeo);
  const alto = ifr.clientHeight || 600;
  // Unidades que entran: tarjetas, titulares, párrafos, imágenes… (la más externa gana; nada más alto que la pantalla)
  const candidatos = new Set($$("h1, h2, h3, p, img, picture, video, figure, li, button, [class*='btn'], [class*='card'], [class*='tarjeta'], article, section > *", doc)
    .filter(e => { if (e.closest("nav, header, footer, [role='dialog'], dialog")) return false; const r = e.getBoundingClientRect(); return r.height > 0 && r.height < alto * 1.1; }));
  const objetivos = [...candidatos].filter(e => { for (let p = e.parentElement; p; p = p.parentElement) if (candidatos.has(p)) return false; return true; }).slice(0, 220);
  const porPadre = new Map();
  for (const e of objetivos) { const i = porPadre.get(e.parentElement) || 0; porPadre.set(e.parentElement, i + 1); e.style.setProperty("--cd-i", Math.min(i, 8)); e.classList.add("cd-r"); }
  // Aparecen al entrar en la vista del iframe (comprobado desde el laboratorio: funciona también sin scripts en la página)
  const inicio = Date.now();
  sondeo = setInterval(() => {
    if (!doc || ver !== "rediseno") return clearInterval(sondeo);
    const h = ifr.clientHeight; let quedan = 0;
    for (const e of objetivos) { if (e.classList.contains("cd-v")) continue; const r = e.getBoundingClientRect();
      if ((r.top < h * .94 && r.bottom > 0) || Date.now() - inicio > 20000) e.classList.add("cd-v"); else quedan++; }
    if (!quedan) clearInterval(sondeo);
  }, 120);
}

/* ---------- Efectos (grano, papel, CRT) ---------- */
function efectos() {
  const fx = estado.efecto.join(" "); let fondo = "";
  if (/grano|ruido|noise/.test(fx)) fondo = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.5'/%3E%3C/svg%3E")`;
  else if (/papel|textura|paper/.test(fx)) fondo = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.04' numOctaves='5'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23p)' opacity='.35'/%3E%3C/svg%3E")`;
  else if (/crt|scan|retro/.test(fx)) fondo = "repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 1px, transparent 1px 3px)";
  if (!fondo) return;
  const v = doc.createElement("div"); v.id = "consejo-velo";
  v.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:2147483646;mix-blend-mode:multiply;opacity:.22;background:${fondo}`;
  doc.body.appendChild(v);
}

/* ---------- Apps que crean contenido después: volver a leer ---------- */
let mo = null, espera = 0;
function vigilar() {
  mo?.disconnect();
  mo = new MutationObserver(ms => {
    if (ms.every(m => [...m.addedNodes].every(n => n.id === "consejo-capa" || n.id === "consejo-velo" || (n.nodeName === "LINK" && /fonts\.googleapis/.test(n.href))))) return;
    clearTimeout(espera); espera = setTimeout(() => { restaurar(); doc.getElementById("consejo-capa")?.remove(); doc.getElementById("consejo-velo")?.remove(); preparar(); pintarCapa(false); }, 400);
  });
  if (doc.head) mo.observe(doc.head, { childList: true });
  if (doc.body) mo.observe(doc.body, { childList: true, subtree: true });
}

/* ---------- Construir tu proyecto desde archivos (sin publicar, sin servidor) ---------- */
const MIME = { html: "text/html", htm: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif", mp4: "video/mp4", webm: "video/webm", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf", ico: "image/x-icon" };
const EXTERNA = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;
async function reemplazar(texto, re, fn) { const partes = []; let ult = 0; for (const m of texto.matchAll(re)) { partes.push(texto.slice(ult, m.index), await fn(...m)); ult = m.index + m[0].length; } return partes.join("") + texto.slice(ult); }
async function desdeArchivos(files, nombre) {
  const quitarRaiz = r => r.split("/").slice(1).join("/") || r;
  const ruta = f => f.webkitRelativePath ? quitarRaiz(f.webkitRelativePath) : f.name;
  const mapa = new Map(files.map(f => [ruta(f), f]));
  const htmls = [...mapa.keys()].filter(k => /\.html?$/i.test(k)).sort((a, b) => (/(^|\/)index\.html?$/i.test(b) - /(^|\/)index\.html?$/i.test(a)) || a.split("/").length - b.split("/").length);
  if (!htmls.length) return null;
  const urls = new Map();
  const resolver = (base, ref) => { if (!ref || EXTERNA.test(ref)) return null; try { return decodeURIComponent(new URL(ref, "http://p/" + base).pathname.slice(1)); } catch { return null; } };
  async function blobDe(p, pila = new Set()) {
    if (urls.has(p)) return urls.get(p); const f = mapa.get(p); if (!f || pila.has(p)) return null; pila.add(p);
    const ext = (p.split(".").pop() || "").toLowerCase(); let cuerpo = f;
    if (ext === "js" || ext === "mjs") {
      const t = await reemplazar(await f.text(), /(\bimport\s*\(\s*|\bimport\s*(?:[\w*{}\s,$]+?\s*from\s*)?|\bexport\s*[\w*{}\s,$]*?\s*from\s*)(['"])([^'"]+)\2/g,
        async (m, pre, q, ref) => { const r = resolver(p, ref); const u = r && await blobDe(r, pila); return u ? pre + q + u + q : m; });
      cuerpo = new Blob([t], { type: "text/javascript" });
    } else if (ext === "css") cuerpo = new Blob([await cssLocal(await f.text(), p, pila)], { type: "text/css" });
    else if (!f.type && MIME[ext]) cuerpo = new Blob([f], { type: MIME[ext] });
    const u = URL.createObjectURL(cuerpo); urls.set(p, u); return u;
  }
  async function cssLocal(t, base, pila) {
    t = await reemplazar(t, /url\(\s*(['"]?)([^'")]+)\1\s*\)/g, async (m, q, ref) => { const r = resolver(base, ref.trim()); const u = r && await blobDe(r, pila); return u ? `url("${u}")` : m; });
    return reemplazar(t, /@import\s+(['"])([^'"]+)\1/g, async (m, q, ref) => { const r = resolver(base, ref); const u = r && await blobDe(r, pila); return u ? `@import "${u}"` : m; });
  }
  const principal = htmls[0], d = new DOMParser().parseFromString(await mapa.get(principal).text(), "text/html");
  for (const [sel, at] of [["link[href]", "href"], ["script[src]", "src"], ["img[src]", "src"], ["source[src]", "src"], ["video[src]", "src"], ["video[poster]", "poster"], ["audio[src]", "src"], ["image[href]", "href"], ["use[href]", "href"], ["object[data]", "data"], ["iframe[src]", "src"]])
    for (const el of d.querySelectorAll(sel)) { const r = resolver(principal, el.getAttribute(at)); const u = r && await blobDe(r); if (u) el.setAttribute(at, u); }
  for (const el of d.querySelectorAll("img[srcset], source[srcset]")) el.setAttribute("srcset", (await Promise.all(el.getAttribute("srcset").split(",").map(async s => { const [ref, w] = s.trim().split(/\s+/); const r = resolver(principal, ref); const u = r && await blobDe(r); return (u || ref) + (w ? " " + w : ""); }))).join(", "));
  for (const st of d.querySelectorAll("style")) st.textContent = await cssLocal(st.textContent, principal, new Set());
  for (const el of d.querySelectorAll("[style*='url(']")) el.setAttribute("style", await cssLocal(el.getAttribute("style"), principal, new Set()));
  for (const sc of d.querySelectorAll("script:not([src])[type='module']")) sc.textContent = await reemplazar(sc.textContent, /(\bimport\s*\(\s*|\bimport\s*(?:[\w*{}\s,$]+?\s*from\s*)?|\bexport\s*[\w*{}\s,$]*?\s*from\s*)(['"])([^'"]+)\2/g, async (m, pre, q, ref) => { const r = resolver(principal, ref); const u = r && await blobDe(r); return u ? pre + q + u + q : m; });
  return { nombre, dominio: nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".local", tipo: "archivos", scripts: true, srcdoc: "<!doctype html>\n" + d.documentElement.outerHTML, principal };
}

/* ---------- Web publicada (sin sus scripts) o código pegado ---------- */
function desdeHTML(html, css, base, nombre, dominio) {
  const d = new DOMParser().parseFromString(html, "text/html");
  d.querySelectorAll("script, noscript, iframe, object, embed").forEach(e => e.remove());
  d.querySelectorAll("*").forEach(e => [...e.attributes].forEach(a => { if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name); }));
  if (base) { d.querySelectorAll('link[rel~="stylesheet"]').forEach(e => e.remove()); const b = d.createElement("base"); b.href = base; d.head.prepend(b); }
  if (css) { const s = d.createElement("style"); s.textContent = css; d.head.appendChild(s); }
  return { nombre, dominio, url: base || "", tipo: base ? "url" : "codigo", scripts: false, srcdoc: "<!doctype html>\n" + d.documentElement.outerHTML };
}

/* ---------- Proyectos que sirve tu servidor local (--proyecto) ---------- */
async function proyectosServidos() {
  try { const r = await fetch("/api/proyectos"); if (!r.ok) return []; return await r.json(); } catch { return []; }
}
async function abrirServido(p) {
  const r = await fetch(p.url); const html = await r.text();
  const dd = new DOMParser().parseFromString(html, "text/html");
  const hojas = await Promise.all($$('link[rel~="stylesheet"][href]', dd).map(l => { try { const u = new URL(l.getAttribute("href"), location.origin + p.url); return u.origin === location.origin ? fetch(u).then(x => x.ok ? x.text() : "").catch(() => "") : ""; } catch { return ""; } }));
  return { html, css: hojas.join("\n"), proyecto: { nombre: p.nombre, dominio: p.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".local", tipo: "servido", scripts: true, src: p.url } };
}

/* ---------- Estilos de la vista ---------- */
const st = document.createElement("style");
st.textContent = `
  #marco-tp { position:relative; flex:1; overflow:hidden; border:1px solid var(--ui-line); background:#fff; min-height:420px; transition:width .45s cubic-bezier(.77,0,.175,1), border-radius .45s; }
  #marco-tp[hidden], #marco[hidden] { display:none !important; }
  #marco-tp iframe { position:absolute; inset:0; width:100%; height:100%; border:0; background:#fff; }
  #vista[data-disp="tablet"] #marco-tp { width:min(820px, 100%); align-self:center; }
  #vista[data-disp="movil"] #marco-tp { width:min(390px, 100%); align-self:center; border-radius:28px; border:8px solid #2a2723; }
  .tp-aviso { position:absolute; left:12px; bottom:12px; right:12px; margin:0; background:var(--ui-bg); color:var(--ui-fg); border:1px solid var(--ui-line); padding:8px 10px; font:12px var(--ui-mono); }
  .vista-modo[hidden] { display:none; }
  .vista-modo button[data-ver="rediseno"][aria-checked="true"] { background:var(--ui-acc-fondo); color:#fff; }`;
document.head.appendChild(st);

/* ---------- API para asistente.js ---------- */
let pendiente = 0;
const prevAlAplicar = L.alAplicar;
let ultimoDiseno = "", ultimoMov = "";
L.alAplicar = () => {
  prevAlAplicar?.();
  // Sólo un cambio de diseño (no de dispositivo) pasa de «Original» a «Rediseño»
  const clave = JSON.stringify(["estilo", "tipografia", "color", "movimiento", "efecto", "interaccion", "oscuro", "serena", "ajustes"].map(k => estado[k]));
  if (!proyecto) { ultimoDiseno = clave; return; }
  if (clave !== ultimoDiseno) {
    ultimoDiseno = clave; if (ver === "original") return ponerVista("rediseno");
    const mov = JSON.stringify(["estilo", "movimiento", "efecto", "interaccion", "serena"].map(k => estado[k])), anim = mov !== ultimoMov; ultimoMov = mov;
    clearTimeout(pendiente); pendiente = setTimeout(() => pintarCapa(anim), 60);
  }
};
Object.assign(L, {
  tuPagina: {
    cargar, desdeArchivos, desdeHTML, proyectosServidos, abrirServido,
    ver: () => ver, ponerVista, proyecto: () => proyecto,
    // Lo que se guarda con cada proyecto para volver a abrir su página real
    descriptor() { if (!proyecto) return null; const { nombre, dominio, tipo, src, url } = proyecto; return { nombre, dominio, tipo, src, url }; },
    cerrar() { proyecto = null; doc = null; ifr.removeAttribute("src"); ifr.removeAttribute("srcdoc"); modo.hidden = true; ponerVista("maqueta"); L.guardarSesion?.(); },
  },
});
})();
