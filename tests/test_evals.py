"""Tests de las evaluaciones: briefs fijos, métricas deterministas y ejecuciones de ejemplos/."""
import json
import pathlib
import re
import sys
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "evals"))
sys.path.insert(0, str(RAIZ / "herramientas"))
import metricas  # noqa: E402
import ejecutar  # noqa: E402
import contrato  # noqa: E402


class TestBriefs(unittest.TestCase):
    def test_veinte_briefs_fijos_y_productos_reales(self):
        datos = json.loads((RAIZ / "evals" / "briefs.json").read_text(encoding="utf-8"))
        briefs = datos["briefs"]
        self.assertEqual(len(briefs), 20)
        self.assertEqual(len({b["id"] for b in briefs}), 20)
        ids = contrato.ids_de_la_base()
        for b in briefs:
            self.assertRegex(b["id"], r"^b\d\d-[a-z0-9-]+$")
            self.assertIn(b["producto"], ids, b["id"])
            self.assertGreater(len(b["brief"]), 40)


class TestMetricas(unittest.TestCase):
    def test_contraste_y_delta(self):
        self.assertAlmostEqual(metricas.contraste("#000000", "#ffffff"), 21, places=2)
        self.assertEqual(metricas.delta_e("#abcdef", "#abcdef"), 0)
        self.assertGreater(metricas.delta_e("#000000", "#ffffff"), 99)

    def test_banderas(self):
        tipica = {"fondo": "#ffffff", "texto": "#111111", "acento": "#6d28d9", "display": "Inter",
                  "radio_px": 12, "easing": "ease-in-out"}
        self.assertEqual(metricas.de_propuesta(tipica)["banderas"], list(metricas.BANDERAS))
        propia = {"fondo": "#f4efe6", "texto": "#1c1a17", "acento": "#b3401e", "display": "Fraunces",
                  "radio_px": 2, "easing": "cubic-bezier(0.16, 1, 0.3, 1)"}
        self.assertEqual(metricas.de_propuesta(propia)["banderas"], [])

    def test_colores_invalidos(self):
        self.assertFalse(metricas.de_propuesta({"fondo": "blanco", "texto": "#000000", "acento": "#ff0000"})["valida"])

    def test_iguales_no_divergen(self):
        p = {"fondo": "#f4efe6", "texto": "#1c1a17", "acento": "#b3401e", "display": "Fraunces"}
        self.assertEqual(metricas.de_grupo([p, p, p])["divergencia"], 0)


class TestEjecuciones(unittest.TestCase):
    def test_manifiestos_completos(self):
        for d in (RAIZ / "ejemplos").iterdir():
            if not d.is_dir():
                continue
            m = json.loads((d / "manifest.json").read_text(encoding="utf-8"))
            for k in ("condicion", "modelo", "commit", "fecha", "briefs", "metodo"):
                self.assertIn(k, m, d.name)
            self.assertIn(m["condicion"], ("consejo", "plano"))
            props = json.loads((d / "propuestas.json").read_text(encoding="utf-8"))
            self.assertEqual({p["brief"] for p in props}, set(m["briefs"]), d.name)

    def test_consejo_en_umbrales_y_tabla_al_dia(self):
        runs, texto = ejecutar.calcular()
        self.assertEqual(ejecutar.comprobar(runs, texto), [])

    def test_resultados_json_al_dia(self):
        runs, _ = ejecutar.calcular()
        guardado = json.loads((RAIZ / "evals" / "resultados.json").read_text(encoding="utf-8"))
        self.assertEqual(json.loads(json.dumps(runs)), guardado)

    def test_umbrales_iguales_en_ci(self):
        ci = (RAIZ / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
        self.assertIn("evals/ejecutar.py --comprobar", ci)


class TestBatallaYE2E(unittest.TestCase):
    def test_batalla_sanea_lo_que_llega_por_el_enlace(self):
        js = (RAIZ / "laboratorio" / "batalla.js").read_text(encoding="utf-8")
        for k in ("function limpiar", "HEX.test", "esc(", "DecompressionStream", "NOMBRE.test"):
            self.assertIn(k, js)
        self.assertNotIn("eval(", js)

    def test_pages_publica_los_ejemplos(self):
        wf = (RAIZ / ".github" / "workflows" / "pages.yml").read_text(encoding="utf-8")
        self.assertIn("ejemplos", wf)

    def test_e2e_instala_solo_en_ci(self):
        wf = (RAIZ / ".github" / "workflows" / "e2e.yml").read_text(encoding="utf-8")
        self.assertIn("--no-save", wf)
        self.assertFalse((RAIZ / "package.json").exists(), "el repositorio sigue sin dependencias")
        spec = (RAIZ / "tests" / "e2e" / "laboratorio.spec.mjs").read_text(encoding="utf-8")
        for k in ("AxeBuilder", "keyboard.press", "toHaveScreenshot"):
            self.assertIn(k, spec)


class TestGemelas(unittest.TestCase):
    def test_mismas_banderas_y_fuentes_en_js(self):
        js = (RAIZ / "laboratorio" / "metricas.js").read_text(encoding="utf-8")
        for b in metricas.BANDERAS:
            self.assertIn(f'"{b}"', js)
        for f in metricas.FUENTES_GENERICAS:
            self.assertIn(f'"{f}"', js)
        self.assertIn(metricas.PREFIJOS.pattern.strip("^$"), js)


if __name__ == "__main__":
    unittest.main()
