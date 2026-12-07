"""Cobertura del laboratorio: lo que el atlas promete, ¿se puede ver en vivo?

Cada pieza que el laboratorio dice saber pintar (SOPORTE en index.html, reflejado en soportados.json)
tiene que existir en el atlas, tener su CSS y, si es un estilo, su kit con piezas válidas. La cobertura
no puede bajar de los mínimos. Para ver qué falta: python3 herramientas/cobertura.py
"""
import json
import pathlib
import sys
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
import cobertura  # noqa: E402

# Mínimos (piezas jugables / entradas del atlas). Subirlos es bienvenido; bajarlos, no.
MINIMOS = {"estilo": 0.85, "layout": 1.0, "color": 1.0, "tipografia": 0.35, "movimiento": 0.2, "transicion": 0.3, "efecto": 0.3, "interaccion": 0.2}


class TestCobertura(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = cobertura.html()
        cls.atlas = cobertura.atlas()
        cls.s = cobertura.soporte(cls.html)
        cls.k = cobertura.kits(cls.html)

    def test_soportados_json_refleja_el_laboratorio(self):
        sop = json.loads((RAIZ / "laboratorio" / "soportados.json").read_text(encoding="utf-8"))
        for g, ids in self.s.items():
            if g != "color":
                self.assertEqual(sop[g], ids, f"soportados.json no coincide con SOPORTE.{g}")

    def test_cada_pieza_existe_en_el_atlas(self):
        for g, ids in self.s.items():
            self.assertEqual(len(ids), len(set(ids)), f"hay ids repetidos en {g}")
            for i in ids:
                self.assertIn(i, self.atlas, f"{i} no está en conocimiento/")
                self.assertEqual(self.atlas[i]["categoria"], g, f"{i} no es de la categoría {g}")

    def test_estilos_y_layouts_tienen_css(self):
        for i in self.s["estilo"]:
            self.assertIn(f'[data-estilo="{i}"]', self.html, f"{i} no tiene CSS")
        for i in self.s["layout"]:
            self.assertIn(f'[data-layout="{i}"]', self.html, f"{i} no tiene CSS")

    def test_cada_estilo_tiene_un_kit_valido(self):
        for est in self.s["estilo"]:
            self.assertIn(est, self.k, f"{est} no tiene kit")
            kit = self.k[est]
            for g, v in zip(["tipografia", "color", "layout", "movimiento", "transicion"], kit[:5]):
                self.assertIn(v, self.s[g], f"el kit de {est} usa {v}, que no es un {g} jugable")
            self.assertLessEqual(set(kit[5]), set(self.s["efecto"]), est)
            self.assertLessEqual(set(kit[6]), set(self.s["interaccion"]), est)
        self.assertEqual(set(self.k) - set(self.s["estilo"]), set(), "hay kits de estilos que no están en SOPORTE")

    def test_la_cobertura_no_baja(self):
        for f in cobertura.informe():
            self.assertGreaterEqual(f["cobertura"], MINIMOS[f["categoria"]], f"la cobertura de {f['categoria']} bajó: {f}")


if __name__ == "__main__":
    unittest.main()
