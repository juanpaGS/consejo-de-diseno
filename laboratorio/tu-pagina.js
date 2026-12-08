/* =====================================================================
 * Vista «Tu página»: tu proyecto real (su HTML, su CSS y su JavaScript)
 * con el diseño elegido aplicado encima. No usa la maqueta de ejemplo:
 *  · Recolorea cada color de tu CSS con la nueva paleta conservando la
 *    jerarquía (fondos, superficies, bordes, textos secundarios, acentos).
 *  · Cambia tipografías, radios, sombras, bordes y estilo de titulares.
 *  · Añade el movimiento de entrada, los efectos y las interacciones.
 *  · Original ↔ Rediseño ↔ Comparar (deslizador antes/después) ↔ Tres
 *    direcciones a la vez ↔ Maqueta.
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
caja.innerHTML = `<iframe id="tp" title="Tu página con el diseño elegido"></iframe>
  <iframe id="tp-antes" title="Tu página original, para comparar" hidden></iframe>
  <div class="tp-comparar" hidden>
    <span class="tp-etq antes" aria-hidden="true">Antes</span><span class="tp-etq despues" aria-hidden="true">Después</span>
    <div class="tp-asa"><span aria-hidden="true">⟷</span></div>
    <input type="range" class="oculto" min="0" max="100" value="50" aria-label="Comparar antes y después: posición del corte">
  </div>
  <p class="tp-aviso" id="tp-aviso" hidden></p>`;
marco.after(caja);
const ifr = $("#tp", caja), aviso = $("#tp-aviso", caja), ifrAntes = $("#tp-antes", caja), comparar = $(".tp-comparar", caja), corte = $("input", comparar);
// Tres direcciones a la vez sobre tu página
const tres = document.createElement("div");
tres.id = "tp-tres"; tres.hidden = true; tres.setAttribute("role", "group"); tres.setAttribute("aria-label", "Tres direcciones del consejo sobre tu página");
caja.after(tres);
const modo = document.createElement("div");
modo.className = "disp vista-modo"; modo.hidden = true;
modo.setAttribute("role", "radiogroup"); modo.setAttribute("aria-label", "Qué ver en la vista previa");
modo.innerHTML = `<button role="radio" data-ver="original" title="Tu página tal y como es">Original</button><button role="radio" data-ver="rediseno" title="Tu página con el diseño elegido">Rediseño</button><button role="radio" data-ver="comparar" title="Antes y después con un deslizador">Comparar</button><button role="radio" data-ver="tres" title="Las tres direcciones del consejo a la vez" hidden>Tres</button><button role="radio" data-ver="maqueta" title="La página de ejemplo del laboratorio">Maqueta</button>`;
$(".barra .disp").before(modo);

let proyecto = null;   // { nombre, dominio, tipo, src | srcdoc, scripts }
let ver = "maqueta";
let motorListo = false; // el motor (tu-pagina-motor.js) ya corre dentro de tu página

const ETIQUETA = { original: "  · original", rediseno: "  · rediseño", comparar: "  · antes / después", tres: "  · tres direcciones" };
function ponerVista(v) {
  if (!proyecto && v !== "maqueta") v = "maqueta";
  if (v === "tres" && !triple.length) v = "rediseno";
  ver = v;
  $$("[data-ver]", modo).forEach(b => b.setAttribute("aria-checked", b.dataset.ver === v));
  const tu = v !== "maqueta";
  caja.hidden = !tu || v === "tres"; marco.hidden = tu; tres.hidden = v !== "tres";
  comparar.hidden = ifrAntes.hidden = v !== "comparar";
  $("#url-demo").textContent = tu ? proyecto.dominio + "/" + ETIQUETA[v] : estado.contenido.dominio + "/";
  if (v === "comparar") abrirAntes();
  if (tu && v !== "tres") enviar(true);
}
modo.addEventListener("click", e => { const b = e.target.closest("[data-ver]"); if (b) ponerVista(b.dataset.ver); });
modo.addEventListener("keydown", e => {
  if (!/Arrow(Left|Right)/.test(e.key)) return; const bs = $$("[data-ver]", modo).filter(b => !b.hidden), i = bs.findIndex(b => b.dataset.ver === ver);
  const n = bs[(i + (e.key === "ArrowRight" ? 1 : bs.length - 1)) % bs.length]; ponerVista(n.dataset.ver); n.focus();
});

/* ---------- Aislamiento: tu página nunca comparte origen con el laboratorio ----------
 * · Carpeta, web publicada o código pegado → srcdoc con origen opaco (sin allow-same-origin):
 *   no puede leer el laboratorio, su almacenamiento ni llamar a su API.
 * · Proyecto servido con --proyecto → otro puerto (otro origen) del servidor local.
 * En ambos casos el motor va dentro de la página y sólo recibe el diseño por postMessage. */
let fuenteMotor = null;
const motor = () => fuenteMotor ||= fetch(new URL("tu-pagina-motor.js?v=2cd275fe0d", document.baseURI)).then(r => r.ok ? r.text() : "").catch(() => "");
const inyectar = (html, js) => { const tag = `<script>${js.replace(/<\/script/gi, "<\\/script")}<\/script>`; return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + tag) : tag + html; };

let carga = 0, vigia = 0;
/** Pone tu página en un iframe aislado (con el motor dentro). Devuelve false si no se puede. */
async function montar(frame, p, yo) {
  if (p.src) {
    let src = p.src;
    if (src.startsWith("/")) { const o = (await proyectosServidos())[0]?.origen; if (!o) return false; src = o + src; } // el puerto de proyectos de hoy
    if (yo !== carga) return false;
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-modals allow-popups"); // «same-origin» = su propio origen, no el del laboratorio
    frame.removeAttribute("srcdoc"); frame.src = src;
  } else {
    const js = await motor(); if (yo !== carga) return false;
    // Tu código puede ejecutar sus scripts; en webs ajenas sólo corre el motor (sus scripts ya se quitaron)
    frame.setAttribute("sandbox", p.scripts ? "allow-scripts allow-forms allow-modals allow-popups" : "allow-scripts");
    frame.removeAttribute("src"); frame.srcdoc = inyectar(p.srcdoc, js);
  }
  return true;
}
async function cargar(p) {
  const yo = ++carga;
  proyecto = p; motorListo = false; antesCargada = false; clearTimeout(vigia);
  quitarTres();
  L.guardarSesion?.();
  modo.hidden = false; aviso.hidden = true;
  if (!await montar(ifr, p, yo)) { if (yo === carga && p.src) { aviso.hidden = false; aviso.textContent = "Arranca servidor.py con --proyecto para ver esta página."; } return; }
  ponerVista("rediseno");
}

/* ---------- Comparar: el original encima, recortado por el deslizador ---------- */
let antesCargada = false;
function abrirAntes() { if (antesCargada || !proyecto) return; antesCargada = true; montar(ifrAntes, proyecto, carga); }
function ponerCorte(x) { x = Math.max(0, Math.min(100, x)); caja.style.setProperty("--corte", x + "%"); corte.value = Math.round(x); }
ponerCorte(50);
corte.addEventListener("input", () => ponerCorte(+corte.value));
const asa = $(".tp-asa", comparar);
asa.addEventListener("pointerdown", e => { asa.setPointerCapture(e.pointerId); caja.classList.add("arrastrando"); });
asa.addEventListener("pointermove", e => { if (!asa.hasPointerCapture(e.pointerId)) return; const r = caja.getBoundingClientRect(); ponerCorte((e.clientX - r.left) / r.width * 100); });
asa.addEventListener("pointerup", () => caja.classList.remove("arrastrando"));
asa.addEventListener("click", () => corte.focus());
ifr.addEventListener("load", () => {
  motorListo = false; clearTimeout(vigia);
  if (!proyecto) return;
  vigia = setTimeout(() => { if (!motorListo && proyecto) { aviso.hidden = false; aviso.textContent = "Tu página no deja aplicar el diseño (puede que su política de seguridad bloquee scripts). Ves el original."; } }, 5000);
});
const decir = (frame, msg) => frame.contentWindow?.postMessage(msg, "*"); // origen opaco: sólo viaja el diseño, nada privado
addEventListener("message", e => {
  const d = e.data; if (!d || typeof d !== "object" || !e.source) return;
  if (e.source === ifr.contentWindow) {
    if (d.consejo === "listo") { motorListo = true; aviso.hidden = true; clearTimeout(vigia); enviar(true); }
    else if (d.consejo === "auditoria" && esperas.has(d.id)) { esperas.get(d.id)(sanearAuditoria(d.r)); esperas.delete(d.id); }
    else if (d.consejo === "scroll" && ver === "comparar") decir(ifrAntes, { consejo: "desplazar", r: d.r });
    return;
  }
  if (e.source === ifrAntes.contentWindow) {
    if (d.consejo === "listo") decir(ifrAntes, { consejo: "pintar", anim: false, config: config("original") });
    else if (d.consejo === "scroll") decir(ifr, { consejo: "desplazar", r: d.r });
    return;
  }
  const t = triple.find(x => x.frame.contentWindow === e.source);
  if (t && d.consejo === "listo") { decir(t.frame, { consejo: "pintar", anim: true, config: t.config }); t.pintada?.(); }
});

/* ---------- Revisión de accesibilidad: la hace el motor dentro de tu página y sólo devuelve recuentos ---------- */
const esperas = new Map(), REGLAS = ["contraste", "imagenes", "nombres", "campos", "titulos", "idioma", "toque"];
const entero = (x, max = 1e5) => Math.max(0, Math.min(max, Math.round(+x) || 0));
function sanearAuditoria(r) { // lo que llega de la página es contenido ajeno: tipos y longitudes acotados
  if (!r || !Array.isArray(r.reglas)) return null;
  const reglas = REGLAS.map(id => { const x = r.reglas.find(y => y && y.id === id); if (!x) return null;
    return { id, n: entero(x.n), total: entero(x.total), sinFondo: entero(x.sinFondo),
      ejemplos: (Array.isArray(x.ejemplos) ? x.ejemplos : []).slice(0, 4).map(e => ({ texto: String(e?.texto ?? "").slice(0, 60), ratio: Number.isFinite(+e?.ratio) ? +e.ratio : null, min: Number.isFinite(+e?.min) ? +e.min : null })) }; }).filter(Boolean);
  return { reglas, titulo: !!r.titulo };
}
/** Pide al motor que revise la página tal y como se ve ahora, con el diseño aplicado. */
function auditar() {
  if (!proyecto || !motorListo || !ifr.contentWindow) return Promise.resolve(null);
  const id = Math.random().toString(36).slice(2);
  return new Promise(res => { esperas.set(id, res); decir(ifr, { consejo: "auditar", id }); setTimeout(() => { if (esperas.has(id)) { esperas.delete(id); res(null); } }, 8000); });
}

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
/** El diseño que se ve ahora en el laboratorio, listo para el motor. */
function config(v = ver) {
  return { ver: v === "original" ? "original" : "rediseno", paleta: paletaNueva(), mov: movimiento(), interaccion: estado.interaccion.length > 0, efecto: estado.efecto.join(" "),
    fuentes: $$('link[href^="https://fonts.googleapis.com/css"]').map(l => l.href) };
}
function enviar(anim = true) {
  if (!proyecto || !motorListo || ver === "maqueta" || ver === "tres" || !ifr.contentWindow) return;
  decir(ifr, { consejo: "pintar", anim, config: config() });
}

/* ---------- Tres direcciones a la vez ----------
 * items: [{ est, titulo, voz, nota, config }] (asistente.js prepara cada config aplicando su kit). */
let triple = [];
function quitarTres() { vigiaTam.disconnect(); triple = []; tres.innerHTML = ""; $('[data-ver="tres"]', modo).hidden = true; if (ver === "tres") ver = "rediseno"; }
async function triptico(items, alElegir) {
  if (!proyecto) return;
  quitarTres();
  const yo = carga;
  tres.innerHTML = items.map((it, i) => `<article class="tp-col" data-i="${i}">
      <header><span class="voz">${i === 2 ? "La voz inesperada · " : ""}${h(it.voz)}</span><b>${h(it.titulo)}</b></header>
      <div class="tp-vent"><iframe title="${h(it.titulo)}: tu página con esta dirección" loading="eager"></iframe></div>
      <footer>${it.nota ? `<small>${h(it.nota)}</small>` : ""}<button class="btn prim" data-elegir="${i}">Elegir esta</button></footer>
    </article>`).join("");
  triple = items.map((it, i) => ({ ...it, frame: $(`[data-i="${i}"] iframe`, tres) }));
  // Resuelve cuando las tres ya están pintadas (o a los 8 s, lo que llegue antes)
  const pintadas = Promise.race([Promise.all(triple.map(t => new Promise(r => { t.pintada = r; }))), new Promise(r => setTimeout(r, 8000))]);
  $('[data-ver="tres"]', modo).hidden = false;
  ponerVista("tres");
  $$(".tp-vent", tres).forEach(v => vigiaTam.observe(v)); escalar();
  await Promise.all(triple.map(t => montar(t.frame, proyecto, yo)));
  await pintadas;
  tres.onclick = e => { const b = e.target.closest("[data-elegir]"); if (!b) return; const t = triple[+b.dataset.elegir]; ponerVista("rediseno"); alElegir?.(t.est); };
}
// Cada columna enseña la página a 1280 px de ancho, a escala
const ANCHO = 1280;
function escalar() { $$(".tp-vent", tres).forEach(v => { if (!v.clientWidth) return; const k = v.clientWidth / ANCHO, f = $("iframe", v); f.style.transform = `scale(${k})`; f.style.height = (v.clientHeight / k) + "px"; }); }
const vigiaTam = new ResizeObserver(escalar); // cada ventana se reescala al cambiar de tamaño (o al dejar de estar oculta)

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
  #marco-tp iframe[hidden] { display:none; }
  #tp-antes { clip-path:inset(0 calc(100% - var(--corte, 50%)) 0 0); z-index:1; }
  .tp-comparar { position:absolute; inset:0; z-index:2; pointer-events:none; }
  .tp-comparar[hidden] { display:none; }
  .tp-comparar::before { content:""; position:absolute; top:0; bottom:0; left:var(--corte, 50%); width:2px; margin-left:-1px; background:#fff; box-shadow:0 0 0 1px rgb(0 0 0 / .35); }
  .tp-asa { position:absolute; top:50%; left:var(--corte, 50%); width:44px; height:44px; margin:-22px 0 0 -22px; border-radius:50%; background:#fff; color:#111; display:grid; place-items:center; font:600 18px system-ui; box-shadow:0 4px 18px rgb(0 0 0 / .3); cursor:ew-resize; pointer-events:auto; touch-action:none; }
  .tp-comparar input:focus-visible ~ .tp-asa, .tp-comparar:focus-within .tp-asa { outline:3px solid var(--ui-acc); outline-offset:2px; }
  .tp-etq { position:absolute; top:12px; padding:4px 8px; background:rgb(0 0 0 / .72); color:#fff; font:600 11px var(--ui-mono); letter-spacing:.08em; text-transform:uppercase; }
  .tp-etq.antes { left:12px; } .tp-etq.despues { right:12px; }
  #marco-tp.arrastrando iframe { pointer-events:none; }
  #tp-tres { flex:1; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10px; min-height:420px; }
  #tp-tres[hidden] { display:none; }
  .tp-col { display:flex; flex-direction:column; border:1px solid var(--ui-line); background:var(--ui-bg); min-width:0; }
  .tp-col header, .tp-col footer { padding:8px 10px; display:flex; flex-direction:column; gap:2px; font:12px var(--ui-mono); color:var(--ui-fg); }
  .tp-col header .voz { color:var(--ui-mut); font-size:11px; }
  .tp-col footer { flex-direction:row; align-items:center; justify-content:space-between; gap:8px; border-top:1px solid var(--ui-line); }
  .tp-col footer small { color:var(--ui-mut); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .tp-vent { position:relative; flex:1; overflow:hidden; background:#fff; }
  .tp-vent iframe { position:absolute; top:0; left:0; width:${ANCHO}px; border:0; transform-origin:0 0; }
  @media (max-width: 900px) { #tp-tres { grid-template-columns:1fr; } .tp-vent { min-height:240px; } }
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
    cargar, desdeArchivos, desdeHTML, proyectosServidos, abrirServido, triptico, config,
    ver: () => ver, ponerVista, proyecto: () => proyecto, auditar,
    // Lo que se guarda con cada proyecto para volver a abrir su página real
    descriptor() { if (!proyecto) return null; const { nombre, dominio, tipo, src, url } = proyecto; return { nombre, dominio, tipo, src, url }; },
    cerrar() { proyecto = null; motorListo = false; antesCargada = false; carga++; quitarTres(); for (const f of [ifr, ifrAntes]) { f.removeAttribute("src"); f.removeAttribute("srcdoc"); } modo.hidden = true; ponerVista("maqueta"); L.guardarSesion?.(); },
  },
});
})();
