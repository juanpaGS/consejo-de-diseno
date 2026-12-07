// La gemela JS de las métricas (laboratorio/metricas.js) da lo mismo que evals/metricas.py. node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const M = require("../laboratorio/metricas.js");
const raiz = new URL("../", import.meta.url);
const json = ruta => JSON.parse(readFileSync(new URL(ruta, raiz), "utf8"));

const ids = new Set();
for (const f of readdirSync(new URL("conocimiento/", raiz)).filter(f => f.endsWith(".json")))
  for (const e of json(`conocimiento/${f}`).entradas || []) ids.add(e.id);

function parecido(a, b, ruta = "") {
  if (typeof a === "number" && typeof b === "number") return assert.ok(Math.abs(a - b) <= 0.002, `${ruta}: ${a} ≠ ${b}`);
  if (a && typeof a === "object") {
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), ruta);
    for (const k of Object.keys(a)) parecido(a[k], b[k], `${ruta}.${k}`);
    return;
  }
  assert.equal(a, b, ruta);
}

test("JS y Python dan el mismo resumen en cada ejecución de ejemplos/", () => {
  const python = json("evals/resultados.json");
  assert.ok(python.length >= 2);
  for (const r of python) {
    const props = json(`ejemplos/${r.nombre}/propuestas.json`);
    parecido(M.resumen(props, ids), r.resumen, r.nombre);
  }
});

test("contraste WCAG y ΔE conocidos", () => {
  assert.equal(Math.round(M.contraste("#000000", "#ffffff") * 100) / 100, 21);
  assert.equal(M.deltaE("#123456", "#123456"), 0);
  assert.ok(M.deltaE("#000000", "#ffffff") > 99);
});

test("las banderas detectan la interfaz por defecto", () => {
  const tipica = { fondo: "#ffffff", texto: "#111111", acento: "#6d28d9", display: "Inter", radio_px: 12, easing: "ease-in-out" };
  assert.deepEqual(M.dePropuesta(tipica).banderas, M.BANDERAS);
  const propia = { fondo: "#f4efe6", texto: "#1c1a17", acento: "#b3401e", display: "Fraunces", radio_px: 2, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };
  assert.deepEqual(M.dePropuesta(propia).banderas, []);
});

test("tres propuestas iguales no divergen", () => {
  const p = { fondo: "#f4efe6", texto: "#1c1a17", acento: "#b3401e", display: "Fraunces" };
  const g = M.deGrupo([p, p, p]);
  assert.equal(g.divergencia, 0);
  assert.equal(g.diversidad_tipografica, Math.round(1000 / 3) / 1000);
});
