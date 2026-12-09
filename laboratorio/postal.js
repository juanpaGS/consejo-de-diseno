/* Postal PNG para compartir un diseño: 1200×630 (el tamaño de las vistas previas en redes y chats).
   Una propuesta → la postal entera es ese diseño; dos o más → una columna por voz.
   Se dibuja en un <canvas> con lo que ya está en la página: no se sube nada a ningún sitio. */
"use strict";
(function () {
const ANCHO = 1200, ALTO = 630;
const HEX = /^#[0-9a-f]{6}$/i;
const color = (c, d) => HEX.test(c || "") ? c : d;
const GENERICAS = /^(system-ui|sans-serif|serif|monospace)$/i;
const familia = (f, d) => { const x = String(f || "").replace(/[^\p{L}\p{N} -]/gu, "").trim(); return x && !GENERICAS.test(x) ? `"${x}", ${d}` : d; };

function luminancia(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contraste = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const sobre = fondo => contraste("#ffffff", fondo) >= contraste("#111111", fondo) ? "#ffffff" : "#111111";

/** Espera a que las fuentes estén listas (como mucho 2,5 s: si no llegan, se dibuja con las del sistema). */
async function fuentes(lista) {
  if (!document.fonts) return;
  const cargas = lista.map(f => document.fonts.load(f).catch(() => null));
  await Promise.race([Promise.all(cargas), new Promise(r => setTimeout(r, 2500))]);
}
/** Parte un texto en líneas que caben en «ancho»; corta con «…» si pasa de «max» líneas. */
function lineas(ctx, texto, ancho, max) {
  const palabras = String(texto || "").split(/\s+/).filter(Boolean), out = [];
  let linea = "";
  for (const p of palabras) {
    const prueba = linea ? linea + " " + p : p;
    if (ctx.measureText(prueba).width <= ancho || !linea) linea = prueba; else { out.push(linea); linea = p; }
  }
  if (linea) out.push(linea);
  if (out.length > max) { out.length = max; let u = out[max - 1]; while (u && ctx.measureText(u + "…").width > ancho) u = u.slice(0, -1); out[max - 1] = u.trimEnd() + "…"; }
  return out;
}
function redondo(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2)); else ctx.rect(x, y, w, h);
}
function normalizar(p) {
  const fondo = color(p.fondo, "#f6f2ea"), texto = color(p.texto, "#16130f");
  return { ...p, fondo, texto, acento: color(p.acento, texto), superficie: color(p.superficie, fondo),
    fDisplay: familia(p.display, "Georgia, serif"), fBody: familia(p.body, "system-ui, sans-serif"),
    peso: Math.min(900, Math.max(100, +p.peso || 700)), radio: Math.min(40, Math.max(0, +p.radio_px || 0)) };
}

/** Pinta un sello pequeño: «Sello 92/100». */
function sello(ctx, x, y, total, tinta, papel) {
  if (total == null) return;
  ctx.font = "600 20px system-ui, sans-serif";
  const t = `Sello de calidad ${total}/100`, w = ctx.measureText(t).width + 28;
  redondo(ctx, x - w, y, w, 38, 19); ctx.fillStyle = tinta; ctx.fill();
  ctx.fillStyle = papel; ctx.textBaseline = "middle"; ctx.fillText(t, x - w + 14, y + 20); ctx.textBaseline = "alphabetic";
}

function una(ctx, p, datos) {
  ctx.fillStyle = p.fondo; ctx.fillRect(0, 0, ANCHO, ALTO);
  // Tarjeta de superficie a la derecha, con su radio
  redondo(ctx, 780, 150, 340, 300, p.radio); ctx.fillStyle = p.superficie; ctx.fill();
  ctx.fillStyle = p.texto; ctx.font = `600 18px ${p.fBody}`; ctx.fillText("Paleta", 812, 196);
  [p.fondo, p.superficie, p.texto, p.acento].forEach((c, i) => {
    ctx.beginPath(); ctx.arc(830 + i * 66, 246, 24, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = p.texto; ctx.globalAlpha = .25; ctx.stroke(); ctx.globalAlpha = 1;
  });
  ctx.fillStyle = p.texto; ctx.font = `400 17px ${p.fBody}`;
  const disp = String(p.display || "").slice(0, 26), body = String(p.body || "").slice(0, 26);
  ctx.fillText(disp + (body && body !== disp ? " / " + body : ""), 812, 314);
  const curva = !p.easing ? "" : /^cubic-bezier/.test(p.easing) ? "curva propia" : /^steps/.test(p.easing) ? "a pasos" : String(p.easing).slice(0, 14);
  ctx.fillText(`radio ${p.radio_px ?? 0} px${curva ? " · " + curva : ""}`, 812, 342);
  // Botón con el acento
  redondo(ctx, 812, 372, 190, 52, p.radio); ctx.fillStyle = p.acento; ctx.fill();
  ctx.fillStyle = sobre(p.acento); ctx.font = `600 19px ${p.fBody}`; ctx.fillText("Acción principal", 834, 405);
  // Texto
  ctx.fillStyle = p.texto; ctx.globalAlpha = .75; ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText(String(p.voz || datos.titulo || "").toUpperCase().slice(0, 48), 80, 110); ctx.globalAlpha = 1;
  ctx.font = `${p.peso} 76px ${p.fDisplay}`;
  const tit = lineas(ctx, p.nombre || datos.titulo || "Mi diseño", 640, 3);
  tit.forEach((l, i) => ctx.fillText(l, 80, 196 + i * 80));
  ctx.font = `400 24px ${p.fBody}`;
  lineas(ctx, p.concepto, 640, 4).forEach((l, i) => ctx.fillText(l, 80, 230 + tit.length * 80 + i * 34));
  pie(ctx, p.texto, p.fondo, datos);
}

function varias(ctx, ps, datos) {
  const papel = "#f6f2ea", tinta = "#16130f", alto = 120, w = ANCHO / ps.length;
  ctx.fillStyle = papel; ctx.fillRect(0, 0, ANCHO, alto);
  ctx.fillStyle = tinta; ctx.font = "600 16px system-ui, sans-serif"; ctx.fillText("BATALLA DE VOCES", 48, 52);
  ctx.font = "400 34px Georgia, serif"; ctx.fillText(lineas(ctx, datos.titulo || "Tres direcciones", 760, 1)[0], 48, 94);
  sello(ctx, ANCHO - 48, 41, datos.sello, tinta, papel);
  ps.forEach((p, i) => {
    const x = i * w;
    ctx.fillStyle = p.fondo; ctx.fillRect(x, alto, w, ALTO - alto);
    ctx.fillStyle = p.texto; ctx.globalAlpha = .75; ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText(String(p.voz || "").toUpperCase().slice(0, 30), x + 36, alto + 52); ctx.globalAlpha = 1;
    ctx.font = `${p.peso} ${ps.length > 2 ? 44 : 56}px ${p.fDisplay}`;
    const tit = lineas(ctx, p.nombre, w - 72, 3);
    tit.forEach((l, j) => ctx.fillText(l, x + 36, alto + 112 + j * (ps.length > 2 ? 48 : 60)));
    const y = alto + 140 + tit.length * (ps.length > 2 ? 48 : 60);
    [p.fondo, p.superficie, p.texto, p.acento].forEach((c, j) => {
      ctx.beginPath(); ctx.arc(x + 52 + j * 46, y, 16, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = p.texto; ctx.globalAlpha = .25; ctx.stroke(); ctx.globalAlpha = 1;
    });
    redondo(ctx, x + 36, y + 40, Math.min(200, w - 72), 48, p.radio); ctx.fillStyle = p.acento; ctx.fill();
    ctx.fillStyle = sobre(p.acento); ctx.font = `600 17px ${p.fBody}`; ctx.fillText("Acción principal", x + 56, y + 70);
    if (datos.votos && datos.votos[i] != null) {
      ctx.fillStyle = p.texto; ctx.font = `600 18px ${p.fBody}`;
      ctx.fillText(`${datos.votos[i]} voto${datos.votos[i] === 1 ? "" : "s"}${datos.ganadora === i ? " · la favorita" : ""}`, x + 36, ALTO - 72);
    }
  });
  ctx.fillStyle = "rgba(0,0,0,.12)"; for (let i = 1; i < ps.length; i++) ctx.fillRect(i * w - 1, alto, 2, ALTO - alto);
  ctx.fillStyle = tinta; ctx.fillRect(0, ALTO - 44, ANCHO, 44);
  ctx.fillStyle = papel; ctx.font = "500 15px system-ui, sans-serif";
  ctx.fillText(datos.pie || "Consejo de Diseño · métricas deterministas en metricas.js", 48, ALTO - 16);
}

function pie(ctx, tinta, papel, datos) {
  ctx.fillStyle = tinta; ctx.globalAlpha = .12; ctx.fillRect(80, ALTO - 96, ANCHO - 160, 2); ctx.globalAlpha = 1;
  ctx.font = "500 17px system-ui, sans-serif"; ctx.fillStyle = tinta;
  ctx.fillText(datos.pie || "Hecho con el Consejo de Diseño", 80, ALTO - 52);
  sello(ctx, ANCHO - 80, ALTO - 78, datos.sello, tinta, papel);
}

/** datos = { titulo, propuestas: [compactas], sello?, votos?, ganadora?, pie? } → <canvas>. */
async function lienzo(datos) {
  const ps = (datos.propuestas || []).slice(0, 4).map(normalizar);
  await fuentes(ps.flatMap(p => [`${p.peso} 64px ${p.fDisplay}`, `400 20px ${p.fBody}`]));
  const c = document.createElement("canvas"); c.width = ANCHO; c.height = ALTO;
  const ctx = c.getContext("2d");
  if (ps.length <= 1) una(ctx, ps[0] || normalizar({ nombre: datos.titulo }), datos); else varias(ctx, ps, datos);
  return c;
}
const nombreArchivo = t => "postal-" + (String(t || "diseno").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "diseno") + ".png";
/** Dibuja y descarga la postal. Devuelve el nombre del archivo. */
async function descargar(datos) {
  const c = await lienzo(datos), blob = await new Promise(r => c.toBlob(r, "image/png"));
  const a = document.createElement("a"), nombre = nombreArchivo(datos.titulo || datos.propuestas?.[0]?.nombre);
  a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return nombre;
}
window.POSTAL = { lienzo, descargar, nombreArchivo, ANCHO, ALTO };
})();
