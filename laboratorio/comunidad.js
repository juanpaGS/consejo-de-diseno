/* Comunidad del Consejo de Diseño: votos por enlace, torneo semanal, álbum del atlas y taller de fichas.
   Todo sin servidor: lo compartido viaja en el #hash y lo propio se queda en este navegador.
   Lógica pura (se prueba en Node con node --test) más dos ayudas de almacenamiento para el navegador.
   UMD: en el navegador queda como window.COMUNIDAD; en Node, require/import. */
(function (raiz, fabrica) {
  const C = fabrica();
  if (typeof module === "object" && module.exports) module.exports = C; else raiz.COMUNIDAD = C;
})(typeof self !== "undefined" ? self : this, function () {
"use strict";

/* ---------- Azar con semilla: el mismo cuadro para todo el mundo en la misma semana ---------- */
/** FNV-1a de 32 bits: texto → entero. */
function semilla(texto) {
  let h = 0x811c9dc5;
  for (const c of String(texto)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
/** mulberry32: un generador pequeño y reproducible, igual en todos los navegadores. */
function azar(s) {
  let a = s >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function barajar(lista, r) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- Semana ISO ---------- */
const SEMANA = /^(\d{4})-W(\d{2})$/;
/** «2026-W50» para una fecha (semana ISO 8601, en UTC para que no dependa de la zona horaria). */
function semanaISO(fecha = new Date()) {
  const d = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));
  const dia = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dia);
  const inicio = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const n = Math.ceil(((d - inicio) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(n).padStart(2, "0")}`;
}
/** El lunes (UTC) de una semana ISO. */
function lunesDe(semana) {
  const m = SEMANA.exec(semana); if (!m) return null;
  const a = +m[1], n = +m[2], cuatro = new Date(Date.UTC(a, 0, 4)), dia = cuatro.getUTCDay() || 7;
  return new Date(Date.UTC(a, 0, 4 - dia + 1 + (n - 1) * 7));
}
function semanaVecina(semana, paso) {
  const l = lunesDe(semana); if (!l) return null;
  return semanaISO(new Date(l.getTime() + paso * 7 * 86400000));
}

/* ---------- Votos por enlace: id de quien vota + su elección, sin servidor ----------
   «ab12cd.2_ef34gh.0»: cada persona tiene un id aleatorio guardado en su navegador. Juntar dos enlaces
   es una unión por id, así que mezclar ramas de un mismo enlace nunca cuenta dos veces el mismo voto. */
const ID_VOTANTE = /^[a-z0-9]{4,8}$/;
const MAX_VOTOS = 500;
function leerVotos(texto, valido = () => true) {
  const votos = new Map();
  for (const trozo of String(texto || "").split("_").slice(0, MAX_VOTOS)) {
    const [id, valor] = trozo.split(".");
    if (ID_VOTANTE.test(id || "") && valor != null && valido(valor) && !votos.has(id)) votos.set(id, valor);
  }
  return votos;
}
function escribirVotos(votos) {
  return [...votos].slice(0, MAX_VOTOS).map(([id, v]) => `${id}.${v}`).join("_");
}
/** Une dos conjuntos de votos; si alguien aparece en los dos, vale su voto de «a» (el de este enlace). */
function juntarVotos(a, b) {
  const out = new Map(a);
  for (const [id, v] of b) if (!out.has(id) && out.size < MAX_VOTOS) out.set(id, v);
  return out;
}
/** Recuento de votos de opción única (índices 0…n-1). */
function recuento(votos, n) {
  const r = Array(n).fill(0);
  for (const v of votos.values()) { const i = +v; if (Number.isInteger(i) && i >= 0 && i < n) r[i]++; }
  return r;
}
function nuevoId(r = Math.random) {
  let s = ""; for (let i = 0; i < 6; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(r() * 36)];
  return s;
}

/* ---------- Torneo semanal de voces ---------- */
/** Ocho voces distintas, cada una con una de sus propuestas reales, en un orden que fija la semana. */
function cuadroDeLaSemana(propuestas, semana, plazas = 8) {
  const r = azar(semilla("torneo:" + semana));
  const porVoz = {};
  for (const p of propuestas) if (p && p.voz) (porVoz[p.voz] = porVoz[p.voz] || []).push(p);
  const voces = barajar(Object.keys(porVoz).sort(), r).slice(0, plazas);
  return voces.map(v => porVoz[v][Math.floor(r() * porVoz[v].length)]);
}
const ELECCIONES = /^[01]{0,7}$/;
/** Juega el cuadro de 8 con las elecciones hechas («0» gana la de la izquierda, «1» la de la derecha).
 *  Devuelve las rondas con sus duelos (índices en el cuadro), el siguiente duelo pendiente y la campeona. */
function jugar(n, elecciones = "") {
  const e = ELECCIONES.test(elecciones) ? elecciones : "";
  let vivos = Array.from({ length: n }, (_, i) => i), k = 0;
  const rondas = [];
  while (vivos.length > 1) {
    const duelos = [], siguientes = [];
    for (let i = 0; i < vivos.length; i += 2) {
      const par = [vivos[i], vivos[i + 1]], c = e[k++];
      const ganadora = c == null ? null : par[+c];
      duelos.push({ par, ganadora });
      siguientes.push(ganadora);
    }
    rondas.push(duelos);
    if (siguientes.some(x => x == null)) break;
    vivos = siguientes;
  }
  const pendiente = rondas.flat().find(d => d.ganadora == null && d.par.every(x => x != null)) || null;
  const final = rondas.length === Math.log2(n) ? rondas[rondas.length - 1][0] : null;
  return { rondas, pendiente, campeona: final ? final.ganadora : null, completo: !!(final && final.ganadora != null) };
}
/** Clasificación de voces a partir de muchos cuadros (los votos del enlace): títulos y duelos ganados. */
function clasificacion(cuadro, votos) {
  const filas = cuadro.map((p, i) => ({ i, voz: p.voz, titulos: 0, duelos: 0 }));
  for (const e of votos.values()) {
    const j = jugar(cuadro.length, e);
    for (const d of j.rondas.flat()) if (d.ganadora != null) filas[d.ganadora].duelos++;
    if (j.campeona != null) filas[j.campeona].titulos++;
  }
  return filas.sort((a, b) => b.titulos - a.titulos || b.duelos - a.duelos || a.i - b.i);
}

/* ---------- Álbum del atlas: las piezas que ya probaste en el laboratorio ---------- */
const ID_PIEZA = /^(est|mov|tra|int|efe|tip|col|lay|sit)-[a-z0-9-]{1,60}$/;
/** Añade ids nuevos al álbum ({id: "AAAA-MM-DD"}). Devuelve los que eran nuevos. */
function anotar(album, ids, fecha = new Date()) {
  const dia = fecha.toISOString().slice(0, 10), nuevos = [];
  for (const id of ids) if (ID_PIEZA.test(id || "") && !album[id]) { album[id] = dia; nuevos.push(id); }
  return nuevos;
}
/** Piezas jugables por categoría: soportados.json usa una lista de ids o, para el color, «todas las entradas». */
function piezasJugables(soportados, entradas) {
  const out = {};
  for (const [cat, v] of Object.entries(soportados || {}))
    out[cat] = Array.isArray(v) ? v.slice() : (entradas || []).filter(e => e.categoria === cat).map(e => e.id);
  return out;
}
/** Progreso por categoría frente a las piezas que el laboratorio sabe pintar. */
function progreso(album, soportados) {
  const out = {}; let tengo = 0, total = 0;
  for (const [cat, ids] of Object.entries(soportados || {})) {
    if (!Array.isArray(ids)) continue;
    const t = ids.filter(id => album[id]).length;
    out[cat] = { tengo: t, total: ids.length }; tengo += t; total += ids.length;
  }
  return { categorias: out, tengo, total, fraccion: total ? tengo / total : 0 };
}
/** Lee y escribe el álbum en este navegador (mismo origen para el laboratorio y el atlas). */
const CLAVE_ALBUM = "consejo.album";
function leerAlbum() {
  try { const a = JSON.parse(localStorage.getItem(CLAVE_ALBUM) || "{}"); return a && typeof a === "object" && !Array.isArray(a) ? a : {}; } catch { return {}; }
}
function anotarEnAlbum(ids) {
  try { const a = leerAlbum(), nuevos = anotar(a, ids); if (nuevos.length) localStorage.setItem(CLAVE_ALBUM, JSON.stringify(a)); return nuevos; } catch { return []; }
}

/* ---------- Taller «tu ficha en 10 minutos»: las mismas reglas que herramientas/validar.py ---------- */
const OBLIGATORIOS = ["id", "nombre", "nombre_en", "categoria", "resumen", "fortalezas", "brilla_en", "etiquetas"];
const PREFIJOS = { estilo: "est-", movimiento: "mov-", transicion: "tra-", interaccion: "int-", efecto: "efe-", tipografia: "tip-",
  color: "col-", layout: "lay-", concepto: "glo-", fuente: "fue-", producto: "pro-", sitio: "sit-" };
const NEGATIVAS = /\b(debilidad|debilidades|desventaja|desventajas|contras?|punto d[eé]bil|evitar)\b/i;
/** Lo que se diría en positivo en lugar de cada palabra que el atlas no usa. */
const EN_POSITIVO = { debilidad: "cómo llevarlo a su mejor versión", debilidades: "cómo llevarlo a su mejor versión",
  desventaja: "dónde brilla más", desventajas: "dónde brilla más", contra: "condición de oficio", contras: "condiciones de oficio",
  "punto débil": "lo que conviene cuidar", "punto debil": "lo que conviene cuidar", evitar: "preferir" };
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** «Corte cinematográfico» + movimiento → «mov-corte-cinematografico». */
function idDesdeNombre(nombre, categoria) {
  const base = String(nombre || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ñ/g, "n")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return base ? (PREFIJOS[categoria] || "") + base : "";
}
/** Lista desde texto: una por línea (o separadas por comas si es una sola línea). */
function lista(texto) {
  const t = String(texto || "").trim(); if (!t) return [];
  const partes = t.includes("\n") ? t.split("\n") : t.split(",");
  return partes.map(x => x.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
}
/** Valida una ficha como lo hace validar.py. errores: impiden publicarla; avisos: conviene mirarlos. */
function validarFicha(e, contexto = {}) {
  const errores = [], avisos = [], ids = contexto.ids || new Set(), agentes = contexto.agentes || null;
  for (const c of OBLIGATORIOS) {
    const v = e[c];
    if (!v || (Array.isArray(v) && !v.length)) errores.push({ campo: c, texto: `falta «${c}»` });
  }
  const id = e.id || "";
  if (id && !KEBAB.test(id)) errores.push({ campo: "id", texto: "el id va en minúsculas y con guiones (kebab-case)" });
  if (id && ids.has(id)) errores.push({ campo: "id", texto: `ya hay una ficha con el id «${id}»: dale un nombre más preciso` });
  if (e.categoria && !PREFIJOS[e.categoria]) errores.push({ campo: "categoria", texto: `categoría desconocida «${e.categoria}»` });
  if (id && PREFIJOS[e.categoria] && !id.startsWith(PREFIJOS[e.categoria])) avisos.push({ campo: "id", texto: `el id de un ${e.categoria} empieza por «${PREFIJOS[e.categoria]}»` });
  if (agentes) for (const a of e.agentes_afines || []) if (!agentes.has(a)) errores.push({ campo: "agentes_afines", texto: `voz desconocida «${a}»` });
  for (const c of ["fortalezas", "resumen", "brilla_en"]) {
    const m = NEGATIVAS.exec(JSON.stringify(e[c] || ""));
    if (m) avisos.push({ campo: c, texto: `el atlas habla en positivo: en vez de «${m[1]}», prueba con «${EN_POSITIVO[m[1].toLowerCase()] || "dónde brilla"}»` });
  }
  if (e.etiquetas && e.etiquetas.some(t => t !== t.toLowerCase())) avisos.push({ campo: "etiquetas", texto: "las etiquetas van en minúsculas" });
  return { errores, avisos, valida: !errores.length };
}
/** Arma la ficha con el orden de campos del atlas (sin campos vacíos). */
function armarFicha(d) {
  const e = { id: d.id || idDesdeNombre(d.nombre, d.categoria), nombre: (d.nombre || "").trim(), nombre_en: (d.nombre_en || "").trim(),
    categoria: d.categoria || "", resumen: (d.resumen || "").trim(), fortalezas: lista(d.fortalezas), brilla_en: lista(d.brilla_en),
    como_potenciarlo: lista(d.como_potenciarlo), parametros: d.parametros && Object.keys(d.parametros).length ? d.parametros : undefined,
    etiquetas: lista(d.etiquetas).map(t => t.toLowerCase()), agentes_afines: d.agentes_afines && d.agentes_afines.length ? d.agentes_afines : undefined };
  if (!e.como_potenciarlo.length) delete e.como_potenciarlo;
  for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k];
  return e;
}

return { semilla, azar, barajar, semanaISO, lunesDe, semanaVecina, SEMANA,
  ID_VOTANTE, MAX_VOTOS, leerVotos, escribirVotos, juntarVotos, recuento, nuevoId,
  cuadroDeLaSemana, ELECCIONES, jugar, clasificacion,
  ID_PIEZA, anotar, piezasJugables, progreso, leerAlbum, anotarEnAlbum, CLAVE_ALBUM,
  OBLIGATORIOS, PREFIJOS, NEGATIVAS, EN_POSITIVO, idDesdeNombre, lista, validarFicha, armarFicha };
});
