// Tests del generador único de tokens (laboratorio/tokens.js). Sin dependencias: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const T = require("../laboratorio/tokens.js");
const ejemplo = JSON.parse(readFileSync(new URL("../docs/ejemplos/propuesta-ejemplo.json", import.meta.url), "utf8"));

const ENTRADA = { fondo: "#ffffff", texto: "#9a9a9a", acento: "#ffd400", display: "'Fraunces', serif", body: "Inter, sans-serif", peso: "600", radio: "6px", sombra: "0 10px 30px rgb(0 0 0 / .10)", easing: "cubic-bezier(.77,0,.175,1)" };

test("contraste WCAG: blanco y negro dan 21:1, el mismo color 1:1", () => {
  assert.equal(Math.round(T.contraste("#000000", "#ffffff")), 21);
  assert.equal(T.contraste("#336699", "#336699"), 1);
});

test("los colores semánticos cumplen AA aunque la entrada no lo haga", () => {
  const t = T.construir(ENTRADA);
  for (const modo of ["color", "color-oscuro"]) {
    const c = t[modo];
    assert.ok(T.contraste(c.texto.$value, c.fondo.$value) >= 7, `${modo}: texto/fondo AAA`);
    assert.ok(T.contraste(c["texto-suave"].$value, c.fondo.$value) >= 4.5, `${modo}: texto-suave AA`);
    assert.ok(T.contraste(c["sobre-acento"].$value, c.acento.$value) >= 4.5, `${modo}: sobre-acento AA`);
    assert.ok(T.contraste(c["acento-texto"].$value, c.fondo.$value) >= 4.5, `${modo}: acento como texto AA`);
  }
});

test("el modo opuesto invierte la luminosidad (claro → oscuro y al revés)", () => {
  const claro = T.construir(ENTRADA);
  assert.ok("color-oscuro" in claro && !("color-claro" in claro));
  assert.ok(T.contraste(claro["color-oscuro"].fondo.$value, "#000000") < 3);
  const oscuro = T.construir({ ...ENTRADA, fondo: "#0b0b10", texto: "#f2f2f2" });
  assert.ok("color-claro" in oscuro);
  assert.ok(T.contraste(oscuro["color-claro"].fondo.$value, "#ffffff") < 1.5);
});

test("escala, espaciado, radio, sombra y movimiento salen en formato DTCG", () => {
  const t = T.construir({ ...ENTRADA, kTxt: 1.125, dens: 1.5 });
  assert.deepEqual(t.tamano.texto.$value, { value: 1.125, unit: "rem" });
  assert.deepEqual(t.espacio["4"].$value, { value: 24, unit: "px" });
  assert.deepEqual(t.radio.base.$value, { value: 6, unit: "px" });
  assert.equal(t.sombra.base.$type, "shadow");
  assert.deepEqual(t.movimiento.easing.$value, [0.77, 0, 0.175, 1]);
  assert.equal(t.fuente["peso-titular"].$value, 600);
  assert.deepEqual(t.fuente.display.$value, ["Fraunces", "serif"]);
});

test("propuesta → validar → leer: ida y vuelta sin perder lo esencial", () => {
  const t = T.construir(ENTRADA);
  const p = T.propuesta(t, { voz: "tipografo-suizo", nombre: "Retícula", conceptos: ["est-suizo-internacional"] });
  assert.deepEqual(T.validar(p), []);
  const v = T.leer(p);
  assert.equal(v.bg, "#ffffff");
  assert.equal(v.acc, "#ffd400");
  assert.equal(v.radio, 6);
  assert.match(v.display, /Fraunces/);
  assert.match(v.sombra, /^0px 10px 30px 0px #/);
});

test("validar detecta formato, contraste e id mal formados", () => {
  const malo = structuredClone(ejemplo);
  malo.formato = "otro";
  malo.conceptos = ["estilo-sin-prefijo"];
  const e = T.validar(malo).join(" | ");
  assert.match(e, /formato/);
  assert.match(e, /id con forma extraña/);
  const ilegible = structuredClone(ejemplo);
  ilegible.tokens.color.texto.$value = ilegible.tokens.color.fondo.$value;
  assert.match(T.validar(ilegible).join(" | "), /Contraste texto\/fondo/);
  assert.ok(T.validar(ejemplo, new Set(["otro-id"])).some(x => /no existe en la base/.test(x)));
});

test("el ejemplo de docs/ es válido para el laboratorio", () => {
  assert.deepEqual(T.validar(ejemplo), []);
  assert.equal(T.leer(ejemplo).bg, ejemplo.tokens.color.fondo.$value);
});

test("CSS y Tailwind v4 incluyen variables y el modo opuesto", () => {
  const t = T.construir(ENTRADA);
  const css = T.aCSS(t);
  assert.match(css, /--color-fondo: #ffffff;/);
  assert.match(css, /prefers-color-scheme: dark/);
  assert.match(css, /\[data-tema="oscuro"\]/);
  const tw = T.aTailwind4(t);
  assert.match(tw, /@import "tailwindcss";/);
  assert.match(tw, /@theme \{/);
  assert.match(tw, /--color-acento: #ffd400;/);
  assert.match(tw, /--font-display: Fraunces, serif;/);
  assert.match(tw, /--radius-base: 6px;/);
  assert.doesNotMatch(tw, /undefined|NaN/);
});

test("Figma Variables: dos colecciones, dos modos de color y valores numéricos", () => {
  const f = T.aFigma(T.construir(ENTRADA));
  assert.equal(f.collections.length, 2);
  const [color, forma] = f.collections;
  assert.deepEqual(color.modes.sort(), ["Claro", "Oscuro"]);
  const fondo = color.variables.find(v => v.name === "color/fondo");
  assert.deepEqual(fondo.values.Claro, { r: 1, g: 1, b: 1, a: 1 });
  assert.ok(forma.variables.every(v => v.type !== "FLOAT" || Number.isFinite(v.values.Base)));
});
