// El laboratorio de punta a punta: accesibilidad (axe), solo teclado, exprés y batalla compartida.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Las fuentes de Google cambian con el tiempo: fuera de las pruebas para que las capturas sean estables
test.beforeEach(async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
});

async function sinErrores(page) {
  const errores = [];
  page.on("pageerror", e => errores.push(e.message));
  // Los abortos de las fuentes salen como «Failed to load resource»: la URL va en location(), no en el texto
  page.on("console", m => { if (m.type() === "error" && !/fonts\.g/.test(m.text() + " " + (m.location()?.url || ""))) errores.push(m.text()); });
  return errores;
}

/** Pulsa Tab hasta que el foco esté en `selector` (como haría una persona sin ratón). */
async function tabularHasta(page, selector, maximo = 60) {
  for (let i = 0; i < maximo; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(s => document.activeElement?.matches(s), selector)) return;
  }
  throw new Error(`No se llega con el teclado a ${selector}`);
}

const axe = page => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  .exclude("iframe"); // la página del usuario va aislada en su marco: se revisa en la pestaña Revisar

test("el laboratorio carga sin errores y sin fallos graves de accesibilidad", async ({ page }) => {
  const errores = await sinErrores(page);
  await page.goto("/laboratorio/");
  await expect(page.locator('.pestanas [role="tab"]').first()).toBeVisible();
  const { violations } = await axe(page).analyze();
  const graves = violations.filter(v => ["critical", "serious"].includes(v.impact));
  expect(graves.map(v => `${v.id}: ${v.help} → ${v.nodes.map(n => n.target.join(" ") + (n.failureSummary ? " [" + n.failureSummary.replace(/\s+/g, " ").slice(0, 160) + "]" : "")).join(" | ")}`)).toEqual([]);
  expect(errores).toEqual([]);
});

test("solo con teclado: saltar a la vista previa y recorrer las pestañas con flechas", async ({ page }) => {
  await page.goto("/laboratorio/");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveText(/Saltar a la vista previa/);
  await tabularHasta(page, '.pestanas [role="tab"][aria-selected="true"]');
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#t-importar")).toBeFocused();
  await expect(page.locator("#t-importar")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#tab-importar")).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.locator("#t-exportar")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(page.locator("#t-empezar")).toHaveAttribute("aria-selected", "true");
});

test("exprés solo con teclado: una web de ejemplo en tres direcciones", async ({ page }) => {
  const errores = await sinErrores(page);
  await page.goto("/laboratorio/");
  await tabularHasta(page, '[data-demo="brujula"]');
  await page.keyboard.press("Enter");
  await expect(page.locator("#ex-estado")).toContainText("Tres direcciones", { timeout: 15_000 });
  await expect(page.locator(".tp-vent iframe")).toHaveCount(3);
  await expect(page.getByRole("link", { name: "Compartir batalla" })).toBeVisible();
  expect(errores).toEqual([]);
});

test("la batalla compartida desde el exprés se abre con sus tres propuestas", async ({ page }) => {
  await page.goto("/laboratorio/?demo=pulso");
  const enlace = page.getByRole("link", { name: "Compartir batalla" });
  await expect(enlace).toBeVisible({ timeout: 15_000 });
  const href = await enlace.getAttribute("href");
  expect(href).toMatch(/^batalla\.html#d=[\w-]+$/);
  await page.goto("/laboratorio/" + href);
  await expect(page.locator(".carta")).toHaveCount(3);
  await expect(page.locator("#titulo")).toContainText("Pulso");
});

test("batalla: accesible, navegable con teclado y estable visualmente", async ({ page }) => {
  await page.goto("/laboratorio/batalla.html#e=2026-12-consejo&b=b01-ceramica");
  await expect(page.locator(".carta")).toHaveCount(3);
  const { violations } = await axe(page).analyze();
  expect(violations.filter(v => ["critical", "serious"].includes(v.impact)).map(v => v.id)).toEqual([]);
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveText("Saltar a las propuestas");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#propuestas$/);
  await page.goto("/laboratorio/batalla.html#e=2026-12-consejo&b=b01-ceramica");
  await expect(page.locator(".carta")).toHaveCount(3);
  await expect(page).toHaveScreenshot("batalla-ceramica.png", { fullPage: true });
});

test("simulador de visión: deuteranopia sobre la vista previa", async ({ page }) => {
  await page.goto("/laboratorio/");
  await page.selectOption("#sim", "deuteranopia");
  await expect(page.locator("#vista")).toHaveAttribute("data-sim", "deuteranopia");
});

test("una sola puerta: pegar el código de una página la rediseña en tres direcciones", async ({ page }) => {
  const errores = await sinErrores(page);
  await page.goto("/laboratorio/");
  await page.getByRole("button", { name: /Ya tengo web o app/ }).click();
  await page.locator("#ex-pegar summary").click();
  const html = await page.evaluate(() => fetch("demos/huerta.html").then(r => r.text()));
  await page.fill("#ex-codigo", html);
  await page.click("#ex-codigo-ir");
  await expect(page.locator("#ex-estado")).toContainText("Tres direcciones", { timeout: 15_000 });
  await expect(page.locator(".tp-vent iframe")).toHaveCount(3);
  expect(errores).toEqual([]);
});

test("el enlace a un diseño lleva sus ajustes y sus textos, saneados", async ({ page, browser }) => {
  await page.goto("/laboratorio/");
  const enlace = await page.evaluate(() => { const L = window.LAB;
    Object.assign(L.estado.ajustes, { acc: "#c2185b", bg: "url(https://ejemplo.invalid/x.png)" }); L.estado.contenido.titular = "Titular compartido";
    L.aplicar(); L.renderPagina(); return L.enlaceCompleto(); });
  expect(enlace).toMatch(/#d=[\w-]+$/);
  const otro = await browser.newContext(), p = await otro.newPage(); // otro navegador: sin nada guardado
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.goto(enlace);
  await expect(p.locator("#marco .titular")).toContainText("Titular compartido");
  const aj = await p.evaluate(() => window.LAB.estado.ajustes);
  expect(aj.acc).toBe("#c2185b");
  expect(aj.bg).toBe("");
  await otro.close();
});

test("sello de calidad y revisión de tu página ya rediseñada, accesibles", async ({ page }) => {
  const errores = await sinErrores(page);
  await page.goto("/laboratorio/");
  await page.getByRole("button", { name: "Academia Brújula" }).click();
  await expect(page.locator("#ex-estado")).toContainText("Tres direcciones", { timeout: 15_000 });
  await expect(page.locator("#ex-estado .sello-num b")).toHaveText(/^\d{1,3}$/);
  await page.locator("#t-revisar").click();
  await expect(page.locator("#tab-revisar .sello")).toBeVisible();
  await page.getByRole("button", { name: "Revisar tu página" }).click();
  await expect(page.locator("#rev-tp-res")).toContainText("comprobaciones en verde", { timeout: 15_000 });
  await expect(page.locator("#rev-tp-res .chequeo")).toHaveCount(7);
  // El pasaporte viaja con la propuesta y coincide con lo que mide la gemela JS
  const ev = await page.evaluate(() => window.LAB.propuestaActual().evidencia);
  expect(ev.metodo).toBe("consejo-de-diseno/metricas@1");
  expect(ev.sello).toBeGreaterThan(0);
  const { violations } = await axe(page).include("#tab-revisar").analyze();
  expect(violations.filter(v => ["critical", "serious"].includes(v.impact)).map(v => v.id)).toEqual([]);
  expect(errores).toEqual([]);
});

test("batalla: votar y juntar votos de otro enlace, sin servidor", async ({ page }) => {
  const errores = await sinErrores(page);
  await page.goto("/laboratorio/batalla.html#e=2026-12-consejo&b=b01-ceramica");
  await expect(page.locator(".carta")).toHaveCount(3);
  await page.locator('[data-votar="1"]').click();
  await expect(page.locator('[data-votar="1"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/&v=[a-z0-9]{6}\.1$/);
  await page.fill("#otro-enlace", "http://x/batalla.html#e=2026-12-consejo&b=b01-ceramica&v=zz11zz.2_yy22yy.1");
  await page.getByRole("button", { name: "Juntar votos" }).click();
  await expect(page.locator("#votos-total")).toHaveText("3 votos en este enlace.");
  await expect(page.locator('[data-cuenta="1"]')).toContainText("2 votos · la favorita");
  const { violations } = await axe(page).analyze();
  expect(violations.filter(v => ["critical", "serious"].includes(v.impact)).map(v => v.id)).toEqual([]);
  expect(errores).toEqual([]);
});

test("torneo de la semana: siete duelos con el teclado hasta la campeona", async ({ page }) => {
  const errores = await sinErrores(page);
  await page.goto("/laboratorio/torneo.html#s=2026-W50");
  await expect(page.locator("#pareja .carta")).toHaveCount(2);
  const { violations } = await axe(page).analyze();
  expect(violations.filter(v => ["critical", "serious"].includes(v.impact)).map(v => v.id)).toEqual([]);
  for (let i = 0; i < 7; i++) {
    await page.locator('[data-gana="0"]').focus();
    await page.keyboard.press("Enter");
  }
  await expect(page.locator("#final")).toContainText("Tu campeona");
  await expect(page).toHaveURL(/#s=2026-W50&v=[a-z0-9]{6}\.0000000$/);
  await expect(page.locator("#clasificacion")).toContainText("1 cuadro en este enlace.");
  expect(errores).toEqual([]);
});

test("taller: una ficha completa queda lista para enviar", async ({ page }) => {
  await page.goto("/explorador/taller.html");
  await page.selectOption("#categoria", "movimiento");
  await page.fill("#nombre", "Corte cinematográfico");
  await page.fill("#nombre_en", "Cinematic cut");
  await page.fill("#resumen", "Un corte seco entre escenas que da ritmo de cine.");
  await page.fill("#fortalezas", "Ritmo de montaje");
  await page.fill("#brilla_en", "portfolios");
  await page.fill("#etiquetas", "cine, cut");
  await expect(page.locator("#id")).toHaveValue("mov-corte-cinematografico");
  await expect(page.locator("#enviar")).toHaveAttribute("aria-disabled", "false");
  const { violations } = await axe(page).analyze();
  expect(violations.filter(v => ["critical", "serious"].includes(v.impact)).map(v => v.id)).toEqual([]);
});

/** Lo que se pinta de verdad dentro de «Tu página» (el laboratorio no puede leerlo; la prueba, sí). */
async function pintado(page) {
  const frame = await (await page.$("#tp")).contentFrame();
  return frame.evaluate(() => {
    const hex = c => "#" + c.match(/\d+/g).slice(0, 3).map(v => (+v).toString(16).padStart(2, "0")).join("");
    const cs = getComputedStyle(document.body), h1 = getComputedStyle(document.querySelector("h1"));
    return { fondo: hex(cs.backgroundColor), texto: hex(cs.color), titular: h1.fontFamily.split(",")[0].replace(/["']/g, "").trim() };
  });
}

test("antes/después medible: cada dirección se pinta como se propone, también tras reforzar otra", async ({ page }) => {
  const errores = await sinErrores(page);
  await page.goto("/laboratorio/?demo=brujula");
  await page.waitForFunction(() => window.LAB?.ultimoExpres?.direcciones?.length === 3, null, { timeout: 15_000 });
  const ex = await page.evaluate(() => window.LAB.ultimoExpres);
  const comoSePropone = async i => {
    const c = ex.direcciones[i].compacta;
    await expect.poll(() => pintado(page), { timeout: 8_000 }).toEqual({ fondo: c.fondo, texto: c.texto, titular: c.display });
  };
  await page.click('[data-ver="tres"]');
  await page.click('[data-elegir="0"]');
  await comoSePropone(0);
  // «Reforzar contraste» en una dirección no se arrastra a la siguiente: elegir una columna da lo que se veía en ella
  await page.locator("#t-revisar").click();
  await page.evaluate(() => window.LAB.reforzarPagina());
  await page.click('[data-ver="tres"]');
  await page.click('[data-elegir="1"]');
  await comoSePropone(1);
  const r = await page.evaluate(() => window.LAB.tuPagina.auditar());
  expect(r.reglas.find(x => x.id === "contraste").total).toBeGreaterThan(10);
  expect(errores).toEqual([]);
});

test("accesibilidad asistida: la paleta con cada visión, su corrección y la nueva medida", async ({ page }) => {
  const errores = await sinErrores(page);
  await page.goto("/laboratorio/");
  // Un azul que con tritanopia (sin azul) pierde contraste sobre el blanco
  await page.evaluate(() => window.LAB.aplicarCompacta({ fondo: "#ffffff", texto: "#1b1b1b", acento: "#0b5fff", display: "Fraunces", body: "Inter", radio_px: 4, easing: "ease" }));
  await page.locator("#t-revisar").click();
  const tabla = page.getByRole("table", { name: "Tu paleta con cada visión" });
  await expect(tabla.locator("tbody tr")).toHaveCount(4);
  await expect(tabla.getByRole("row", { name: /Sin azul/ })).toContainText("ajuste");
  const { violations } = await axe(page).include("#tab-revisar").analyze();
  expect(violations.filter(v => ["critical", "serious"].includes(v.impact)).map(v => v.id)).toEqual([]);
  await page.getByRole("button", { name: "Aplicar y volver a medir" }).click();
  await expect(page.locator("#tab-revisar")).toContainText("Corrección aplicada y medida de nuevo");
  await expect(tabla.locator(".estado.ok")).toHaveCount(4);
  // Lo que se aplica es lo mismo que mide la gemela Python (evals/metricas.py)
  const acc = await page.evaluate(() => window.LAB.estado.ajustes.acc);
  expect(acc).toBe("#0051e6");
  expect(errores).toEqual([]);
});
