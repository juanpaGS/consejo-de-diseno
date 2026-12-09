"""Hito 10 (cerrar el círculo): antes/después medible, accesibilidad asistida y comprobable, y MCP + DTCG de ida y vuelta."""
import io
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
sys.path.insert(0, str(RAIZ / "evals"))
import aplicar_tokens  # noqa: E402
import juez  # noqa: E402
import leer_tokens  # noqa: E402
import mcp_servidor  # noqa: E402
import metricas  # noqa: E402

NODE = shutil.which("node")
EJEMPLO = json.loads((RAIZ / "docs" / "ejemplos" / "propuesta-ejemplo.json").read_text(encoding="utf-8"))
PROPUESTAS = [p for run in ("2026-12-consejo", "2026-12-plano")
              for p in json.loads((RAIZ / "ejemplos" / run / "propuestas.json").read_text(encoding="utf-8"))]
AZUL = {"fondo": "#ffffff", "texto": "#1b1b1b", "acento": "#0b5fff"}  # con tritanopia pierde contraste


class TestDaltonismo(unittest.TestCase):
    def test_mismas_matrices_que_el_filtro_ver_como(self):
        html = (RAIZ / "laboratorio" / "index.html").read_text(encoding="utf-8")
        for tipo in ("protanopia", "deuteranopia", "tritanopia"):
            valores = re.search(rf'id="sim-{tipo}"[^>]*><feColorMatrix type="matrix" values="([^"]+)"', html).group(1).split()
            filas = [tuple(float(v) for v in valores[i * 5:i * 5 + 3]) for i in range(3)]
            self.assertEqual(filas, [tuple(float(x) for x in f) for f in metricas.SIMULACIONES[tipo]], tipo)
        self.assertIn('data-sim="acromatopsia"] :is(#marco, #marco-tp, #tp-tres) { filter:grayscale(1)', html)

    def test_oklch_ida_y_vuelta(self):
        for p in PROPUESTAS:
            for k in ("fondo", "texto", "acento"):
                self.assertEqual(metricas.desde_oklch(*metricas.oklch(p[k])), p[k].lower(), p[k])

    def test_correccion_minima_y_medida_de_nuevo(self):
        cor = metricas.corregir_daltonismo(AZUL)
        self.assertFalse(cor["antes"]["tritanopia"]["ok"])
        self.assertEqual(cor["cambios"], {"acento": "#0051e6"})
        self.assertTrue(cor["distinguible"])
        self.assertTrue(all(v["ok"] for v in metricas.daltonismo({**AZUL, **cor["cambios"]}).values()))
        _, _, h0 = metricas.oklch(AZUL["acento"])
        _, _, h1 = metricas.oklch(cor["cambios"]["acento"])
        self.assertLess(abs(h0 - h1), 3, "el tono se queda")
        self.assertIsNone(metricas.corregir_daltonismo({"fondo": "#f4efe6", "texto": "#1c1a17", "acento": "#b3401e"}))

    def test_en_las_evals_y_con_umbral(self):
        resultados = json.loads((RAIZ / "evals" / "resultados.json").read_text(encoding="utf-8"))
        consejo = next(r for r in resultados if r["manifest"]["condicion"] == "consejo")
        self.assertGreaterEqual(consejo["resumen"]["distinguible"], 0.9)
        self.assertIn("Acento distinguible con daltonismo", (RAIZ / "ejemplos" / "RESULTADOS.md").read_text(encoding="utf-8"))

    @unittest.skipUnless(NODE, "hace falta Node para la gemela JS")
    def test_la_gemela_js_da_lo_mismo(self):
        casos = PROPUESTAS + [AZUL]
        js = subprocess.run([NODE, "-e", """
const M = require(process.argv[1]); let d = "";
process.stdin.on("data", c => d += c).on("end", () => process.stdout.write(JSON.stringify(
  JSON.parse(d).map(p => ({ d: M.daltonismo(p), c: M.corregirDaltonismo(p), s: M.simular(p.acento, "tritanopia") })))));""",
                             str(RAIZ / "laboratorio" / "metricas.js")], input=json.dumps(casos), capture_output=True, text=True, check=True)
        for p, j in zip(casos, json.loads(js.stdout)):
            self.assertEqual(j["d"], metricas.daltonismo(p), p.get("nombre"))
            self.assertEqual(j["c"], metricas.corregir_daltonismo(p), p.get("nombre"))
            self.assertEqual(j["s"], metricas.simular(p["acento"], "tritanopia"))


SHADCN = """:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --primary: 221 100% 52%;
  --card: var(--background);
  --radius: 0.5rem;
}
.dark { --background: 222.2 84% 4.9%; --foreground: 210 40% 98%; }
"""


class TestLeerTokens(unittest.TestCase):
    def test_variables_css_con_canales_hsl_y_referencias(self):
        r = aplicar_tokens.leer(SHADCN, "globals.css")
        self.assertEqual(r["tipo"], "css")
        self.assertEqual(r["claro"]["fondo"], "#ffffff")
        self.assertEqual(r["claro"]["superficie"], "#ffffff")  # var(--background), resuelta
        self.assertEqual(r["claro"]["radio"], 8)
        self.assertEqual(r["oscuro"]["texto"], "#f8fafc")
        self.assertEqual(r["faltan"], [])

    def test_tailwind4_oklch_y_fuentes(self):
        css = '@import "tailwindcss";\n@theme { --color-background: oklch(98% 0.01 90); --color-foreground: #11161f; --color-primary: rgb(179 64 30); --font-display: "Fraunces", serif; }'
        r = aplicar_tokens.leer(css, "app.css")
        self.assertEqual(r["tipo"], "tailwind4")
        self.assertEqual(r["compacta"]["acento"], "#b3401e")
        self.assertEqual(r["compacta"]["display"], "Fraunces")
        self.assertRegex(r["compacta"]["fondo"], r"^#f[0-9a-f]{5}$")

    def test_tailwind3_con_tonos_y_scss_con_referencias(self):
        tw = "module.exports = { theme: { extend: { colors: { background: '#f4efe6', foreground: '#1c1a17', primary: { DEFAULT: '#b3401e', 700: '#000' } }, borderRadius: { DEFAULT: '2px' } } } }"
        self.assertEqual(aplicar_tokens.leer(tw, "tailwind.config.js")["compacta"],
                         {"fondo": "#f4efe6", "texto": "#1c1a17", "acento": "#b3401e", "radio_px": 2})
        scss = "$dark: #1b1b1b;\n$primary: #0b5fff;\n$background: #fff;\n$text: $dark;\n"
        self.assertEqual(aplicar_tokens.leer(scss, "_vars.scss")["compacta"], AZUL)

    def test_dtcg_y_propuesta_de_ida_y_vuelta(self):
        r = aplicar_tokens.leer(json.dumps(EJEMPLO), "tokens.json")
        self.assertEqual(r["tipo"], "dtcg")
        c = metricas.compacta(EJEMPLO)
        for k in ("fondo", "texto", "acento", "display", "body", "radio_px", "easing"):
            self.assertEqual(r["compacta"][k], c[k], k)

    @unittest.skipUnless(NODE, "aplicar_tokens usa el generador de tokens.js")
    def test_aplicar_y_leer_vuelven_al_mismo_tema(self):
        nuevo = aplicar_tokens.aplicar(EJEMPLO, SHADCN, "globals.css")["contenido"]
        leido = aplicar_tokens.leer(nuevo, "globals.css")["claro"]
        claro = aplicar_tokens.valores(EJEMPLO)["clara"]
        for k in ("fondo", "texto", "acento"):
            self.assertLess(metricas.delta_e(leido[k], claro[k]), 1, k)  # los canales HSL redondean un poco

    def test_medir_y_el_comando(self):
        m = aplicar_tokens.medir(AZUL)
        self.assertFalse(m["distinguible"])
        self.assertEqual(m["correccion"]["cambios"]["acento"], "#0051e6")
        with tempfile.TemporaryDirectory() as d:
            f = pathlib.Path(d) / "globals.css"
            f.write_text(SHADCN, encoding="utf-8")
            salida = io.StringIO()
            with redirect_stdout(salida):
                self.assertEqual(leer_tokens.main([str(f), "--json"]), 0)
            self.assertEqual(json.loads(salida.getvalue())["claro"]["fondo"], "#ffffff")
            with redirect_stdout(io.StringIO()):
                self.assertEqual(leer_tokens.main([str(pathlib.Path(d) / "no-existe.css")]), 1)

    def test_colores_que_no_se_pueden_leer(self):
        for v in ("var(--x)", "currentColor", "color-mix(in oklab, red, blue)", "rgb(a b c)", ""):
            self.assertIsNone(aplicar_tokens.a_hex(v), v)
        self.assertEqual(aplicar_tokens.a_hex("#ABC"), "#aabbcc")
        self.assertEqual(aplicar_tokens.a_hex("hsl(0 100% 50% / .5)"), "#ff0000")


class TestMcp(unittest.TestCase):
    def rpc(self, nombre, args):
        return mcp_servidor.responder({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": nombre, "arguments": args}})["result"]

    def test_herramientas_nuevas(self):
        lista = {t["name"]: t for t in mcp_servidor.responder({"jsonrpc": "2.0", "id": 1, "method": "tools/list"})["result"]["tools"]}
        for n in ("leer_tokens", "revisar_accesibilidad"):
            self.assertTrue(lista[n]["annotations"]["readOnlyHint"])
        r = self.rpc("revisar_accesibilidad", {"propuesta": AZUL})
        self.assertFalse(r.get("isError"))
        self.assertEqual(r["structuredContent"]["correccion"]["cambios"]["acento"], "#0051e6")
        self.assertIn("sin azul", r["content"][0]["text"])
        r = self.rpc("revisar_accesibilidad", {"propuesta": EJEMPLO})  # también una propuesta@1
        self.assertIsNone(r["structuredContent"]["correccion"])
        r = self.rpc("leer_tokens", {"contenido": SHADCN, "archivo": "../../app/globals.css"})
        self.assertEqual(r["structuredContent"]["compacta"]["fondo"], "#ffffff")
        self.assertIn("globals.css", r["content"][0]["text"])
        self.assertTrue(self.rpc("revisar_accesibilidad", {"propuesta": {"fondo": "rojo"}}).get("isError"))


class TestAntesDespues(unittest.TestCase):
    def test_captura_galeria_y_juez(self):
        cap = (RAIZ / "herramientas" / "capturar.mjs").read_text(encoding="utf-8")
        self.assertIn("window.LAB.tuPagina.auditar()", cap)  # la misma revisión que «Revisar tu página»
        self.assertIn("reforzarPagina", cap)
        ignorados = (RAIZ / ".gitignore").read_text(encoding="utf-8")
        self.assertIn("galeria/", ignorados)
        self.assertIn("evals/capturas/", ignorados)
        pages = (RAIZ / ".github" / "workflows" / "pages.yml").read_text(encoding="utf-8")
        self.assertIn("node herramientas/capturar.mjs", pages)
        self.assertIn("cp -r galeria _site/", pages)
        self.assertIn("--capturas", (RAIZ / ".github" / "workflows" / "juez.yml").read_text(encoding="utf-8"))
        asis = (RAIZ / "laboratorio" / "asistente.js").read_text(encoding="utf-8")
        for api in ("L.ultimoExpres", "L.aplicarCompacta", "L.reforzarPagina"):
            self.assertIn(api, asis)

    def test_el_juez_ve_las_capturas(self):
        anonimas = {"P1": ("2026-12-consejo", "consejo", PROPUESTAS[0], 0), "P2": ("2026-12-plano", "plano", PROPUESTAS[-1], 4)}
        self.assertIsInstance(juez.contenido("Un brief", anonimas), str)
        with tempfile.TemporaryDirectory() as d:
            (pathlib.Path(d) / "2026-12-consejo").mkdir()
            (pathlib.Path(d) / "2026-12-consejo" / "0.png").write_bytes(b"\x89PNG\r\n\x1a\n")
            bloques = juez.contenido("Un brief", anonimas, pathlib.Path(d))
        self.assertEqual([b["type"] for b in bloques], ["text", "text", "image"])  # P2 no tiene captura: va solo en texto
        self.assertEqual(bloques[2]["source"]["media_type"], "image/png")


if __name__ == "__main__":
    unittest.main()
