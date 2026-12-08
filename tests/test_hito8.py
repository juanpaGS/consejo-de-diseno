"""Hito 8 (plataforma): aplicar tokens al proyecto real, MCP completo, comando único y guardián de diseño."""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
sys.path.insert(0, str(RAIZ))
import aplicar_tokens  # noqa: E402
import guardian  # noqa: E402
import mcp_servidor  # noqa: E402
from consejo_de_diseno import cli  # noqa: E402

EJEMPLO = json.loads((RAIZ / "docs" / "ejemplos" / "propuesta-ejemplo.json").read_text(encoding="utf-8"))
NODE = shutil.which("node")

SHADCN = """@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --primary: 222.2 47.4% 11.2%;
    --primary-foreground: 210 40% 98%;
    --radius: 0.5rem;
    --chart-1: 12 76% 61%;
  }
  .dark {
    --background: 222.2 84% 4.9%;
  }
}
"""


@unittest.skipUnless(NODE, "hace falta Node (el generador de tokens es tokens.js)")
class TestAplicarTokens(unittest.TestCase):
    def test_shadcn_conserva_el_formato_y_el_modo_oscuro(self):
        r = aplicar_tokens.aplicar(EJEMPLO, SHADCN, "globals.css")
        self.assertEqual(r["tipo"], "css")
        por = {(c["nombre"], c["modo"]): c for c in r["cambios"]}
        self.assertRegex(por[("--background", "claro")]["despues"], r"^[\d.]+ [\d.]+% [\d.]+%$", "canales HSL como antes")
        self.assertEqual(por[("--primary-foreground", "claro")]["papel"], "sobre-acento")
        self.assertIn(("--background", "oscuro"), por)
        self.assertNotIn("--chart-1", [c["nombre"] for c in r["cambios"]], "lo que no tiene papel no se toca")
        self.assertIn("--fuente-display", r["contenido"], "lo que falta se añade dentro de :root")
        self.assertNotIn("--espacio-1", r["contenido"], "si el proyecto ya tiene tema, sin ruido")
        self.assertTrue(r["diff"].startswith("--- a/globals.css"))

    def test_tailwind4_oklch(self):
        r = aplicar_tokens.aplicar(EJEMPLO, '@import "tailwindcss";\n@theme {\n  --color-primary: oklch(0.62 0.19 260);\n}\n', "app.css")
        self.assertEqual(r["tipo"], "tailwind4")
        self.assertTrue(r["cambios"][0]["despues"].startswith("oklch("))

    def test_tailwind3_extiende_sin_pisar(self):
        cfg = 'module.exports = {\n  theme: {\n    extend: {\n      colors: {\n        marca: "#123456",\n      },\n    },\n  },\n};\n'
        r = aplicar_tokens.aplicar(EJEMPLO, cfg, "tailwind.config.js")
        self.assertEqual(r["tipo"], "tailwind3")
        self.assertIn('marca: "#123456"', r["contenido"])
        self.assertIn('acento: "#', r["contenido"])
        self.assertEqual(r["contenido"].count("colors:"), 1, "las entradas van dentro del grupo existente")
        if NODE:
            subprocess.run([NODE, "-e", r["contenido"].replace("module.exports =", "const x =")], check=True)

    def test_scss_y_css_minificado(self):
        r = aplicar_tokens.aplicar(EJEMPLO, "$primary: #6d28d9 !default;\n$body-bg: #fff;\n", "_vars.scss")
        self.assertIn("!default", r["contenido"])
        self.assertEqual({c["papel"] for c in r["cambios"]}, {"acento", "fondo"})
        r = aplicar_tokens.aplicar(EJEMPLO, ":root{--primary:#6d28d9;--background:#fff}", "m.css")
        self.assertIn("--background:#f4efe6;", r["contenido"], "la última declaración se cierra antes de añadir")

    def test_no_pisa_referencias_y_un_css_vacio_recibe_el_tema(self):
        r = aplicar_tokens.aplicar(EJEMPLO, ":root { --primary: var(--blue-600); }\n", "a.css")
        self.assertFalse([c for c in r["cambios"] if c["nombre"] == "--primary"])
        r = aplicar_tokens.aplicar(EJEMPLO, "body { margin: 0 }\n", "a.css")
        self.assertIn("--color-fondo", r["contenido"])
        self.assertIn("prefers-color-scheme: dark", r["contenido"])


class TestMCPCompleto(unittest.TestCase):
    def rpc(self, metodo, params=None):
        return mcp_servidor.responder({"jsonrpc": "2.0", "id": 1, "method": metodo, "params": params or {}})

    def test_voces_como_prompts(self):
        nombres = {p["name"] for p in self.rpc("prompts/list")["result"]["prompts"]}
        self.assertIn("consejo", nombres)
        self.assertEqual(nombres - {"consejo"}, {f.stem for f in (RAIZ / "agents").glob("*.md")})
        r = self.rpc("prompts/get", {"name": "minimalista-ma", "arguments": {"brief": "app de meditación"}})["result"]
        self.assertIn("app de meditación", r["messages"][0]["content"]["text"])
        self.assertEqual(self.rpc("prompts/get", {"name": "consejo"})["error"]["code"], -32602)
        self.assertEqual(self.rpc("prompts/get", {"name": "nadie", "arguments": {"brief": "x"}})["error"]["code"], -32602)

    def test_fichas_como_resources_paginadas(self):
        uris, cursor = [], None
        for _ in range(20):
            r = self.rpc("resources/list", {"cursor": cursor} if cursor else {})["result"]
            uris += [x["uri"] for x in r["resources"]]
            cursor = r.get("nextCursor")
            if not cursor:
                break
        self.assertIn("consejo://ficha/est-glitch", uris)
        self.assertIn("consejo://doc/formato-propuesta", uris)
        self.assertEqual(len(uris), len(set(uris)))
        leido = self.rpc("resources/read", {"uri": "consejo://ficha/est-glitch"})["result"]["contents"][0]
        self.assertEqual(json.loads(leido["text"])["id"], "est-glitch")
        self.assertIn("error", self.rpc("resources/read", {"uri": "consejo://doc/../../SECURITY"}))
        self.assertEqual(self.rpc("resources/templates/list")["result"]["resourceTemplates"][0]["uriTemplate"], "consejo://ficha/{id}")

    @unittest.skipUnless(NODE, "hace falta Node")
    def test_herramienta_aplicar_tokens(self):
        r = self.rpc("tools/call", {"name": "aplicar_tokens", "arguments": {"propuesta": EJEMPLO, "contenido": SHADCN, "archivo": "../../x/globals.css"}})["result"]
        self.assertFalse(r["isError"])
        self.assertIn("--- a/globals.css", r["structuredContent"]["diff"], "solo el nombre, nunca la ruta")


class TestComandoUnico(unittest.TestCase):
    def test_pyproject_y_lanzador(self):
        import tomllib
        cfg = tomllib.loads((RAIZ / "pyproject.toml").read_text(encoding="utf-8"))
        self.assertEqual(cfg["project"]["scripts"]["consejo"], "consejo_de_diseno.cli:main")
        from consejo_de_diseno import __version__
        self.assertEqual(cfg["project"]["version"], __version__)
        for origen in cfg["tool"]["hatch"]["build"]["targets"]["wheel"]["force-include"]:
            self.assertTrue((RAIZ / origen).exists(), origen)
        for script, _ in cli.COMANDOS.values():
            self.assertTrue((RAIZ / "herramientas" / script).is_file(), script)

    def test_ayuda_version_y_comando_desconocido(self):
        r = subprocess.run([sys.executable, "-m", "consejo_de_diseno", "--version"], cwd=RAIZ, capture_output=True, text=True)
        self.assertEqual(r.stdout.strip(), cli.__version__)
        r = subprocess.run([sys.executable, "-m", "consejo_de_diseno", "nada"], cwd=RAIZ, capture_output=True, text=True)
        self.assertEqual(r.returncode, 2)
        self.assertEqual(json.loads(subprocess.run([sys.executable, "-m", "consejo_de_diseno", "config-mcp"], cwd=RAIZ, capture_output=True,
                                                   text=True).stdout)["mcpServers"]["consejo-de-diseno"]["command"], "consejo-mcp")


class TestGuardian(unittest.TestCase):
    CSS = (":root { --marca: #b3401e; }\n"
           "body { font-family: Inter, sans-serif; color: #999999; background: #ffffff; }\n"
           ".boton { transition: transform 300ms ease; }\n"
           ".boton:focus { outline: none; }\n"
           ".nota { font-size: 10px; }\n")

    def test_encuentra_lo_que_se_puede_pulir(self):
        h = guardian.revisar_texto("app.css", self.CSS, None, guardian.paleta(EJEMPLO), hay_serena=False)
        reglas = {x["regla"] for x in h}
        self.assertEqual(reglas, {"color-suelto", "contraste", "foco", "movimiento-sereno", "texto-diminuto", "tipografia"})
        self.assertFalse([x for x in h if x["que"] == "#b3401e" and x["linea"] == 1], "las definiciones de variables no cuentan")
        self.assertTrue(any("sobre-acento" in x["sugerencia"] for x in h if x["que"] == "#ffffff"))
        html = guardian.revisar_texto("a.html", '<img src="a.png"><img alt="" src="b.png">', None, {}, True)
        self.assertEqual([x["regla"] for x in html], ["img-alt"])

    def test_solo_lineas_nuevas_y_estricto(self):
        h = guardian.revisar_texto("app.css", self.CSS, {5}, {}, hay_serena=True)
        self.assertEqual({x["regla"] for x in h}, {"texto-diminuto"})
        with tempfile.TemporaryDirectory() as d:
            f = pathlib.Path(d, "app.css")
            f.write_text(self.CSS, encoding="utf-8")
            entorno = {k: v for k, v in os.environ.items() if not k.startswith("GITHUB_")}
            r = subprocess.run([sys.executable, str(RAIZ / "herramientas" / "guardian.py"), str(f), "--estricto"], capture_output=True, text=True, env=entorno)
            self.assertEqual(r.returncode, 1)
            self.assertIn("Ideas para pulir", r.stdout)
            f.write_text(":root { --x: #fff; }\nbody { color: var(--x); }\n", encoding="utf-8")
            r = subprocess.run([sys.executable, str(RAIZ / "herramientas" / "guardian.py"), str(f), "--estricto"], capture_output=True, text=True, env=entorno)
            self.assertEqual(r.returncode, 0)
            self.assertIn("Todo en verde", r.stdout)

    def test_la_action_no_mete_entradas_en_el_shell(self):
        texto = (RAIZ / "action.yml").read_text(encoding="utf-8")
        for bloque in texto.split("run: |")[1:]:
            cuerpo = bloque.split("\n    - ")[0]
            self.assertNotIn("${{", cuerpo, "las entradas van por env, nunca interpoladas en el script")


if __name__ == "__main__":
    unittest.main()
