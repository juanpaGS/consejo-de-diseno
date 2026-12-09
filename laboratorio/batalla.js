/* Batalla de voces: tres propuestas lado a lado con sus métricas, compartible por #hash.
   #d=<json comprimido en deflate-raw y base64url>  → batalla compartida desde el laboratorio
   #e=<ejecución>&b=<brief>                          → una ejecución guardada en ejemplos/
   &v=<id>.<índice>_<id>.<índice>…                   → votos: cada persona vota una vez y pasa el enlace
   Lo que llega en el enlace es contenido ajeno: todo se sanea antes de pintarlo. */
"use strict";
(function () {
const M = window.METRICAS, C = window.COMUNIDAD;
const $ = s => document.querySelector(s);
const HEX = /^#[0-9a-f]{6}$/i;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const familia = f => String(f || "").replace(/[^\p{L}\p{N} -]/gu, "").trim().slice(0, 40);
const num = (x, min, max, d) => { const n = +x; return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const easing = e => /^(cubic-bezier\(\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\)|steps\(\s*\d+\s*(,\s*(start|end|jump-[a-z]+))?\s*\)|ease|ease-in|ease-out|ease-in-out|linear)$/i.test(String(e || "").trim()) ? String(e).trim() : "ease";
const sombra = s => /^[\w\s.,#()%-]{0,120}$/.test(String(s || "")) && !/url|expression|var|attr/i.test(s) ? String(s) : "none";
const GENERICAS = new Set(["system-ui", "sans-serif", "serif", "monospace", "arial", "helvetica", "georgia", "times new roman"]);
const ETIQUETAS = { fuente_generica: "tipografía por defecto", acento_violeta: "acento violeta", fondo_blanco: "fondo blanco puro",
  radio_tipico: "radio de 8–16 px", easing_por_defecto: "easing por defecto" };

/** Deja solo lo que la página sabe pintar, con tipos y rangos seguros. */
function limpiar(p) {
  if (!p || typeof p !== "object") return null;
  const color = k => HEX.test(p[k]) ? p[k].toLowerCase() : null;
  const c = { fondo: color("fondo"), texto: color("texto"), acento: color("acento") };
  if (!c.fondo || !c.texto || !c.acento) return null;
  const d = Array.isArray(p.duracion_ms) ? p.duracion_ms : [];
  return { ...c, superficie: color("superficie") || c.fondo, brief: String(p.brief || "").slice(0, 60),
    voz: String(p.voz || "").slice(0, 40), nombre: String(p.nombre || "Sin nombre").slice(0, 80), concepto: String(p.concepto || "").slice(0, 240),
    display: familia(p.display) || "serif", body: familia(p.body) || "sans-serif", peso: num(p.peso, 100, 900, 700),
    radio_px: num(p.radio_px, 0, 64, 0), sombra: sombra(p.sombra), easing: easing(p.easing),
    duracion_ms: [num(d[0], 0, 3000, 200), num(d[1], 0, 3000, 600)],
    conceptos: (Array.isArray(p.conceptos) ? p.conceptos : []).filter(i => typeof i === "string" && /^[a-z]{3}-[a-z0-9-]{1,60}$/.test(i)).slice(0, 8) };
}

/* ---------- Codificar y leer el enlace ---------- */
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const desdeB64url = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function flujo(bytes, Transformacion) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Transformacion("deflate-raw"))).arrayBuffer());
}
async function codificar(datos) {
  const crudo = new TextEncoder().encode(JSON.stringify(datos));
  return "d=" + b64url(await flujo(crudo, CompressionStream));
}
async function decodificar(d) {
  if (d.length > 20000) throw new Error("enlace demasiado largo");
  return JSON.parse(new TextDecoder().decode(await flujo(desdeB64url(d), DecompressionStream)));
}
window.BATALLA = { codificar, decodificar, limpiar };

/* ---------- Pintar ---------- */
const fuentesCargadas = new Set();
function cargarFuente(f) {
  if (!f || GENERICAS.has(f.toLowerCase()) || fuentesCargadas.has(f)) return;
  fuentesCargadas.add(f);
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@400;600;700;900&display=swap`;
  document.head.append(l);
}
const fmt = (x, d = 1) => x == null ? "—" : x.toLocaleString("es", { maximumFractionDigits: d, minimumFractionDigits: d });

const actual = { props: [], titulo: "", votos: new Map() };
function pintar(props, titulo) {
  const lista = $("#propuestas"), res = $("#resumen");
  if (titulo) $("#titulo").textContent = titulo;
  actual.props = props; actual.titulo = titulo || "";
  $("#votacion").hidden = $("#postal").hidden = !props.length;
  if (!props.length) {
    lista.innerHTML = "";
    res.innerHTML = "";
    $("#estado").innerHTML = `<div class="vacio">No hay ninguna batalla en este enlace. Créala desde el laboratorio (flujo <b>Exprés</b> → <i>Compartir batalla</i>) o abre una ejecución de ejemplo: <a href="#e=2026-12-consejo&b=b01-ceramica">consejo · cerámica</a>.</div>`;
    return;
  }
  $("#estado").textContent = "";
  const g = M.deGrupo(props);
  const sueltas = props.map(p => M.dePropuesta(p));
  const evitados = sueltas.reduce((s, m) => s + (M.BANDERAS.length - m.banderas.length), 0);
  const sello = M.resumen(props).sello, dims = g.divergencia_dims || {};
  res.innerHTML = `${sello.total != null ? `<span>Sello de calidad: <b>${sello.total}/100</b></span>` : ""}
    <span>Divergencia en conjunto: <b>${fmt(g.divergencia_multi, 2)}</b> (color ${fmt(dims.color, 2)} · tipografía ${fmt(dims.tipografia, 2)} · radio ${fmt(dims.radio, 2)} · movimiento ${fmt(dims.movimiento, 2)})</span>
    <span>Divergencia de color entre las tres: <b>${fmt(g.divergencia)}</b> ΔE OKLab</span>
    <span>Familias tipográficas distintas: <b>${new Set(props.map(p => p.display.toLowerCase())).size}/${props.length}</b></span>
    <span>Tópicos evitados: <b>${evitados}/${M.BANDERAS.length * props.length}</b></span>`;
  lista.innerHTML = props.map((p, i) => {
    const m = sueltas[i];
    cargarFuente(p.display); cargarFuente(p.body);
    const sobre = M.contraste("#ffffff", p.acento) >= M.contraste("#111111", p.acento) ? "#ffffff" : "#111111";
    return `<li class="carta" data-i="${i}">
      <div class="muestra" style="--b-fondo:${p.fondo};--b-texto:${p.texto};--b-acento:${p.acento};--b-superficie:${p.superficie};--b-sobre:${sobre};--b-radio:${p.radio_px}px;--b-peso:${p.peso};--b-dur:${p.duracion_ms[0]}ms">
        <span class="voz">${esc(p.voz)}</span>
        <h2>${esc(p.nombre)}</h2>
        <p>${esc(p.concepto)}</p>
        <div class="tarjeta">Así se ve una tarjeta con su radio, su sombra y su superficie.</div>
        <button class="boton" type="button" tabindex="-1" aria-hidden="true">Acción principal</button>
      </div>
      <div class="ficha">
        <h3>${esc(p.nombre)}</h3>
        <div class="paleta" aria-label="Paleta: ${[p.fondo, p.superficie, p.texto, p.acento].join(", ")}">${[p.fondo, p.superficie, p.texto, p.acento].map(c => `<span style="background:${c}" title="${c}"></span>`).join("")}</div>
        <dl>
          <dt>Texto sobre fondo</dt><dd>${fmt(m.contraste_texto, 2)}:1 ${m.aa_texto ? "· AA ✓" : ""}</dd>
          <dt>Acento sobre fondo</dt><dd>${fmt(m.contraste_acento, 2)}:1</dd>
          <dt>Tipografía</dt><dd>${esc(p.display)} / ${esc(p.body)} · ${p.peso}</dd>
          <dt>Forma</dt><dd>radio ${p.radio_px} px · ${p.sombra === "none" ? "sin sombra" : "con sombra"}</dd>
          <dt>Movimiento</dt><dd>${esc(p.easing)} · ${p.duracion_ms[0]}–${p.duracion_ms[1]} ms</dd>
          <dt>Tópicos evitados</dt><dd>${M.BANDERAS.length - m.banderas.length}/${M.BANDERAS.length}${m.banderas.length ? " · tiene " + m.banderas.map(b => ETIQUETAS[b]).join(", ") : ""}</dd>
        </dl>
        ${p.conceptos.length ? `<ul class="etiquetas" aria-label="Conceptos de la base">${p.conceptos.map(c => `<li><a href="../explorador/#${esc(c)}">${esc(c)}</a></li>`).join("")}</ul>` : ""}
      </div>
      <div class="voto"><button class="votar" type="button" data-votar="${i}" aria-pressed="false">Votar por esta</button>
        <span class="cuenta" data-cuenta="${i}" aria-live="polite"></span><span class="barra" aria-hidden="true"><i data-barra="${i}"></i></span></div></li>`;
  }).join("");
  // Lo que no se puede poner con seguridad en un atributo style va por la API de CSSOM
  props.forEach((p, i) => {
    const s = lista.querySelector(`[data-i="${i}"] .muestra`).style;
    s.setProperty("--b-display", `"${p.display}", serif`);
    s.setProperty("--b-body", `"${p.body}", sans-serif`);
    s.setProperty("--b-sombra", p.sombra);
    s.setProperty("--b-easing", p.easing);
  });
  pintarVotos();
}

/* ---------- Votos por enlace (sin servidor) ---------- */
function miId() {
  try { let id = localStorage.getItem("consejo.votante"); if (!C.ID_VOTANTE.test(id || "")) { id = C.nuevoId(); localStorage.setItem("consejo.votante", id); } return id; }
  catch { return miId.temporal || (miId.temporal = C.nuevoId()); }
}
const valido = v => /^\d$/.test(v) && +v < actual.props.length;
function pintarVotos() {
  const n = actual.props.length; if (!n) return;
  const r = C.recuento(actual.votos, n), total = r.reduce((a, b) => a + b, 0), mio = actual.votos.get(miId()), max = Math.max(...r);
  r.forEach((c, i) => {
    const b = document.querySelector(`[data-votar="${i}"]`); if (!b) return;
    const es = mio === String(i);
    b.setAttribute("aria-pressed", es); b.textContent = es ? "Tu voto ✓" : mio != null ? "Cambiar mi voto aquí" : "Votar por esta";
    document.querySelector(`[data-cuenta="${i}"]`).textContent = `${c} voto${c === 1 ? "" : "s"}${total && c === max && c > 0 && r.filter(x => x === max).length === 1 ? " · la favorita" : ""}`;
    document.querySelector(`[data-barra="${i}"]`).style.width = total ? `${Math.round(c / total * 100)}%` : "0";
  });
  $("#votos-total").textContent = total ? `${total} voto${total === 1 ? "" : "s"} en este enlace.` : "Aún no hay votos en este enlace: el primero es el tuyo.";
}
/** Escribe los votos en el #hash sin volver a pintar (replaceState no dispara hashchange). */
function guardarVotos() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (actual.votos.size) q.set("v", C.escribirVotos(actual.votos)); else q.delete("v");
  history.replaceState(null, "", "#" + q.toString());
}
$("#propuestas").addEventListener("click", e => {
  const b = e.target.closest("[data-votar]"); if (!b) return;
  actual.votos.set(miId(), b.dataset.votar);
  guardarVotos(); pintarVotos();
  $("#estado").textContent = "Voto guardado en el enlace. Cópialo y pásalo: cada persona suma el suyo.";
});
/** La batalla de un enlace, sin los votos: para saber si dos enlaces son la misma. */
const clave = q => ["d", "e", "b"].map(k => q.get(k) || "").join("|");
$("#juntar").addEventListener("submit", e => {
  e.preventDefault();
  const texto = $("#otro-enlace").value.trim(), i = texto.indexOf("#");
  if (i < 0) return void ($("#estado").textContent = "Pega el enlace completo que te han pasado (con todo lo que va detrás de #).");
  const otro = new URLSearchParams(texto.slice(i + 1)), aqui = new URLSearchParams(location.hash.slice(1));
  if (clave(otro) !== clave(aqui)) return void ($("#estado").textContent = "Ese enlace es de otra batalla: solo se juntan votos de la misma.");
  const antes = actual.votos.size;
  actual.votos = C.juntarVotos(actual.votos, C.leerVotos(otro.get("v"), valido));
  guardarVotos(); pintarVotos(); $("#otro-enlace").value = "";
  const nuevos = actual.votos.size - antes;
  $("#estado").textContent = nuevos ? `${nuevos} voto${nuevos === 1 ? "" : "s"} nuevo${nuevos === 1 ? "" : "s"} juntado${nuevos === 1 ? "" : "s"}.` : "Esos votos ya estaban aquí.";
});
$("#postal").addEventListener("click", async () => {
  const r = C.recuento(actual.votos, actual.props.length), max = Math.max(...r);
  const nombre = await window.POSTAL.descargar({ titulo: actual.titulo.replace(/^Batalla para «|»$/g, "") || "Batalla de voces", propuestas: actual.props,
    sello: M.resumen(actual.props).sello.total, votos: actual.votos.size ? r : null, ganadora: max > 0 && r.filter(x => x === max).length === 1 ? r.indexOf(max) : null });
  $("#estado").textContent = `Postal descargada: ${nombre}.`;
});

/* ---------- Ejecuciones guardadas ---------- */
const NOMBRE = /^[a-z0-9-]{1,60}$/;
const cache = {};
async function ejecucion(e) {
  if (!NOMBRE.test(e)) throw new Error("nombre de ejecución no válido");
  if (!cache[e]) {
    const r = await fetch(`../ejemplos/${e}/propuestas.json`);
    if (!r.ok) throw new Error(`no encuentro ejemplos/${e}`);
    cache[e] = (await r.json()).map(limpiar).filter(Boolean);
  }
  return cache[e];
}

async function leerHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  actual.votos = new Map(); // se leen cuando ya se sabe cuántas propuestas hay
  const leerVotosDe = () => { actual.votos = C.leerVotos(q.get("v"), valido); pintarVotos(); };
  $("#brief").hidden = $("#ejecucion").hidden = true;
  try {
    if (q.get("d")) {
      const datos = await decodificar(q.get("d"));
      pintar((datos.propuestas || []).slice(0, 6).map(limpiar).filter(Boolean), datos.titulo ? `Batalla para «${String(datos.titulo).slice(0, 80)}»` : "");
      return leerVotosDe();
    }
    if (q.get("e")) {
      const e = q.get("e"), props = await ejecucion(e);
      const briefs = [...new Set(props.map(p => p.brief))];
      const b = briefs.includes(q.get("b")) ? q.get("b") : briefs[0];
      const sel = $("#brief");
      sel.innerHTML = briefs.map(x => `<option value="${esc(x)}"${x === b ? " selected" : ""}>${esc(x)}</option>`).join("");
      sel.hidden = false;
      const otras = ["2026-12-consejo", "2026-12-plano"];
      const ej = $("#ejecucion");
      ej.innerHTML = [...new Set([e, ...otras])].map(x => `<option value="${esc(x)}"${x === e ? " selected" : ""}>${esc(x)}</option>`).join("");
      ej.hidden = false;
      pintar(props.filter(p => p.brief === b), `Ejecución ${e} · ${b}`);
      return leerVotosDe();
    }
    pintar([]);
  } catch (err) {
    pintar([]);
    $("#estado").insertAdjacentHTML("afterbegin", `<p>No he podido abrir este enlace (${esc(err.message)}).</p>`);
  }
}

$("#brief").addEventListener("change", e => { const q = new URLSearchParams(location.hash.slice(1)); q.set("b", e.target.value); q.delete("v"); location.hash = q; });
$("#ejecucion").addEventListener("change", e => { const q = new URLSearchParams(location.hash.slice(1)); q.set("e", e.target.value); q.delete("v"); location.hash = q; });
$("#compartir").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(location.href); $("#estado").textContent = "Enlace copiado."; }
  catch { $("#estado").textContent = "Copia la dirección de la barra del navegador para compartirla."; }
});
addEventListener("hashchange", leerHash);
leerHash();
})();
