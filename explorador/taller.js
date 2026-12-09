/* Taller «tu ficha en 10 minutos»: formulario → ficha del atlas, revisada con las reglas de validar.py
   (COMUNIDAD.validarFicha) y lista para enviarla como issue, copiarla o descargarla. Sin servidor. */
"use strict";
(function () {
const C = window.COMUNIDAD, D = window.DATOS || { categorias: [], agentes: [] };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const REPO = "https://github.com/juanpaGS/consejo-de-diseno";
const ARCHIVOS = { estilo: "estilos", movimiento: "movimiento", transicion: "transiciones", interaccion: "interacciones", efecto: "efectos",
  tipografia: "tipografia", color: "color", layout: "layout", concepto: "glosario", producto: "tipos-de-producto" };
const CAMPOS = ["categoria", "nombre", "nombre_en", "id", "resumen", "fortalezas", "brilla_en", "como_potenciarlo", "parametros", "etiquetas"];
const ids = new Set(D.categorias.flatMap(c => (c.entradas || []).map(e => e.id)));
// Solo las voces artísticas (las de soporte no defienden estilos)
const SOPORTE = new Set(["director-creativo", "estratega-de-concepto", "ingeniero-de-movimiento"]);
const voces = (D.agentes || []).filter(a => !SOPORTE.has(a.id));
const agentes = new Set((D.agentes || []).map(a => a.id));
$("#voces").insertAdjacentHTML("beforeend", `<p class="ayuda" style="flex-basis:100%">Voces del consejo que la defenderían (opcional)</p>` +
  voces.map(a => `<label><input type="checkbox" name="voz" value="${esc(a.id)}"> ${esc(a.id)}</label>`).join(""));

let idTocado = false;
/** «clave: valor» por línea → objeto (números como números). */
function parametros(texto) {
  const out = {};
  for (const l of String(texto || "").split("\n")) {
    const m = /^\s*([\p{L}\w .-]{1,40}?)\s*:\s*(.+?)\s*$/u.exec(l); if (!m) continue;
    const k = m[1].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    if (k) out[k] = /^-?\d+(\.\d+)?$/.test(m[2]) ? +m[2] : m[2];
  }
  return out;
}
function datos() {
  const v = k => $("#" + k).value;
  return { categoria: v("categoria"), nombre: v("nombre"), nombre_en: v("nombre_en"), id: v("id").trim(), resumen: v("resumen"),
    fortalezas: v("fortalezas"), brilla_en: v("brilla_en"), como_potenciarlo: v("como_potenciarlo"), parametros: parametros(v("parametros")),
    etiquetas: v("etiquetas"), agentes_afines: [...document.querySelectorAll('input[name="voz"]:checked')].map(x => x.value) };
}
const tiempo = () => {
  const d = datos(), hechos = [d.nombre && d.nombre_en, d.resumen, C.lista(d.fortalezas).length && C.lista(d.brilla_en).length, true, C.lista(d.etiquetas).length].filter(Boolean).length;
  return hechos;
};
function guardar() { try { const b = {}; for (const k of CAMPOS) b[k] = $("#" + k).value; b.voces = datos().agentes_afines; b.idTocado = idTocado; localStorage.setItem("consejo.taller", JSON.stringify(b)); } catch { /* sin almacenamiento */ } }
function recuperar() {
  try { const b = JSON.parse(localStorage.getItem("consejo.taller") || "null"); if (!b) return;
    for (const k of CAMPOS) if (typeof b[k] === "string") $("#" + k).value = b[k];
    for (const x of document.querySelectorAll('input[name="voz"]')) x.checked = (b.voces || []).includes(x.value);
    idTocado = !!b.idTocado; } catch { /* borrador ilegible: se empieza de cero */ }
}

function pintar() {
  if (!idTocado) $("#id").value = C.idDesdeNombre($("#nombre").value, $("#categoria").value);
  const e = C.armarFicha(datos()), r = C.validarFicha(e, { ids, agentes });
  const cat = $("#categoria").selectedOptions[0].textContent;
  $("#vista").innerHTML = `<span class="cat">${esc(cat)}</span>
    <h2>${esc(e.nombre || "Tu ficha")}</h2><span class="en">${esc(e.nombre_en || "Its name in English")} · ${esc(e.id || "id")}</span>
    <p>${esc(e.resumen || "Qué es y qué sensación produce, en una o dos frases.")}</p>
    ${e.fortalezas.length ? `<div><b>Por qué atrae</b><ul>${e.fortalezas.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    ${e.brilla_en.length ? `<div><b>Brilla en</b><ul>${e.brilla_en.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}`;
  const items = [...r.errores.map(x => `<li class="error">${esc(x.texto)}</li>`), ...r.avisos.map(x => `<li>${esc(x.texto)}</li>`)];
  $("#revision").innerHTML = items.length ? items.join("") : `<li class="bien">Todo en orden: lista para enviar.</li>`;
  const n = tiempo();
  $("#reloj").textContent = r.valida ? "5 de 5 pasos · lista para enviar" : `${n} de 5 pasos · faltan unos ${Math.max(1, (5 - n) * 2)} minutos`;
  const json = JSON.stringify(e, null, 2);
  $("#json").textContent = json;
  $("#archivo").textContent = ARCHIVOS[e.categoria] || "estilos";
  const cuerpo = `Ficha nueva para \`conocimiento/${ARCHIVOS[e.categoria] || "estilos"}.json\`, hecha con el taller «tu ficha en 10 minutos».\n\n\`\`\`json\n${json}\n\`\`\``;
  const env = $("#enviar");
  env.href = `${REPO}/issues/new?` + new URLSearchParams({ title: `Nueva ficha: ${e.nombre} (${e.id})`, labels: "atlas", body: cuerpo });
  env.setAttribute("aria-disabled", !r.valida);
  env.textContent = r.valida ? "Enviar al atlas (issue)" : "Completa los pasos para enviarla";
  guardar();
}
$("#enviar").addEventListener("click", e => { if ($("#enviar").getAttribute("aria-disabled") === "true") { e.preventDefault(); $("#revision").querySelector(".error")?.scrollIntoView({ block: "nearest" }); } });
$("#id").addEventListener("input", () => { idTocado = !!$("#id").value.trim(); });
$("#form").addEventListener("input", pintar);
$("#form").addEventListener("change", pintar);
$("#copiar").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("#json").textContent); $("#reloj").textContent = "JSON copiado."; }
  catch { document.querySelector("details").open = true; $("#reloj").textContent = "Ábrelo en «El JSON de tu ficha» y cópialo a mano."; }
});
$("#descargar").addEventListener("click", () => {
  const a = document.createElement("a"), id = $("#id").value || "ficha";
  a.href = URL.createObjectURL(new Blob([$("#json").textContent], { type: "application/json" })); a.download = `${id}.json`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$("#limpiar").addEventListener("click", () => {
  $("#form").reset(); idTocado = false; try { localStorage.removeItem("consejo.taller"); } catch { /* nada */ } pintar(); $("#nombre").focus();
});
recuperar();
pintar();
})();
