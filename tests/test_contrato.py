"""Tests del contrato de propuesta (herramientas/contrato.py) y del versionado de caché."""
import copy
import json
import pathlib
import sys
import tempfile
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
import contrato  # noqa: E402
import versionar  # noqa: E402

EJEMPLO = json.loads((RAIZ / "docs" / "ejemplos" / "propuesta-ejemplo.json").read_text(encoding="utf-8"))


class TestContrato(unittest.TestCase):
    def setUp(self):
        self.ids = contrato.ids_de_la_base()
        self.voces = contrato.voces()

    def test_el_ejemplo_es_valido(self):
        self.assertEqual(contrato.validar(EJEMPLO, self.ids, self.voces), [])

    def test_el_pasaporte_se_vuelve_a_medir(self):
        self.assertIn("evidencia", EJEMPLO)
        p = copy.deepcopy(EJEMPLO)
        p["evidencia"]["sello"] = 40
        p["evidencia"]["banderas"] = ["fondo_blanco"]
        problemas = " | ".join(contrato.validar(p, self.ids, self.voces))
        self.assertIn("evidencia.sello", problemas)
        self.assertIn("evidencia.banderas", problemas)
        p["evidencia"]["metodo"] = "otro"
        self.assertIn("evidencia.metodo", " ".join(contrato.validar(p, self.ids, self.voces)))
        sin = copy.deepcopy(EJEMPLO)
        del sin["evidencia"]
        self.assertEqual(contrato.validar(sin, self.ids, self.voces), [])

    def test_contraste_como_wcag(self):
        self.assertAlmostEqual(contrato.contraste("#000000", "#ffffff"), 21, places=1)
        self.assertEqual(contrato.contraste("#abc", "#aabbcc"), 1)

    def test_detecta_id_inexistente_y_voz_desconocida(self):
        p = copy.deepcopy(EJEMPLO)
        p["conceptos"].append("est-no-existe-nunca")
        p["voz"] = "voz-inventada"
        problemas = " | ".join(contrato.validar(p, self.ids, self.voces))
        self.assertIn("no existe en la base", problemas)
        self.assertIn("Voz desconocida", problemas)

    def test_detecta_contraste_insuficiente(self):
        p = copy.deepcopy(EJEMPLO)
        p["tokens"]["color"]["texto"]["$value"] = "#dddddd"
        self.assertTrue(any("Contraste texto/fondo" in x for x in contrato.validar(p, self.ids)))

    def test_hibrido_necesita_origen(self):
        p = copy.deepcopy(EJEMPLO)
        p["voz"] = "hibrido"
        self.assertTrue(any("origen" in x for x in contrato.validar(p, self.ids, self.voces)))
        p["origen"] = ["tipografo-suizo", "retrofuturista"]
        self.assertEqual(contrato.validar(p, self.ids, self.voces), [])

    def test_token_sin_value(self):
        p = copy.deepcopy(EJEMPLO)
        p["tokens"]["radio"]["base"] = {"$type": "dimension"}
        self.assertTrue(any("falta $value" in x for x in contrato.validar(p)))

    def test_lee_bloques_json_de_un_markdown(self):
        md = "# Consejo\n\nTexto…\n\n```json\n" + json.dumps(EJEMPLO) + "\n```\n\n```json\n{\"otra\": 1}\n```\n"
        with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False, encoding="utf-8") as f:
            f.write(md)
        try:
            self.assertEqual(len(contrato.propuestas_de(f.name)), 1)
            self.assertEqual(contrato.main([f.name]), 0)
        finally:
            pathlib.Path(f.name).unlink()

    def test_misma_regex_de_prefijos_que_el_laboratorio(self):
        js = (RAIZ / "laboratorio" / "tokens.js").read_text(encoding="utf-8")
        self.assertIn(contrato.PREFIJOS.pattern, js)


class TestVersionar(unittest.TestCase):
    def test_las_versiones_estan_al_dia(self):
        for nombre in versionar.DONDE:
            texto = (versionar.LAB / nombre).read_text(encoding="utf-8")
            self.assertEqual(versionar.actualizar(texto), texto, f"Ejecuta herramientas/versionar.py ({nombre})")

    def test_ignora_archivos_que_no_existen(self):
        self.assertEqual(versionar.actualizar('src="no-existe.js?v=3"'), 'src="no-existe.js?v=3"')


if __name__ == "__main__":
    unittest.main()
