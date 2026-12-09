/* Torneo de la semana: ocho voces del consejo en un cuadro que fija la propia semana (igual para todo el mundo).
   #s=<AAAA-Www>&v=<id>.<elecciones>_…  → cada cuadro terminado viaja en el enlace; juntar enlaces une por id.
   Las propuestas vienen de ejemplos/; aun así todo se escapa y se comprueba antes de pintarlo. */
"use strict";
(function () {
const C = window.COMUNIDAD, M = window.METRICAS;
const $ = s => document.querySelector(s);
const HEX = /^#[0-9a-f]{6}$/i;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const familia = f => String(f || "").replace(/[^\p{L}\p{N} -]/gu, "").trim().slice(0, 40);
const RONDAS = ["Cuartos de final", "Semifinales", "Final"];
const EJECUCION = "2026-12-consejo";
const estado = { semana: C.semanaISO(), cuadro: [], briefs: {}, elecciones: "", votos: new Map() };

function miId() {
  try { let id = localStorage.getItem("consejo.votante"); if (!C.ID_VOTANTE.test(id || "")) { id = C.nuevoId(); localStorage.setItem("consejo.votante", id); } return id; }
  catch { return miId.temporal || (miId.temporal = C.nuevoId()); }
}
const clave = () => "consejo.torneo." + estado.semana;
function guardarElecciones() { try { localStorage.setItem(clave(), estado.elecciones); } catch { /* sin almacenamiento: vale para esta visita */ } }
function leerElecciones() { try { const e = localStorage.getItem(clave()) || ""; return C.ELECCIONES.test(e) ? e : ""; } catch { return ""; } }
const valido = v => /^[01]{7}$/.test(v);
function escribirHash() {
  const q = new URLSearchParams({ s: estado.semana });
  if (estado.votos.size) q.set("v", C.escribirVotos(estado.votos));
  history.replaceState(null, "", "#" + q.toString());
}

const fuentes = new Set();
function cargarFuente(f) {
  if (!f || /^(system-ui|sans-serif|serif|monospace)$/i.test(f) || fuentes.has(f)) return;
  fuentes.add(f);
  const l = document.createElement("link"); l.rel = "stylesheet";
  l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@400;600;700;900&display=swap`;
  document.head.append(l);
}
function limpia(p) {
  if (!p || !HEX.test(p.fondo) || !HEX.test(p.texto) || !HEX.test(p.acento)) return null;
  return { ...p, superficie: HEX.test(p.superficie) ? p.superficie : p.fondo, display: familia(p.display) || "serif", body: familia(p.body) || "sans-serif",
    peso: Math.min(900, Math.max(100, +p.peso || 700)), radio_px: Math.min(64, Math.max(0, +p.radio_px || 0)) };
}
function carta(p, lado) {
  cargarFuente(p.display); cargarFuente(p.body);
  const sobre = M.contraste("#ffffff", p.acento) >= M.contraste("#111111", p.acento) ? "#ffffff" : "#111111";
  const brief = estado.briefs[p.brief];
  return `<li class="carta">
    <div class="muestra" data-lado="${lado}" style="--b-fondo:${p.fondo};--b-texto:${p.texto};--b-acento:${p.acento};--b-sobre:${sobre};--b-radio:${p.radio_px}px;--b-peso:${p.peso}">
      <span class="voz">${esc(p.voz)}</span>
      <h3>${esc(p.nombre)}</h3>
      <p>${esc(p.concepto)}</p>
      <span class="accion" aria-hidden="true">Acción principal</span>
    </div>
    <div class="pie-carta">
      <p class="brief"><b>Su brief:</b> ${esc(brief || p.brief)}</p>
      <div class="paleta" role="img" aria-label="Paleta: ${[p.fondo, p.superficie, p.texto, p.acento].join(", ")}">${[p.fondo, p.superficie, p.texto, p.acento].map(c => `<span style="background:${c}"></span>`).join("")}</div>
      <button class="prim" type="button" data-gana="${lado}">Gana ${esc(p.voz)}</button>
    </div></li>`;
}
function fuentesCSS(raiz) {
  raiz.querySelectorAll(".muestra").forEach(el => {
    const p = estado.cuadro[+el.closest("[data-i]")?.dataset.i] || estado.actual[+el.dataset.lado];
    if (!p) return;
    el.style.setProperty("--b-display", `"${p.display}", serif`);
    el.style.setProperty("--b-body", `"${p.body}", sans-serif`);
  });
}

function pintar() {
  const n = estado.cuadro.length, j = C.jugar(n, estado.elecciones);
  const lunes = C.lunesDe(estado.semana), num = +estado.semana.slice(-2);
  $("#semana-texto").textContent = `Semana ${num} de ${estado.semana.slice(0, 4)} (desde el lunes ${lunes.toLocaleDateString("es", { day: "numeric", month: "long", timeZone: "UTC" })}). Ocho voces del consejo, siete duelos: ¿cuál tiene más carácter para su brief?`;
  $("#anterior").href = "#s=" + C.semanaVecina(estado.semana, -1);
  $("#siguiente").href = "#s=" + C.semanaVecina(estado.semana, 1);
  $("#postal").hidden = !j.completo;
  if (j.pendiente) {
    const r = j.rondas.findIndex(ds => ds.includes(j.pendiente)), k = j.rondas[r].indexOf(j.pendiente);
    $("#ronda").textContent = `${RONDAS[r]} · duelo ${k + 1} de ${j.rondas[r].length}`;
    estado.actual = j.pendiente.par.map(i => estado.cuadro[i]);
    $("#pareja").innerHTML = estado.actual.map((p, lado) => carta(p, lado)).join("");
    fuentesCSS($("#pareja"));
    $("#final").innerHTML = "";
  } else {
    const p = estado.cuadro[j.campeona];
    $("#ronda").textContent = "Campeona de la semana";
    $("#pareja").innerHTML = "";
    $("#final").innerHTML = `<div class="campeona"><p class="ronda">Tu campeona</p><h3>${esc(p.voz)} · «${esc(p.nombre)}»</h3>
      <p>${esc(p.concepto)}</p><p>Tu cuadro ya está en el enlace: cópialo y pásalo para ver qué elige tu gente. La semana que viene, ocho voces nuevas.</p>
      <p><a href="batalla.html#e=${EJECUCION}&amp;b=${esc(p.brief)}">Ver a «${esc(p.nombre)}» frente a las otras voces de su brief</a></p></div>`;
  }
  // El cuadro: cuatro columnas (cuartos, semis, final, campeona)
  const nombre = i => i == null ? `<span class="espera">por decidir</span>` : `<span>${esc(estado.cuadro[i].voz)}</span>`;
  const col = (titulo, duelos) => `<div><p class="ronda">${titulo}</p><ol>${duelos.map(d => `<li>${d.par.map(i =>
    `<span class="${d.ganadora == null ? "" : d.ganadora === i ? "gana" : "cae"}">${i == null ? "por decidir" : esc(estado.cuadro[i].voz)}</span>`).join("")}</li>`).join("")}</ol></div>`;
  const rondas = [0, 1, 2].map(r => j.rondas[r] || Array.from({ length: n >> (r + 1) }, () => ({ par: [null, null], ganadora: null })));
  // Una ronda a medias: lo que aún no se sabe se enseña como «por decidir»
  for (let r = 1; r < 3; r++) rondas[r] = rondas[r].map((d, k) => ({ ...d, par: [rondas[r - 1][2 * k]?.ganadora ?? null, rondas[r - 1][2 * k + 1]?.ganadora ?? null] }));
  $("#cuadro").innerHTML = rondas.map((ds, r) => col(RONDAS[r], ds)).join("") + `<div><p class="ronda">Campeona</p><ol><li>${nombre(j.campeona)}</li></ol></div>`;
  pintarClasificacion();
}

function pintarClasificacion() {
  const total = estado.votos.size;
  if (!total) { $("#clasificacion").innerHTML = `<p>Aún no hay cuadros en este enlace: termina el tuyo y será el primero.</p>`; return; }
  const filas = C.clasificacion(estado.cuadro, estado.votos);
  $("#clasificacion").innerHTML = `<table><caption class="oculto">Clasificación de voces</caption>
    <thead><tr><th scope="col">Voz</th><th scope="col">Títulos</th><th scope="col">Duelos ganados</th></tr></thead>
    <tbody>${filas.map(f => `<tr><td>${esc(f.voz)}${f.titulos && f === filas[0] ? " · la favorita" : ""}</td><td>${f.titulos}</td><td>${f.duelos}</td></tr>`).join("")}</tbody></table>
    <p>${total} cuadro${total === 1 ? "" : "s"} en este enlace.</p>`;
}

$("#pareja").addEventListener("click", e => {
  const b = e.target.closest("[data-gana]"); if (!b) return;
  estado.elecciones += b.dataset.gana;
  guardarElecciones();
  if (C.jugar(estado.cuadro.length, estado.elecciones).completo) { estado.votos.set(miId(), estado.elecciones); escribirHash(); }
  pintar();
  $("#duelo").focus();
  $("#estado").textContent = C.jugar(estado.cuadro.length, estado.elecciones).completo ? "Cuadro terminado y añadido al enlace." : "";
});
$("#reiniciar").addEventListener("click", () => {
  estado.elecciones = ""; guardarElecciones();
  estado.votos.delete(miId()); escribirHash(); pintar();
  $("#estado").textContent = "Cuadro vacío: vuelve a elegir duelo a duelo.";
});
$("#compartir").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(location.href); $("#estado").textContent = "Enlace copiado."; }
  catch { $("#estado").textContent = "Copia la dirección de la barra del navegador para compartirla."; }
});
$("#postal").addEventListener("click", async () => {
  const j = C.jugar(estado.cuadro.length, estado.elecciones), p = estado.cuadro[j.campeona];
  const nombre = await window.POSTAL.descargar({ titulo: `Mi campeona · ${estado.semana}`, propuestas: [{ ...p, voz: `Torneo ${estado.semana} · campeona: ${p.voz}` }],
    sello: M.resumen([p]).sello.total, pie: "Torneo de la semana · Consejo de Diseño" });
  $("#estado").textContent = `Postal descargada: ${nombre}.`;
});
$("#juntar").addEventListener("submit", e => {
  e.preventDefault();
  const texto = $("#otro-enlace").value.trim(), i = texto.indexOf("#");
  if (i < 0) return void ($("#estado").textContent = "Pega el enlace completo (con todo lo que va detrás de #).");
  const otro = new URLSearchParams(texto.slice(i + 1));
  if ((otro.get("s") || "") !== estado.semana) return void ($("#estado").textContent = "Ese enlace es de otra semana: solo se juntan cuadros del mismo torneo.");
  const antes = estado.votos.size;
  estado.votos = C.juntarVotos(estado.votos, C.leerVotos(otro.get("v"), valido));
  escribirHash(); pintarClasificacion(); $("#otro-enlace").value = "";
  const nuevos = estado.votos.size - antes;
  $("#estado").textContent = nuevos ? `${nuevos} cuadro${nuevos === 1 ? "" : "s"} nuevo${nuevos === 1 ? "" : "s"} juntado${nuevos === 1 ? "" : "s"}.` : "Esos cuadros ya estaban aquí.";
});

let propuestas = null;
async function cargar() {
  const q = new URLSearchParams(location.hash.slice(1));
  estado.semana = C.SEMANA.test(q.get("s") || "") ? q.get("s") : C.semanaISO();
  try {
    if (!propuestas) {
      const r = await fetch(`../ejemplos/${EJECUCION}/propuestas.json`);
      if (!r.ok) throw new Error(`no encuentro ejemplos/${EJECUCION}`);
      propuestas = (await r.json()).map(limpia).filter(Boolean);
      // Los textos de los briefs son un extra: sin ellos se enseña su id
      const b = await fetch("../evals/briefs.json").then(x => x.ok ? x.json() : null).catch(() => null);
      for (const x of b?.briefs || []) estado.briefs[x.id] = x.brief;
    }
    estado.cuadro = C.cuadroDeLaSemana(propuestas, estado.semana);
    estado.votos = C.leerVotos(q.get("v"), valido);
    const mio = estado.votos.get(miId());
    estado.elecciones = mio || leerElecciones();
    if (C.jugar(estado.cuadro.length, estado.elecciones).completo && !mio) { estado.votos.set(miId(), estado.elecciones); }
    escribirHash();
    pintar();
  } catch (err) {
    $("#estado").textContent = `No he podido abrir el torneo (${err.message}).`;
  }
}
addEventListener("hashchange", cargar);
cargar();
})();
