"""Hito 9 «comunidad»: postal, votos por enlace, torneo semanal, álbum del atlas y taller de fichas."""
import json
import pathlib
import re
import sys
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
import validar  # noqa: E402

LAB = RAIZ / "laboratorio"
COMUNIDAD = (LAB / "comunidad.js").read_text(encoding="utf-8")


class TestTallerIgualQueValidar(unittest.TestCase):
    """El taller revisa la ficha con las mismas reglas que herramientas/validar.py."""

    def test_mismos_obligatorios(self):
        m = re.search(r"const OBLIGATORIOS = (\[[^\]]+\]);", COMUNIDAD)
        self.assertEqual(json.loads(m.group(1)), validar.OBLIGATORIOS)

    def test_mismos_prefijos(self):
        m = re.search(r"const PREFIJOS = \{([^}]+)\};", COMUNIDAD)
        prefijos = dict(re.findall(r'(\w+): "([a-z]+-)"', m.group(1)))
        self.assertEqual(prefijos, validar.PREFIJOS)

    def test_mismas_palabras_en_positivo(self):
        m = re.search(r"const NEGATIVAS = /(.+)/i;", COMUNIDAD)
        self.assertEqual(m.group(1), validar.NEGATIVAS.pattern)

    def test_cada_palabra_tiene_su_alternativa_en_positivo(self):
        for palabra in ("debilidad", "desventajas", "contras", "evitar"):
            self.assertIn(f"{palabra}:", COMUNIDAD)


class TestPiezas(unittest.TestCase):
    def test_archivos_y_versiones(self):
        for f in ("comunidad.js", "postal.js", "torneo.html", "torneo.js"):
            self.assertTrue((LAB / f).is_file(), f)
        for f in ("taller.html", "taller.js"):
            self.assertTrue((RAIZ / "explorador" / f).is_file(), f)
        self.assertIn('"torneo.html"', (RAIZ / "herramientas" / "versionar.py").read_text(encoding="utf-8"))
        for pagina in ("index.html", "batalla.html", "torneo.html"):
            html = (LAB / pagina).read_text(encoding="utf-8")
            self.assertRegex(html, r'comunidad\.js\?v=[0-9a-f]{10}"', pagina)
            self.assertRegex(html, r'postal\.js\?v=[0-9a-f]{10}"', pagina)

    def test_lo_que_llega_por_enlace_se_sanea(self):
        for f in ("batalla.js", "torneo.js"):
            js = (LAB / f).read_text(encoding="utf-8")
            self.assertIn("C.leerVotos(", js, f)
            self.assertIn("esc(", js, f)
            self.assertNotIn("eval(", js, f)
        self.assertIn("ID_VOTANTE.test", COMUNIDAD)
        self.assertIn("MAX_VOTOS", COMUNIDAD)
        torneo = (LAB / "torneo.js").read_text(encoding="utf-8")
        self.assertIn("SEMANA.test", torneo)

    def test_sin_servidor(self):
        for f in ("comunidad.js", "postal.js", "torneo.js", "batalla.js"):
            js = (LAB / f).read_text(encoding="utf-8")
            self.assertNotRegex(js, r"fetch\([\"'`]https?://", f)
            self.assertNotIn('method: "POST"', js, f)

    def test_pages_publica_los_briefs_del_torneo(self):
        wf = (RAIZ / ".github" / "workflows" / "pages.yml").read_text(encoding="utf-8")
        self.assertIn("evals/briefs.json", wf)

    def test_el_laboratorio_pega_piezas_en_el_album(self):
        html = (LAB / "index.html").read_text(encoding="utf-8")
        self.assertIn("COMUNIDAD.anotarEnAlbum(", html)
        explorador = (RAIZ / "explorador" / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="album"', explorador)
        self.assertIn("taller.html", explorador)

    def test_torneo_con_ocho_voces(self):
        props = json.loads((RAIZ / "ejemplos" / "2026-12-consejo" / "propuestas.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len({p["voz"] for p in props}), 8, "el torneo necesita ocho voces distintas")


if __name__ == "__main__":
    unittest.main()
