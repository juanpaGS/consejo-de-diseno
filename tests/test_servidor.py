"""Tests del servidor local: arranca los dos puertos en memoria y les hace peticiones reales."""
import functools
import http.client
import http.server
import json
import pathlib
import sys
import tempfile
import threading
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))

import servidor  # noqa: E402


class Servidor(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        carpeta = pathlib.Path(cls.tmp.name) / "mi-web"
        (carpeta / ".git").mkdir(parents=True)
        (carpeta / ".git" / "config").write_text("secreto")
        (carpeta / "index.html").write_text("<!doctype html><html><head><title>Mía</title></head><body>hola</body></html>")
        (carpeta / "app.js").write_text("console.log(1)")
        (pathlib.Path(cls.tmp.name) / "fuera.txt").write_text("no debe verse")
        servidor.PROYECTOS.clear()
        servidor.PROYECTOS["mi-web"] = carpeta.resolve()
        cls.lab = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(servidor.Laboratorio, directory=str(servidor.RAIZ)))
        cls.proy = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(servidor.Proyectos, directory=str(servidor.RAIZ / "__no_existe__")))
        servidor.PUERTOS["lab"], servidor.PUERTOS["proyectos"] = cls.lab.server_port, cls.proy.server_port
        for s in (cls.lab, cls.proy):
            threading.Thread(target=s.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        for s in (cls.lab, cls.proy):
            s.shutdown()
            s.server_close()
        servidor.PROYECTOS.clear()
        cls.tmp.cleanup()

    def pedir(self, puerto, ruta, **cabeceras):
        cabeceras.setdefault("Host", f"localhost:{puerto}")
        c = http.client.HTTPConnection("127.0.0.1", puerto, timeout=5)
        c.request("GET", ruta, headers=cabeceras)
        r = c.getresponse()
        cuerpo = r.read()
        c.close()
        return r, cuerpo

    # --- Comprobaciones comunes ---
    def test_rechaza_host_ajeno(self):  # DNS rebinding
        r, _ = self.pedir(self.lab.server_port, "/laboratorio/", Host="atacante.test")
        self.assertEqual(r.status, 403)

    def test_nunca_sirve_ocultos_ni_listados(self):
        self.assertEqual(self.pedir(self.lab.server_port, "/.git/config")[0].status, 404)
        self.assertEqual(self.pedir(self.lab.server_port, "/herramientas/")[0].status, 404)
        self.assertEqual(self.pedir(self.proy.server_port, "/proyecto/mi-web/.git/config")[0].status, 404)

    def test_sirve_el_laboratorio(self):
        r, cuerpo = self.pedir(self.lab.server_port, "/laboratorio/index.html")
        self.assertEqual(r.status, 200)
        self.assertEqual(r.getheader("X-Content-Type-Options"), "nosniff")

    # --- API sólo para el laboratorio ---
    def test_api_responde_al_laboratorio(self):
        r, cuerpo = self.pedir(self.lab.server_port, "/api/proyectos", **{"Sec-Fetch-Site": "same-origin"})
        self.assertEqual(r.status, 200)
        datos = json.loads(cuerpo)
        self.assertEqual(datos[0]["nombre"], "mi-web")
        self.assertTrue(datos[0]["url"].endswith(f":{self.proy.server_port}/proyecto/mi-web/"))

    def test_api_rechaza_otras_webs(self):
        r, _ = self.pedir(self.lab.server_port, "/api/proyectos", Origin="https://atacante.test", **{"Sec-Fetch-Site": "cross-site"})
        self.assertEqual(r.status, 403)
        r, _ = self.pedir(self.lab.server_port, "/api/proyectos", Origin=f"http://localhost:{self.proy.server_port}", **{"Sec-Fetch-Site": "same-site"})
        self.assertEqual(r.status, 403, "tu proyecto (otro puerto) no debe poder usar la API")

    def test_api_errores_con_codigo(self):
        self.assertEqual(self.pedir(self.lab.server_port, "/api/pagina")[0].status, 400)
        r, cuerpo = self.pedir(self.lab.server_port, "/api/pagina?url=http://127.0.0.1/")
        self.assertEqual(r.status, 502)
        self.assertIn("públicas", json.loads(cuerpo)["error"])
        self.assertEqual(self.pedir(self.lab.server_port, "/api/nada")[0].status, 404)

    # --- Proyectos en su propio puerto (otro origen) ---
    def test_proyectos_solo_en_su_puerto(self):
        self.assertEqual(self.pedir(self.lab.server_port, "/proyecto/mi-web/")[0].status, 404)
        self.assertEqual(self.pedir(self.proy.server_port, "/laboratorio/index.html")[0].status, 404)

    def test_inyecta_el_motor_en_el_html(self):
        r, cuerpo = self.pedir(self.proy.server_port, "/proyecto/mi-web/")
        self.assertEqual(r.status, 200)
        self.assertIn(b'<head><script src="/__consejo/motor.js"></script>', cuerpo)
        r, cuerpo = self.pedir(self.proy.server_port, "/__consejo/motor.js")
        self.assertEqual(r.status, 200)
        self.assertIn(b"__consejoMotor", cuerpo)

    def test_no_sale_de_la_carpeta(self):
        for ruta in ["/proyecto/mi-web/../fuera.txt", "/proyecto/mi-web/..%2ffuera.txt", "/proyecto/otra/index.html"]:
            with self.subTest(ruta=ruta):
                r, cuerpo = self.pedir(self.proy.server_port, ruta)
                self.assertNotIn(b"no debe verse", cuerpo)
                self.assertNotEqual(r.status, 200)

    def test_cors_solo_para_el_laboratorio(self):
        r, _ = self.pedir(self.proy.server_port, "/proyecto/mi-web/app.js", Origin=f"http://localhost:{self.lab.server_port}")
        self.assertEqual(r.getheader("Access-Control-Allow-Origin"), f"http://localhost:{self.lab.server_port}")
        r, _ = self.pedir(self.proy.server_port, "/proyecto/mi-web/app.js", Origin="https://atacante.test")
        self.assertIsNone(r.getheader("Access-Control-Allow-Origin"))

    def test_ruta_proyecto(self):
        self.assertIsNone(servidor.ruta_proyecto("/proyecto/mi-web/../../etc/passwd"))
        self.assertIsNone(servidor.ruta_proyecto("/otra/cosa"))
        self.assertEqual(servidor.ruta_proyecto("/proyecto/mi-web/app.js").name, "app.js")

    def test_inyectar_motor_sin_head(self):
        self.assertTrue(servidor.inyectar_motor(b"<p>hola</p>").startswith(b"<script"))


if __name__ == "__main__":
    unittest.main()
