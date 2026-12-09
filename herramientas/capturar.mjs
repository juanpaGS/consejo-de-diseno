// Antes/después medible: la misma captura sirve de galería, de prueba y de entrada para el juez.
//
//   node herramientas/capturar.mjs                       → galeria/: cada web de ejemplo tal como es y con las
//                                                          tres direcciones del consejo, medidas en el navegador
//   node herramientas/capturar.mjs ejemplos/2026-12-consejo [más ejecuciones]
//                                                        → evals/capturas/<ejecución>/<n>.png: cada propuesta
//                                                          aplicada a la maqueta del laboratorio, para el juez
//
// Lo que se mide sale de la página ya pintada (estilos calculados), no de lo que dice la propuesta:
// fondo, texto, contraste de cada titular, párrafo, enlace y botón visibles, y las tipografías.
// Playwright no es una dependencia del repositorio: se instala solo para capturar.
//   npm i --no-save playwright@1 && npx playwright install chromium
// (o, con Chrome ya instalado, sin descargar navegadores: CANAL=chrome node herramientas/capturar.mjs)
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const M = createRequire(import.meta.url)(join(RAIZ, "laboratorio", "metricas.js"));
const PUERTO = 8125, ANCHO = 1600, ALTO = 1000, BASE = `http://localhost:${PUERTO}`;
const esperar = ms => new Promise(r => setTimeout(r, ms));
const DEMOS = readdirSync(join(RAIZ, "laboratorio", "demos")).filter(f => f.endsWith(".html")).map(f => f.slice(0, -5)).sort();
const ejecuciones = process.argv.slice(2).filter(a => !a.startsWith("--"));

/** Se ejecuta dentro de la página: fondo, texto y tipografías tal como se pintan. */
function leerPintado() {
  const cs = e => getComputedStyle(e);
  const opaco = c => { const n = (c.match(/[\d.]+/g) || []).map(Number); return n.length >= 3 && (n.length < 4 || n[3] > 0.5); };
  const fondoDe = el => { for (let e = el; e; e = e.parentElement) { const c = cs(e).backgroundColor; if (opaco(c)) return c; } return "rgb(255, 255, 255)"; };
  const h1 = document.querySelector("h1") || document.body, p = document.querySelector("p") || document.body;
  return { fondo: fondoDe(document.body), texto: cs(document.body).color, titular: cs(h1).fontFamily, cuerpo: cs(p).fontFamily };
}
const aHex = c => { const n = (String(c).match(/[\d.]+/g) || []).slice(0, 3).map(Number); return n.length === 3 ? "#" + n.map(v => Math.round(v).toString(16).padStart(2, "0")).join("") : null; };
const familia = f => String(f || "").split(",")[0].trim().replace(/^['"]|['"]$/g, "");
/** Las medidas de una captura. El contraste sale de la misma revisión que «Revisar tu página» (dentro del motor, ya
 *  terminadas las animaciones): cada texto visible sobre su fondo real (AA: 4,5:1, o 3:1 si es grande). Los textos
 *  sobre una imagen o un degradado no se pueden medir sin mirar píxeles: se cuentan aparte. */
async function medir(p) {
  // Mientras la nueva paleta termina de llegar, la medida cambia: se repite hasta que dos seguidas coinciden
  let a = null, antes = "";
  for (let i = 0; i < 10; i++) {
    a = await p.evaluate(() => window.LAB.tuPagina.auditar());
    const firma = JSON.stringify(a?.reglas);
    if (a && firma === antes) break;
    antes = firma; await esperar(400);
  }
  const l = await (await marco(p)).evaluate(leerPintado);
  const c = a?.reglas.find(r => r.id === "contraste"), medibles = c ? c.total - c.sinFondo : 0;
  return { fondo: aHex(l.fondo), texto: aHex(l.texto), titular: familia(l.titular), cuerpo: familia(l.cuerpo),
    contraste_texto: Math.round(M.contraste(aHex(l.texto), aHex(l.fondo)) * 100) / 100,
    textos: medibles, sin_fondo_medible: c?.sinFondo ?? null, legibles: medibles ? Math.round(100 * (medibles - c.n) / medibles) / 100 : null,
    contraste_minimo: c?.ejemplos[0]?.ratio ?? null, a_revisar: (c?.ejemplos || []).map(e => e.texto),
    otras_reglas: Object.fromEntries((a?.reglas || []).filter(r => r.id !== "contraste").map(r => [r.id, r.n])) };
}

async function servidor() {
  const s = spawn("python3", [join(RAIZ, "herramientas", "servidor.py"), "--puerto", String(PUERTO)], { stdio: "ignore" });
  for (let i = 0; i < 60; i++) { try { await fetch(`${BASE}/`); return s; } catch { await esperar(150); } }
  s.kill(); throw new Error("El servidor local no arranca");
}
async function nuevaPagina(navegador) {
  const ctx = await navegador.newContext({ viewport: { width: ANCHO, height: ALTO }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(() => { try { localStorage.clear(); } catch {} }); // cada captura parte de cero
  const p = await ctx.newPage();
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => process.env.CON_FUENTES ? r.continue() : r.abort()); // estables por defecto
  return p;
}
const marco = async p => (await p.$("#tp")).contentFrame();

/** Galería: cada web de ejemplo antes y con las tres direcciones (la primera, también «sin verde»). */
async function galeria(navegador, salida) {
  const demos = [];
  for (const demo of DEMOS) {
    const p = await nuevaPagina(navegador), dir = join(salida, demo);
    mkdirSync(dir, { recursive: true });
    await p.goto(`${BASE}/laboratorio/?demo=${demo}`);
    await p.waitForFunction(() => window.LAB?.ultimoExpres?.direcciones?.length === 3, null, { timeout: 30_000 });
    await p.addStyleTag({ content: "#toast { display:none !important; }" }); // los avisos del laboratorio, fuera de la foto
    const ex = await p.evaluate(() => window.LAB.ultimoExpres);
    const foto = async (nombre, ver) => {
      if (ver) await ver();
      await esperar(900);
      await p.locator("#marco-tp").screenshot({ path: join(dir, nombre) });
      return medir(p);
    };
    const antes = await foto("antes.png", () => p.click('[data-ver="original"]'));
    const direcciones = [];
    for (let i = 0; i < 3; i++) {
      const medidas = await foto(`${i + 1}.png`, async () => { await p.click('[data-ver="tres"]'); await p.click(`[data-elegir="${i}"]`); });
      const c = ex.direcciones[i].compacta;
      // Si algún texto no llega a AA, la corrección del propio laboratorio («Reforzar contraste») y otra medida
      let reforzada = null;
      if (medidas.legibles != null && medidas.legibles < 1) {
        await p.click("#t-revisar"); // sus rondas se apoyan en la revisión de esa pestaña, como cuando lo pulsa una persona
        await p.evaluate(() => window.LAB.reforzarPagina());
        await esperar(600);
        reforzada = await medir(p);
        await p.locator("#marco-tp").screenshot({ path: join(dir, `${i + 1}-reforzada.png`) });
      }
      direcciones.push({ ...ex.direcciones[i], img: `${demo}/${i + 1}.png`, medidas, distinguible: c ? M.dePropuesta(c).distinguible : null,
        reforzada: reforzada && { img: `${demo}/${i + 1}-reforzada.png`, medidas: reforzada } });
      if (i === 0) {
        await p.selectOption("#sim", "deuteranopia");
        await esperar(500);
        await p.locator("#marco-tp").screenshot({ path: join(dir, "1-deuteranopia.png") });
        await p.selectOption("#sim", "");
      }
    }
    demos.push({ demo, titulo: ex.titulo, sello: ex.sello, antes: { img: `${demo}/antes.png`, medidas: antes }, direcciones });
    const pct = m => Math.round(m.legibles * 100) + " %";
    console.log(`· ${demo}: antes ${pct(antes)} de textos legibles → ${direcciones.map(d => pct(d.medidas) + (d.reforzada ? ` (reforzada ${pct(d.reforzada.medidas)})` : "")).join(" · ")}`);
    await p.context().close();
  }
  const datos = { formato: "consejo-de-diseno/galeria@1", generado: new Date().toISOString().slice(0, 10), demos };
  writeFileSync(join(salida, "galeria.json"), JSON.stringify(datos, null, 2) + "\n");
  writeFileSync(join(salida, "index.html"), paginaGaleria(datos));
  console.log(`✓ ${basename(salida)}/ (${demos.length} webs, ${demos.length * 5} capturas, galeria.json e index.html)`);
}

/** Cada propuesta de una ejecución, aplicada a la maqueta del laboratorio: lo que ve el juez. */
async function deEjecucion(navegador, carpeta) {
  const props = JSON.parse(readFileSync(join(RAIZ, carpeta, "propuestas.json"), "utf8"));
  const dir = join(RAIZ, "evals", "capturas", basename(carpeta));
  mkdirSync(dir, { recursive: true });
  const p = await nuevaPagina(navegador);
  await p.goto(`${BASE}/laboratorio/`);
  await p.waitForFunction(() => typeof window.LAB?.aplicarCompacta === "function");
  for (const [i, prop] of props.entries()) {
    await p.evaluate(c => window.LAB.aplicarCompacta(c), prop);
    await esperar(700);
    const caja = await p.locator("#marco").boundingBox();
    await p.screenshot({ path: join(dir, `${i}.png`), clip: { x: caja.x, y: caja.y, width: caja.width, height: Math.min(caja.height, 900) } });
  }
  await p.context().close();
  console.log(`✓ evals/capturas/${basename(carpeta)}/ (${props.length} capturas)`);
}

const h = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pc = x => x == null ? "—" : Math.round(x * 100) + " %";
const num = x => x == null ? "—" : String(x).replace(".", ",");
function paginaGaleria(d) {
  const tarjeta = (img, titulo, sub, m, extra = "") => `<figure><img src="${h(img)}" alt="${h(titulo)}: captura de la página" loading="lazy" width="800" height="500">
    <figcaption><b>${h(titulo)}</b>${sub ? ` <span>${h(sub)}</span>` : ""}<br>Textos legibles: <b>${pc(m.legibles)}</b>${m.contraste_minimo != null ? ` · el más justo, ${num(m.contraste_minimo)}:1` : ""} · ${h(m.titular)} / ${h(m.cuerpo)}${extra}</figcaption></figure>`;
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Galería antes/después · Consejo de Diseño</title>
<style>
  body { margin:0; font:16px/1.5 system-ui, sans-serif; background:#f6f3ec; color:#1c1a17; }
  main { max-width:1280px; margin:0 auto; padding:32px 20px 64px; }
  h1 { font-size:2rem; margin:0 0 6px; } h2 { margin:40px 0 4px; } p.nota { color:#4a463f; max-width:70ch; }
  .fila { display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:16px; }
  figure { margin:0; background:#fff; border:1px solid #ddd6c8; border-radius:6px; overflow:hidden; }
  figure img { display:block; width:100%; height:auto; border-bottom:1px solid #ddd6c8; }
  figcaption { padding:10px 12px; font-size:.86rem; } figcaption span { color:#5b564d; }
  a { color:#8a2f12; }
</style></head><body><main>
<h1>Galería antes/después</h1>
<p class="nota">Cada web de ejemplo (marcas inventadas) tal como es y con las tres direcciones del consejo, capturadas por
<code>herramientas/capturar.mjs</code> el ${h(d.generado)}. Las cifras se miden en la página ya pintada, con la misma revisión que «Revisar tu página»:
cada texto visible sobre su fondo real (AA: 4,5:1, o 3:1 en texto grande). <a href="../laboratorio/?demo=brujula">Pruébalo en el laboratorio</a>.</p>
${d.demos.map(x => `<h2>${h(x.titulo)}</h2><p class="nota">Sello de las tres direcciones: <b>${x.sello ?? "—"}</b>/100.</p>
<div class="fila">${tarjeta(x.antes.img, "Antes", "", x.antes.medidas)}
${x.direcciones.map(r => tarjeta(r.img, r.titulo, r.voz, r.medidas, (r.distinguible ? " · el acento se distingue con daltonismo" : "")
  + (r.reforzada ? `<br>Con «Reforzar contraste» del laboratorio: <b>${pc(r.reforzada.medidas.legibles)}</b> legibles · <a href="${h(r.reforzada.img)}">ver captura</a>` : ""))).join("\n")}</div>`).join("\n")}
</main></body></html>
`;
}

const s = await servidor();
const navegador = await chromium.launch(process.env.CANAL ? { channel: process.env.CANAL } : {});
try {
  if (ejecuciones.length) for (const e of ejecuciones) await deEjecucion(navegador, e);
  else await galeria(navegador, join(RAIZ, "galeria"));
} finally {
  await navegador.close();
  s.kill();
}
