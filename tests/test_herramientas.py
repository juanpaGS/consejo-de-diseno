"""Tests de las herramientas en Python (sin dependencias: unittest de la biblioteca estándar).

Ejecutar:  python3 -m unittest discover -s tests -v      (o simplemente: pytest)
"""
import pathlib
import socket
import sys
import unittest
from unittest import mock

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))

import analizar_web  # noqa: E402
import buscar  # noqa: E402


def resolucion(ip):
    """Simula getaddrinfo devolviendo siempre esa IP (sin tocar la red)."""
    familia = socket.AF_INET6 if ":" in ip else socket.AF_INET
    return lambda *a, **k: [(familia, socket.SOCK_STREAM, 6, "", (ip, 80))]


class Buscador(unittest.TestCase):
    def test_normalizar_quita_tildes_y_mayusculas(self):
        self.assertEqual(buscar.normalizar("Transición CINEMATOGRÁFICA"), "transicion cinematografica")

    def test_carga_toda_la_base(self):
        entradas = buscar.cargar()
        self.assertGreater(len(entradas), 500)
        ids = [e["id"] for e in entradas]
        self.assertEqual(len(ids), len(set(ids)), "hay ids repetidos")

    def test_el_nombre_pesa_mas_que_el_resumen(self):
        en_nombre = {"nombre": "Glitch digital", "resumen": "algo"}
        en_resumen = {"nombre": "Otra cosa", "resumen": "un efecto glitch"}
        self.assertGreater(buscar.puntuar(en_nombre, ["glitch"], "glitch"), buscar.puntuar(en_resumen, ["glitch"], "glitch"))

    def test_la_raiz_de_una_palabra_tambien_cuenta(self):
        self.assertGreater(buscar.puntuar({"nombre": "Corte cinematico"}, ["cinematografica"], ""), 0)


class SeguridadURL(unittest.TestCase):
    """analizar_web sólo debe leer webs públicas (nunca la red local del usuario)."""

    def bloquea(self, ip):
        with mock.patch.object(socket, "getaddrinfo", resolucion(ip)):
            with self.assertRaises(analizar_web.ErrorAnalisis):
                analizar_web.comprobar_url("http://ejemplo.test/")

    def test_bloquea_redes_privadas_y_especiales(self):
        for ip in ["127.0.0.1", "10.1.2.3", "192.168.1.1", "172.16.0.5", "169.254.169.254",
                   "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "::ffff:127.0.0.1", "fc00::1", "224.0.0.1"]:
            with self.subTest(ip=ip):
                self.bloquea(ip)

    def test_permite_ip_publica(self):
        with mock.patch.object(socket, "getaddrinfo", resolucion("93.184.216.34")):
            self.assertEqual(analizar_web.comprobar_url("https://ejemplo.test/"), "https://ejemplo.test/")

    def test_solo_http_y_https(self):
        for url in ["ftp://ejemplo.test/", "file:///etc/passwd", "javascript:alert(1)", "https://"]:
            with self.subTest(url=url), self.assertRaises(analizar_web.ErrorAnalisis):
                analizar_web.comprobar_url(url)

    def test_la_conexion_usa_la_ip_comprobada(self):
        # Contra el «DNS rebinding»: se conecta a la IP validada, no se vuelve a resolver
        conexion = analizar_web._ConexionHTTP("ejemplo.test", 80, timeout=1)
        with mock.patch.object(socket, "getaddrinfo", resolucion("93.184.216.34")), \
                mock.patch.object(socket, "create_connection") as crear:
            conexion.connect()
        self.assertEqual(crear.call_args[0][0], ("93.184.216.34", 80))


class Analisis(unittest.TestCase):
    HTML = """<!doctype html><html><head><title>Estudio Nimbo · Cerámica</title></head>
      <body><nav><a href="/">Inicio</a><a href="/obra">Obra</a></nav>
      <h1>Objetos que respiran</h1><p>Piezas hechas a mano.</p><a class="btn" href="/tienda">Ver colección</a></body></html>"""
    CSS = """body { background:#f4efe6; color:#1b1916; font-family:"Fraunces", serif; }
      .btn { background:#c2410c; border-radius:12px; transition: transform .3s; }
      @keyframes entra { from { opacity:0 } }"""

    def test_extrae_titular_colores_y_fuentes(self):
        a = analizar_web.analizar(self.HTML, self.CSS)
        self.assertEqual(a["h1"], "Objetos que respiran")
        self.assertIn("#c2410c", a["colores"])
        self.assertIn("Fraunces", a["tipografias"])
        self.assertEqual(a["animaciones"], 1)
        self.assertEqual(a["transiciones"], 1)


if __name__ == "__main__":
    unittest.main()
