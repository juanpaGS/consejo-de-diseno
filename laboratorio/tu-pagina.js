/* =====================================================================
 * Vista «Tu página»: tu proyecto real (su HTML, su CSS y su JavaScript)
 * con el diseño elegido aplicado encima. No usa la maqueta de ejemplo:
 *  · Recolorea cada color de tu CSS con la nueva paleta conservando la
 *    jerarquía (fondos, superficies, bordes, textos secundarios, acentos).
 *  · Cambia tipografías, radios, sombras, bordes y estilo de titulares.
 *  · Añade el movimiento de entrada, los efectos y las interacciones.
 *  · Original ↔ Rediseño ↔ Maqueta para comparar.
 * Tu página corre aislada (otro origen); el motor que la rediseña vive en
 * tu-pagina-motor.js, dentro de ella, y sólo recibe el diseño por postMessage.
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
let motorListo = false; // el motor (tu-pagina-motor.js) ya corre dentro de tu página

function ponerVista(v) {
  if (!proyecto && v !== "maqueta") v = "maqueta";
  ver = v;
  $$("[data-ver]", modo).forEach(b => b.setAttribute("aria-checked", b.dataset.ver === v));
  const tu = v !== "maqueta";
  caja.hidden = !tu; marco.hidden = tu;
  $("#url-demo").textContent = tu ? proyecto.dominio + "/" + (v === "original" ? "  · original" : "  · rediseño") : estado.contenido.dominio + "/";
  if (tu) enviar(true);
}
modo.addEventListener("click", e => { const b = e.target.closest("[data-ver]"); if (b) ponerVista(b.dataset.ver); });
modo.addEventListener("keydown", e => {
  if (!/Arrow(Left|Right)/.test(e.key)) return; const bs = $$("[data-ver]", modo), i = bs.findIndex(b => b.dataset.ver === ver);
  const n = bs[(i + (e.key === "ArrowRight" ? 1 : bs.length - 1)) % bs.length]; ponerVista(n.dataset.ver); n.focus();
});

/* ---------- Aislamiento: tu página nunca comparte origen con el laboratorio ----------
 * · Carpeta, web publicada o código pegado → srcdoc con origen opaco (sin allow-same-origin):
 *   no puede leer el laboratorio, su almacenamiento ni llamar a su API.
 * · Proyecto servido con --proyecto → otro puerto (otro origen) del servidor local.
 * En ambos casos el motor va dentro de la página y sólo recibe el diseño por postMessage. */
let fuenteMotor = null;
const motor = () => fuenteMotor ||= fetch(new URL("tu-pagina-motor.js?v=5f0af0942d", document.baseURI)).then(r => r.ok ? r.text() : "").catch(() => "");
const inyectar = (html, js) => { const tag = `<script>${js.replace(/<\/script/gi, "<\\/script")}<\/script>`; return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + tag) : tag + html; };

let carga = 0, vigia = 0;
async function cargar(p) {
  const yo = ++carga;
  proyecto = p; motorListo = false; clearTimeout(vigia);
  L.guardarSesion?.();
  modo.hidden = false; aviso.hidden = true;
  if (p.src) {
    let src = p.src;
    if (src.startsWith("/")) { const o = (await proyectosServidos())[0]?.origen; if (!o) { aviso.hidden = false; aviso.textContent = "Arranca servidor.py con --proyecto para ver esta página."; return; } src = o + src; } // el puerto de proyectos de hoy
    if (yo !== carga) return;
    ifr.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-modals allow-popups"); // «same-origin» = su propio origen, no el del laboratorio
    ifr.removeAttribute("srcdoc"); ifr.src = src;
  } else {
    const js = await motor(); if (yo !== carga) return;
    // Tu código puede ejecutar sus scripts; en webs ajenas sólo corre el motor (sus scripts ya se quitaron)
    ifr.setAttribute("sandbox", p.scripts ? "allow-scripts allow-forms allow-modals allow-popups" : "allow-scripts");
    ifr.removeAttribute("src"); ifr.srcdoc = inyectar(p.srcdoc, js);
  }
  ponerVista("rediseno");
}
ifr.addEventListener("load", () => {
  motorListo = false; clearTimeout(vigia);
  if (!proyecto) return;
  vigia = setTimeout(() => { if (!motorListo && proyecto) { aviso.hidden = false; aviso.textContent = "Tu página no deja aplicar el diseño (puede que su política de seguridad bloquee scripts). Ves el original."; } }, 5000);
});
addEventListener("message", e => {
  if (e.source !== ifr.contentWindow || e.data?.consejo !== "listo") return;
  motorListo = true; aviso.hidden = true; clearTimeout(vigia); enviar(true);
});

/* ---------- El diseño elegido, en datos (sin acceso al documento de tu página) ---------- */
const lienzo = document.createElement("canvas"); lienzo.width = lienzo.height = 1;
const cx = lienzo.getContext("2d", { willReadFrequently: true });
function aRGB(c) { cx.clearRect(0, 0, 1, 1); cx.fillStyle = "rgba(0,0,0,0)"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; }
function rolNuevo(nombre) {
  const sonda = document.createElement("span"); sonda.style.cssText = `color:var(${nombre});display:none`;
  marco.appendChild(sonda); const c = getComputedStyle(sonda).color; sonda.remove(); return aRGB(c);
}
function paletaNueva() {
  const cs = getComputedStyle(marco), v = n => cs.getPropertyValue(n).trim();
  return {
    bg: rolNuevo("--bg"), fg: rolNuevo("--fg"), acc: rolNuevo("--acc"),
    display: v("--display"), body: v("--body"), radio: parseFloat(v("--radio")) || 0,
    sombra: v("--sombra"), borde: v("--borde"), tt: v("--tt-titular"), peso: v("--peso-titular"), tracking: v("--tracking-titular"),
    kTit: +v("--k-tit") || 1, kTxt: +v("--k-txt") || 1,
  };
}
// Movimiento de entrada según la elección (el CSS concreto lo pone el motor)
function movimiento() {
  const id = estado.movimiento || "";
  const muelle = /muelle|fisica|spring|rebote|elast/.test(id);
  let tipo = "base", paso = 70, dur = 800;
  if (/mask|cortina|wipe|clip|revel/.test(id)) tipo = "mascara";
  if (muelle) tipo = "muelle";
  if (/split|texto|letra|tipogr/.test(id)) tipo = "texto";
  if (/stagger|cascada|escalon/.test(id)) paso = 120;
  if (/parallax|scroll|profund/.test(id)) { tipo = "profundidad"; dur = 1100; }
  if (/fade|fundido|sutil|ninguno|none/.test(id)) tipo = "fundido";
  if (estado.serena) { tipo = "fundido"; paso = 0; dur = 400; }
  return { tipo, paso, dur, curva: muelle ? "cubic-bezier(.34,1.56,.64,1)" : "cubic-bezier(.16,1,.3,1)" };
}
function enviar(anim = true) {
  if (!proyecto || !motorListo || ver === "maqueta" || !ifr.contentWindow) return;
  const config = { ver, paleta: paletaNueva(), mov: movimiento(), interaccion: estado.interaccion.length > 0, efecto: estado.efecto.join(" "),
    fuentes: $$('link[href^="https://fonts.googleapis.com/css"]').map(l => l.href) };
  // Origen opaco: no hay un origen concreto al que dirigirlo. Sólo viaja el diseño, nada privado.
  ifr.contentWindow.postMessage({ consejo: "pintar", anim, config }, "*");
}

/* ---------- Construir tu proyecto desde archivos (sin publicar, sin servidor) ---------- */
const MIME = { html: "text/html", htm: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif", mp4: "video/mp4", webm: "video/webm", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf", ico: "image/x-icon" };
const EXTERNA = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;
async function reemplazar(texto, re, fn) { const partes = []; let ult = 0; for (const m of texto.matchAll(re)) { partes.push(texto.slice(ult, m.index), await fn(...m)); ult = m.index + m[0].length; } return partes.join("") + texto.slice(ult); }
// Un iframe de origen opaco no puede leer blobs del laboratorio: cada archivo viaja como data:
const aData = b => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(b); });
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
    if (cuerpo.size > 15e6) return null; // vídeos enormes: se quedan fuera de la vista previa
    const u = await aData(cuerpo); urls.set(p, u); return u;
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
  const base = new URL(p.url, p.origen || location.origin);
  const r = await fetch(base); const html = await r.text();
  const dd = new DOMParser().parseFromString(html, "text/html");
  const hojas = await Promise.all($$('link[rel~="stylesheet"][href]', dd).map(l => { try { const u = new URL(l.getAttribute("href"), base); return u.origin === base.origin ? fetch(u).then(x => x.ok ? x.text() : "").catch(() => "") : ""; } catch { return ""; } }));
  return { html, css: hojas.join("\n"), proyecto: { nombre: p.nombre, dominio: p.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".local", tipo: "servido", scripts: true, src: base.pathname } }; // sólo la ruta: el puerto se resuelve al abrir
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
    clearTimeout(pendiente); pendiente = setTimeout(() => enviar(anim), 60);
  }
};
Object.assign(L, {
  tuPagina: {
    cargar, desdeArchivos, desdeHTML, proyectosServidos, abrirServido,
    ver: () => ver, ponerVista, proyecto: () => proyecto,
    // Lo que se guarda con cada proyecto para volver a abrir su página real
    descriptor() { if (!proyecto) return null; const { nombre, dominio, tipo, src, url } = proyecto; return { nombre, dominio, tipo, src, url }; },
    cerrar() { proyecto = null; motorListo = false; carga++; ifr.removeAttribute("src"); ifr.removeAttribute("srcdoc"); modo.hidden = true; ponerVista("maqueta"); L.guardarSesion?.(); },
  },
});
})();
