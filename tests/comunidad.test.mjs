// Comunidad (laboratorio/comunidad.js): votos por enlace, torneo semanal, álbum y taller de fichas. node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const C = require("../laboratorio/comunidad.js");
const raiz = new URL("../", import.meta.url);
const json = ruta => JSON.parse(readFileSync(new URL(ruta, raiz), "utf8"));

test("semana ISO: casos frontera y vecinas", () => {
  assert.equal(C.semanaISO(new Date("2026-12-09T10:00:00Z")), "2026-W50");
  assert.equal(C.semanaISO(new Date("2021-01-03T10:00:00Z")), "2020-W53"); // domingo: aún semana 53 de 2020
  assert.equal(C.semanaISO(new Date("2024-12-30T10:00:00Z")), "2025-W01"); // lunes: ya semana 1 de 2025
  assert.equal(C.lunesDe("2026-W50").toISOString().slice(0, 10), "2026-12-07");
  assert.equal(C.semanaISO(new Date("2026-12-31T00:00:00Z")), "2026-W53"); // 2026 tiene 53 semanas
  assert.equal(C.semanaVecina("2026-W53", 1), "2027-W01");
  assert.equal(C.semanaVecina("2027-W01", -1), "2026-W53");
  assert.equal(C.lunesDe("no"), null);
});

test("votos: se leen saneados, se escriben y se juntan sin contar dos veces a nadie", () => {
  const a = C.leerVotos("ab12cd.0_ef34gh.2_XX.1_zz99zz.9_ab12cd.1", v => /^\d$/.test(v) && +v < 3);
  assert.deepEqual([...a], [["ab12cd", "0"], ["ef34gh", "2"]]); // mayúsculas, fuera de rango y repetidos fuera
  assert.equal(C.escribirVotos(a), "ab12cd.0_ef34gh.2");
  const b = C.leerVotos("ef34gh.1_qq11qq.1");
  const j = C.juntarVotos(a, b);
  assert.equal(j.size, 3);
  assert.equal(j.get("ef34gh"), "2", "en un choque vale el voto del enlace propio");
  assert.deepEqual(C.recuento(j, 3), [1, 1, 1]);
  assert.equal(C.juntarVotos(j, j).size, 3, "juntar un enlace consigo mismo no cambia nada");
  const muchos = Array.from({ length: 900 }, (_, i) => `v${String(i).padStart(4, "0")}.0`).join("_");
  assert.equal(C.leerVotos(muchos).size, C.MAX_VOTOS);
  assert.match(C.nuevoId(), C.ID_VOTANTE);
});

test("torneo: el mismo cuadro para todo el mundo, ocho voces distintas y reales", () => {
  const props = json("ejemplos/2026-12-consejo/propuestas.json");
  const a = C.cuadroDeLaSemana(props, "2026-W50"), b = C.cuadroDeLaSemana(props, "2026-W50"), c = C.cuadroDeLaSemana(props, "2026-W51");
  assert.equal(a.length, 8);
  assert.equal(new Set(a.map(p => p.voz)).size, 8);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map(p => p.voz), c.map(p => p.voz), "otra semana, otro cuadro");
  for (const p of a) assert.ok(props.includes(p));
});

test("torneo: jugar el cuadro duelo a duelo hasta la campeona", () => {
  let j = C.jugar(8, "");
  assert.deepEqual(j.pendiente.par, [0, 1]);
  assert.equal(j.campeona, null);
  j = C.jugar(8, "0101");
  assert.deepEqual(j.pendiente.par, [0, 3], "semifinal entre las ganadoras de los dos primeros duelos");
  j = C.jugar(8, "0101" + "1" + "0" + "1");
  assert.ok(j.completo);
  assert.equal(j.campeona, 4); // cuartos: 0, 3, 4, 7 → semis: 3 y 4 → final («1», la de la derecha): 4
  assert.equal(C.jugar(8, "2").pendiente.par.join(), "0,1", "elecciones no válidas: se empieza de cero");
  const cuadro = Array.from({ length: 8 }, (_, i) => ({ voz: "v" + i }));
  const votos = new Map([["aaaa", "0000000"], ["bbbb", "0000000"], ["cccc", "1111111"]]);
  const cl = C.clasificacion(cuadro, votos);
  assert.equal(cl[0].voz, "v0");
  assert.equal(cl[0].titulos, 2);
  assert.equal(cl[0].duelos, 6);
});

test("álbum: anota solo piezas válidas y nuevas, y mide el progreso", () => {
  const album = {};
  const nuevos = C.anotar(album, ["est-bauhaus", "col-tierra", "nada", "<script>", "est-bauhaus"], new Date("2026-12-09T10:00:00Z"));
  assert.deepEqual(nuevos, ["est-bauhaus", "col-tierra"]);
  assert.equal(album["est-bauhaus"], "2026-12-09");
  assert.deepEqual(C.anotar(album, ["est-bauhaus"]), []);
  const entradas = readdirSync(new URL("conocimiento/", raiz)).filter(f => f.endsWith(".json")).flatMap(f => json(`conocimiento/${f}`).entradas || []);
  const sop = C.piezasJugables(json("laboratorio/soportados.json"), entradas);
  assert.equal(sop.color.length, entradas.filter(e => e.categoria === "color").length, "el color: todas las paletas del atlas");
  const pr = C.progreso(album, sop);
  assert.equal(pr.categorias.estilo.tengo, sop.estilo.includes("est-bauhaus") ? 1 : 0);
  assert.equal(pr.total, Object.values(sop).reduce((s, l) => s + l.length, 0));
  for (const ids of Object.values(sop)) for (const id of ids) assert.match(id, C.ID_PIEZA, `${id} se puede pegar en el álbum`);
});

test("taller: la ficha que sale es válida para el atlas y sigue sus reglas", () => {
  const ids = new Set();
  for (const f of readdirSync(new URL("conocimiento/", raiz)).filter(f => f.endsWith(".json")))
    for (const e of json(`conocimiento/${f}`).entradas || []) ids.add(e.id);
  const agentes = new Set(readdirSync(new URL("agents/", raiz)).filter(f => f.endsWith(".md")).map(f => f.slice(0, -3)));
  assert.equal(C.idDesdeNombre("Corte cinematográfico ñandú", "movimiento"), "mov-corte-cinematografico-nandu");
  const e = C.armarFicha({ categoria: "movimiento", nombre: "Corte cinematográfico ñandú", nombre_en: "Cinematic cut",
    resumen: "Un corte seco entre escenas que da ritmo.", fortalezas: "- Ritmo de cine\n- Foco en el contenido", brilla_en: "portfolios, lanzamientos",
    etiquetas: "Cine, corte, cinematic", parametros: { duracion_ms: 600 }, agentes_afines: ["director-cinematico"] });
  assert.deepEqual(e.fortalezas, ["Ritmo de cine", "Foco en el contenido"]);
  assert.deepEqual(e.brilla_en, ["portfolios", "lanzamientos"]);
  assert.deepEqual(e.etiquetas, ["cine", "corte", "cinematic"]);
  const r = C.validarFicha(e, { ids, agentes });
  assert.ok(r.valida, JSON.stringify(r.errores));
  assert.deepEqual(r.avisos, []);
  // Lo que el validador del repositorio rechaza, el taller también
  const mal = C.validarFicha({ ...e, id: [...ids][0], resumen: "", fortalezas: ["Sin contras"], agentes_afines: ["nadie"] }, { ids, agentes });
  assert.ok(!mal.valida);
  assert.deepEqual(mal.errores.map(x => x.campo).sort(), ["agentes_afines", "id", "resumen"]);
  assert.match(mal.avisos.find(x => x.campo === "fortalezas").texto, /positivo/);
});
