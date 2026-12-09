/* Consejo de Diseño — Asistente del laboratorio
 * Pestañas, modo guiado/profesional, importación (imagen, URL, código), contenido propio,
 * ajustes finos, revisión de accesibilidad, plan de cambios, exportación y proyectos guardados.
 * Sin dependencias. Usa la API que expone index.html en window.LAB.
 */
(() => {
"use strict";
const L = window.LAB; if (!L) return;
const { estado, POR_ID, TODAS, SOPORTE, KITS, FUENTES, h, nombre } = L;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const guardar = (k, v) => { try { localStorage.setItem("consejo." + k, JSON.stringify(v)); return true; } catch { return false; } };
const leer = (k, d) => { try { const v = localStorage.getItem("consejo." + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const refrescar = (anim = false) => { L.aplicar(); L.renderPagina(); if (anim) L.animarEntrada(); };

/* =====================================================================
 * 1. Preferencias de la interfaz: modo, tamaño de texto, tema del panel
 * ===================================================================== */
const prefs = Object.assign({ modo: "guiado", zoom: 1, ui: "oscuro", visto: false }, leer("prefs", {}));
function aplicarPrefs() {
  document.body.dataset.modo = prefs.modo;
  document.documentElement.dataset.ui = prefs.ui;
  document.documentElement.style.setProperty("--ui-zoom", prefs.zoom);
  $$(".modo [data-modo]").forEach(b => b.setAttribute("aria-checked", b.dataset.modo === prefs.modo));
  if (prefs.modo === "guiado" && $("#t-ajustes").getAttribute("aria-selected") === "true") abrirPestana("diseno");
  // Numera sólo las pestañas visibles para que no haya saltos (①②③…)
  let n = 0;
  $$('[role="tab"]').forEach(t => {
    const visible = !(prefs.modo === "guiado" && t.classList.contains("solo-pro"));
    t.textContent = t.textContent.replace(/^(?:[①-⑨]\s*)?/, visible ? "①②③④⑤⑥⑦⑧⑨"[n++] + " " : "");
  });
  guardar("prefs", prefs);
}
$$(".modo [data-modo]").forEach(b => b.addEventListener("click", () => { prefs.modo = b.dataset.modo; aplicarPrefs(); L.toast(prefs.modo === "pro" ? "Modo profesional: todos los controles a la vista" : "Modo guiado: lo esencial, paso a paso"); }));
$("#btn-ui-mas").addEventListener("click", () => { prefs.zoom = Math.min(1.5, +(prefs.zoom + .1).toFixed(2)); aplicarPrefs(); });
$("#btn-ui-menos").addEventListener("click", () => { prefs.zoom = Math.max(.85, +(prefs.zoom - .1).toFixed(2)); aplicarPrefs(); });
$("#btn-ui-tema").addEventListener("click", () => { prefs.ui = prefs.ui === "claro" ? "oscuro" : "claro"; aplicarPrefs(); });

/* =====================================================================
 * 2. Pestañas accesibles (flechas, Inicio/Fin, Alt+1…7)
 * ===================================================================== */
const tabs = () => $$('.pestanas [role="tab"]').filter(t => getComputedStyle(t).display !== "none");
function abrirPestana(id, foco = false) {
  $$('.pestanas [role="tab"]').forEach(t => { const on = t.id === "t-" + id; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; $("#" + t.getAttribute("aria-controls")).hidden = !on; });
  if (foco) $("#t-" + id).focus();
  $("#panel").scrollTop = 0;
  if (id === "revisar") pintarRevision();
  if (id === "ajustes") sincronizarAjustes();
  if (id === "exportar") pintarProyectos();
}
$(".pestanas").addEventListener("click", e => { const t = e.target.closest('[role="tab"]'); if (t) abrirPestana(t.id.slice(2)); });
$(".pestanas").addEventListener("keydown", e => {
  const ts = tabs(), i = ts.indexOf(document.activeElement); if (i < 0) return;
  const k = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: ts.length - 1 }[e.key];
  if (k == null) return; e.preventDefault(); const t = ts[(k + ts.length) % ts.length]; abrirPestana(t.id.slice(2), true);
});

/* =====================================================================
 * 3. Deshacer / rehacer y autoguardado
 * ===================================================================== */
const CLAVES = ["estilo","tipografia","color","layout","movimiento","transicion","efecto","interaccion","sitio","oscuro","serena","contenido","ajustes","dispositivo"];
const foto = () => JSON.stringify(Object.fromEntries(CLAVES.map(k => [k, estado[k]])));
const hist = { pila: [foto()], i: 0, restaurando: false };
const esFoto = s => typeof s === "string" && /^data:image\/(png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(s);
/* Lo que llega de fuera (un enlace #d=, un .json importado) se sanea antes de tocar el estado:
 * sólo piezas que el laboratorio conoce, textos acotados y ajustes sin url() ni nada que salga de su valor CSS. */
const AJUSTE_PELIGROSO = /\b(?:url|image|image-set|cross-fade|element|expression|src)\s*\(|[;{}<>\\@]/i;
function ajustesSeguros(a) {
  return Object.fromEntries(Object.entries(L.AJUSTES_BASE).map(([k, b]) => { const x = a?.[k];
    if (x == null) return [k, b];
    if (typeof x === "number") return [k, Number.isFinite(x) ? x : b];
    if (typeof x === "string") return [k, x.length <= 120 && !AJUSTE_PELIGROSO.test(x) ? x : b];
    return [k, b]; }));
}
function limpio(x, prof = 0) {
  if (typeof x === "string") return x.slice(0, 4000);
  if (typeof x === "number") return Number.isFinite(x) ? x : 0;
  if (typeof x === "boolean") return x;
  if (x == null || prof > 4) return undefined;
  if (Array.isArray(x)) return x.slice(0, 40).map(y => limpio(y, prof + 1)).filter(y => y !== undefined);
  if (typeof x === "object") return Object.fromEntries(Object.entries(x).slice(0, 60).filter(([k]) => k !== "__proto__").map(([k, y]) => [k, limpio(y, prof + 1)]).filter(([, y]) => y !== undefined));
  return undefined;
}
function sanearEstado(v) {
  if (!v || typeof v !== "object") throw new Error("Estado no válido");
  const estilo = KITS[v.estilo] ? v.estilo : estado.estilo, kit = KITS[estilo];
  const r = { estilo };
  ["tipografia", "color", "layout", "movimiento", "transicion"].forEach((g, i) => { r[g] = SOPORTE[g].includes(v[g]) ? v[g] : kit[i]; });
  for (const g of ["efecto", "interaccion"]) r[g] = (Array.isArray(v[g]) ? v[g] : []).filter(x => SOPORTE[g].includes(x));
  r.sitio = POR_ID[v.sitio]?.categoria === "sitio" ? v.sitio : "";
  r.oscuro = v.oscuro === true; r.serena = v.serena === true;
  r.dispositivo = ["escritorio", "tablet", "movil"].includes(v.dispositivo) ? v.dispositivo : "escritorio";
  // Contenido: cada campo conocido conserva su tipo; las fotos sólo si son imágenes incrustadas
  const c = v.contenido && typeof v.contenido === "object" ? v.contenido : {}, base = L.CONTENIDO_BASE, extra = limpio({ ...c, imagenes: undefined }) || {};
  r.contenido = Object.fromEntries(Object.entries(extra).filter(([k, x]) => !(k in base) || (Array.isArray(base[k]) ? Array.isArray(x) : typeof x === typeof base[k])));
  r.contenido.imagenes = (Array.isArray(c.imagenes) ? c.imagenes : []).filter(esFoto).slice(0, 8);
  r.ajustes = ajustesSeguros(v.ajustes);
  return r;
}
/** Carga desde Google Fonts las fuentes de los ajustes (un enlace o un proyecto pueden traer las suyas). */
function fuentesDeAjustes() { for (const k of ["display", "body"]) { const n = (estado.ajustes[k] || "").match(/^'([^']+)'/)?.[1]; if (n) cargarFuente(n); } }
function restaurar(json, anim = false) {
  hist.restaurando = true;
  const v = JSON.parse(json); for (const k of CLAVES) if (k in v) estado[k] = v[k];
  estado.contenido = Object.assign(structuredClone(L.CONTENIDO_BASE), estado.contenido);
  estado.ajustes = ajustesSeguros(estado.ajustes);
  // Sólo fotos incrustadas de verdad (un .json compartido no puede colar direcciones ni código)
  estado.contenido.imagenes = (Array.isArray(estado.contenido.imagenes) ? estado.contenido.imagenes : []).filter(esFoto).slice(0, 8);
  if (estado.pagina === "pieza" && estado.pieza >= estado.contenido.items.length) estado.pagina = "inicio";
  $("#sel-sitio").value = estado.sitio || ""; if (!estado.sitio) $("#sitio-info").style.display = "none";
  refrescar(anim); sincronizarTodo(); hist.restaurando = false;
}
const registrar = debounce(() => {
  if (hist.restaurando) return; const f = foto();
  if (f !== hist.pila[hist.i]) { hist.pila = hist.pila.slice(0, hist.i + 1); hist.pila.push(f); if (hist.pila.length > 60) hist.pila.shift(); hist.i = hist.pila.length - 1; botonesHist(); }
  // El autoguardado también recuerda qué página real estás rediseñando, aunque el diseño no cambie
  const pagina = L.tuPagina?.descriptor?.() || null;
  if (!guardar("autoguardado", { fecha: Date.now(), estado: f, pagina })) guardar("autoguardado", { fecha: Date.now(), pagina, estado: JSON.stringify({ ...JSON.parse(f), contenido: { ...estado.contenido, imagenes: [] } }) });
}, 300);
// Cada proyecto tiene su propio historial: ⌘Z nunca devuelve el de otro
function reiniciarHist() { hist.pila = [foto()]; hist.i = 0; botonesHist(); }
function botonesHist() { $("#btn-deshacer").disabled = hist.i <= 0; $("#btn-rehacer").disabled = hist.i >= hist.pila.length - 1; }
function deshacer() { if (hist.i > 0) { hist.i--; restaurar(hist.pila[hist.i]); botonesHist(); L.toast("Deshecho"); } }
function rehacer() { if (hist.i < hist.pila.length - 1) { hist.i++; restaurar(hist.pila[hist.i]); botonesHist(); L.toast("Rehecho"); } }
$("#btn-deshacer").addEventListener("click", deshacer); $("#btn-rehacer").addEventListener("click", rehacer);
const revisarLuego = debounce(() => { if (!$("#tab-revisar").hidden) pintarRevision(); }, 250);
L.alAplicar = () => { registrar(); revisarLuego(); };
L.guardarSesion = registrar;

/* =====================================================================
 * 4. Dispositivo, referencia superpuesta, atajos y ayuda
 * ===================================================================== */
$(".disp").addEventListener("click", e => { const b = e.target.closest("[data-disp]"); if (!b) return; estado.dispositivo = b.dataset.disp; L.aplicar(); });
const refImg = $("#ref-img");
function usarReferencia(src) { refImg.src = src; $("#ref-ctl").hidden = false; $("#ref-op").value = 50; refImg.style.opacity = .5; refImg.classList.add("ver"); L.toast("Referencia superpuesta: ajusta su opacidad arriba"); }
$("#ref-op").addEventListener("input", e => { refImg.style.opacity = e.target.value / 100; refImg.classList.toggle("ver", +e.target.value > 0); });

const escribiendo = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
document.addEventListener("keydown", e => {
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === "z" && !escribiendo(document.activeElement)) { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); return; }
  if (mod && e.key.toLowerCase() === "y" && !escribiendo(document.activeElement)) { e.preventDefault(); rehacer(); return; }
  if (e.altKey && !e.metaKey && /^Digit[1-7]$/.test(e.code) && !escribiendo(document.activeElement)) { const t = tabs()[+e.code.slice(5) - 1]; if (t) { e.preventDefault(); abrirPestana(t.id.slice(2), true); } return; }
  if (e.key === "?" && !escribiendo(document.activeElement)) { e.preventDefault(); abrirAyuda(); }
});
const dlg = $("#ayuda");
dlg.innerHTML = `<h2 id="ayuda-tit">Cómo usar el laboratorio</h2>
  <ol>
    <li><b>Empezar</b>: dime qué quieres diseñar o cambiar y qué sensación buscas. Te propongo tres direcciones de voces distintas.</li>
    <li><b>Importar</b>: trae tu web, tu app o una imagen (captura, moodboard, foto del producto) y aprovecho sus colores, tipografías y textos.</li>
    <li><b>Contenido</b>: escribe tus textos y sube tus fotos para verlos con el diseño.</li>
    <li><b>Diseño</b>: cambia estilo, paleta, tipografía, layout, animaciones y transiciones.</li>
    <li><b>Ajustes finos</b> (modo profesional): colores exactos, radios, escala tipográfica, densidad, sombras y fuentes de Google Fonts.</li>
    <li><b>Revisar</b>: contraste, legibilidad, movimiento y un plan de mejoras más allá de lo visual.</li>
    <li><b>Llevártelo</b>: plan en Markdown, prompt para tu IA, tokens (CSS, JSON, Tailwind) y proyectos guardados.</li>
  </ol>
  <table>
    <tr><td><kbd>Ctrl/⌘</kbd> + <kbd>Z</kbd></td><td>Deshacer</td></tr>
    <tr><td><kbd>Ctrl/⌘</kbd> + <kbd>Mayús</kbd> + <kbd>Z</kbd></td><td>Rehacer</td></tr>
    <tr><td><kbd>Alt</kbd> + <kbd>1</kbd>…<kbd>7</kbd></td><td>Ir a una pestaña (fuera de los campos de texto)</td></tr>
    <tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>Moverte entre pestañas</td></tr>
    <tr><td><kbd>Enter</kbd> sobre una tarjeta</td><td>Abrir la pieza en la vista previa</td></tr>
    <tr><td><kbd>?</kbd></td><td>Esta ayuda</td></tr>
  </table>
  <p class="ayuda">Todo funciona en tu navegador: tus imágenes y textos no salen de tu equipo. Si tu sistema pide menos movimiento, el laboratorio lo respeta automáticamente.</p>
  <div class="fila"><button class="btn prim" id="ayuda-cerrar">Entendido</button></div>`;
function abrirAyuda() { if (!dlg.open) dlg.showModal(); }
$("#btn-ayuda").addEventListener("click", abrirAyuda);
dlg.addEventListener("click", e => { if (e.target.id === "ayuda-cerrar" || e.target === dlg) dlg.close(); });

/* =====================================================================
 * 5. Utilidades de color (WCAG)
 * ===================================================================== */
const lienzo = document.createElement("canvas"); lienzo.width = lienzo.height = 1;
const cx1 = lienzo.getContext("2d", { willReadFrequently: true });
const sonda = document.createElement("span"); sonda.style.display = "none"; L.marco.appendChild(sonda);
function rgb(color) { // cualquier color CSS (incluye var() y color-mix) → [r,g,b]
  sonda.style.color = ""; sonda.style.color = color; const c = getComputedStyle(sonda).color;
  cx1.clearRect(0, 0, 1, 1); cx1.fillStyle = "#000"; cx1.fillStyle = c; cx1.fillRect(0, 0, 1, 1);
  const d = cx1.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
}
const hex = ([r, g, b]) => "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const mezclar = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let hh = 0;
  if (d) hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(hh * 60 + 360) % 360, s, l]; };
function reforzar(fg, bg, meta) { // acerca fg a blanco o negro hasta alcanzar el contraste meta
  const dest = lum(bg) > .4 ? [0, 0, 0] : [255, 255, 255];
  for (let t = 0; t <= 1.001; t += .04) { const c = mezclar(fg, dest, t); if (contraste(c, bg) >= meta) return c; }
  return dest;
}
const colorActual = v => rgb(`var(${v})`);

/* =====================================================================
 * 6. Plantillas de contenido por tipo de producto (todo ficticio)
 * ===================================================================== */
const PLANTILLAS = {
  estudio: { nombre: "Estudio / taller (ejemplo)", datos: {} },
  tienda: { nombre: "Tienda online", datos: { marca: "Alba", dominio: "alba.shop", nav: ["Inicio", "Tienda", "Nosotros"], etiqueta: "Nueva temporada · Envío gratis", titular: "Lo que te pones dice quién eres", bajada: "Prendas y accesorios hechos en talleres locales, con tallas para todos los cuerpos y devoluciones sin preguntas.", cta: "Ver novedades", cifras: [["4,9★", "valoración media"], ["48 h", "entrega"], ["30 días", "para devolver"]], cinta: "Envío gratis desde 50 € ✦ Devoluciones fáciles ✦ Hecho cerca", seccion: "Más vendidos", items: [["Chaqueta Brisa", "Lino lavado", "89 €"], ["Bolso Duna", "Piel vegetal", "120 €"], ["Camisa Faro", "Algodón orgánico", "59 €"], ["Pantalón Roca", "Sarga", "75 €"], ["Gorro Niebla", "Lana merino", "29 €"], ["Zapatilla Ola", "Suela reciclada", "95 €"]], p2: { etiqueta: "Catálogo", bajada: "Filtra por categoría, talla o material. Cada ficha muestra medidas reales y cómo queda puesto." }, p3: { etiqueta: "Quiénes somos", parrafos: ["Empezamos cosiendo para amigos. Hoy trabajamos con cinco talleres familiares que cobran precios justos.", "Cada prenda indica de dónde viene su tejido y cuánto cuesta cada parte de su fabricación."], cita: "“Ropa para muchos años, no para una temporada.”", cta: "Escríbenos" }, detalle: "Disponible en tallas XS a XXL. Envío en 48 horas y devolución gratuita durante 30 días.", ctaDetalle: "Añadir a la cesta", pie: "tienda ficticia de demostración" } },
  saas: { nombre: "Producto digital / SaaS", datos: { marca: "Pulso", dominio: "pulso.app", nav: ["Producto", "Funciones", "Precios"], etiqueta: "Nuevo · Informes automáticos", titular: "Tu equipo, por fin en sintonía", bajada: "Pulso reúne tareas, métricas y conversaciones en un solo lugar para que el trabajo avance sin reuniones de más.", cta: "Probar gratis", cifras: [["12k", "equipos activos"], ["99,9 %", "disponibilidad"], ["3 min", "para empezar"]], cinta: "Integración con tus herramientas ✦ Datos cifrados ✦ Soporte humano", seccion: "Lo que puedes hacer", items: [["Tableros vivos", "Métricas en tiempo real", "Todos los planes"], ["Automatizaciones", "Sin código", "Pro"], ["Informes", "Listos para compartir", "Pro"], ["Permisos", "Por equipo y rol", "Empresa"], ["API abierta", "Conecta lo que quieras", "Todos"], ["Asistente", "Resúmenes al instante", "Pro"]], p2: { etiqueta: "Funciones", bajada: "Cada función está pensada para quitarte un paso. Explora cómo encaja con tu forma de trabajar." }, p3: { etiqueta: "Planes", parrafos: ["Gratis para equipos de hasta 5 personas. Pro desde 8 € por persona al mes, con 14 días de prueba.", "Empresa incluye inicio de sesión único, auditoría y un acuerdo de nivel de servicio a medida."], cita: "“Recuperamos cinco horas por semana desde el primer mes.”", cta: "Hablar con ventas" }, detalle: "Disponible en web, escritorio y móvil. Se activa en minutos y se adapta al tamaño de tu equipo.", ctaDetalle: "Empezar ahora", pie: "producto ficticio de demostración" } },
  app: { nombre: "App móvil", datos: { marca: "Raíz", dominio: "raiz.app", nav: ["Hoy", "Explorar", "Perfil"], etiqueta: "Tu día · 3 hábitos pendientes", titular: "Pequeños pasos, todos los días", bajada: "Una app para crear hábitos sin presión: recordatorios amables, rachas que motivan y un resumen semanal claro.", cta: "Empezar hábito", cifras: [["7", "días de racha"], ["82 %", "constancia"], ["12", "logros"]], cinta: "Sin anuncios ✦ Funciona sin conexión ✦ Tus datos son tuyos", seccion: "Tus hábitos", items: [["Beber agua", "8 vasos", "6/8"], ["Leer", "20 minutos", "Hecho"], ["Caminar", "6.000 pasos", "4.210"], ["Meditar", "5 minutos", "Pendiente"], ["Dormir", "Antes de las 23 h", "Hecho"], ["Escribir", "3 líneas", "Pendiente"]], p2: { etiqueta: "Explorar", bajada: "Descubre rutinas creadas por la comunidad y añádelas con un toque." }, p3: { etiqueta: "Tu perfil", parrafos: ["Ajusta recordatorios, objetivos y privacidad. Puedes exportar tus datos cuando quieras.", "Conecta con amistades para animaros sin competir."], cita: "“La constancia gana a la intensidad.”", cta: "Editar perfil" }, detalle: "Recordatorio diario a la hora que elijas. Marca el hábito con un toque y mira tu progreso semanal.", ctaDetalle: "Marcar como hecho", pie: "app ficticia de demostración" } },
  portfolio: { nombre: "Portfolio / marca personal", datos: { marca: "Lía Mor", dominio: "liamor.studio", nav: ["Trabajo", "Proyectos", "Sobre mí"], etiqueta: "Diseñadora de producto · Disponible en 2027", titular: "Diseño interfaces que se sienten fáciles", bajada: "Ayudo a equipos a convertir ideas complejas en productos claros, accesibles y con carácter.", cta: "Ver proyectos", cifras: [["40+", "proyectos"], ["9", "años"], ["6", "premios"]], cinta: "Producto ✦ Sistemas de diseño ✦ Investigación ✦ Prototipos", seccion: "Proyectos seleccionados", items: [["Marea", "App de banca", "2026"], ["Faro", "Sistema de diseño", "2025"], ["Trazo", "Herramienta creativa", "2026"], ["Senda", "Movilidad urbana", "2024"], ["Eco", "Plataforma educativa", "2025"], ["Vela", "Identidad digital", "2027"]], p2: { etiqueta: "Archivo", bajada: "Casos con el problema, el proceso y el resultado medido." }, p3: { etiqueta: "Sobre mí", parrafos: ["Trabajo entre la investigación y el detalle visual. Me gusta prototipar pronto y probar con personas reales.", "He colaborado con startups, estudios y equipos públicos."], cita: "“Lo simple es lo que más trabajo cuesta.”", cta: "Escríbeme" }, detalle: "Rol: diseño de producto e investigación. Equipo de 6 personas durante 5 meses.", ctaDetalle: "Leer el caso", pie: "portfolio ficticio de demostración" } },
  restaurante: { nombre: "Restaurante / cafetería", datos: { marca: "Brasa", dominio: "brasa.rest", nav: ["Inicio", "Carta", "Reservas"], etiqueta: "Cocina de temporada · Abierto hoy", titular: "Fuego lento, mesa larga", bajada: "Producto de huerta cercana, carnes y verduras a la brasa y una bodega pequeña con vinos de la zona.", cta: "Reservar mesa", cifras: [["32", "comensales"], ["1", "menú degustación"], ["12", "años de fuego"]], cinta: "Huerta propia ✦ Pan de masa madre ✦ Vinos locales", seccion: "De la carta", items: [["Puerro a la brasa", "Romesco y avellana", "12 €"], ["Arroz de montaña", "Setas y costilla", "18 €"], ["Pescado del día", "Mantequilla tostada", "24 €"], ["Tomates de la huerta", "Aceite y flor de sal", "10 €"], ["Cordero lento", "12 horas", "26 €"], ["Tarta de queso", "Al horno de leña", "7 €"]], p2: { etiqueta: "Carta", bajada: "Cambia con la temporada. Indicamos alérgenos en cada plato." }, p3: { etiqueta: "Reservas", parrafos: ["Martes a domingo, de 13 a 16 h y de 20 a 23:30 h.", "Grupos de más de 8 personas: escríbenos y preparamos un menú a medida."], cita: "“La brasa no tiene prisa.”", cta: "Llamar al restaurante" }, detalle: "Plato para compartir. Sin gluten bajo petición.", ctaDetalle: "Pedir para llevar", pie: "restaurante ficticio de demostración" } },
  hotel: { nombre: "Hotel / turismo / inmobiliaria", datos: { marca: "Casa Alta", dominio: "casaalta.travel", nav: ["Inicio", "Estancias", "El lugar"], etiqueta: "Valle del norte · Temporada de otoño", titular: "Despierta con la montaña", bajada: "Doce habitaciones con vistas, desayuno de productores locales y rutas que empiezan en la puerta.", cta: "Ver disponibilidad", cifras: [["12", "habitaciones"], ["1.200 m", "de altitud"], ["4,8★", "huéspedes"]], cinta: "Desayuno incluido ✦ Cancelación flexible ✦ Admite mascotas", seccion: "Estancias", items: [["Suite Cumbre", "Terraza y chimenea", "210 €"], ["Doble Bosque", "Vista al valle", "140 €"], ["Cabaña Río", "Para 4 personas", "260 €"], ["Estudio Prado", "Con cocina", "120 €"], ["Ático Nube", "Bañera exenta", "230 €"], ["Refugio", "Para 2 personas", "160 €"]], p2: { etiqueta: "Estancias", bajada: "Todas con calefacción radiante, ropa de lino y silencio." }, p3: { etiqueta: "El lugar", parrafos: ["A dos horas de la ciudad, entre pastos y bosque. Prestamos bicicletas y mapas.", "Organizamos catas, rutas guiadas y cenas bajo las estrellas."], cita: "“Volvimos a casa más despacio.”", cta: "Cómo llegar" }, detalle: "Hasta 2 adultos. Desayuno incluido y salida tardía según disponibilidad.", ctaDetalle: "Reservar estancia", pie: "alojamiento ficticio de demostración" } },
  salud: { nombre: "Salud / clínica / bienestar", datos: { marca: "Clínica Sana", dominio: "clinicasana.es", nav: ["Inicio", "Especialidades", "Equipo"], etiqueta: "Cita hoy mismo · También online", titular: "Cuidarte, sin esperas ni prisas", bajada: "Medicina general y especialistas con cita en el día, resultados en tu móvil y un trato cercano.", cta: "Pedir cita", cifras: [["24 h", "para tu cita"], ["15", "especialidades"], ["4,9★", "pacientes"]], cinta: "Videoconsulta ✦ Resultados online ✦ Aseguradoras principales", seccion: "Especialidades", items: [["Medicina general", "Presencial y online", "Hoy"], ["Pediatría", "De 0 a 14 años", "Mañana"], ["Fisioterapia", "Bonos de 5 sesiones", "Hoy"], ["Dermatología", "Revisión de lunares", "3 días"], ["Nutrición", "Plan personalizado", "Mañana"], ["Psicología", "Primera sesión", "2 días"]], p2: { etiqueta: "Especialidades", bajada: "Elige especialidad y verás las próximas citas libres." }, p3: { etiqueta: "Nuestro equipo", parrafos: ["Profesionales colegiados que dedican el tiempo que hace falta a cada visita.", "Accesible en silla de ruedas, con aparcamiento y bucle magnético."], cita: "“Te escuchamos primero.”", cta: "Contactar" }, detalle: "Duración de 30 minutos. Puedes cambiar o cancelar la cita desde tu móvil.", ctaDetalle: "Reservar esta cita", pie: "clínica ficticia de demostración" } },
  educacion: { nombre: "Educación / infantil", datos: { marca: "Aula Viva", dominio: "aulaviva.edu", nav: ["Inicio", "Cursos", "Método"], etiqueta: "Matrícula abierta · Plazas limitadas", titular: "Aprender con las manos y con ganas", bajada: "Cursos prácticos en grupos pequeños, con proyectos reales y acompañamiento de principio a fin.", cta: "Ver cursos", cifras: [["2.400", "estudiantes"], ["94 %", "terminan"], ["18", "cursos"]], cinta: "Clases en directo ✦ Proyectos reales ✦ Certificado", seccion: "Cursos destacados", items: [["Fotografía", "8 semanas", "Inicial"], ["Programación", "12 semanas", "Inicial"], ["Ilustración", "6 semanas", "Medio"], ["Inglés práctico", "10 semanas", "Todos"], ["Robótica", "Para 8–12 años", "Inicial"], ["Escritura", "4 semanas", "Medio"]], p2: { etiqueta: "Cursos", bajada: "Filtra por edad, nivel y horario." }, p3: { etiqueta: "Nuestro método", parrafos: ["Aprendemos haciendo: cada sesión termina con algo que puedes enseñar.", "Tutores disponibles para resolver dudas entre clases."], cita: "“Nadie aprende solo.”", cta: "Pedir información" }, detalle: "Grupos de 12 personas. Horario de tarde y opción online.", ctaDetalle: "Reservar plaza", pie: "escuela ficticia de demostración" } },
  evento: { nombre: "Evento / música / videojuego", datos: { marca: "Eclipse Fest", dominio: "eclipse.fest", nav: ["Festival", "Cartel", "Info"], etiqueta: "12–14 junio · Costa norte", titular: "Tres noches que no vas a olvidar", bajada: "Música en directo, arte inmersivo y amaneceres frente al mar. Entradas por días o abono completo.", cta: "Comprar entradas", cifras: [["40", "artistas"], ["3", "escenarios"], ["72 h", "de festival"]], cinta: "Abono completo ✦ Zona de acampada ✦ Transporte desde la ciudad", seccion: "Cartel", items: [["Luna Roja", "Escenario Mar", "Viernes"], ["Los Faros", "Escenario Bosque", "Sábado"], ["Neón Sur", "Escenario Mar", "Domingo"], ["Ola Fría", "Carpa", "Viernes"], ["Marea Alta", "Escenario Bosque", "Domingo"], ["Duna", "Carpa", "Sábado"]], p2: { etiqueta: "Cartel", bajada: "Horarios por día y escenario. Añade tus favoritos a tu agenda." }, p3: { etiqueta: "Información", parrafos: ["Accesos adaptados, puntos de agua gratuita y zona tranquila.", "Bus lanzadera cada 20 minutos desde la estación."], cita: "“Ven por la música, quédate por la gente.”", cta: "Preguntas frecuentes" }, detalle: "Concierto de 75 minutos. Acceso con abono o entrada de día.", ctaDetalle: "Añadir a mi agenda", pie: "evento ficticio de demostración" } },
  causa: { nombre: "ONG / cultura / museo", datos: { marca: "Mar Vivo", dominio: "marvivo.org", nav: ["Inicio", "Proyectos", "Únete"], etiqueta: "Campaña 2027 · Costas limpias", titular: "Cuidamos el mar que nos cuida", bajada: "Limpiamos costas, protegemos praderas marinas y enseñamos a cuidar el océano desde la escuela.", cta: "Hacer una donación", cifras: [["18 t", "de plástico retirado"], ["3.200", "voluntarios"], ["45", "playas"]], cinta: "100 % transparente ✦ Desgrava en tu renta ✦ Voluntariado abierto", seccion: "Proyectos", items: [["Praderas", "Restauración", "Activo"], ["Escuelas azules", "Educación", "Activo"], ["Redes fantasma", "Retirada", "2027"], ["Ciencia ciudadana", "Datos abiertos", "Activo"], ["Puertos limpios", "Prevención", "2026"], ["Faros", "Comunidad", "Activo"]], p2: { etiqueta: "Proyectos", bajada: "Mira en qué usamos cada euro y los resultados de cada proyecto." }, p3: { etiqueta: "Únete", parrafos: ["Hazte socio, ven a una limpieza o difunde la campaña.", "Publicamos nuestras cuentas auditadas cada año."], cita: "“Cada gesto cuenta cuando lo hacemos juntos.”", cta: "Ser voluntario" }, detalle: "Con 30 € al mes cuidamos 10 m² de pradera marina durante un año.", ctaDetalle: "Apoyar este proyecto", pie: "organización ficticia de demostración" } },
  editorial: { nombre: "Medio / revista / blog", datos: { marca: "La Brújula", dominio: "labrujula.news", nav: ["Portada", "Secciones", "Suscríbete"], etiqueta: "Reportaje · 12 min de lectura", titular: "Las ciudades que aprendieron a respirar", bajada: "Cinco urbes cambiaron coches por árboles. Visitamos sus calles para contar qué funcionó y qué aprendieron sus vecinos.", cta: "Leer reportaje", cifras: [["1,2 M", "lectores"], ["38", "periodistas"], ["0", "anuncios invasivos"]], cinta: "Periodismo independiente ✦ Sin muros para estudiantes ✦ Boletín cada mañana", seccion: "Lo más leído", items: [["El agua que viene", "Clima", "8 min"], ["Pan de antes", "Cultura", "5 min"], ["Robots en el campo", "Ciencia", "10 min"], ["La calle es nuestra", "Ciudades", "7 min"], ["Voces del puerto", "Sociedad", "9 min"], ["Mapas que mienten", "Datos", "6 min"]], p2: { etiqueta: "Secciones", bajada: "Ciudades, clima, cultura, ciencia y datos. Elige lo que quieres seguir." }, p3: { etiqueta: "Suscríbete", parrafos: ["Con tu suscripción financias reportajes largos y verificados.", "Estudiantes y personas desempleadas leen gratis."], cita: "“Contar bien lo importante.”", cta: "Suscribirme" }, detalle: "Texto y fotografía del equipo de La Brújula. Actualizado esta mañana.", ctaDetalle: "Guardar para luego", pie: "medio ficticio de demostración" } },
};
const PROD_PLANTILLA = {
  "pro-ecommerce-moda": "tienda", "pro-ecommerce-artesanal": "tienda", "pro-lujo-joyeria": "tienda", "pro-automocion-hardware": "tienda",
  "pro-landing-saas": "saas", "pro-herramienta-dev": "saas", "pro-producto-ia": "saas", "pro-productividad": "saas", "pro-escritorio-pro": "saas", "pro-dashboard-analitica": "saas", "pro-cripto-web3": "saas",
  "pro-bienestar-meditacion": "app", "pro-fitness-habitos": "app", "pro-red-social": "app", "pro-app-movilidad": "app", "pro-app-citas": "app", "pro-fintech": "app",
  "pro-portfolio-creativo": "portfolio", "pro-marca-personal": "portfolio", "pro-agencia-estudio": "portfolio",
  "pro-restaurante": "restaurante", "pro-hotel-turismo": "hotel", "pro-inmobiliaria": "hotel", "pro-salud-clinica": "salud",
  "pro-educacion": "educacion", "pro-infantil": "educacion", "pro-musica-eventos": "evento", "pro-evento-conferencia": "evento", "pro-videojuego": "evento",
  "pro-ong-causa": "causa", "pro-museo-cultura": "causa", "pro-medio-editorial": "editorial",
};
function usarPlantilla(clave, { forzar = false } = {}) {
  if (estado.contenido.editado && !forzar) return false;
  const imgs = estado.contenido.imagenes;
  estado.contenido = Object.assign(structuredClone(L.CONTENIDO_BASE), structuredClone(PLANTILLAS[clave]?.datos || {}), { plantilla: clave, imagenes: imgs });
  return true;
}

/* =====================================================================
 * 7. EMPEZAR: asistente guiado con propuestas de varias voces
 * ===================================================================== */
const SENSACIONES = {
  confianza: ["Confianza y claridad", ["est-suizo-internacional", "est-minimalismo-ma", "est-glassmorphism", "est-editorial-revista", "est-escandinavo", "est-flat-2"]],
  lujo: ["Lujo y elegancia", ["est-lujo-haute-couture", "est-art-deco", "est-dark-cinematic", "est-editorial-revista", "est-white-cube", "est-dark-academia"]],
  divertido: ["Divertido y cercano", ["est-memphis", "est-claymorphism", "est-neo-brutalismo", "est-y2k", "est-kawaii", "est-pop-art"]],
  tecnologico: ["Tecnológico y preciso", ["est-terminal-ascii", "est-dark-cinematic", "est-glassmorphism", "est-suizo-internacional", "est-hud-sci-fi", "est-bento-grid"]],
  calma: ["Natural y en calma", ["est-minimalismo-ma", "est-editorial-revista", "est-claymorphism", "est-risograph", "est-wabi-sabi", "est-botanico"]],
  atrevido: ["Atrevido y con actitud", ["est-neo-brutalismo", "est-brutalismo-web", "est-synthwave", "est-bauhaus", "est-constructivismo-ruso", "est-zine-punk"]],
  retro: ["Retro y nostálgico", ["est-synthwave", "est-y2k", "est-art-deco", "est-terminal-ascii", "est-os-retro", "est-vaporwave"]],
  artistico: ["Creativo y artístico", ["est-risograph", "est-bauhaus", "est-memphis", "est-editorial-revista", "est-collage-scrapbook", "est-art-nouveau"]],
  cinematico: ["Cinematográfico e inmersivo", ["est-dark-cinematic", "est-synthwave", "est-lujo-haute-couture", "est-glassmorphism", "est-aurora-mesh", "est-glitch"]],
};
const PRODUCTOS = TODAS.filter(e => e.categoria === "producto");
const AGENTES = Object.fromEntries((L.D.agentes || []).map(a => [a.id, a]));
const evitaDe = est => AGENTES[POR_ID[est]?.agentes_afines?.[0]]?.evita || [];
const vozDe = est => { const a = AGENTES[POR_ID[est]?.agentes_afines?.[0]]; return a ? a.titulo.split(" — ")[0] : "Una voz del consejo"; };
const paletaDe = id => POR_ID[id]?.parametros?.paleta || {};
const grupos = arr => Object.entries(arr.reduce((m, e) => ((m[e.subcategoria || "otros"] ||= []).push(e), m), {}));

const tabEmp = $("#tab-empezar");
const auto = leer("autoguardado", null) || leer("sesion-anterior", null);
if (auto) guardar("sesion-anterior", auto);
// Resumen legible de una sesión guardada (para que «Continuar» diga qué recupera)
const resumenSesion = a => { try { const v = JSON.parse(a.estado); return [v.contenido?.marca, nombre(v.estilo), new Date(a.fecha).toLocaleDateString()].filter(Boolean).join(" · "); } catch { return ""; } };
tabEmp.innerHTML = `
  <div class="bienvenida">
    <b>Hola. Diseñemos (o mejoremos) lo tuyo.</b>
    Sirve para una web, una app, una tienda, un panel o cualquier servicio: te enseño tres direcciones de voces distintas sobre tu propio contenido y después lo cambias todo a tu gusto.
    <div class="fila"><button class="btn prim" id="btn-continuar"${auto ? "" : " hidden"}>↺ Continuar donde lo dejaste</button><button class="btn" data-nuevo>＋ Proyecto nuevo</button></div>
    <small class="ayuda" id="continuar-info" style="display:block">${auto ? h(resumenSesion(auto)) : ""}</small>
  </div>
  <div class="grupo puerta">
    <p class="paso">¿Por dónde empezamos?</p>
    <div class="puertas" role="group" aria-label="Por dónde empezar">
      <button class="puerta-btn" data-puerta="web" aria-pressed="false"><b>Ya tengo web o app</b><small>La rediseño desde dentro con tres voces</small></button>
      <button class="puerta-btn" data-puerta="cero" aria-pressed="false"><b>Parto de cero</b><small>Tres preguntas y tres direcciones</small></button>
    </div>
    <p class="ayuda">¿Solo quieres verlo funcionar? Prueba un ejemplo: <span id="emp-demos"></span></p>
  </div>
  <div data-flujo="web" hidden></div>
  <div data-flujo="cero" hidden>
  <div class="grupo">
    <p class="paso">Paso 1 · ¿Qué quieres diseñar?</p>
    <label class="campo"><span>Tipo de proyecto</span>
      <select id="emp-producto"><option value="">— Elige el tipo más parecido —</option>${grupos(PRODUCTOS).map(([g, a]) => `<optgroup label="${h(g)}">${a.map(e => `<option value="${e.id}">${h(e.nombre)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    <label class="campo"><span>Cuéntamelo con tus palabras (opcional)</span>
      <textarea id="emp-idea" placeholder="Ej.: una app para reservar clases de yoga, cálida y tranquila, para gente que empieza"></textarea></label>
  </div>
  <div class="grupo">
    <p class="paso">Paso 2 · ¿Qué debería sentir quien lo use? <small>(hasta 3)</small></p>
    <div class="chips" id="emp-sens" role="group" aria-label="Sensaciones">${Object.entries(SENSACIONES).map(([k, [t]]) => `<button class="chipx" data-k="${k}" aria-pressed="false">${t}</button>`).join("")}</div>
  </div>
  <div class="grupo">
    <p class="paso">Paso 3 · ¿Tienes textos, fotos o una referencia?</p>
    <p class="ayuda">Opcional: tus textos y fotos, o una imagen de referencia (moodboard, captura, foto del producto) de la que tomaré colores y tipografías.</p>
    <div class="fila"><button class="btn" data-abrir="contenido">Escribir mis textos</button><button class="btn" data-abrir="importar">Subir una imagen</button></div>
  </div>
  <div class="grupo"><button class="btn prim" id="emp-proponer">✦ Ver tres propuestas del consejo</button></div>
  </div>
  <div class="grupo" id="emp-res" hidden><div id="emp-propuestas" aria-live="polite"></div></div>`;
/* Una sola puerta: «ya tengo web» o «parto de cero». La elección se recuerda; los ejemplos funcionan siempre. */
function ponerPuerta(p, foco = false) {
  prefs.puerta = p; guardar("prefs", prefs);
  $$("[data-puerta]", tabEmp).forEach(b => b.setAttribute("aria-pressed", b.dataset.puerta === p));
  $$("[data-flujo]", tabEmp).forEach(f => { f.hidden = f.dataset.flujo !== p; });
  if (foco) (p === "web" ? $("#ex-url") : $("#emp-producto"))?.focus();
}
tabEmp.addEventListener("click", e => { const b = e.target.closest("[data-puerta]"); if (b) ponerPuerta(b.dataset.puerta, true); });
tabEmp.addEventListener("click", e => { const b = e.target.closest("[data-abrir]"); if (b) abrirPestana(b.dataset.abrir, true); });
$("#btn-continuar")?.addEventListener("click", () => { const a = leer("sesion-anterior", null) || auto; if (!a) return; restaurar(a.estado, true); reiniciarHist(); abrirPaginaGuardada(a.pagina); L.toast("Proyecto recuperado"); });
$("#emp-sens").addEventListener("click", e => { const b = e.target.closest(".chipx"); if (!b) return;
  const on = b.getAttribute("aria-pressed") === "true"; if (!on && $$('#emp-sens [aria-pressed="true"]').length >= 3) return L.toast("Elige como máximo tres");
  b.setAttribute("aria-pressed", !on); });
$("#emp-producto").addEventListener("change", e => { const p = PROD_PLANTILLA[e.target.value]; if (p && usarPlantilla(p)) { refrescar(true); sincronizarContenido(); L.toast("Contenido de ejemplo adaptado a " + PLANTILLAS[p].nombre.toLowerCase()); } });

function puntuar() {
  const prod = POR_ID[$("#emp-producto").value], sens = $$('#emp-sens [aria-pressed="true"]').map(b => b.dataset.k);
  const idea = $("#emp-idea").value.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
  const pts = Object.fromEntries(SOPORTE.estilo.map(id => [id, 0]));
  sens.forEach(k => SENSACIONES[k][1].forEach((id, i) => pts[id] += 3 - i * .45));
  if (prod) {
    for (const ref of prod.combina_con || []) { if (ref in pts) pts[ref] += 2.5; for (const [est, k] of Object.entries(KITS)) if (k.flat().includes(ref)) pts[est] += 1; }
    for (const est of SOPORTE.estilo) if ((POR_ID[est]?.agentes_afines || []).some(a => (prod.agentes_afines || []).includes(a))) pts[est] += 1;
  }
  if (idea) for (const est of SOPORTE.estilo) { const e = POR_ID[est]; const txt = [...(e?.etiquetas || []), e?.nombre || ""].join(" ").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
    for (const w of idea.split(/\W+/).filter(w => w.length > 3)) if (txt.includes(w.slice(0, 6))) pts[est] += 1.2; }
  return { prod, pts };
}
function proponer() {
  const { prod, pts } = puntuar();
  const orden = Object.entries(pts).sort((a, b) => b[1] - a[1] || Math.random() - .5).map(([id]) => id);
  const elegidos = [orden[0]];
  for (const id of orden.slice(1)) { if (elegidos.length === 2) break; if (vozDe(id) !== vozDe(elegidos[0])) elegidos.push(id); }
  const resto = orden.slice(5).filter(id => !elegidos.includes(id));
  elegidos.push(resto[Math.floor(Math.random() * resto.length)] || orden[2]); // la voz inesperada
  const brilla = prod?.brilla_en || ["la primera impresión", "el momento de decidir"];
  const tarjetas = elegidos.map((est, i) => { const e = POR_ID[est], k = KITS[est], p = paletaDe(k[1]);
    return `<article class="propuesta" data-est="${est}">
      <span class="voz">${i === 2 ? "La voz inesperada · " : ""}${h(vozDe(est))}</span>
      <h4>${h(e?.nombre || est)}</h4>
      <div class="tira" aria-hidden="true"><i style="background:${p.fondo}"></i><i style="background:${p.texto}"></i><i style="background:${p.acento}"></i></div>
      <p>${h(e?.fortalezas?.[0] || e?.resumen || "")}. ${h(e?.fortalezas?.[1] || "")}</p>
      <p><b>Brilla en:</b> ${h(brilla.slice(0, 2).join(" y ").toLowerCase())}, con ${h(nombre(k[3]).toLowerCase())} y ${h(nombre(k[4]).toLowerCase())}.</p>
      ${evitaDe(est).length ? `<p class="evita"><b>Esta voz evita:</b> ${h(evitaDe(est).slice(0, 3).join(" · ").toLowerCase())}.</p>` : ""}
      <div class="fila"><button class="btn prim" data-aplicar="${est}">Probar esta dirección</button><a class="btn" href="../explorador/#${est}" target="_blank" rel="noopener">Ficha ↗</a></div>
    </article>`; });
  const [a, b, c] = elegidos, ka = KITS[a], kb = KITS[b], kc = KITS[c];
  const debate = `<div class="debate"><p class="paso">Debate interno · «Sí, y…»</p>
    <p><b>${h(vozDe(a))}:</b> «Sí, y la ${h(nombre(kb[3]).toLowerCase())} de la propuesta ${h(POR_ID[b]?.nombre || b)} haría que ${h((brilla[0] || "la entrada").toLowerCase())} se sienta todavía más vivo.»</p>
    <p><b>${h(vozDe(b))}:</b> «Sí, y si tomamos la paleta ${h(nombre(ka[1]))} de ${h(POR_ID[a]?.nombre || a)} para los momentos clave, el conjunto gana coherencia.»</p>
    <p><b>${h(vozDe(c))}:</b> «Sí, y mi ${h(nombre(kc[4]).toLowerCase())} puede ser el sello inesperado que la gente recuerde al cambiar de pantalla.»</p></div>`;
  $("#emp-res").hidden = false;
  $("#emp-propuestas").innerHTML = tarjetas.join("") + debate + `<p class="ayuda">Prueba cada una sobre tu contenido. Después afina en <b>Diseño</b> y revisa en <b>Revisar</b>. Para el consejo completo con argumentos y animaciones, usa el prompt de <b>Llevártelo</b>.</p>`;
}
$("#emp-proponer").addEventListener("click", proponer);
function aplicarDireccion(est) {
  L.usarKit(est); estado.sitio = ""; $("#sel-sitio").value = ""; $("#sitio-info").style.display = "none";
  const p = PROD_PLANTILLA[$("#emp-producto").value]; if (p) usarPlantilla(p);
  refrescar(true); sincronizarContenido();
  $$(".propuesta").forEach(c => c.classList.toggle("activa", c.dataset.est === est));
  L.toast((estado.ajustes.acc || estado.ajustes.bg) ? "Dirección aplicada con tus colores importados" : "Dirección aplicada");
}
$("#emp-propuestas").addEventListener("click", e => { const b = e.target.closest("[data-aplicar]"); if (b) aplicarDireccion(b.dataset.aplicar); });

/* ---- Exprés: pega una dirección y mira tres direcciones sobre tu propia página ---- */
const DEMOS = { huerta: "Huerta del Barrio", pulso: "Pulso", brujula: "Academia Brújula" };
$("#emp-demos").innerHTML = Object.entries(DEMOS).map(([k, n]) => `<button class="chip-sug" data-demo="${k}">${h(n)}</button>`).join(" ");
/* ¿Hay servidor local? En GitHub Pages o abriendo el archivo no lo hay: entonces ofrecemos pegar el código. */
const servidorLocal = fetch("/api/consejo/estado").then(r => r.ok).catch(() => false);
// Estos avisos sólo salen cuando no hay servidor: la dirección es siempre la del servidor local por defecto
const dirServidor = "http://localhost:8000/laboratorio/";
/** Marcador «Copiar mi página»: se ejecuta en la web del usuario, copia su HTML con sus estilos y no envía nada a ningún sitio. */
function copiarMiPagina() {
  let c = "";
  for (const s of document.styleSheets) { try { for (const r of s.cssRules) c += r.cssText + "\n"; } catch (e) { /* hojas de otro dominio: se cargan por su enlace */ } }
  const d = document.documentElement.cloneNode(true);
  d.querySelectorAll("script,noscript,iframe").forEach(e => e.remove());
  const st = document.createElement("style"); st.textContent = c; (d.querySelector("head") || d).append(st);
  const t = "<!--consejo:" + location.href + "-->\n<!doctype html>\n" + d.outerHTML;
  const fin = () => alert("Página copiada (" + Math.round(t.length / 1024) + " KB). Vuelve al laboratorio del Consejo de Diseño y pégala.");
  const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;top:0;opacity:0"; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; } a.remove();
  if (ok) fin(); else navigator.clipboard.writeText(t).then(fin, () => alert("Tu navegador no dejó copiar la página: usa Ver código fuente y cópialo a mano."));
}
const MARCADOR = "javascript:" + encodeURIComponent("(" + copiarMiPagina.toString() + ")()");
/** Los caminos cuando una web no se deja leer: los mismos textos en Exprés y en Importar. */
function caminosSinServidor(error, donde = "expres") {
  const pegar = donde === "expres" ? "en <b>¿No carga? Pega su código</b>, justo encima" : "en <b>Pegar código</b>, más abajo";
  return `<div class="informe">${error ? `<b>No he podido leer esa web:</b> ${h(error)}.` : `<b>Esa web no se deja leer desde aquí</b> (el navegador lo impide por seguridad).`} Otros caminos que funcionan siempre:
    <ul><li>Pega su código ${pegar}: abre tu web, usa el marcador <b>Copiar mi página</b> o «Ver código fuente», copia y pega.</li>
    <li>Sube una <b>captura</b> o la <b>carpeta</b> de tu proyecto en ${donde === "expres" ? `<button class="enlace" data-abrir="importar">Importar</button>` : "las secciones de arriba"}.</li>
    ${error ? "" : `<li>Arranca el servidor local en la carpeta del repositorio: <code>python3 herramientas/servidor.py</code> y entra en <code>${h(dirServidor)}</code>.</li>`}</ul></div>`;
}
$('[data-flujo="web"]', tabEmp).innerHTML = `
  <div class="grupo expres">
    <p class="paso">Exprés · Tu web en tres direcciones</p>
    <p class="ayuda" id="ex-ayuda">Pega la dirección de tu web: el consejo la rediseña desde dentro con tres voces distintas y las ves lado a lado.</p>
    <div class="fila"><label class="oculto" for="ex-url">Dirección de tu web</label><input class="btn campo-btn" id="ex-url" type="url" inputmode="url" placeholder="https://tu-web.com" autocomplete="url"><button class="btn prim ajustado" id="ex-ir">Rediseñar</button></div>
    <details class="pegar" id="ex-pegar"><summary>¿No carga? Pega su código</summary>
      <ol class="ayuda">
        <li>Arrastra este botón a tu barra de marcadores: <a class="btn marcador" id="ex-marcador" href="${h(MARCADOR)}">📋 Copiar mi página</a></li>
        <li>Abre tu web y pulsa el marcador: copia su HTML con sus estilos (no envía nada a ningún sitio).</li>
        <li>Vuelve aquí y pégalo. También vale «Ver código fuente» → copiar todo.</li>
      </ol>
      <label class="campo"><span>Código de tu página</span><textarea id="ex-codigo" rows="4" spellcheck="false" placeholder="<!doctype html>…"></textarea></label>
      <div class="fila"><button class="btn prim" id="ex-codigo-ir">Rediseñar este código</button></div>
    </details>
    <p class="ayuda">¿Tienes una captura o la carpeta del proyecto? <button class="enlace" data-abrir="importar">Impórtala</button>.</p>
    <div id="ex-estado" aria-live="polite"></div>
  </div>`;
$("#ex-marcador").addEventListener("click", e => { e.preventDefault(); L.toast("Arrástralo a tu barra de marcadores y púlsalo estando en tu web"); });
servidorLocal.then(ok => { if (ok) return;
  $("#ex-ayuda").innerHTML = "Pega la dirección de tu web y la rediseño desde dentro con tres voces distintas. Muchas webs no dejan que otra página las lea: si la tuya no carga, pega su código (abajo), que funciona siempre.";
});
const normal = t => String(t || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
/** El tipo de producto más parecido a lo que dice la página: sus etiquetas, buscadas en el título,
 *  el titular y la descripción (pesan doble) y en las secciones. Sin coincidencias claras, ninguno. */
function adivinarProducto(a) {
  const palabras = t => normal(t).split(/[^a-z0-9ñ]+/).filter(w => w.length > 3);
  const fuerte = palabras([a.titulo, a.h1, a.descripcion].join(" ")), debil = palabras((a.h2 || []).join(" "));
  const hay = (lista, w) => lista.some(x => x.startsWith(w));
  let mejor = null, max = 1;
  for (const p of PRODUCTOS) {
    const tags = [...new Set((p.etiquetas || []).flatMap(palabras))];
    const n = tags.reduce((s, w) => s + (hay(fuerte, w) ? 2 : hay(debil, w) ? 1 : 0), 0);
    if (n > max) { max = n; mejor = p; }
  }
  return mejor;
}
async function expres(url, demo, pegado) {
  const t0 = performance.now(), out = $("#ex-estado"), boton = $("#ex-ir");
  ponerPuerta("web");
  out.innerHTML = `<p class="ayuda">Leyendo ${h(demo ? DEMOS[demo] : pegado ? "tu código" : url)}…</p>`; boton.disabled = true;
  try {
    // Los ejemplos viven junto al laboratorio (también en GitHub Pages); las demás webs pasan por el servidor local
    const r = pegado || (demo ? await fetch(url).then(async x => x.ok ? { html: await x.text(), final: url } : null).catch(() => null) : await traerPagina(url));
    if (!r?.html) {
      out.innerHTML = caminosSinServidor(r?.error);
      if (!r?.error) $("#ex-pegar").open = true;
      return;
    }
    const a = analizarCodigo(r.html, r.css || "");
    const dominio = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
    const host = demo ? `${demo}.ejemplo` : dominio(r.final || url) || (a.marca || "tu-pagina").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".local";
    // El código pegado conserva sus hojas enlazadas (resueltas con su dirección, si la sabemos)
    await L.tuPagina.cargar(pegado ? L.tuPagina.desdeHTML(conBase(r.html, r.final), "", "", a.marca || host, host)
      : L.tuPagina.desdeHTML(r.html, r.css || "", r.final || url, a.marca || host, host));
    const prod = adivinarProducto(a); $("#emp-producto").value = prod?.id || "";
    $("#emp-idea").value = [a.h1, a.descripcion].filter(Boolean).join(". ").slice(0, 280);
    Object.assign(estado.ajustes, { bg: "", fg: "", acc: "", sup: "", mut: "" }); // cada voz con su propia paleta
    proponer();
    const ests = $$("#emp-propuestas .propuesta").map(c => c.dataset.est);
    const items = ests.map(est => { L.usarKit(est); L.aplicar(); const ev = evitaDe(est)[0];
      return { est, titulo: nombre(est), voz: vozDe(est), nota: ev ? "Evita: " + ev.toLowerCase() : "", config: L.tuPagina.config("rediseno"),
        compacta: window.METRICAS ? METRICAS.compacta(propuestaActual(), prod?.id || "") : null }; });
    L.usarKit(ests[0]); refrescar();
    // Elegir una columna da exactamente lo que se veía en ella: cada voz con su propia paleta (sin ajustes de antes,
    // como el contraste reforzado de otra dirección)
    await L.tuPagina.triptico(items, est => { Object.assign(estado.ajustes, { bg: "", fg: "", acc: "", sup: "", mut: "" }); aplicarDireccion(est); });
    const seg = Math.max(.1, (performance.now() - t0) / 1000).toLocaleString("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const sello = window.METRICAS ? METRICAS.resumen(items.map(i => i.compacta).filter(Boolean), idsBase()).sello : null;
    // Lo que se acaba de proponer, para medirlo desde fuera (capturas de la galería y pruebas E2E)
    L.ultimoExpres = { titulo: a.marca || host, demo: demo || null, sello: sello?.total ?? null,
      direcciones: items.map(i => ({ titulo: i.titulo, voz: i.voz, compacta: i.compacta })) };
    out.innerHTML = `<p class="informe"><b>Tres direcciones en ${seg} s</b>${prod ? ` para «${h(prod.nombre.toLowerCase())}»` : ""}. A la derecha ves tu página con cada voz; elige una para afinarla, o usa <b>Comparar</b> para el antes y después.</p>
      ${selloHTML(sello, "Sello de las tres juntas: legibles, propias, distintas entre sí (color, tipografía, radio y movimiento) y con conceptos de la base. Revisa tu página ya rediseñada en <b>Revisar</b>.")}`;
    if (window.BATALLA_ENLACE) {
      const enlace = await BATALLA_ENLACE({ titulo: a.marca || host, propuestas: items.map(i => i.compacta).filter(Boolean) });
      out.insertAdjacentHTML("beforeend", `<p class="fila"><a class="btn" href="${h(enlace)}" target="_blank" rel="noopener">Compartir batalla</a> <button class="btn" type="button" id="ex-postal">Descargar postal</button> <span class="ayuda">las tres lado a lado, con sus métricas y votos, en un enlace o en una imagen</span></p>`);
      $("#ex-postal").addEventListener("click", () => POSTAL.descargar({ titulo: a.marca || host, propuestas: items.map(i => i.compacta).filter(Boolean), sello: sello?.total ?? null })
        .then(n => L.toast(`Postal descargada: ${n}`)));
    }
  } finally { boton.disabled = false; }
}
$("#ex-ir").addEventListener("click", () => { let u = $("#ex-url").value.trim(); if (!u) return L.toast("Escribe una dirección o prueba un ejemplo"); if (!/^https?:\/\//i.test(u)) u = "https://" + u; $("#ex-url").value = u; expres(u); });
$("#ex-url").addEventListener("keydown", e => { if (e.key === "Enter") $("#ex-ir").click(); });
/** Añade <base href> para que imágenes y hojas relativas del código pegado se resuelvan contra su web. */
function conBase(html, base) {
  if (!base || /<base\s/i.test(html)) return html;
  const d = new DOMParser().parseFromString(html, "text/html"), b = d.createElement("base"); b.href = base; d.head.prepend(b);
  return "<!doctype html>\n" + d.documentElement.outerHTML;
}
$("#ex-codigo-ir").addEventListener("click", () => {
  const html = $("#ex-codigo").value.trim(); if (!html) return L.toast("Pega primero el código de tu página");
  if (!/<[a-z!]/i.test(html)) return L.toast("Eso no parece HTML: copia el código de la página completa");
  // El marcador deja la dirección original en un comentario; si no, la que esté escrita arriba
  let final = (html.match(/^<!--consejo:(https?:\/\/[^\s>]+?)-->/) || [])[1] || "";
  if (!final) { const u = $("#ex-url").value.trim(); if (/^https?:\/\//i.test(u)) final = u; }
  expres(final, null, { html, css: "", final });
});
tabEmp.addEventListener("click", e => { const d = e.target.closest("[data-demo]"); if (d) expres(new URL(`demos/${d.dataset.demo}.html`, location.href).href, d.dataset.demo); });
L.expres = expres;

/* ---- Consejo en vivo: Ollama en tu equipo o Claude con tu clave (que vive solo en la memoria del servidor local) ---- */
tabEmp.insertAdjacentHTML("beforeend", `
  <details class="grupo vivo" id="vivo">
    <summary class="paso">Opcional · Consejo en vivo con IA real</summary>
    <p class="ayuda">Un modelo de IA real propone tres direcciones siguiendo las reglas de cada voz. Con <b>Ollama</b> todo ocurre en tu equipo; con <b>Claude</b>, tu clave se queda solo en la memoria del servidor local, nunca en el navegador.</p>
    <div id="vivo-estado" class="ayuda">Buscando el servidor local…</div>
    <div id="vivo-form" hidden>
      <label class="campo"><span>Quién propone</span><select id="vivo-prov"></select></label>
      <div id="vivo-clave-caja" hidden>
        <label class="campo"><span>Tu clave de Claude</span><input type="password" id="vivo-clave" autocomplete="off" spellcheck="false" placeholder="sk-ant-…"></label>
        <div class="fila"><button class="btn" id="vivo-guardar" type="button">Usar esta clave</button><button class="btn" id="vivo-olvidar" type="button">Olvidar clave</button></div>
      </div>
      <label class="campo"><span>Tu brief</span><textarea id="vivo-brief" rows="3" placeholder="Qué es, para quién y cómo debería sentirse"></textarea></label>
      <label class="campo"><span>Captura de tu web o app (opcional: el consejo la lee y parte de ella)</span><input type="file" id="vivo-captura" accept="image/png,image/jpeg,image/webp"></label>
      <label class="campo" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="vivo-voces"> <span style="margin:0">Voz a voz: una llamada por voz y cada una ve a las demás (más lento, propuestas más distintas; recomendado con modelos locales)</span></label>
      <p class="aviso" id="vivo-aviso" hidden></p>
      <div class="fila"><button class="btn prim" id="vivo-ir" type="button">Convocar al consejo</button></div>
    </div>
    <div id="vivo-res" aria-live="polite"></div>
  </details>`);
const vivo = { estado: null, captura: null };
const postJSON = (ruta, cuerpo) => fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) })
  .then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `Error ${r.status}`); return d; });
async function vivoEstado() {
  const est = $("#vivo-estado"), form = $("#vivo-form");
  try {
    const r = await fetch("/api/consejo/estado"); if (!r.ok) throw 0;
    vivo.estado = await r.json();
  } catch {
    est.innerHTML = `Para el consejo en vivo hace falta el servidor local: <code>python3 herramientas/servidor.py</code> y entrar en <code>${h(dirServidor)}</code>. Con <a href="https://ollama.com" target="_blank" rel="noopener">Ollama</a> instalado, funciona sin conexión y sin claves.`;
    return;
  }
  const { ollama, claude } = vivo.estado, opts = [];
  for (const m of ollama || []) opts.push(`<option value="ollama:${h(m.nombre)}" data-vision="${m.vision}">Ollama · ${h(m.nombre)} (en tu equipo${m.vision ? ", ve imágenes" : ""})</option>`);
  opts.push(`<option value="claude" data-vision="true">Claude (${claude.sdk ? (claude.clave ? "clave lista" : "con tu clave") : "instala el SDK: pip install anthropic"})</option>`);
  $("#vivo-prov").innerHTML = opts.join("");
  est.innerHTML = ollama ? `Ollama detectado con ${ollama.length} modelo${ollama.length === 1 ? "" : "s"}. ` : "Ollama no está en marcha (si lo instalas, el consejo funciona sin conexión). ";
  form.hidden = false; vivoProv();
}
function vivoProv() {
  const o = $("#vivo-prov").selectedOptions[0]; if (!o) return;
  $("#vivo-clave-caja").hidden = o.value !== "claude";
  if (vivo.provAnterior !== o.value) { $("#vivo-voces").checked = o.value.startsWith("ollama:"); vivo.provAnterior = o.value; }
  const aviso = $("#vivo-aviso");
  aviso.hidden = !(vivo.captura && o.dataset.vision !== "true");
  aviso.textContent = "Este modelo no ve imágenes: elige uno marcado «ve imágenes» o quita la captura.";
}
$("#vivo-prov").addEventListener("change", vivoProv);
$("#vivo-guardar").addEventListener("click", async () => {
  try { await postJSON("/api/consejo/clave", { clave: $("#vivo-clave").value }); $("#vivo-clave").value = ""; L.toast("Clave guardada en la memoria del servidor local"); vivoEstado(); }
  catch (e) { L.toast(e.message); }
});
$("#vivo-olvidar").addEventListener("click", async () => { await postJSON("/api/consejo/clave", { clave: "" }).catch(() => {}); L.toast("Clave olvidada"); vivoEstado(); });
$("#vivo-captura").addEventListener("change", e => {
  const f = e.target.files[0]; vivo.captura = null;
  if (!f) return vivoProv();
  if (f.size > 6e6) { L.toast("La captura pesa demasiado (máximo 6 MB)"); e.target.value = ""; return vivoProv(); }
  const lector = new FileReader(); lector.onload = () => { vivo.captura = lector.result; vivoProv(); }; lector.readAsDataURL(f);
});
/** Propuesta compacta del consejo → propuesta@1 con tokens (contraste corregido a AA por el generador único). */
const deCompacta = p => TOKENS.propuesta(TOKENS.construir({ fondo: p.fondo, texto: p.texto, acento: p.acento, superficie: p.superficie,
  display: p.display, body: p.body, peso: p.peso, radio: p.radio_px + "px", sombra: p.sombra, easing: p.easing, duraciones: p.duracion_ms }),
  { voz: p.voz, nombre: p.nombre, concepto: p.concepto, conceptos: p.conceptos });
const ETQ = { fuente_generica: "tipografía por defecto", acento_violeta: "acento violeta", fondo_blanco: "fondo blanco puro", radio_tipico: "radio 8–16 px", easing_por_defecto: "easing por defecto" };
$("#vivo-ir").addEventListener("click", async () => {
  const o = $("#vivo-prov").selectedOptions[0], out = $("#vivo-res"), boton = $("#vivo-ir");
  if (!o) return;
  if (vivo.captura && o.dataset.vision !== "true") return L.toast("Elige un modelo que vea imágenes");
  const brief = $("#vivo-brief").value.trim() || $("#emp-idea").value.trim();
  if (!brief && !vivo.captura) return L.toast("Escribe un brief o añade una captura");
  const [proveedor, ...resto] = o.value.split(":"), t0 = performance.now();
  boton.disabled = true;
  out.innerHTML = `<p class="ayuda">El consejo está deliberando${proveedor === "ollama" ? " en tu equipo (con un modelo local puede tardar unos minutos)" : ""}…</p>`;
  try {
    const r = await postJSON("/api/consejo/proponer", { proveedor, modelo: resto.join(":"), brief, imagen: vivo.captura, por_voces: $("#vivo-voces").checked });
    vivoPintar(r, (performance.now() - t0) / 1000);
  } catch (e) { out.innerHTML = `<div class="informe"><b>El consejo no ha podido reunirse:</b> ${h(e.message)}</div>`; }
  finally { boton.disabled = false; }
});
async function vivoPintar(r, seg) {
  const M = window.METRICAS, ps = r.propuestas, out = $("#vivo-res");
  const g = M.deGrupo(ps), med = ps.map(p => M.dePropuesta(p)), lec = r.lectura;
  const antes = lec ? M.contraste(lec.texto, lec.fondo) : null, fmt = (x, d = 1) => x == null ? "—" : x.toFixed(d).replace(".", ",");
  out.innerHTML = `<p class="informe"><b>Tres voces en ${fmt(seg)} s</b> con ${h(r.modelo)} · divergencia de color ${fmt(g.divergencia)} ΔE · en conjunto ${fmt(g.divergencia_multi, 2)} (color, tipografía, radio y movimiento) · ${new Set(ps.map(p => p.display.toLowerCase())).size} tipografías distintas.</p>
    ${selloHTML(M.resumen(ps, idsBase()).sello)}
    ${lec ? `<div class="informe vivo-lectura"><b>Lo que el consejo ve en tu captura:</b> ${h(lec.lo_que_funciona)}
      <ul>${(lec.a_potenciar || []).slice(0, 4).map(x => `<li>${h(x)}</li>`).join("")}</ul>
      <span class="paleta">${[lec.fondo, lec.texto, lec.acento].map(c => `<i style="background:${c}" title="${c}"></i>`).join("")}</span> contraste del texto ${fmt(antes, 2)}:1</div>` : ""}
    ${ps.map((p, i) => `<div class="propuesta vivo-p">
      <span class="voz">${i === 2 ? "La voz inesperada · " : ""}${h(p.voz)}</span><b>${h(p.nombre)}</b>
      <p>${h(p.concepto)}</p><p class="ayuda">${h(p.por_que)}</p>
      <span class="paleta">${[p.fondo, p.superficie, p.texto, p.acento].map(c => `<i style="background:${c}" title="${c}"></i>`).join("")}</span>
      <p class="ayuda">${h(p.display)} / ${h(p.body)} · radio ${p.radio_px} px · contraste ${fmt(med[i].contraste_texto, 2)}:1${lec ? ` (antes ${fmt(antes, 2)}:1) · cambio de color ${fmt((M.deltaE(lec.fondo, p.fondo) + M.deltaE(lec.acento, p.acento)) / 2)} ΔE` : ""} · tópicos evitados ${5 - med[i].banderas.length}/5${med[i].banderas.length ? " (tiene " + med[i].banderas.map(b => ETQ[b]).join(", ") + ")" : ""}</p>
      <p class="ayuda">${p.conceptos.map(c => `<code>${h(c)}</code>`).join(" ")}</p>
      <button class="btn" data-vivo="${i}" type="button">Aplicar esta</button></div>`).join("")}
    ${g.divergencia != null && g.divergencia < 12 ? `<p class="aviso">Las tres se parecen mucho en color (divergencia ${fmt(g.divergencia)} ΔE). ${$("#vivo-voces").checked ? (lec ? "La captura ancla mucho la paleta a los modelos pequeños: prueba un modelo más grande, o sin captura para explorar más lejos." : "Prueba un modelo más grande.") : "Con modelos pequeños ayuda el modo «voz a voz» o un modelo más grande."}</p>` : ""}
    <p class="fila" id="vivo-compartir"></p>`;
  vivo.propuestas = ps.map(deCompacta);
  if (window.BATALLA_ENLACE) {
    const enlace = await BATALLA_ENLACE({ titulo: brief_corto(), propuestas: ps });
    $("#vivo-compartir").innerHTML = `<a class="btn" href="${h(enlace)}" target="_blank" rel="noopener">Compartir batalla</a> <span class="ayuda">las tres lado a lado en un enlace</span>`;
  }
  // Con tu página abierta, el bucle se cierra: las tres se pintan sobre ella, lado a lado
  if (L.tuPagina.proyecto()) {
    const items = vivo.propuestas.map((p, i) => { aplicarPropuesta(p); return { est: String(i), titulo: ps[i].nombre, voz: ps[i].voz, nota: ps[i].por_que, config: L.tuPagina.config("rediseno") }; });
    aplicarPropuesta(vivo.propuestas[0]);
    await L.tuPagina.triptico(items, i => aplicarPropuesta(vivo.propuestas[+i]));
  }
}
const brief_corto = () => ($("#vivo-brief").value.trim() || $("#emp-idea").value.trim() || "Consejo en vivo").slice(0, 70);
$("#vivo-res").addEventListener("click", e => { const b = e.target.closest("[data-vivo]"); if (b) { aplicarPropuesta(vivo.propuestas[+b.dataset.vivo]); L.toast("Propuesta aplicada"); } });
vivoEstado();

/* =====================================================================
 * 8. IMPORTAR: imagen, URL y código
 * ===================================================================== */
const tabImp = $("#tab-importar");
tabImp.innerHTML = `
  <div class="grupo">
    <p class="paso">Desde una imagen</p>
    <p class="ayuda">Capturas de tu web o app, un moodboard, tu logo o fotos de producto. Extraigo la paleta, leo el ambiente y te sugiero estilos.</p>
    <label class="zona" id="imp-zona" tabindex="0" role="button"><input type="file" id="imp-archivo" accept="image/*" multiple hidden>
      <span><b>Arrastra imágenes aquí</b>o haz clic para elegirlas · también puedes pegar con Ctrl/⌘+V</span></label>
    <div class="miniaturas" id="imp-minis"></div>
    <div id="imp-resultado"></div>
  </div>
  <div class="grupo">
    <p class="paso">Desde una web</p>
    <label class="campo"><span>Dirección de la página</span><input type="url" id="imp-url" placeholder="https://tu-web.com" autocomplete="url"></label>
    <label class="campo" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="imp-mia"> <span style="margin:0">Es mi web: importar también sus textos</span></label>
    <div class="fila"><button class="btn prim" id="imp-analizar">Analizar web</button></div>
    <div id="imp-url-res" aria-live="polite"></div>
  </div>
  <div class="grupo">
    <p class="paso">Desde tu ordenador (sin publicar)</p>
    <p class="ayuda">Elige la carpeta de tu proyecto o algunos archivos (.html, .css, .jsx, .vue…). Se leen aquí mismo, en tu navegador: nada sale de tu equipo.</p>
    <p class="aviso">Tu proyecto se ejecuta tal cual, con su JavaScript, para verlo de verdad. Abre sólo carpetas tuyas o de confianza (no código descargado de desconocidos).</p>
    <div class="fila">
      <label class="btn prim" tabindex="0" role="button">Elegir carpeta<input type="file" id="imp-carpeta" webkitdirectory multiple hidden></label>
      <label class="btn" tabindex="0" role="button">Elegir archivos<input type="file" id="imp-ficheros" multiple accept=".html,.htm,.css,.scss,.sass,.less,.js,.jsx,.ts,.tsx,.vue,.svelte,.astro,.json,.xml,.dart,.swift,.kt" hidden></label>
    </div>
    <div id="imp-servidos"></div>
    <div id="imp-local-res" aria-live="polite"></div>
  </div>
  <div class="grupo">
    <details class="mas"><summary>Pegar código HTML o CSS</summary>
      <p class="ayuda">Útil para apps, prototipos o webs privadas: pega el HTML de una pantalla o tu hoja de estilos.</p>
      <label class="campo"><span>Código</span><textarea id="imp-codigo" placeholder="<html>…</html> o :root { --color: … }"></textarea></label>
      <div class="fila"><button class="btn" id="imp-codigo-btn">Analizar código</button></div>
    </details>
  </div>
  <div class="grupo" id="imp-activos" hidden>
    <p class="paso">Usando tus colores importados</p>
    <div class="fila"><button class="btn" id="imp-quitar">Volver a la paleta del estilo</button></div>
  </div>`;

// ---- Imágenes ----
let importadas = []; // { src, paleta: [[r,g,b,peso],...], analisis }
function reducir(file, max = 1200) {
  return new Promise((ok, mal) => { const img = new Image(); img.onload = () => {
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src); ok({ src: c.toDataURL("image/jpeg", .85), canvas: c }); };
    img.onerror = mal; img.src = URL.createObjectURL(file); });
}
function extraerPaleta(canvas, k = 6) {
  const w = 96, hh = Math.max(1, Math.round(canvas.height * w / canvas.width)), c = document.createElement("canvas"); c.width = w; c.height = hh;
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(canvas, 0, 0, w, hh); const d = x.getImageData(0, 0, w, hh).data;
  const px = [], borde = [];
  for (let y = 0; y < hh; y++) for (let i = 0; i < w; i++) { const o = (y * w + i) * 4; if (d[o + 3] < 128) continue; const p = [d[o], d[o + 1], d[o + 2]]; px.push(p); if (y < 2 || y >= hh - 2 || i < 2 || i >= w - 2) borde.push(p); }
  if (!px.length) return { colores: [], fondo: null };
  let cent = Array.from({ length: k }, (_, i) => px[Math.floor((i + .5) * px.length / k)].slice());
  let asig = new Array(px.length).fill(0);
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  for (let it = 0; it < 10; it++) {
    const suma = cent.map(() => [0, 0, 0, 0]);
    px.forEach((p, j) => { let m = 0, md = Infinity; cent.forEach((c, ci) => { const dd = d2(p, c); if (dd < md) { md = dd; m = ci; } }); asig[j] = m; const s = suma[m]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
    cent = suma.map((s, ci) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cent[ci]);
  }
  const pesos = cent.map((_, ci) => asig.filter(a => a === ci).length / px.length);
  let colores = cent.map((c, i) => [...c.map(Math.round), pesos[i]]).filter(c => c[3] > .01).sort((a, b) => b[3] - a[3]);
  // fusiona colores casi iguales
  colores = colores.reduce((acc, c) => { const igual = acc.find(a => d2(a, c) < 300); if (igual) igual[3] += c[3]; else acc.push(c); return acc; }, []);
  const cuenta = colores.map(c => borde.filter(b => d2(b, c) < 1600).length);
  const fondo = colores[cuenta.indexOf(Math.max(...cuenta))] || colores[0];
  return { colores, fondo };
}
function roles({ colores, fondo }) {
  const bg = fondo.slice(0, 3);
  const otros = colores.filter(c => c !== fondo);
  let fg = otros.map(c => c.slice(0, 3)).sort((a, b) => contraste(b, bg) - contraste(a, bg))[0] || (lum(bg) > .4 ? [17, 17, 17] : [245, 245, 245]);
  if (contraste(fg, bg) < 4.5) fg = reforzar(fg, bg, 4.5);
  const cand = otros.map(c => ({ c: c.slice(0, 3), s: hsl(c)[1], w: c[3] })).filter(o => contraste(o.c, bg) > 1.6 && hex(o.c) !== hex(fg));
  const acc = (cand.sort((a, b) => b.s * Math.sqrt(b.w) - a.s * Math.sqrt(a.w))[0]?.c) || mezclar(fg, [255, 61, 0], .7);
  const sup = mezclar(bg, fg, .05);
  return { bg: hex(bg), fg: hex(fg), acc: hex(acc), sup: hex(sup) };
}
function ambiente(cols, r) {
  const bg = rgb(r.bg), osc = lum(bg) < .2;
  const sats = cols.map(c => hsl(c)[1] * c[3]).reduce((a, b) => a + b, 0);
  const tonos = new Set(cols.filter(c => hsl(c)[1] > .3 && c[3] > .04).map(c => Math.round(hsl(c)[0] / 45))).size;
  const sat = sats > .38 ? "alta" : sats > .16 ? "media" : "baja";
  let sug;
  if (osc) sug = sat === "baja" ? ["est-dark-cinematic", "est-lujo-haute-couture", "est-terminal-ascii"] : ["est-synthwave", "est-dark-cinematic", "est-glassmorphism"];
  else if (tonos >= 3) sug = ["est-memphis", "est-claymorphism", "est-y2k"];
  else if (sat === "baja") sug = ["est-minimalismo-ma", "est-suizo-internacional", "est-editorial-revista"];
  else sug = ["est-editorial-revista", "est-bauhaus", "est-risograph", "est-neo-brutalismo"].slice(0, 3);
  const desc = `${osc ? "Ambiente oscuro" : lum(bg) > .7 ? "Ambiente luminoso" : "Ambiente de tono medio"}, saturación ${sat}${tonos >= 3 ? ", varios colores protagonistas" : tonos === 0 ? ", casi monocromo" : ""}.`;
  return { sug, desc };
}
function pintarRoles(r) {
  return `<div class="roles" role="group" aria-label="Papel de cada color">${[["bg", "Fondo"], ["fg", "Texto"], ["acc", "Acento"], ["sup", "Superficie"]].map(([k, t]) => `<button data-rol="${k}" title="Haz clic en un color de arriba y luego aquí para asignarlo"><i style="background:${r[k]}"></i>${t}</button>`).join("")}</div>`;
}
let rolesImp = null, colorSel = null;
function pintarImportadas() {
  $("#imp-minis").innerHTML = importadas.map((m, i) => `<figure><img src="${m.src}" alt="Imagen importada ${i + 1}"><button data-quitar="${i}" aria-label="Quitar imagen ${i + 1}">×</button></figure>`).join("");
  if (!importadas.length) { $("#imp-resultado").innerHTML = ""; return; }
  const todas = importadas.flatMap(m => m.paleta.colores).sort((a, b) => b[3] - a[3]).slice(0, 8);
  rolesImp = roles(importadas[0].paleta); const amb = ambiente(todas, rolesImp);
  $("#imp-resultado").innerHTML = `
    <div class="paleta-imp" role="group" aria-label="Colores extraídos">${todas.map(c => `<button data-color="${hex(c)}" aria-pressed="false" aria-label="Color ${hex(c)}, ${Math.round(c[3] * 100)} % de la imagen" style="background:${hex(c)}" title="${hex(c)} · ${Math.round(c[3] * 100)} %"><span>${hex(c)}</span></button>`).join("")}</div>
    ${pintarRoles(rolesImp)}
    <div class="informe"><b>Lectura:</b> ${amb.desc}<br>Estilos que encajan:
      <div>${amb.sug.map(s => `<button class="chip-sug" data-kit="${s}">${h(nombre(s))}</button>`).join("")}</div></div>
    <div class="fila"><button class="btn prim" id="imp-aplicar">Usar estos colores</button><button class="btn" id="imp-fotos">Usar como fotos</button></div>
    <div class="fila"><button class="btn" id="imp-ref">Superponer como referencia</button></div>`;
}
async function anadirArchivos(files) {
  const imgs = [...files].filter(f => f.type.startsWith("image/")); if (!imgs.length) return;
  for (const f of imgs.slice(0, 8)) { try { const r = await reducir(f); importadas.push({ src: r.src, paleta: extraerPaleta(r.canvas) }); } catch { L.toast("No pude leer " + f.name); } }
  pintarImportadas(); L.toast(imgs.length > 1 ? `${imgs.length} imágenes analizadas` : "Imagen analizada");
}
const zona = $("#imp-zona");
$("#imp-archivo").addEventListener("change", e => { anadirArchivos(e.target.files); e.target.value = ""; });
zona.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#imp-archivo").click(); } });
["dragenter", "dragover"].forEach(t => zona.addEventListener(t, e => { e.preventDefault(); zona.classList.add("sobre"); }));
["dragleave", "drop"].forEach(t => zona.addEventListener(t, e => { e.preventDefault(); zona.classList.remove("sobre"); }));
zona.addEventListener("drop", e => anadirArchivos(e.dataTransfer.files));
document.addEventListener("paste", e => { if (escribiendo(document.activeElement)) return; const f = [...(e.clipboardData?.files || [])]; if (f.length) { abrirPestana("importar"); anadirArchivos(f); } });
tabImp.addEventListener("click", e => {
  const q = e.target.closest("[data-quitar]"); if (q) { importadas.splice(+q.dataset.quitar, 1); pintarImportadas(); return; }
  const c = e.target.closest("[data-color]"); if (c) { colorSel = c.dataset.color; $$("#imp-resultado [data-color]").forEach(b => b.setAttribute("aria-pressed", b === c)); L.toast("Ahora elige su papel: fondo, texto, acento o superficie"); return; }
  const r = e.target.closest("[data-rol]"); if (r && rolesImp) { if (colorSel) { rolesImp[r.dataset.rol] = colorSel; r.querySelector("i").style.background = colorSel; colorSel = null; $$("#imp-resultado [data-color]").forEach(b => b.setAttribute("aria-pressed", false)); } else L.toast("Primero haz clic en un color de la tira"); return; }
  const k = e.target.closest("[data-kit]"); if (k) { L.usarKit(k.dataset.kit); estado.sitio = ""; if (rolesImp && !estado.ajustes.bg) aplicarColores(rolesImp); refrescar(true); L.toast(nombre(k.dataset.kit) + " con tus colores"); return; }
  if (e.target.id === "imp-aplicar") { aplicarColores(rolesImp); refrescar(); L.toast("Colores aplicados a la vista previa"); }
  if (e.target.id === "imp-fotos") { estado.contenido.imagenes = [...estado.contenido.imagenes, ...importadas.map(m => m.src)].slice(-8); refrescar(); sincronizarContenido(); L.toast("Tus imágenes ya están en la vista previa"); }
  if (e.target.id === "imp-ref") usarReferencia(importadas[0].src);
  if (e.target.id === "imp-quitar") { Object.assign(estado.ajustes, { bg: "", fg: "", acc: "", sup: "", mut: "" }); refrescar(); L.toast("Paleta del estilo recuperada"); }
});
function aplicarColores(r) { if (!r) return; Object.assign(estado.ajustes, { bg: r.bg, fg: r.fg, acc: r.acc, sup: r.sup, mut: "" }); $("#imp-activos").hidden = false; }

// ---- Web y código ----
async function traerPagina(url) {
  try { const r = await fetch("/api/pagina?url=" + encodeURIComponent(url)); if ((r.headers.get("content-type") || "").includes("json")) { /* 502/400 también traen {error} en lenguaje llano */ const j = await r.json(); if (j.error) return { error: j.error }; if (j.html != null) return j; } } catch {}
  try { const r = await fetch(url, { mode: "cors" }); if (r.ok) return { html: await r.text(), css: "", final: url }; } catch {}
  return null;
}
const GENERICAS = /^(inherit|initial|unset|serif|sans-serif|monospace|cursive|system-ui|ui-sans-serif|ui-serif|ui-monospace|-apple-system|blinkmacsystemfont|segoe ui|roboto|helvetica neue|helvetica|arial|apple color emoji|segoe ui emoji|segoe ui symbol|noto color emoji|emoji|var\(.*)$/i;
function analizarCodigo(html, css = "") {
  const doc = new DOMParser().parseFromString(/<[a-z!]/i.test(html) ? html : `<style>${html}</style>`, "text/html");
  const estilos = css + "\n" + $$("style", doc).map(s => s.textContent).join("\n") + "\n" + $$("[style]", doc).map(e => e.getAttribute("style")).join(";");
  const txt = el => (el?.textContent || "").replace(/\s+/g, " ").trim();
  const meta = n => doc.querySelector(`meta[name="${n}"], meta[property="${n}"]`)?.content?.trim() || "";
  // colores
  const reColor = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|rgba?\([^)]*\)|hsla?\([^)]*\)|oklch\([^)]*\)/gi;
  const cuenta = {}, fondo = {}, texto = {};
  const sumar = (obj, c, n = 1) => { try { const k = hex(rgbDirecto(c)); obj[k] = (obj[k] || 0) + n; } catch {} };
  const sinOscuro = estilos.replace(/@media[^{]*prefers-color-scheme\s*:\s*dark[^{]*\{(?:[^{}]*\{[^}]*\})*[^}]*\}/gi, "");
  for (const m of sinOscuro.matchAll(/(background(?:-color)?|color|fill|border(?:-color)?|--[\w-]+)\s*:\s*([^;}{]+)/gi)) {
    const prop = m[1].toLowerCase(); for (const c of m[2].match(reColor) || []) { if (/rgba?\([^)]*,\s*0(\.0*)?\s*\)|\/\s*0\s*\)/.test(c)) continue; sumar(cuenta, c); if (prop.startsWith("background")) sumar(fondo, c); if (prop === "color") sumar(texto, c); }
  }
  const tema = meta("theme-color"); if (tema) sumar(cuenta, tema, 3);
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  // fondo declarado en html, body o :root (sin media queries de modo oscuro)
  let fondoBody = "", textoBody = "";
  for (const m of sinOscuro.matchAll(/(?:^|[}\s,])(?:html|body|:root)\s*(?:,[^{]*)?\{([^}]*)\}/gi)) {
    const bgm = m[1].match(/(?:background(?:-color)?|--(?:color-)?(?:background|bg|fondo))\s*:\s*([^;]+)/i), fgm = m[1].match(/(?:^|;|\s)color\s*:\s*([^;]+)/i);
    if (!fondoBody && bgm) { const c = (bgm[1].match(reColor) || [])[0]; if (c) fondoBody = hex(rgbDirecto(c)); }
    if (!textoBody && fgm) { const c = (fgm[1].match(reColor) || [])[0]; if (c) textoBody = hex(rgbDirecto(c)); }
  }
  // tipografías
  const fuentes = {};
  // Resuelve var(--x, respaldo) con el valor de la variable en el propio CSS
  const resolver = v => v.replace(/var\(\s*(--[\w-]+)\s*(?:,([^)]*))?\)/g, (_, n, fb) => estilos.match(new RegExp(n.replace(/-/g, "\\-") + "\\s*:\\s*([^;}]+)"))?.[1] || fb || "");
  for (const m of estilos.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) { const f = resolver(m[1]).split(",").map(s => s.trim().replace(/^["']|["']$/g, "")).find(s => s && !GENERICAS.test(s)); if (f) fuentes[f] = (fuentes[f] || 0) + 1; }
  for (const l of $$('link[href*="fonts.googleapis.com"]', doc)) for (const m of (l.getAttribute("href") || "").matchAll(/family=([^:&]+)/g)) { const f = decodeURIComponent(m[1]).replace(/\+/g, " "); fuentes[f] = (fuentes[f] || 0) + 2; }
  const radios = [...estilos.matchAll(/border-radius\s*:\s*([\d.]+)(px|rem)/gi)].map(m => +m[1] * (m[2] === "rem" ? 16 : 1)).filter(n => n < 200).sort((a, b) => a - b);
  const radio = radios.length ? radios[Math.floor(radios.length / 2)] : null;
  const movimiento = { keyframes: (estilos.match(/@keyframes/gi) || []).length, transiciones: (estilos.match(/transition\s*:/gi) || []).length };
  const scripts = $$("script[src]", doc).map(s => s.getAttribute("src").toLowerCase()).join(" ") + " " + html.slice(0, 400000).toLowerCase();
  const tecnologias = [["gsap", "GSAP"], ["lenis", "Lenis (scroll suave)"], ["three", "Three.js (3D)"], ["framer", "Framer"], ["lottie", "Lottie"], ["webflow", "Webflow"], ["_next", "Next.js"], ["tailwind", "Tailwind"], ["shopify", "Shopify"], ["wp-content", "WordPress"], ["swiper", "Swiper (carruseles)"]].filter(([k]) => scripts.includes(k)).map(([, n]) => n);
  // textos
  const titulo = txt(doc.querySelector("title"));
  const enlaces = [...new Set($$("nav a, header a", doc).map(txt).filter(t => t.length > 1 && t.length < 22))].slice(0, 5);
  // Primero los enlaces con aspecto de llamada a la acción; después los <button>
  const botones = [...new Set([...$$('a[class*="btn"], a[class*="button"], a[class*="cta"], [class*="cta"] a', doc), ...$$("button", doc)].map(txt).filter(t => t.length > 1 && t.length < 28))].slice(0, 6);
  const h2 = $$("h2, h3", doc).map(txt).filter(t => t.length > 1 && t.length < 60);
  return {
    titulo, marca: meta("og:site_name") || titulo, h1: txt(doc.querySelector("h1")),
    descripcion: meta("description") || meta("og:description") || $$("main p, p", doc).map(txt).find(t => t.length > 60 && t.length < 400) || "",
    enlaces, botones, h2, imagen: meta("og:image"), colores: top(cuenta).slice(0, 10), fondos: top(fondo), textos: top(texto), fondoBody, textoBody,
    fuentes: top(fuentes).slice(0, 4), radio, movimiento, tecnologias, imagenes: $$("img", doc).length,
  };
}
function rgbDirecto(c) { cx1.clearRect(0, 0, 1, 1); cx1.fillStyle = "#000"; cx1.fillStyle = c; cx1.fillRect(0, 0, 1, 1); const d = cx1.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; }
function rolesDeAnalisis(a) {
  const todos = a.colores.map(c => rgb(c)); if (!todos.length) return null;
  const claro = a.fondos.find(c => lum(rgb(c)) > .85);
  const bgHex = a.fondoBody || claro || a.fondos[0] || "#ffffff"; // sin fondo declarado, el navegador pinta blanco
  const bg = rgb(bgHex);
  let fg = ([a.textoBody, ...a.textos].filter(Boolean).map(rgb).sort((x, y) => contraste(y, bg) - contraste(x, bg))[0]) || (lum(bg) > .4 ? [17, 17, 17] : [240, 240, 240]);
  if (contraste(fg, bg) < 4.5) fg = reforzar(fg, bg, 4.5);
  const acc = todos.filter(c => hsl(c)[1] > .35 && contraste(c, bg) > 1.6).sort((x, y) => hsl(y)[1] - hsl(x)[1])[0] || mezclar(fg, [255, 61, 0], .6);
  return { bg: hex(bg), fg: hex(fg), acc: hex(acc), sup: hex(mezclar(bg, fg, .05)) };
}
const familia = f => /mono|code|menlo|consolas|courier|monaco/i.test(f) ? "monospace" : /serif|garamond|georgia|times|playfair|lora|merriweather|fraunces|caslon|baskerville|didot|bodoni|libertine|minion|tiempos|canela|cormorant|iowan|old style|charter|palatino|newsreader|source serif/i.test(f) && !/sans/i.test(f) ? "serif" : "sans-serif";
function cargarFuente(nom) {
  if (!nom || GENERICAS.test(nom)) return; const id = "gf-" + nom.replace(/\W+/g, "-"); if (document.getElementById(id)) return;
  const l = document.createElement("link"); l.id = id; l.rel = "stylesheet"; l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(nom).replace(/%20/g, "+")}:wght@300;400;600;700;800&display=swap`; document.head.appendChild(l);
}
let ultimoAnalisis = null;
function pintarAnalisis(a, destino, origen) {
  ultimoAnalisis = a; const r = rolesDeAnalisis(a);
  const n = a.colores.length, sug = r ? ambiente(a.colores.map((c, i) => [...rgb(c), 2 * (n - i) / (n * (n + 1)) * (i < 4 ? 1 : .3)]), r).sug : ["est-suizo-internacional", "est-editorial-revista", "est-neo-brutalismo"];
  if (a.radio != null) { if (a.radio >= 16) sug.unshift("est-claymorphism"); else if (a.radio === 0) sug.unshift("est-suizo-internacional"); }
  const sugs = [...new Set(sug)].slice(0, 3);
  const mov = a.movimiento.keyframes + a.movimiento.transiciones;
  destino.innerHTML = `<div class="informe">
    <b>${h(a.marca || a.titulo || origen)}</b>${a.h1 ? ` — «${h(a.h1.slice(0, 90))}»` : ""}
    <ul>
      ${a.colores.length ? `<li>Colores: <span class="paleta-imp en-linea">${a.colores.slice(0, 8).map(c => `<i class="muestra-color" role="img" aria-label="${h(c)}" title="${h(c)}" style="background:${h(c)}"></i>`).join("")}</span></li>` : ""}
      ${a.fuentes.length ? `<li>Tipografías: ${a.fuentes.map(h).join(", ")}</li>` : ""}
      ${a.radio != null ? `<li>Radio de esquinas habitual: ${a.radio}px</li>` : ""}
      <li>Movimiento: ${mov ? `${a.movimiento.keyframes} animaciones y ${a.movimiento.transiciones} transiciones en su CSS` : "sobrio, con margen para añadir carácter"}</li>
      ${a.tecnologias.length ? `<li>Tecnologías detectadas: ${a.tecnologias.join(", ")}</li>` : ""}
      ${a.enlaces.length ? `<li>Menú: ${a.enlaces.map(h).join(" · ")}</li>` : ""}
    </ul>
    Estilos que pueden llevarla más lejos: <div>${sugs.map(s => `<button class="chip-sug" data-kit2="${s}">${h(nombre(s))}</button>`).join("")}</div>
  </div>
  <div class="fila">${r ? `<button class="btn prim" data-acc="colores">Usar sus colores</button>` : ""}${a.fuentes.length ? `<button class="btn" data-acc="fuentes">Usar sus tipografías</button>` : ""}</div>
  <div class="fila"><button class="btn" data-acc="textos">Importar sus textos</button><button class="btn" data-acc="todo">Todo a la vez</button></div>
  <p class="aviso">Si la web no es tuya, úsala como inspiración de ambiente: el laboratorio solo toma colores y tipografías, y tu proyecto lleva siempre contenido propio.</p>`;
  destino.onclick = e => {
    const k = e.target.closest("[data-kit2]"); if (k) { L.usarKit(k.dataset.kit2); if (r && !estado.ajustes.bg) aplicarColores(r); refrescar(true); return; }
    const ir = e.target.closest("[data-ir]"); if (ir) return abrirPestana(ir.dataset.ir);
    const acc = e.target.closest("[data-acc]")?.dataset.acc; if (!acc) return;
    if ((acc === "colores" || acc === "todo") && r) aplicarColores(r);
    if ((acc === "fuentes" || acc === "todo") && a.fuentes.length) { const [d, b] = [a.fuentes[1] || a.fuentes[0], a.fuentes[0]]; cargarFuente(d); cargarFuente(b);
      estado.ajustes.display = `'${d}', ${familia(d)}`; estado.ajustes.body = `'${b}', ${familia(b)}`; }
    if (acc === "textos" || (acc === "todo" && $("#imp-mia").checked)) {
      if (!$("#imp-mia").checked && origen.startsWith("http")) { if (!confirm("¿Es tu propia web? Importaré sus textos para que veas tu contenido con otros diseños.")) return; $("#imp-mia").checked = true; }
      importarTextos(a);
      destino.querySelector(".faltan")?.remove();
      if (a.faltan.length) destino.insertAdjacentHTML("beforeend", `<p class="informe faltan">Tu proyecto genera parte de su contenido con código, así que no encontré: <b>${a.faltan.join(", ")}</b>. Escríbelo en <button class="chip-sug" data-ir="contenido">③ Contenido</button> y lo verás al momento.</p>`); }
    refrescar(true); sincronizarContenido(); L.toast("Importado a la vista previa");
  };
}
function importarTextos(a) {
  const c = estado.contenido;
  // «Mi panel · FitLife» → marca «FitLife» y el resto sirve de titular si la página no tiene <h1>
  let trozos = (a.marca || "").split(/\s+[·|—–-]\s+/).map(s => s.trim()).filter(Boolean);
  // «Fíbula, tu armario digital» → «Fíbula» + eslogan (sólo si antes de la coma hay 1–2 palabras)
  if (trozos.length === 1 && /^[^,]{1,24},\s/.test(trozos[0]) && trozos[0].split(",")[0].trim().split(/\s+/).length <= 2) trozos = [trozos[0].split(",")[0].trim(), trozos[0].split(",").slice(1).join(",").trim()];
  const marca = trozos.length > 1 ? [...trozos].sort((x, y) => x.split(" ").length - y.split(" ").length)[0] : trozos[0];
  const resto = trozos.filter(t => t !== marca).join(" · ");
  if (marca) c.marca = marca.slice(0, 40);
  const tit = a.h1 && (a.h1 !== marca || !resto) ? a.h1 : resto.charAt(0).toUpperCase() + resto.slice(1);
  if (tit) c.titular = tit.slice(0, 120);
  // Menú sin la propia marca; botón principal sin controles de vídeo, carruseles o diálogos
  const nav = a.enlaces.filter(t => t.toLowerCase() !== (marca || "").toLowerCase());
  const CONTROL = /^(pausar?|pause|play|reproducir|silenciar|mute|cerrar|close|men[uú]|anterior|siguiente|prev|next|aceptar|rechazar|×|✕|[<>‹›←→])$/i;
  const cta = a.botones.find(t => !CONTROL.test(t.trim()));
  a.faltan = [!tit && "titular", nav.length < 3 && "menú", !cta && "botón principal", a.h2.length < 3 && "secciones"].filter(Boolean);
  if (a.descripcion) c.bajada = a.descripcion.slice(0, 260);
  if (nav.length >= 3) c.nav = nav.slice(0, 3);
  if (cta) c.cta = cta;
  if (a.h2[0]) c.seccion = a.h2[0];
  const items = a.h2.slice(1, 7); if (items.length >= 2) c.items = items.map((t, i) => [t, c.items[i]?.[1] || "", c.items[i]?.[2] || ""]);
  if (a.local) c.dominio = a.local.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".local";
  else try { const u = new URL($("#imp-url").value); c.dominio = u.hostname.replace(/^www\./, ""); } catch {}
  c.editado = true;
}
$("#imp-analizar").addEventListener("click", async () => {
  let url = $("#imp-url").value.trim(); if (!url) return L.toast("Escribe una dirección"); if (!/^https?:\/\//i.test(url)) url = "https://" + url; $("#imp-url").value = url;
  const out = $("#imp-url-res"); out.innerHTML = `<p class="ayuda">Analizando ${h(url)}…</p>`;
  const r = await traerPagina(url);
  if (r?.html) {
    pintarAnalisis(analizarCodigo(r.html, r.css || ""), out, url);
    const host = (() => { try { return new URL(r.final || url).hostname.replace(/^www\./, ""); } catch { return url; } })();
    L.tuPagina?.cargar(L.tuPagina.desdeHTML(r.html, r.css || "", r.final || url, host, host));
    out.insertAdjacentHTML("afterbegin", `<p class="ayuda">A la derecha ves <b>esa página</b> con el diseño elegido (sin sus scripts). Cambia entre <b>Original</b>, <b>Rediseño</b> y <b>Maqueta</b> arriba de la vista.</p>`);
    return;
  }
  // Con servidor, la web respondió pero no se pudo leer: explícalo primero. Sin servidor, los demás caminos.
  out.innerHTML = caminosSinServidor(r?.error, "importar");
});
// ---- Archivos locales: proyectos sin publicar (todo se lee en el navegador) ----
const IGNORAR = /(^|\/)(node_modules|\.git|dist|build|\.next|\.cache|vendor|coverage)\//;
const ESTILO = /\.(css|scss|sass|less)$/i, MARCADO = /\.(html?|jsx|tsx|vue|svelte|astro)$/i, CODIGO = /\.(js|ts|json|xml|dart|swift|kt)$/i;
async function importarArchivos(lista) {
  const out = $("#imp-local-res");
  const ruta = f => f.webkitRelativePath || f.name;
  // Ignora dependencias y compilados dentro del proyecto (pero sí deja elegir la carpeta dist/build entera)
  const interior = f => ruta(f).split("/").slice(1).join("/");
  const todos = [...lista].filter(f => !IGNORAR.test(interior(f)));
  const files = todos.filter(f => (ESTILO.test(f.name) || MARCADO.test(f.name) || CODIGO.test(f.name)) && f.size < 1.5e6);
  if (!files.length) { out.innerHTML = `<p class="ayuda">No encontré archivos de páginas o estilos (.html, .css, .jsx…). Prueba con otra carpeta o haz una captura y súbela como imagen.</p>`; return; }
  const raiz = (ruta(files[0]).split("/").length > 1 ? ruta(files[0]).split("/")[0] : "") || "mi-proyecto";
  out.innerHTML = `<p class="ayuda">Leyendo ${files.length} archivos de «${h(raiz)}»…</p>`;
  // Prioridad: index.html más cercano a la raíz; después cualquier marcado; el código sólo suma colores
  const prof = f => ruta(f).split("/").length;
  const marc = files.filter(f => MARCADO.test(f.name)).sort((a, b) => (/^index\.html?$/i.test(b.name) - /^index\.html?$/i.test(a.name)) || prof(a) - prof(b));
  let total = 0; const leer = async f => { if (total > 4e6) return ""; const t = await f.text(); total += t.length; return t; };
  const html = (await Promise.all(marc.slice(0, 12).map(leer))).join("\n");
  const css = (await Promise.all(files.filter(f => ESTILO.test(f.name)).sort((a, b) => prof(a) - prof(b)).slice(0, 40).map(leer))).join("\n");
  const extra = (await Promise.all(files.filter(f => CODIGO.test(f.name)).slice(0, 30).map(leer))).join("\n");
  const a = analizarCodigo(html, css + "\n" + (extra.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]*\)/gi) || []).map(c => `.x{color:${c}}`).join("\n"));
  a.local = raiz; if (!a.marca) a.marca = raiz;
  pintarAnalisis(a, out, "carpeta " + raiz);
  const resumen = document.createElement("p"); resumen.className = "ayuda";
  resumen.textContent = `Leídos: ${marc.length} de marcado, ${files.filter(f => ESTILO.test(f.name)).length} de estilos y ${files.filter(f => CODIGO.test(f.name)).length} de código.`;
  out.prepend(resumen); $("#imp-mia").checked = true;
  // Tu proyecto de verdad en la vista previa
  const p = L.tuPagina && await L.tuPagina.desdeArchivos(todos, raiz);
  const nota = document.createElement("p"); nota.className = "informe";
  if (p) {
    L.tuPagina.cargar(p);
    const framework = /<script[^>]+src=["'][^"']*\.(jsx|tsx|vue|svelte)["']/i.test(html);
    nota.innerHTML = `A la derecha ves <b>tu propia página</b> (${h(p.principal)}) con el diseño elegido. Cambia entre <b>Original</b>, <b>Rediseño</b> y <b>Maqueta</b> arriba de la vista; cada estilo, propuesta o ajuste que elijas se aplica sobre ella.`
      + (framework ? `<br><br>Tu proyecto usa un framework que hay que compilar: ejecuta <code>npm run build</code> y elige aquí la carpeta <code>dist</code> o <code>build</code> resultante para verla completa.` : "");
  } else nota.innerHTML = `No encontré un <code>.html</code> que abrir, así que uso la <b>maqueta</b> con tus colores y tipografías. Si es una app con framework, ejecuta <code>npm run build</code> y elige la carpeta <code>dist</code> o <code>build</code>.`;
  resumen.after(nota);
}
async function pintarServidos() {
  const caja = $("#imp-servidos"); if (!caja || !L.tuPagina) return;
  const ps = await L.tuPagina.proyectosServidos(); if (!ps.length) return;
  caja.innerHTML = `<p class="ayuda">Proyectos que sirve tu servidor local (con todo su JavaScript):</p><div class="fila">${ps.map((p, i) => `<button class="btn" data-servido="${i}">${h(p.nombre)}</button>`).join("")}</div>`;
  caja.onclick = async e => { const b = e.target.closest("[data-servido]"); if (!b) return;
    const out = $("#imp-local-res"); out.innerHTML = `<p class="ayuda">Abriendo ${h(ps[+b.dataset.servido].nombre)}…</p>`;
    const r = await L.tuPagina.abrirServido(ps[+b.dataset.servido]);
    const a = analizarCodigo(r.html, r.css); a.local = r.proyecto.nombre; if (!a.marca) a.marca = r.proyecto.nombre;
    pintarAnalisis(a, out, "proyecto " + r.proyecto.nombre); $("#imp-mia").checked = true; L.tuPagina.cargar(r.proyecto); };
}
window.addEventListener("load", pintarServidos);
$("#imp-carpeta").addEventListener("change", e => importarArchivos(e.target.files));
$("#imp-ficheros").addEventListener("change", e => importarArchivos(e.target.files));
tabImp.querySelectorAll('label.btn[role="button"]').forEach(l => l.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); l.querySelector("input").click(); } }));
L.importarArchivos = importarArchivos;
$("#imp-url").addEventListener("keydown", e => { if (e.key === "Enter") $("#imp-analizar").click(); });
$("#imp-codigo-btn").addEventListener("click", () => { const t = $("#imp-codigo").value.trim(); if (!t) return L.toast("Pega primero el código");
  let box = $("#imp-codigo-res"); if (!box) { box = document.createElement("div"); box.id = "imp-codigo-res"; $("#imp-codigo-btn").parentElement.after(box); }
  pintarAnalisis(analizarCodigo(t), box, "código pegado");
  if (/<(html|body|main|section|div|header)\b/i.test(t)) L.tuPagina?.cargar(L.tuPagina.desdeHTML(t, "", null, "código pegado", "codigo-pegado.local")); });

/* =====================================================================
 * 9. CONTENIDO: tus textos y tus fotos
 * ===================================================================== */
const tabCon = $("#tab-contenido");
const campo = (k, t, tipo = "text", ph = "") => `<label class="campo"><span>${t}</span>${tipo === "area" ? `<textarea data-k="${k}" placeholder="${h(ph)}"></textarea>` : `<input type="text" data-k="${k}" placeholder="${h(ph)}">`}</label>`;
tabCon.innerHTML = `
  <div class="grupo">
    <p class="paso">Punto de partida</p>
    <label class="campo"><span>Plantilla de contenido</span><select id="con-plantilla">${Object.entries(PLANTILLAS).map(([k, p]) => `<option value="${k}">${h(p.nombre)}</option>`).join("")}</select></label>
    <p class="ayuda">Todo es editable y se ve al instante. Tus textos se guardan en este navegador.</p>
  </div>
  <div class="grupo"><p class="paso">Marca y portada</p>
    <div class="duo">${campo("marca", "Nombre de la marca")}${campo("dominio", "Dominio")}</div>
    <div class="trio">${campo("nav.0", "Menú 1")}${campo("nav.1", "Menú 2")}${campo("nav.2", "Menú 3")}</div>
    ${campo("etiqueta", "Antetítulo")}${campo("titular", "Titular principal")}${campo("bajada", "Texto de apoyo", "area")}
    ${campo("cta", "Botón principal")}
  </div>
  <div class="grupo"><p class="paso">Cifras</p>
    ${[0, 1, 2].map(i => `<div class="duo">${campo(`cifras.${i}.0`, `Dato ${i + 1}`)}${campo(`cifras.${i}.1`, "Descripción")}</div>`).join("")}
  </div>
  <div class="grupo"><p class="paso">Productos, servicios o elementos</p>
    ${campo("seccion", "Título de la sección")}
    <label class="campo"><span>Uno por línea: nombre | detalle | dato</span><textarea id="con-items" rows="6" placeholder="Plan Pro | Para equipos | 8 €/mes"></textarea></label>
    ${campo("cinta", "Cinta de mensajes (se ve con la animación Marquee)")}
  </div>
  <div class="grupo"><p class="paso">Tus fotos</p>
    <label class="zona" tabindex="0" role="button"><input type="file" id="con-fotos" accept="image/*" multiple hidden><span><b>Sube tus fotos</b>sustituyen a las ilustraciones de la vista previa</span></label>
    <div class="miniaturas" id="con-minis"></div>
  </div>
  <div class="grupo solo-pro"><p class="paso">Segunda y tercera página</p>
    ${campo("p2.etiqueta", "Antetítulo (página 2)")}${campo("p2.bajada", "Texto (página 2)", "area")}
    ${campo("p3.etiqueta", "Antetítulo (página 3)")}
    <label class="campo"><span>Párrafos (página 3), uno por línea</span><textarea id="con-parrafos" rows="4"></textarea></label>
    ${campo("p3.cita", "Cita destacada")}${campo("p3.cta", "Botón (página 3)")}
    ${campo("detalle", "Texto de la ficha de detalle", "area")}${campo("ctaDetalle", "Botón de la ficha")}${campo("pie", "Pie de página")}
  </div>
  <div class="grupo"><div class="fila"><button class="btn" id="con-restaurar">Volver al ejemplo</button></div></div>`;
const ruta = (o, k) => k.split(".").reduce((x, p) => x?.[p], o);
const fijar = (o, k, v) => { const ps = k.split("."), u = ps.pop(); ps.reduce((x, p) => x[p], o)[u] = v; };
function sincronizarContenido() {
  const c = estado.contenido;
  $$("[data-k]", tabCon).forEach(i => { if (document.activeElement !== i) i.value = ruta(c, i.dataset.k) ?? ""; });
  if (document.activeElement !== $("#con-items")) $("#con-items").value = c.items.map(r => r.filter((x, i) => x || i === 0).join(" | ")).join("\n");
  if (document.activeElement !== $("#con-parrafos")) $("#con-parrafos").value = c.p3.parrafos.join("\n");
  $("#con-plantilla").value = c.plantilla || "estudio";
  $("#con-minis").innerHTML = c.imagenes.map((s, i) => `<figure><img src="${h(s)}" alt="Foto ${i + 1}"><button data-quitar-foto="${i}" aria-label="Quitar foto ${i + 1}">×</button></figure>`).join("");
}
const alEditar = debounce(() => { estado.contenido.editado = true; const e = $("#escenario"), y = e.scrollTop; L.renderPagina(); e.scrollTop = y; L.aplicar(); }, 250);
tabCon.addEventListener("input", e => {
  const t = e.target, c = estado.contenido;
  if (t.dataset.k) fijar(c, t.dataset.k, t.value);
  else if (t.id === "con-items") { const filas = t.value.split("\n").map(l => l.split("|").map(s => s.trim())).filter(r => r[0]); if (filas.length) c.items = filas.slice(0, 12).map(r => [r[0], r[1] || "", r[2] || ""]); }
  else if (t.id === "con-parrafos") c.p3.parrafos = t.value.split("\n").map(s => s.trim()).filter(Boolean);
  else return;
  alEditar();
});
$("#con-plantilla").addEventListener("change", e => { if (estado.contenido.editado && !confirm("Esto reemplaza tus textos por los de la plantilla. ¿Continuar?")) { e.target.value = estado.contenido.plantilla; return; }
  usarPlantilla(e.target.value, { forzar: true }); estado.pagina = "inicio"; refrescar(true); sincronizarContenido(); });
$("#con-restaurar").addEventListener("click", () => { if (!confirm("¿Volver al contenido de ejemplo? Puedes deshacerlo con Ctrl/⌘+Z.")) return;
  estado.contenido = structuredClone(L.CONTENIDO_BASE); estado.pagina = "inicio"; refrescar(true); sincronizarContenido(); });
$("#con-fotos").addEventListener("change", async e => { for (const f of [...e.target.files].slice(0, 8)) { try { estado.contenido.imagenes.push((await reducir(f)).src); } catch {} }
  estado.contenido.imagenes = estado.contenido.imagenes.slice(-8); e.target.value = ""; refrescar(); sincronizarContenido(); });
tabCon.querySelector(".zona").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#con-fotos").click(); } });
tabCon.addEventListener("click", e => { const q = e.target.closest("[data-quitar-foto]"); if (!q) return; estado.contenido.imagenes.splice(+q.dataset.quitarFoto, 1); refrescar(); sincronizarContenido(); });

/* =====================================================================
 * 10. AJUSTES FINOS (modo profesional)
 * ===================================================================== */
const tabAj = $("#tab-ajustes");
const FAMILIAS_F = [...new Set(Object.values(FUENTES).flatMap(f => [f[0], f[1]]))];
const rango = (k, t, min, max, paso, unidad = "") => `<label class="rango"><span>${t}</span><output data-o="${k}"></output><input type="range" data-aj="${k}" min="${min}" max="${max}" step="${paso}" data-u="${unidad}"></label>`;
tabAj.innerHTML = `
  <div class="grupo"><p class="paso">Color exacto</p>
    <div class="colores">${[["bg", "Fondo"], ["fg", "Texto"], ["acc", "Acento"], ["sup", "Superficie"]].map(([k, t]) => `<label>${t}<input type="color" data-col="${k}"></label>`).join("")}</div>
    <div class="fila"><button class="btn" data-reset="color">Usar la paleta elegida</button></div></div>
  <div class="grupo"><p class="paso">Forma y ritmo</p>
    ${rango("radio", "Radio de esquinas", 0, 40, 1, "px")}${rango("kTit", "Tamaño del titular", .6, 1.6, .05, "×")}${rango("kTxt", "Tamaño del texto", .85, 1.35, .05, "×")}${rango("dens", "Espaciado", .6, 1.6, .05, "×")}
    <div class="duo">
      <label class="campo"><span>Sombra</span><select data-sel="sombra"><option value="">La del estilo</option><option value="ninguna">Ninguna</option><option value="suave">Suave</option><option value="marcada">Marcada</option><option value="dura">Dura (gráfica)</option></select></label>
      <label class="campo"><span>Bordes</span><select data-sel="borde"><option value="">Los del estilo</option><option value="0">Sin borde</option><option value="1">Finos</option><option value="2">Medios</option><option value="4">Gruesos</option></select></label>
    </div>
    <div class="fila"><button class="btn" data-reset="forma">Restablecer forma y ritmo</button></div></div>
  <div class="grupo"><p class="paso">Tipografía a medida</p>
    <label class="campo"><span>Titulares</span><select data-fuente="display"><option value="">La de la combinación</option>${FAMILIAS_F.map(f => `<option value="${h(f)}">${h(f.split(",")[0].replace(/'/g, ""))}</option>`).join("")}</select></label>
    <label class="campo"><span>Texto</span><select data-fuente="body"><option value="">La de la combinación</option>${FAMILIAS_F.map(f => `<option value="${h(f)}">${h(f.split(",")[0].replace(/'/g, ""))}</option>`).join("")}</select></label>
    <label class="campo"><span>O cualquier fuente de Google Fonts</span><input type="text" id="aj-gf" placeholder="Ej.: Playfair Display"></label>
    <div class="duo"><button class="btn" data-gf="display">Para titulares</button><button class="btn" data-gf="body">Para texto</button></div></div>`;
function sincronizarAjustes() {
  const a = estado.ajustes;
  for (const k of ["bg", "fg", "acc", "sup"]) $(`[data-col="${k}"]`, tabAj).value = a[k] && /^#/.test(a[k]) ? a[k] : hex(colorActual({ bg: "--bg", fg: "--fg", acc: "--acc", sup: "--sup" }[k]));
  const radioAct = a.radio ?? (parseFloat(getComputedStyle(L.marco).getPropertyValue("--radio")) || 0);
  const vals = { radio: radioAct, kTit: a.kTit, kTxt: a.kTxt, dens: a.dens };
  for (const [k, v] of Object.entries(vals)) { const i = $(`[data-aj="${k}"]`, tabAj); i.value = v; $(`[data-o="${k}"]`, tabAj).textContent = (+v).toFixed(i.step < 1 ? 2 : 0) + i.dataset.u; }
  $('[data-sel="sombra"]', tabAj).value = a.sombra; $('[data-sel="borde"]', tabAj).value = a.borde ?? "";
  $('[data-fuente="display"]', tabAj).value = FAMILIAS_F.includes(a.display) ? a.display : ""; $('[data-fuente="body"]', tabAj).value = FAMILIAS_F.includes(a.body) ? a.body : "";
}
tabAj.addEventListener("input", e => { const t = e.target, a = estado.ajustes;
  if (t.dataset.col) a[t.dataset.col] = t.value;
  else if (t.dataset.aj) { a[t.dataset.aj] = +t.value; $(`[data-o="${t.dataset.aj}"]`, tabAj).textContent = (+t.value).toFixed(t.step < 1 ? 2 : 0) + t.dataset.u; }
  else return; L.aplicar(); });
tabAj.addEventListener("change", e => { const t = e.target, a = estado.ajustes;
  if (t.dataset.sel === "sombra") a.sombra = t.value; else if (t.dataset.sel === "borde") a.borde = t.value === "" ? null : +t.value;
  else if (t.dataset.fuente) a[t.dataset.fuente] = t.value; else return; L.aplicar(); });
tabAj.addEventListener("click", e => { const a = estado.ajustes, r = e.target.dataset.reset, g = e.target.dataset.gf;
  if (r === "color") Object.assign(a, { bg: "", fg: "", acc: "", sup: "", mut: "" });
  else if (r === "forma") Object.assign(a, { radio: null, kTit: 1, kTxt: 1, dens: 1, sombra: "", borde: null });
  else if (g) { const n = $("#aj-gf").value.trim(); if (!n) return L.toast("Escribe el nombre de la fuente"); cargarFuente(n); a[g] = `'${n}', ${familia(n)}`; L.toast(`Cargando ${n} desde Google Fonts`); }
  else return; L.aplicar(); sincronizarAjustes(); });

/* =====================================================================
 * 11. REVISAR: accesibilidad, legibilidad y plan de mejoras
 * ===================================================================== */
const tabRev = $("#tab-revisar");
const UX = {
  tienda: ["Ficha de producto con fotos grandes, precio y tallas visibles sin desplazarse", "Cesta accesible desde cualquier página, con el total siempre a la vista", "Compra en pocos pasos y como invitado", "Filtros por categoría, talla, color y precio"],
  saas: ["Un hero que enseñe el producto funcionando en lugar de describirlo", "Precios claros con un plan recomendado destacado", "Prueba social (logos, cifras, testimonios) junto a la llamada a la acción", "Registro en un solo paso y prueba sin tarjeta"],
  app: ["Navegación inferior con 3 a 5 destinos", "Estados vacíos que invitan a la primera acción", "Bienvenida breve de 3 pantallas como máximo", "Zonas táctiles de 44 px o más y gestos con alternativa visible"],
  portfolio: ["Tres a seis proyectos destacados con el resultado en la primera línea", "Casos con problema, proceso y resultado medido", "Contacto visible en cada página", "Carga rápida de imágenes con formatos modernos"],
  restaurante: ["Reservar en dos toques desde la portada", "Carta legible en móvil con alérgenos", "Horario, dirección y teléfono visibles sin buscar", "Fotos reales de los platos"],
  hotel: ["Buscador de fechas en la portada", "Fotos grandes de cada estancia con lo que incluye", "Precio final claro y política de cancelación visible", "Cómo llegar y qué hacer cerca"],
  salud: ["Pedir cita en pocos pasos y por especialidad", "Lenguaje claro y tranquilizador", "Información de accesibilidad del centro", "Teléfono y urgencias siempre visibles"],
  educacion: ["Buscador de cursos por nivel, edad y horario", "Resultados de alumnos y ejemplos de proyectos", "Precio, duración y calendario en cada ficha", "Inscripción guiada con ayuda a mano"],
  evento: ["Fechas, lugar y entradas en el primer vistazo", "Cartel filtrable por día y escenario", "Agenda personal y recordatorios", "Información práctica: accesos, transporte, accesibilidad"],
  causa: ["Donar en pocos pasos con importes sugeridos", "Impacto concreto de cada aportación", "Transparencia: cuentas y resultados", "Varias formas de participar además de donar"],
  editorial: ["Tipografía de lectura cómoda (60–75 caracteres por línea)", "Tiempo de lectura y sección visibles", "Boletín y suscripción sin interrumpir la lectura", "Navegación por temas y artículos relacionados"],
  estudio: ["Una historia clara de quién eres y qué haces", "Obra o servicios con imágenes grandes", "Contacto o compra siempre a mano", "Detalle de cada pieza con su proceso"],
};
/* ---------- Sello de calidad (misma fórmula que evals/metricas.py) ---------- */
const PARTES_SELLO = { legibilidad: ["Legibilidad", 35], originalidad: ["Originalidad", 25], divergencia: ["Divergencia", 25], rigor: ["Rigor", 15] };
const coma = x => String(x).replace(".", ",");
const idsBase = () => new Set(Object.keys(POR_ID));
function selloHTML(s, nota = "") {
  if (!s || s.total == null) return "";
  return `<div class="sello"><p class="sello-num"><b>${s.total}</b><span>/100</span> <span class="oculto">sello de calidad</span></p>
    <ul class="sello-partes">${Object.entries(PARTES_SELLO).filter(([k]) => s.desglose[k] != null).map(([k, [t, max]]) =>
      `<li><span>${t}</span><meter min="0" max="${max}" value="${s.desglose[k]}" aria-label="${t}: ${coma(s.desglose[k])} de ${max}"></meter><b>${coma(s.desglose[k])}/${max}</b></li>`).join("")}</ul>
    ${nota ? `<p class="ayuda">${nota}</p>` : ""}</div>`;
}
/** Sello del diseño que se ve ahora (una sola propuesta: la divergencia no cuenta). */
function selloActual() { return window.METRICAS ? METRICAS.resumen([METRICAS.compacta(propuestaActual())], idsBase()).sello : null; }
L.selloActual = selloActual;

/* ---------- Revisión de «Tu página» (la hace el motor dentro de tu página) ---------- */
const AUD = {
  contraste: ["Contraste de cada texto", "con su fondo real, ya rediseñado (AA: 4,5:1; 3:1 en texto grande)"],
  imagenes: ["Imágenes con alternativa", "un alt que describa la imagen, o alt=\"\" si es decorativa"],
  nombres: ["Botones y enlaces con nombre", "un texto o un aria-label que diga a dónde llevan"],
  campos: ["Campos con etiqueta", "cada campo con su <label> o aria-label"],
  titulos: ["Títulos en orden", "un h1 y niveles sin saltos, para navegar con lector de pantalla"],
  idioma: ["Idioma de la página", "lang en <html> para que se pronuncie bien"],
  toque: ["Zonas táctiles", "24 × 24 px o más (WCAG 2.2)"],
};
let auditoria = null;
function auditoriaHTML(a) {
  if (!a) return `<p class="ayuda">No he podido revisar tu página (quizá su política de seguridad no deja ejecutar el motor). Las comprobaciones de arriba siguen valiendo para el diseño.</p>`;
  const bien = a.reglas.filter(r => !r.n).length;
  return `<p class="informe"><b>${bien} de ${a.reglas.length} comprobaciones en verde</b> sobre tu página rediseñada${a.hora ? ` (${a.hora})` : ""}.</p>` + a.reglas.map(r => {
    const [t, d] = AUD[r.id], ej = r.ejemplos.map(e => `<li>${h(e.texto || "—")}${e.ratio != null ? ` · ${coma(e.ratio)}:1 (pide ${coma(e.min)}:1)` : ""}</li>`).join("");
    const cuenta = r.id === "idioma" ? "" : ` · ${r.n ? `${r.n} de ${r.total} por mejorar` : `${r.total} revisados`}${r.sinFondo ? ` · ${r.sinFondo} sobre imagen o degradado, para mirar a ojo` : ""}`;
    return `<div class="chequeo"><span class="estado ${r.n ? "mejora" : "ok"}">${r.n ? "↗ Mejorable" : "✓ Bien"}</span><div><b>${t}</b><p>${h(d)}${cuenta}.</p>${ej ? `<ul class="plan-lista">${ej}</ul>` : ""}${r.id === "contraste" && r.n ? `<button class="btn" data-fix="tp-contraste">Reforzar el contraste y volver a revisar</button>` : ""}</div></div>`;
  }).join("");
}
async function auditarPagina() {
  const out = $("#rev-tp-res"), b = $("#rev-tp-ir"); if (!out) return;
  if (L.tuPagina.ver() !== "rediseno") L.tuPagina.ponerVista("rediseno");
  b.disabled = true; out.innerHTML = `<p class="ayuda">Revisando tu página…</p>`;
  const r = await L.tuPagina.auditar();
  auditoria = r && { ...r, pagina: L.tuPagina.proyecto()?.nombre, hora: new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }) };
  if (!$("#rev-tp-res")) return;
  $("#rev-tp-res").innerHTML = auditoriaHTML(auditoria); $("#rev-tp-ir").disabled = false;
}
L.auditarPagina = auditarPagina;
/** Refuerza texto, secundario y acento por rondas hasta que la revisión de tu página sale en verde (tres como mucho). */
async function reforzarPagina() {
  const a = estado.ajustes, bg = colorActual("--bg");
  for (let ronda = 0; ronda < 3; ronda++) {
    const meta = 4.6 + 1.3 * ronda;
    a.fg = hex(reforzar(colorActual("--fg"), bg, Math.max(7, meta))); a.mut = hex(reforzar(colorActual("--mut"), bg, meta)); a.acc = hex(reforzar(colorActual("--acc"), bg, meta));
    L.aplicar(); sincronizarAjustes();
    await new Promise(r => setTimeout(r, 500));
    await auditarPagina();
    if (!auditoria || !auditoria.reglas.find(r => r.id === "contraste")?.n) break;
  }
  pintarRevision();
  L.toast("Contraste reforzado. Puedes deshacerlo con Ctrl/⌘+Z");
}
L.reforzarPagina = reforzarPagina;

function revision() {
  const bg = colorActual("--bg"), fg = colorActual("--fg"), acc = colorActual("--acc"), mut = colorActual("--mut");
  const r1 = contraste(fg, bg), r2 = contraste(bg, acc), r3 = contraste(mut, bg), r4 = contraste(acc, bg);
  const a = estado.ajustes, items = [];
  const fmt = r => r.toFixed(2) + ":1";
  items.push(r1 >= 7 ? { e: "ok", t: "Texto principal", d: `Contraste ${fmt(r1)}: excelente (AAA).` } : r1 >= 4.5 ? { e: "ok", t: "Texto principal", d: `Contraste ${fmt(r1)}: cumple AA.` } : { e: "mejora", t: "Texto principal", d: `Contraste ${fmt(r1)}. Subirlo a 4.5:1 lo hace legible para todo el mundo, también al sol.`, fix: "fg" });
  items.push(r3 >= 4.5 ? { e: "ok", t: "Texto secundario", d: `Contraste ${fmt(r3)}: cumple AA.` } : { e: "mejora", t: "Texto secundario", d: `Contraste ${fmt(r3)}. Un tono un poco más marcado mantiene la jerarquía y gana lectura.`, fix: "mut" });
  items.push(r2 >= 4.5 ? { e: "ok", t: "Texto de los botones", d: `Contraste ${fmt(r2)} entre el botón y su texto: cumple AA.` } : r2 >= 3 ? { e: "info", t: "Texto de los botones", d: `Contraste ${fmt(r2)}: válido para texto grande o en negrita. Para AA completo, ajusta el acento.`, fix: "acc" } : { e: "mejora", t: "Texto de los botones", d: `Contraste ${fmt(r2)}. Ajustar el acento hará que el botón principal se lea al instante.`, fix: "acc" });
  items.push(r4 >= 3 ? { e: "ok", t: "Acento sobre el fondo", d: `Contraste ${fmt(r4)}: enlaces, iconos y etiquetas destacan bien.` } : { e: "info", t: "Acento sobre el fondo", d: `Contraste ${fmt(r4)}: el acento funciona como color de superficie; para textos pequeños en acento, conviene reforzarlo.`, fix: "acc2" });
  const base = 16 * a.kTxt;
  items.push(base >= 16 ? { e: "ok", t: "Tamaño de lectura", d: `Texto base de ${base.toFixed(0)} px: cómodo en móvil y escritorio.` } : { e: "mejora", t: "Tamaño de lectura", d: `Texto base de ${base.toFixed(1)} px. Con 16 px o más se lee sin esfuerzo.`, fix: "txt" });
  const cuerpo = (a.body || (FUENTES[estado.tipografia] || [])[1] || "").toLowerCase();
  if (/vt323|press start|mono/.test(cuerpo)) items.push({ e: "info", t: "Tipografía de texto", d: "La fuente de texto tiene mucha personalidad: brilla en titulares, etiquetas y datos. Para párrafos largos, combínala con una sans legible en Ajustes finos." });
  else items.push({ e: "ok", t: "Tipografía de texto", d: "La fuente de texto está pensada para leer párrafos con comodidad." });
  const intensos = estado.efecto.filter(x => ["efe-scanlines-crt", "efe-aberracion-cromatica"].includes(x)).length + (estado.transicion === "tra-corte-glitch" ? 1 : 0);
  items.push(intensos ? { e: "info", t: "Movimiento", d: "Hay efectos con parpadeo o glitch: muy expresivos. La versión serena (prefers-reduced-motion) ya los suaviza para quien lo pida; mantenla en producción." } : { e: "ok", t: "Movimiento", d: "Movimiento expresivo y con versión serena automática para quien prefiere menos animación." });
  const palabras = estado.contenido.titular.trim().split(/\s+/).length;
  items.push(palabras <= 9 ? { e: "ok", t: "Titular", d: `${palabras} palabras: se entiende de un vistazo.` } : { e: "info", t: "Titular", d: `${palabras} palabras. Los titulares de hasta 8–9 palabras se recuerdan mejor; el resto puede ir en el texto de apoyo.` });
  items.push(estado.dispositivo === "movil" ? { e: "ok", t: "Móvil", d: "Lo estás viendo en móvil: revisa que el botón principal quede a la vista sin desplazarte." } : { e: "info", t: "Móvil", d: "Mira cómo queda en móvil, donde llega la mayoría de visitas.", fix: "movil" });
  return { items, ratios: { r1, r2, r3, r4 } };
}
function arreglar(tipo) {
  const a = estado.ajustes, bg = colorActual("--bg");
  if (tipo === "fg") a.fg = hex(reforzar(colorActual("--fg"), bg, 4.6));
  if (tipo === "mut") a.mut = hex(reforzar(colorActual("--mut"), bg, 4.6));
  if (tipo === "acc") { const acc = colorActual("--acc"); const dest = lum(bg) > .4 ? [0, 0, 0] : [255, 255, 255]; let c = acc; for (let t = 0; t <= 1; t += .04) { c = mezclar(acc, dest, t); if (contraste(bg, c) >= 4.5) break; } a.acc = hex(c); }
  if (tipo === "acc2") a.acc = hex(reforzar(colorActual("--acc"), bg, 3.1));
  if (tipo === "txt") a.kTxt = 1;
  if (tipo === "movil") estado.dispositivo = "movil";
  if (tipo === "tp-contraste") return reforzarPagina();
  if (tipo === "daltonismo") {
    const cor = window.METRICAS?.corregirDaltonismo(paletaActual());
    if (cor?.cambios.acento) a.acc = cor.cambios.acento;
    if (cor?.cambios.texto) a.fg = cor.cambios.texto;
    daltAplicada = "pendiente"; // la paleta ya corregida se anota al volver a medirla
  }
  L.aplicar(); sincronizarAjustes(); pintarRevision(); L.toast("Ajustado. Puedes deshacerlo con Ctrl/⌘+Z");
}
function planMejoras() {
  const prodId = $("#emp-producto").value, prod = POR_ID[prodId], pl = estado.contenido.plantilla || PROD_PLANTILLA[prodId] || "estudio";
  return { prod, ux: UX[pl] || UX.estudio, momentos: prod?.brilla_en || [], potenciar: prod?.como_potenciarlo || [] };
}
const SIM_AVISO = { protanopia: "Así la ve quien no distingue el rojo (protanopia)", deuteranopia: "Así la ve quien no distingue el verde (deuteranopia, la más frecuente)", tritanopia: "Así la ve quien no distingue el azul (tritanopia)", acromatopsia: "Así se ve sin color: ¿se entiende igual la jerarquía?", "baja-vision": "Así la ve alguien con baja visión: el tamaño y el contraste mandan", zoom: "Con zoom al 200 %: ¿sigue cabiendo todo sin desplazarse en horizontal?" };
function simular(k) {
  $("#vista").dataset.sim = k; $("#sim").value = k;
  $$("[data-sim]", tabRev).forEach(b => b.setAttribute("aria-pressed", b.dataset.sim === k));
  if (k) L.toast(SIM_AVISO[k]);
}
$("#sim").addEventListener("change", e => simular(e.target.value));
tabRev.addEventListener("click", e => { const b = e.target.closest("[data-sim]"); if (b) simular(b.dataset.sim); });
L.simular = simular;
/* Accesibilidad asistida: la paleta medida con las cuatro visiones de «Ver como» (mismas matrices que el filtro)
   y, si alguna lo pide, la corrección mínima, que se vuelve a medir al aplicarla. Gemela de evals/metricas.py. */
const VISIONES = { deuteranopia: "Sin verde", protanopia: "Sin rojo", tritanopia: "Sin azul", acromatopsia: "Sin color" };
let daltAplicada = null;
const paletaActual = () => { const t = tokens(); return { fondo: t.fondo, texto: t.texto, acento: t.acento }; };
function daltonismoHTML() {
  const M = window.METRICAS, p = paletaActual();
  if (!M || !["fondo", "texto", "acento"].every(k => /^#[0-9a-f]{6}$/i.test(p[k] || ""))) return "";
  const d = M.daltonismo(p), cor = M.corregirDaltonismo(p), n = (x, k = 1) => x.toFixed(k).replace(".", ",");
  if (daltAplicada === "pendiente") daltAplicada = JSON.stringify(p);
  const aplicada = daltAplicada === JSON.stringify(p); // el aviso solo vale para la paleta que se corrigió
  const muestra = c => `<i style="background:${c}" title="${c}"></i>`;
  const filas = Object.entries(VISIONES).map(([k, t]) => { const v = d[k];
    return `<tr><th scope="row"><button class="chip-sug" type="button" data-sim="${k}" aria-pressed="${($("#vista").dataset.sim || "") === k}">${t}</button></th>
      <td>${n(v.contraste_texto)}:1</td><td>${n(v.contraste_acento)}:1</td><td>${n(v.distincion, 0)}</td>
      <td>${v.ok ? '<span class="estado ok">✓</span>' : '<span class="estado mejora">↗ ajuste</span>'}</td></tr>`; }).join("");
  let pie;
  if (!cor) pie = `<p class="informe">${aplicada ? "<b>Corrección aplicada y medida de nuevo:</b> ahora" : "Tu paleta"} funciona con las cuatro visiones: el texto se lee y el acento se distingue del texto y del fondo.</p>`;
  else if (Object.keys(cor.cambios).length) pie = `<div class="chequeo"><span class="estado mejora">↗ Ajuste</span><div>
      <b>Propuesta: ${Object.entries(cor.cambios).map(([k, c]) => `${k} <span class="paleta">${muestra(p[k])}</span> ${p[k]} → <span class="paleta">${muestra(c)}</span> ${c}`).join(" · ")}</b>
      <p>Solo cambia la claridad: el tono y la personalidad se quedan. ${cor.distinguible ? "Medida de nuevo, funciona con las cuatro visiones." : "Mejora la lectura; quizá pida otro paso a mano."}</p>
      <button class="btn" type="button" data-fix="daltonismo">Aplicar y volver a medir</button></div></div>`;
  else pie = `<p class="ayuda">Esta paleta pide elegir otro tono de acento para las cuatro visiones: prueba otra paleta en «Diseño».</p>`;
  return `<div class="grupo"><p class="paso">Accesibilidad asistida · con cada visión</p>
    <p class="ayuda">Mido tu paleta tal como la ve cada persona (las mismas simulaciones de arriba): contraste del texto (≥ 4,5:1), del acento sobre el fondo (≥ 3:1) y cuánto se distingue el acento del texto (≥ ${M.DISTINCION_MIN} ΔE), para que un enlace o un botón no dependa de un color que no se ve.</p>
    <table class="dalt"><caption class="oculto">Tu paleta con cada visión</caption>
      <thead><tr><th scope="col">Visión</th><th scope="col">Texto</th><th scope="col">Acento</th><th scope="col">Distinción</th><th scope="col"><span class="oculto">Estado</span></th></tr></thead>
      <tbody>${filas}</tbody></table>${pie}</div>`;
}
L.daltonismoHTML = daltonismoHTML;
function pintarRevision() {
  const { items } = revision(), p = planMejoras();
  const etiqueta = { ok: "✓ Bien", mejora: "↗ Mejorable", info: "◆ Idea" };
  const sello = selloActual(), tp = L.tuPagina?.proyecto();
  tabRev.innerHTML = `
    ${sello ? `<div class="grupo"><p class="paso">Sello de calidad</p>
      ${selloHTML(sello, "Mide lo que se puede medir sin opinar: si se lee (contraste AA), si evita los tópicos de la interfaz por defecto y si cita conceptos que existen en la base. Es la misma fórmula de las evaluaciones del consejo, y viaja con tu propuesta como su «pasaporte».")}</div>` : ""}
    ${tp ? `<div class="grupo"><p class="paso">Tu página con el diseño aplicado</p>
      <p class="ayuda">Reviso tu página real, ya rediseñada: el contraste de cada texto sobre su fondo, imágenes, botones, enlaces, campos, títulos, idioma y zonas táctiles.</p>
      <div class="fila"><button class="btn prim" id="rev-tp-ir" type="button">Revisar tu página</button></div>
      <div id="rev-tp-res" aria-live="polite">${auditoria && auditoria.pagina === tp.nombre ? auditoriaHTML(auditoria) : ""}</div></div>` : ""}
    <div class="grupo"><p class="paso">Ver como lo ve otra persona</p>
      <p class="ayuda">Una de cada doce personas ve los colores de otra forma, y mucha gente navega con zoom. Mira tu página con sus ojos: también funciona en «Tu página», «Comparar» y «Tres».</p>
      <div class="fila">${[["", "Típica"], ["deuteranopia", "Sin verde"], ["protanopia", "Sin rojo"], ["tritanopia", "Sin azul"], ["acromatopsia", "Sin color"], ["baja-vision", "Baja visión"], ["zoom", "Zoom 200 %"]].map(([k, t]) => `<button class="chip-sug" data-sim="${k}" aria-pressed="${($("#vista").dataset.sim || "") === k}">${t}</button>`).join("")}</div></div>
    ${daltonismoHTML()}
    <div class="grupo"><p class="paso">Accesibilidad y legibilidad (en vivo)</p>
      ${items.map(i => `<div class="chequeo"><span class="estado ${i.e}">${etiqueta[i.e]}</span><div><b>${h(i.t)}</b><p>${h(i.d)}</p>${i.fix ? `<button class="btn" data-fix="${i.fix}">${i.fix === "movil" ? "Ver en móvil" : "Ajustar automáticamente"}</button>` : ""}</div></div>`).join("")}
    </div>
    <div class="grupo"><p class="paso">Más allá de lo visual · experiencia</p>
      <p class="ayuda">Para ${h(p.prod ? p.prod.nombre.toLowerCase() : (PLANTILLAS[estado.contenido.plantilla]?.nombre || "tu proyecto").toLowerCase())}, estas piezas suelen marcar la diferencia:</p>
      <ul class="plan-lista">${p.ux.map(x => `<li>${h(x)}</li>`).join("")}</ul>
      ${p.momentos.length ? `<p class="ayuda"><b>Momentos clave a cuidar:</b> ${h(p.momentos.join(", "))}.</p>` : ""}
      ${p.potenciar.length ? `<ul class="plan-lista">${p.potenciar.map(x => `<li>${h(x)}</li>`).join("")}</ul>` : ""}
      <div class="fila"><button class="btn prim" data-abrir="exportar">Convertirlo en un plan de cambios</button></div>
    </div>`;
}
tabRev.addEventListener("click", e => { if (e.target.closest("#rev-tp-ir")) return auditarPagina(); const f = e.target.closest("[data-fix]"); if (f) return arreglar(f.dataset.fix); const b = e.target.closest("[data-abrir]"); if (b) abrirPestana(b.dataset.abrir, true); });

/* =====================================================================
 * 12. LLEVÁRTELO: plan, prompts, tokens y proyectos
 * ===================================================================== */
const tabExp = $("#tab-exportar");
tabExp.insertAdjacentHTML("beforeend", `
  <div class="grupo"><div class="tit">Para tu asistente de IA</div>
    <p class="ayuda">«Llevar a mi IA» elige solo: si tienes tu página abierta, el prompt para cambiar tu proyecto; si no, el del consejo completo. Aquí tienes los dos.</p>
    <div class="fila"><button class="btn" data-exp="ia-personalizar">Copiar prompt para cambiar mi proyecto</button></div>
    <div class="fila"><button class="btn" data-exp="ia-consejo">Copiar prompt para el consejo completo</button></div></div>
  <div class="grupo"><div class="tit">Plan de cambios</div>
    <p class="ayuda">Un documento con la dirección visual, la experiencia, la accesibilidad y los siguientes pasos.</p>
    <div class="fila"><button class="btn" data-exp="plan-copiar">Copiar plan</button><button class="btn" data-exp="plan-md">Descargar plan (.md)</button></div></div>
  <div class="grupo"><div class="tit">Para desarrollo · tokens</div>
    <p class="ayuda">Un único generador: colores semánticos con contraste AA, modo claro y oscuro, escala tipográfica, espaciado, radio, sombra y movimiento.</p>
    <div class="fila"><button class="btn" data-exp="tok-css">Copiar variables CSS</button><button class="btn" data-exp="tok-tailwind">Copiar tema Tailwind v4</button></div>
    <div class="fila"><button class="btn" data-exp="tok-json">Descargar tokens DTCG (.json)</button><button class="btn" data-exp="tok-figma">Descargar variables de Figma</button></div>
    <div class="fila"><button class="btn" data-exp="tok-propuesta">Descargar propuesta (.json)</button></div>
    <p class="ayuda">La propuesta sigue el contrato <code>consejo-de-diseno/propuesta@1</code>: la misma que entregan las voces del consejo. Impórtala con «Importar .json».</p></div>
  <div class="grupo"><div class="tit">Tus proyectos</div>
    <p class="ayuda">Se guardan en este navegador. Exporta el archivo para moverlos a otro equipo o compartirlos.</p>
    <div class="fila"><label class="oculto" for="pr-nombre">Nombre del proyecto</label><input class="btn campo-btn" id="pr-nombre" placeholder="Nombre del proyecto" autocomplete="off"><button class="btn ajustado" id="pr-guardar">Guardar</button></div>
    <ul class="proyectos" id="pr-lista"></ul>
    <div class="fila"><button class="btn" data-nuevo>＋ Proyecto nuevo</button></div>
    <div class="fila"><button class="btn" data-exp="pr-exportar">Descargar proyecto (.json)</button><button class="btn" type="button" id="pr-importar-btn">Importar .json</button><input type="file" id="pr-importar" accept="application/json,.json" hidden></div></div>
  <div class="grupo"><div class="tit">Comparte y vuelve</div>
    <p class="ayuda">Una postal PNG de tu diseño para enseñarlo en cualquier chat o red, sin subir nada.</p>
    <div class="fila"><button class="btn" data-exp="postal">Descargar postal (.png)</button></div>
    <ul class="comunidad">
      <li><a href="torneo.html">Torneo de la semana</a> <span class="ayuda">ocho voces, siete duelos: elige tu campeona y compara con tu gente</span></li>
      <li><a href="../explorador/#album" id="album-enlace">Tu álbum del atlas</a> <span class="ayuda" id="album-progreso">cada pieza que pruebas aquí se pega en tu álbum</span></li>
      <li><a href="../explorador/taller.html">Taller «tu ficha en 10 minutos»</a> <span class="ayuda">aporta al atlas el estilo o la técnica que falta</span></li>
    </ul></div>`);
/** Cuántas piezas del álbum tienes ya (se pegan solas al probarlas en el laboratorio). */
function pintarAlbum() {
  if (!window.COMUNIDAD) return;
  const pr = COMUNIDAD.progreso(COMUNIDAD.leerAlbum(), COMUNIDAD.piezasJugables(L.SOPORTE, L.TODAS));
  $("#album-progreso").textContent = `${pr.tengo} de ${pr.total} piezas probadas`;
}
L.alAlbum = pintarAlbum;
pintarAlbum();
function tokens() {
  const cs = getComputedStyle(L.marco), v = k => (L.marco.style.getPropertyValue(k) || cs.getPropertyValue(k)).trim();
  return { fondo: hex(colorActual("--bg")), texto: hex(colorActual("--fg")), acento: hex(colorActual("--acc")), superficie: hex(colorActual("--sup")), secundario: hex(colorActual("--mut")),
    display: v("--display"), body: v("--body"), peso: v("--peso-titular"), radio: v("--radio") || "0px", sombra: v("--sombra") || "none" };
}
/** Tokens DTCG completos desde lo que se ve ahora (generador único: tokens.js). */
function tokensDTCG() {
  const a = estado.ajustes, ease = getComputedStyle(L.marco).getPropertyValue("--ease-firma").trim();
  return TOKENS.construir({ ...tokens(), easing: ease, kTit: a.kTit, kTxt: a.kTxt, dens: a.dens });
}
L.tokensDTCG = tokensDTCG;
function propuestaActual() {
  const ids = [estado.estilo, estado.tipografia, estado.color, estado.layout, estado.movimiento, estado.transicion, ...estado.efecto, ...estado.interaccion].filter(Boolean);
  const voz = POR_ID[estado.estilo]?.agentes_afines?.[0] || "laboratorio";
  const p = TOKENS.propuesta(tokensDTCG(), { voz, nombre: `${estado.contenido.marca || "Proyecto"} · ${nombre(estado.estilo)}`,
    concepto: POR_ID[estado.estilo]?.resumen || "", conceptos: ids,
    movimiento: { easing: getComputedStyle(L.marco).getPropertyValue("--ease-firma").trim(), entrada: nombre(estado.movimiento), transicion: nombre(estado.transicion), reducido: "Versión serena con prefers-reduced-motion: fundidos breves sin desplazamiento" } });
  const ev = window.METRICAS && METRICAS.evidencia(p); // el «pasaporte»: cualquiera lo vuelve a medir con herramientas/contrato.py
  if (ev) p.evidencia = ev;
  return p;
}
L.propuestaActual = propuestaActual;
/** Una propuesta compacta (la de las evals y las batallas) aplicada al laboratorio: así se captura y se juzga como se ve. */
L.aplicarCompacta = p => aplicarPropuesta(deCompacta(p));
/** Aplica una propuesta del consejo (consejo-de-diseno/propuesta@1) a los ajustes. */
function aplicarPropuesta(p) {
  const v = TOKENS.leer(p), a = estado.ajustes, s = p.tokens.sombra?.base?.$value;
  const est = (p.conceptos || []).find(id => id.startsWith("est-") && KITS[id]); // su estilo, si el laboratorio lo sabe pintar
  if (est) { L.usarKit(est); estado.sitio = ""; }
  Object.assign(a, { bg: v.bg, fg: v.fg, acc: v.acc, sup: v.sup, mut: v.mut });
  if (v.display) a.display = v.display; if (v.body) a.body = v.body;
  if (v.radio != null) a.radio = Math.round(v.radio);
  a.sombra = !p.tokens.sombra ? "ninguna" : (s.blur?.value || 0) === 0 ? "dura" : s.blur.value >= 40 ? "marcada" : "suave";
  L.aplicar(); L.renderPagina(); sincronizarAjustes();
}
function textoPlan() {
  const t = tokens(), c = estado.contenido, p = planMejoras(), { items } = revision(), idea = $("#emp-idea").value.trim();
  const fila = (k, id) => id ? `- **${k}:** ${nombre(id)} (\`${id}\`)` : "";
  return `# Plan de cambios — ${c.marca}

${idea ? `> ${idea}\n\n` : ""}Generado con el laboratorio del Consejo de Diseño. Tipo de proyecto: ${p.prod?.nombre || PLANTILLAS[c.plantilla]?.nombre || "sin especificar"}.

## 1. Dirección visual
${[fila("Estilo", estado.estilo), fila("Tipografía", estado.tipografia), (fila("Paleta", estado.color) + (estado.ajustes.bg || estado.ajustes.fg || estado.ajustes.acc ? " — personalizada con tus colores (ver tokens)" : "")), fila("Layout", estado.layout), fila("Animación de entrada", estado.movimiento), fila("Transición entre pantallas", estado.transicion)].filter(Boolean).join("\n")}
- **Efectos:** ${estado.efecto.map(nombre).join(", ") || "ninguno"} · **Interacciones:** ${estado.interaccion.map(nombre).join(", ") || "ninguna"}
${estado.sitio ? `- **Referencia de ambiente:** ${nombre(estado.sitio)} (solo su ADN visual; contenido siempre propio)\n` : ""}
### Tokens
| Token | Valor |
|---|---|
| Fondo | \`${t.fondo}\` |
| Texto | \`${t.texto}\` |
| Acento | \`${t.acento}\` |
| Superficie | \`${t.superficie}\` |
| Texto secundario | \`${t.secundario}\` |
| Fuente de titulares | ${t.display} |
| Fuente de texto | ${t.body} |
| Radio | ${t.radio} |
| Sombra | ${t.sombra} |

## 2. Experiencia de uso
${p.ux.map(x => `- [ ] ${x}`).join("\n")}
${p.momentos.length ? `\n**Momentos clave:** ${p.momentos.join(", ")}.\n` : ""}${p.potenciar.map(x => `- [ ] ${x}`).join("\n")}

## 3. Accesibilidad y legibilidad
${(() => { const s = selloActual(); return s && s.total != null ? `**Sello de calidad: ${s.total}/100** (${Object.entries(PARTES_SELLO).filter(([k]) => s.desglose[k] != null).map(([k, [t, m]]) => `${t.toLowerCase()} ${coma(s.desglose[k])}/${m}`).join(" · ")})\n\n` : ""; })()}${auditoria && auditoria.pagina === L.tuPagina?.proyecto()?.nombre ? `**Revisión de tu página rediseñada** (${auditoria.hora}):\n${auditoria.reglas.map(r => `- ${r.n ? "↗" : "✓"} ${AUD[r.id][0]}${r.id === "idioma" ? "" : `: ${r.n ? `${r.n} de ${r.total} por mejorar` : `${r.total} revisados`}`}${r.ejemplos.length ? ` (${r.ejemplos.map(e => e.texto + (e.ratio != null ? ` ${e.ratio}:1` : "")).join("; ")})` : ""}`).join("\n")}\n\n` : ""}${items.map(i => `- ${i.e === "ok" ? "✓" : i.e === "mejora" ? "↗" : "◆"} **${i.t}:** ${i.d}`).join("\n")}
- [ ] Navegación completa con teclado y foco visible
- [ ] Textos alternativos en imágenes con información
- [ ] Respetar \`prefers-reduced-motion\` con una versión serena de cada animación

## 4. Contenido y voz
- Titular: «${c.titular}»
- Llamada a la acción principal: «${c.cta}»
- Secciones: ${c.nav.join(" · ")}

## 5. Siguientes pasos
1. Aplicar los tokens en el tema o la hoja de estilos del proyecto.
2. Rediseñar primero la pantalla principal y el momento clave; derivar el resto del sistema.
3. Añadir el movimiento con su versión serena.
4. Revisar en móvil y con teclado.
`;
}
function promptPersonalizar() {
  return `/personalizar Quiero cambiar mi proyecto actual siguiendo este plan. Analiza primero el código (tema, estilos, componentes y pantallas), muéstrame qué archivos vas a tocar y aplica los cambios por pasos, empezando por los tokens y la pantalla principal. Mantén mi contenido y mi funcionalidad.

${textoPlan()}`;
}
function promptConsejo() {
  const idea = $("#emp-idea").value.trim() || `${estado.contenido.marca}: ${estado.contenido.titular}`;
  const s = POR_ID[estado.sitio], base = s?.prompt_adaptacion ? s.prompt_adaptacion.replace("{MI_PROYECTO}", idea) + "\n\n" : "";
  return `${base}/disenar ${idea}

Punto de partida elegido en el laboratorio: ${nombre(estado.estilo)}, paleta ${nombre(estado.color)}, tipografía ${nombre(estado.tipografia)}, layout ${nombre(estado.layout)}, animación ${nombre(estado.movimiento)} y transición ${nombre(estado.transicion)}.
Que el consejo proponga esta dirección y otras 2–3 alternativas con voces distintas (al menos una inesperada), con su debate «Sí, y…», el movimiento especificado y un plan más allá de lo visual (experiencia, accesibilidad y contenido).`;
}
function descargar(nombreArchivo, texto, tipo = "text/plain") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: tipo + ";charset=utf-8" })); a.download = nombreArchivo; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const archivoBase = () => (estado.contenido.marca || "proyecto").toLowerCase().normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "proyecto";
tabExp.addEventListener("click", e => { const k = e.target.closest("[data-exp]")?.dataset.exp; if (!k) return; const t = tokens();
  if (k === "plan-copiar") L.copiar(textoPlan(), "Plan copiado");
  if (k === "plan-md") descargar(`plan-${archivoBase()}.md`, textoPlan(), "text/markdown");
  if (k === "ia-personalizar") L.copiar(promptPersonalizar(), "Prompt copiado: pégalo en tu IA dentro de tu proyecto");
  if (k === "ia-consejo") L.copiar(promptConsejo(), "Prompt del consejo copiado");
  if (k.startsWith("tok-")) { const d = tokensDTCG(), b = archivoBase();
    if (k === "tok-css") L.copiar(TOKENS.aCSS(d), "Tokens CSS copiados (con modo claro y oscuro)");
    if (k === "tok-tailwind") L.copiar(TOKENS.aTailwind4(d), "Tema de Tailwind v4 copiado");
    if (k === "tok-json") descargar(`${b}.tokens.json`, JSON.stringify(d, null, 2), "application/json");
    if (k === "tok-figma") descargar(`${b}.figma-variables.json`, JSON.stringify(TOKENS.aFigma(d), null, 2), "application/json");
    if (k === "tok-propuesta") { const p = propuestaActual(), e = TOKENS.validar(p); if (e.length) return L.toast("Revisa antes: " + e[0]); descargar(`${b}.propuesta.json`, JSON.stringify(p, null, 2), "application/json"); } }
  if (k === "postal" && window.POSTAL) { const c = METRICAS.compacta(propuestaActual());
    return POSTAL.descargar({ titulo: estado.contenido.marca, propuestas: [{ ...c, voz: nombre(estado.estilo) }], sello: selloActual()?.total ?? null }).then(n => L.toast(`Postal descargada: ${n}`)); }
  if (k === "pr-exportar") descargar(`${archivoBase()}.consejo.json`, JSON.stringify({ formato: "consejo-de-diseno/proyecto@1", fecha: new Date().toISOString(), estado: JSON.parse(foto()) }, null, 2), "application/json");
});
function pintarProyectos() {
  const ps = leer("proyectos", []);
  $("#pr-lista").innerHTML = ps.length ? ps.map((p, i) => `<li><span>${h(p.nombre)}</span><small>${new Date(p.fecha).toLocaleDateString()}</small><button class="btn" data-pr-cargar="${i}">Abrir</button><button class="btn" data-pr-borrar="${i}" aria-label="Borrar ${h(p.nombre)}">×</button></li>`).join("") : `<li><span class="ayuda">Aún no has guardado proyectos.</span></li>`;
  if (!$("#pr-nombre").value) $("#pr-nombre").value = estado.contenido.marca || "";
}
$("#pr-guardar").addEventListener("click", () => { const n = $("#pr-nombre").value.trim() || estado.contenido.marca || "Proyecto";
  const ps = leer("proyectos", []).filter(p => p.nombre !== n); ps.unshift({ nombre: n, fecha: Date.now(), estado: foto(), pagina: L.tuPagina?.descriptor() || null });
  if (!guardar("proyectos", ps.slice(0, 30))) { ps[0].estado = JSON.stringify({ ...JSON.parse(ps[0].estado), contenido: { ...estado.contenido, imagenes: [] } }); guardar("proyectos", ps.slice(0, 30)); L.toast("Guardado sin fotos (no caben en el navegador); exporta el .json para conservarlas"); }
  else L.toast("Proyecto guardado"); pintarProyectos(); });
$("#pr-lista").addEventListener("click", e => { const ps = leer("proyectos", []);
  const c = e.target.closest("[data-pr-cargar]"); if (c) { const p = ps[+c.dataset.prCargar]; restaurar(p.estado, true); reiniciarHist(); $("#pr-nombre").value = p.nombre; abrirPaginaGuardada(p.pagina); L.toast(`Abierto: ${p.nombre}`); return; }
  const b = e.target.closest("[data-pr-borrar]"); if (b && confirm(`¿Borrar «${ps[+b.dataset.prBorrar].nombre}» de este navegador?`)) { ps.splice(+b.dataset.prBorrar, 1); guardar("proyectos", ps); pintarProyectos(); } });
// Vuelve a abrir la página real de un proyecto guardado (servida, web publicada o carpeta)
function abrirPaginaGuardada(pg) {
  if (!L.tuPagina) return;
  if (!pg) return L.tuPagina.cerrar();
  if (pg.tipo === "servido" && pg.src) return L.tuPagina.cargar({ ...pg, scripts: true });
  if (pg.tipo === "url" && pg.url) { abrirPestana("importar"); $("#imp-url").value = pg.url; return $("#imp-analizar").click(); }
  L.tuPagina.cerrar();
  if (pg.tipo === "archivos") L.toast(`Para ver «${pg.nombre}» de nuevo, elige su carpeta en Importar (los archivos no se guardan en el navegador)`);
}
// Proyecto nuevo: contenido y ajustes de ejemplo, sin importaciones (lo guardado sigue en «Tus proyectos»)
function proyectoNuevo() {
  const v = JSON.parse(foto());
  // Lo anterior queda a salvo en «Continuar» de la pestaña Empezar
  guardar("sesion-anterior", { fecha: Date.now(), estado: foto(), pagina: L.tuPagina?.descriptor?.() || null });
  restaurar(JSON.stringify({ ...v, contenido: structuredClone(L.CONTENIDO_BASE), ajustes: { ...L.AJUSTES_BASE }, sitio: "", dispositivo: "escritorio" }), true);
  ["#imp-resultado", "#imp-url-res", "#imp-local-res", "#imp-codigo-res", "#emp-propuestas", "#imp-minis"].forEach(s => { const el = $(s); if (el) el.innerHTML = ""; });
  ["#imp-url", "#emp-idea", "#pr-nombre", "#ex-url", "#ex-codigo"].forEach(s => { const el = $(s); if (el) el.value = ""; });
  $("#emp-res").hidden = true; $("#ex-estado").innerHTML = "";
  $("#imp-mia").checked = false; $("#emp-producto").value = "";
  $$("#emp-sens [aria-pressed='true']").forEach(b => b.click());
  L.tuPagina?.cerrar();
  reiniciarHist(); $("#btn-continuar")?.removeAttribute("hidden");
  abrirPestana("empezar"); L.toast("Proyecto nuevo. El anterior sigue en «Continuar» de Empezar");
}
document.addEventListener("click", e => { if (e.target.closest("[data-nuevo]")) proyectoNuevo(); });
/* «Llevar a mi IA»: un solo botón que elige el prompt según tengas tu página abierta o partas de cero */
$("#btn-llevar").addEventListener("click", () => L.tuPagina?.descriptor?.()
  ? L.copiar(promptPersonalizar(), "Prompt copiado: pégalo en tu IA dentro de tu proyecto")
  : L.copiar(promptConsejo(), "Prompt copiado: pégalo en Claude Code, Cursor o Codex"));
/* Enlace completo: todo el estado (salvo las fotos) comprimido en el #hash; nunca pasa por un servidor */
L.enlaceCompleto = async () => {
  const base = location.href.split("#")[0];
  if (!window.CompressionStream || !window.COMPRIMIR) return base;
  const v = JSON.parse(foto()); v.contenido = { ...v.contenido, imagenes: [] };
  return base + "#d=" + await COMPRIMIR({ formato: "consejo-de-diseno/enlace@1", estado: v });
};
$("#btn-enlace-diseno").addEventListener("click", () => L.enlaceCompleto().then(u => L.copiar(u, "Enlace copiado: incluye tus ajustes y tus textos")));
L.proyectoNuevo = proyectoNuevo;
$("#pr-importar-btn").addEventListener("click", () => $("#pr-importar").click());
$("#pr-importar").addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return;
  let j; try { j = JSON.parse(await f.text()); } catch { j = null; }
  if (j?.formato === TOKENS.FORMATO) { const errs = TOKENS.validar(j);
    if (errs.length) L.toast("La propuesta no es válida: " + errs[0]); else { aplicarPropuesta(j); L.toast(`Propuesta «${j.nombre}» aplicada. Puedes deshacerlo con Ctrl/⌘+Z`); }
    e.target.value = ""; return; }
  try { if (!j?.estado) throw 0; restaurar(JSON.stringify(sanearEstado(j.estado)), true); fuentesDeAjustes(); reiniciarHist(); abrirPaginaGuardada(j.pagina); L.toast("Proyecto importado"); } catch { L.toast("Ese archivo no es un proyecto del laboratorio"); }
  e.target.value = ""; });

/* =====================================================================
 * 13. Arranque
 * ===================================================================== */
function sincronizarTodo() { sincronizarContenido(); sincronizarAjustes(); if (!$("#tab-revisar").hidden) pintarRevision(); }
const q = new URLSearchParams(L.urlInicial);
aplicarPrefs();
// Sólo pestañas que existen y se ven en el modo actual (?tab=foo no deja el panel vacío)
const tabPedida = q.get("tab"), tabValida = tabPedida && tabs().some(t => t.id === "t-" + tabPedida);
abrirPestana(tabValida ? tabPedida : (L.urlInicial.length > 1 && prefs.visto ? "diseno" : "empezar"));
prefs.visto = true; guardar("prefs", prefs);
sincronizarTodo(); botonesHist();
if (prefs.puerta) ponerPuerta(prefs.puerta);
(async () => {
  // tu-pagina.js se carga después de este archivo: espera a que esté para poder reabrir tu página
  if (document.readyState === "loading") await new Promise(r => document.addEventListener("DOMContentLoaded", r, { once: true }));
  // 1) Un enlace compartido (#d=…) manda: se abre ese diseño y lo tuyo queda en «Continuar»
  const hash = L.hashInicial || "";
  if (hash.startsWith("#d=")) {
    try {
      const d = await DESCOMPRIMIR(hash.slice(3)); if (d?.formato !== "consejo-de-diseno/enlace@1") throw 0;
      restaurar(JSON.stringify(sanearEstado(d.estado)), true); fuentesDeAjustes(); reiniciarHist(); abrirPestana("diseno");
      L.toast("Has abierto un diseño compartido. Lo tuyo sigue en «Continuar» de Empezar");
    } catch { L.toast("Ese enlace no se pudo abrir: puede que se haya copiado incompleto"); }
    return;
  }
  // 2) Recargar sin perder nada: si la dirección es la de tu último trabajo (o no trae nada), lo recupero solo
  if (!auto?.estado || ["demo", "plantilla", "id"].some(k => q.get(k))) return;
  let v; try { v = JSON.parse(auto.estado); } catch { return; }
  if (!["estilo", "tipografia", "color", "layout", "movimiento", "transicion", "sitio"].every(k => !q.get(k) || q.get(k) === v[k])) return;
  const previo = foto(); if (auto.estado === previo && !auto.pagina) return;
  restaurar(auto.estado); fuentesDeAjustes(); reiniciarHist();
  const pg = auto.pagina;
  if (pg?.tipo === "servido") abrirPaginaGuardada(pg);
  else if (pg?.tipo === "url" && pg.url) traerPagina(pg.url).then(r => { if (r?.html) L.tuPagina?.cargar(L.tuPagina.desdeHTML(r.html, r.css || "", r.final || pg.url, pg.nombre, pg.dominio)); });
  L.toast("Recuperado donde lo dejaste", { texto: "Deshacer", fn: () => { restaurar(previo, true); reiniciarHist(); L.tuPagina?.cerrar(); L.toast("Vuelves al diseño inicial. Lo anterior sigue en «Continuar» de Empezar"); } });
})();
if (DEMOS[q.get("demo")]) { abrirPestana("empezar"); expres(new URL(`demos/${q.get("demo")}.html`, location.href).href, q.get("demo")); }
if (q.get("plantilla") && PLANTILLAS[q.get("plantilla")]) { usarPlantilla(q.get("plantilla"), { forzar: true }); refrescar(true); sincronizarContenido(); }
})();
