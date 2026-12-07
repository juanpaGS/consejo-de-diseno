"""Tests de la demo pública: webs de ejemplo, flujo exprés, Pages y README bilingüe."""
import pathlib
import re
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
LAB = RAIZ / "laboratorio"


class TestDemo(unittest.TestCase):
    def test_las_webs_de_ejemplo_existen_y_son_propias(self):
        js = (LAB / "asistente.js").read_text(encoding="utf-8")
        demos = re.search(r"const DEMOS = \{([^}]*)\}", js).group(1)
        claves = re.findall(r"(\w+):", demos)
        self.assertEqual(len(claves), 3)
        for k in claves:
            html = (LAB / "demos" / f"{k}.html").read_text(encoding="utf-8")
            self.assertIn("marca inventada", html, f"{k}: debe declarar que es una marca inventada")
            self.assertNotRegex(html, r"<script", f"{k}: los ejemplos no llevan scripts")
            self.assertNotRegex(html, r"(src|href)=[\"']https?://", f"{k}: los ejemplos no cargan nada de fuera")

    def test_el_motor_sincroniza_el_scroll_para_comparar(self):
        motor = (LAB / "tu-pagina-motor.js").read_text(encoding="utf-8")
        self.assertIn('consejo: "scroll"', motor)
        self.assertIn('"desplazar"', motor)

    def test_simulaciones_de_vision(self):
        html = (LAB / "index.html").read_text(encoding="utf-8")
        for k in ("protanopia", "deuteranopia", "tritanopia"):
            self.assertIn(f'id="sim-{k}"', html)
            self.assertIn(f'option value="{k}"', html)
        for k in ("acromatopsia", "baja-vision", "zoom"):
            self.assertIn(f'data-sim="{k}"', html)

    def test_pages_publica_lo_necesario(self):
        wf = (RAIZ / ".github" / "workflows" / "pages.yml").read_text(encoding="utf-8")
        for carpeta in ("laboratorio", "explorador", "docs", "index.html"):
            self.assertIn(carpeta, wf)
        self.assertIn("grabar_demo.mjs", wf)

    def test_readme_bilingue_enlazado(self):
        es = (RAIZ / "README.md").read_text(encoding="utf-8")
        en = (RAIZ / "README.en.md").read_text(encoding="utf-8")
        self.assertIn("(README.en.md)", es)
        self.assertIn("(README.md)", en)
        self.assertIn("docs/demo.gif", es)
        self.assertIn("docs/demo.gif", en)
        self.assertTrue((RAIZ / "docs" / "demo.gif").is_file())
        # Los mismos comandos de instalación en los dos idiomas
        comando = "python3 consejo-de-diseno/herramientas/servidor.py --abrir"
        self.assertIn(comando, es)
        self.assertIn(comando, en)

    def test_servidor_acepta_abrir(self):
        srv = (RAIZ / "herramientas" / "servidor.py").read_text(encoding="utf-8")
        self.assertIn('"--abrir"', srv)


if __name__ == "__main__":
    unittest.main()
