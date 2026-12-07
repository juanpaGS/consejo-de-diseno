// Graba el GIF de cabecera del README con Playwright: la web de ejemplo «Academia Brújula»
// en tres direcciones, elegir una, comparar antes/después y verla como alguien sin verde.
//
// Playwright no es una dependencia del repositorio: se instala solo para grabar.
//   npm i --no-save playwright@1 && npx playwright install chromium
//   node herramientas/grabar_demo.mjs            → docs/demo.gif (y docs/demo.webm)
// Necesita ffmpeg para convertir el vídeo en GIF. El CI de Pages lo graba en cada despliegue.
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUERTO = 8123, ANCHO = 1280, ALTO = 760;
const salida = join(RAIZ, "docs");
const esperar = ms => new Promise(r => setTimeout(r, ms));

const servidor = spawn("python3", [join(RAIZ, "herramientas", "servidor.py"), "--puerto", String(PUERTO)], { stdio: "ignore" });
const carpeta = mkdtempSync(join(tmpdir(), "consejo-demo-"));
try {
  for (let i = 0; i < 40; i++) { try { await fetch(`http://localhost:${PUERTO}/`); break; } catch { await esperar(150); } }
  const navegador = await chromium.launch();
  const ctx = await navegador.newContext({ viewport: { width: ANCHO, height: ALTO }, recordVideo: { dir: carpeta, size: { width: ANCHO, height: ALTO } }, colorScheme: "dark" });
  const p = await ctx.newPage();
  await p.goto(`http://localhost:${PUERTO}/laboratorio/`);
  await esperar(900);
  // 1. Exprés: una web de ejemplo en tres direcciones
  await p.locator("#ex-url").scrollIntoViewIfNeeded();
  await p.locator('[data-demo="brujula"]').click();
  await p.locator("#tp-tres .tp-col").first().waitFor();
  await esperar(3200);
  // 2. Elegir la segunda dirección
  await p.locator('[data-elegir="1"]').click();
  await esperar(1600);
  // 3. Comparar antes/después con el deslizador
  await p.locator('[data-ver="comparar"]').click();
  await esperar(1200);
  for (const x of [50, 30, 15, 35, 70, 85, 60, 50]) { await p.evaluate(v => { const i = document.querySelector(".tp-comparar input"); i.value = v; i.dispatchEvent(new Event("input")); }, x); await esperar(260); }
  await esperar(600);
  // 4. Verla como alguien sin verde (deuteranopia)
  await p.selectOption("#sim", "deuteranopia");
  await esperar(1800);
  await p.selectOption("#sim", "");
  await esperar(500);
  await ctx.close(); await navegador.close();

  const video = readdirSync(carpeta).find(f => f.endsWith(".webm"));
  renameSync(join(carpeta, video), join(salida, "demo.webm"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(salida, "demo.webm"), "-vf",
    "fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=4", join(salida, "demo.gif")]);
  console.log("✓ docs/demo.gif y docs/demo.webm");
} finally {
  servidor.kill();
  rmSync(carpeta, { recursive: true, force: true });
}
