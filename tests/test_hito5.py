"""Tests del hito 5: búsqueda híbrida, servidor MCP y consejo en vivo (sin llamar a ningún modelo)."""
import base64
import functools
import http.client
import http.server
import json
import pathlib
import subprocess
import sys
import threading
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
import busqueda  # noqa: E402
import consejo_vivo  # noqa: E402
import mcp_servidor  # noqa: E402
import servidor  # noqa: E402

# Consultas de referencia: el id esperado tiene que salir entre los 5 primeros.
REFERENCIA = {
    "transicion cinematografica": "tra-corte-cinematico",
    "cinematic transition": "tra-corte-cinematico",
    "glitch": "est-glitch",
    "animacion de numeros": "mov-contador-rodante",
    "tienda de ceramica": "pro-ecommerce-artesanal",
    "scroll parallax": "mov-scroll-parallax",
    "paleta calida tierra": "col-tierra-calida",
    "brutalism": "est-brutalismo-web",
    "glassmorphism": "est-glassmorphism",
    "minimalismo japones": "est-minimalismo-ma",
    "neon cyberpunk": "est-cyberpunk",
    "dashboard datos": "lay-dashboard-denso",
    "tipografia gigante": "lay-tipografico-gigante",
    "microinteraccion boton": "int-boton-magnetico",
    "glasmorfismo": "est-glassmorphism",  # con errata: los trigramas la toleran
}


class TestBusqueda(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ix = busqueda.Indice()

    def test_consultas_de_referencia(self):
        fallos = []
        for q, esperado in REFERENCIA.items():
            ids = [e["id"] for e in self.ix.buscar(q, 5)]
            if esperado not in ids:
                fallos.append(f"{q!r}: {ids}")
        self.assertEqual(fallos, [])

    def test_filtros(self):
        r = self.ix.buscar("lujo", 5, categoria="estilo")
        self.assertTrue(r and all(e["categoria"] == "estilo" for e in r))
        r = self.ix.buscar("neon", 5, agente="retrofuturista")
        self.assertTrue(r and all("retrofuturista" in e.get("agentes_afines", []) for e in r))

    def test_nada_sin_sentido(self):
        self.assertEqual(self.ix.buscar("zzqxw", 5), [])


class TestMCP(unittest.TestCase):
    def rpc(self, *mensajes):
        entrada = "\n".join(json.dumps(m) for m in mensajes) + "\n"
        r = subprocess.run([sys.executable, str(RAIZ / "herramientas" / "mcp_servidor.py")], input=entrada,
                           capture_output=True, text=True, timeout=60)
        return [json.loads(l) for l in r.stdout.splitlines() if l.strip()]

    def test_protocolo_completo(self):
        res = self.rpc(
            {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "t", "version": "0"}}},
            {"jsonrpc": "2.0", "method": "notifications/initialized"},
            {"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
            {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "buscar", "arguments": {"consulta": "glitch", "limite": 3}}},
            {"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "ficha", "arguments": {"id": "est-glitch"}}},
            {"jsonrpc": "2.0", "id": 5, "method": "tools/call", "params": {"name": "ficha", "arguments": {"id": "est-no-existe"}}},
            {"jsonrpc": "2.0", "id": 6, "method": "nada"},
        )
        por_id = {r["id"]: r for r in res}
        self.assertEqual(len(res), 6, "las notificaciones no tienen respuesta")
        self.assertEqual(por_id[1]["result"]["protocolVersion"], "2025-06-18")
        nombres = {t["name"] for t in por_id[2]["result"]["tools"]}
        self.assertEqual(nombres, {"buscar", "ficha", "analizar_web", "exportar_tokens", "aplicar_tokens", "leer_tokens", "revisar_accesibilidad"})
        self.assertIn("est-glitch", por_id[3]["result"]["content"][0]["text"])
        self.assertEqual(por_id[4]["result"]["structuredContent"]["entrada"]["id"], "est-glitch")
        self.assertTrue(por_id[5]["result"]["isError"])
        self.assertEqual(por_id[6]["error"]["code"], -32601)

    def test_version_de_protocolo_desconocida(self):
        r = mcp_servidor.responder({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "1999-01-01"}})
        self.assertEqual(r["result"]["protocolVersion"], mcp_servidor.PROTOCOLOS[0])

    def test_analizar_web_no_entra_en_redes_privadas(self):
        r = mcp_servidor.responder({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                                    "params": {"name": "analizar_web", "arguments": {"url": "http://127.0.0.1:8000/"}}})
        self.assertTrue(r["result"]["isError"])

    @unittest.skipUnless(__import__("shutil").which("node"), "hace falta Node")
    def test_exportar_tokens_corrige_contraste(self):
        r = mcp_servidor.responder({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "exportar_tokens", "arguments": {
            "formato": "propuesta", "propuesta": {"fondo": "#ffffff", "texto": "#cccccc", "acento": "#b3401e", "display": "Fraunces", "body": "Inter"}}}})
        p = json.loads(r["result"]["content"][0]["text"])
        sys.path.insert(0, str(RAIZ / "herramientas"))
        import contrato
        self.assertEqual(contrato.validar(p), [], "el texto gris claro se corrige hasta AA")

    def test_plugin_registra_el_servidor(self):
        cfg = json.loads((RAIZ / ".mcp.json").read_text())
        self.assertIn("mcp_servidor.py", " ".join(cfg["mcpServers"]["consejo-de-diseno"]["args"]))


class TestConsejoVivo(unittest.TestCase):
    def test_limpia_y_fundamenta_con_ids_reales(self):
        bruto = {"propuestas": [
            {"voz": "artesano-organico", "nombre": "Barro", "concepto": "hecho a mano, papel y tierra", "fondo": "#F4EFE6", "texto": "#1c1a17",
             "acento": "#b3401e", "superficie": "#ebe6de", "display": "Fraunces", "body": "Inter", "peso": 600, "radio_px": 4,
             "sombra": "none", "easing": "cubic-bezier(0.16, 1, 0.3, 1)", "duracion_ms": [300, 900], "por_que": "calidez"},
            {"voz": "voz-inventada", "nombre": "X", "concepto": "y", "fondo": "rojo", "texto": "#000000", "acento": "#ff0000",
             "superficie": "#ffffff", "display": "A", "body": "B", "peso": 400, "radio_px": 0, "sombra": "none", "easing": "ease",
             "duracion_ms": [], "por_que": "z"}]}
        ids = consejo_vivo.busqueda.Indice()
        todos = {e["id"] for e in ids.entradas}
        r = consejo_vivo.limpiar(bruto, consejo_vivo.voces())
        self.assertEqual(len(r["propuestas"]), 1, "la de colores inválidos se descarta")
        p = r["propuestas"][0]
        self.assertEqual(p["fondo"], "#f4efe6")
        self.assertTrue(p["conceptos"] and set(p["conceptos"]) <= todos)

    def test_voz_desconocida_pasa_a_hibrido(self):
        p = {"voz": "inventada", "nombre": "N", "concepto": "c", "fondo": "#000000", "texto": "#ffffff", "acento": "#ff3d00",
             "superficie": "#111111", "display": "Anton", "body": "Inter", "peso": 700, "radio_px": 0, "sombra": "none",
             "easing": "linear", "duracion_ms": [100], "por_que": "p"}
        r = consejo_vivo.limpiar({"propuestas": [p]}, consejo_vivo.voces())
        self.assertEqual(r["propuestas"][0]["voz"], "hibrido")
        self.assertEqual(r["propuestas"][0]["duracion_ms"], [100, 100])

    def test_captura_valida_y_rechazos(self):
        png = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 32).decode()
        self.assertEqual(consejo_vivo.leer_imagen(png)[0], "image/png")
        for mala in ("data:image/svg+xml;base64,PHN2Zz4=", "data:text/html;base64,PGI+", "https://x/y.png"):
            with self.assertRaises(consejo_vivo.ErrorConsejo):
                consejo_vivo.leer_imagen(mala)

    def test_elige_tres_voces_distintas(self):
        v = consejo_vivo.elegir_voces("tienda de cerámica hecha a mano")
        self.assertEqual(len(set(v)), 3)
        self.assertTrue(set(v) <= consejo_vivo.ARTISTAS())

    def test_esquema_pide_lectura_solo_con_captura(self):
        self.assertNotIn("lectura", consejo_vivo.esquema(False)["properties"])
        self.assertIn("lectura", consejo_vivo.esquema(True)["required"])


class TestServidorConsejo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.lab = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(servidor.Laboratorio, directory=str(servidor.RAIZ)))
        servidor.PUERTOS["lab"] = cls.lab.server_port
        threading.Thread(target=cls.lab.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.lab.shutdown()
        cls.lab.server_close()
        servidor.CLAVE["claude"] = None

    def post(self, ruta, cuerpo, origen=None, tipo="application/json"):
        p = self.lab.server_port
        cab = {"Host": f"localhost:{p}", "Content-Type": tipo}
        if origen is not False:
            cab["Origin"] = origen or f"http://localhost:{p}"
        datos = json.dumps(cuerpo).encode()
        c = http.client.HTTPConnection("127.0.0.1", p, timeout=5)
        c.request("POST", ruta, body=datos, headers=cab)
        r = c.getresponse()
        cuerpo = r.read()
        c.close()
        return r.status, json.loads(cuerpo or b"{}") if cuerpo.startswith(b"{") else {}

    def test_clave_solo_en_memoria(self):
        st, d = self.post("/api/consejo/clave", {"clave": "sk-ant-prueba-123"})
        self.assertEqual((st, d), (200, {"clave": True}))
        self.assertEqual(servidor.CLAVE["claude"], "sk-ant-prueba-123")
        st, d = self.post("/api/consejo/clave", {"clave": ""})
        self.assertIsNone(servidor.CLAVE["claude"])
        self.assertEqual(self.post("/api/consejo/clave", {"clave": "no-es-una-clave"})[0], 400)
        fuente = (RAIZ / "laboratorio" / "asistente.js").read_text(encoding="utf-8")
        self.assertNotIn('guardar("clave', fuente)
        self.assertNotIn("localStorage.setItem(\"consejo.clave", fuente)

    def test_otras_webs_no_pueden_usarlo(self):
        self.assertEqual(self.post("/api/consejo/clave", {"clave": "sk-ant-x"}, origen="https://atacante.test")[0], 403)
        self.assertEqual(self.post("/api/consejo/clave", {"clave": "sk-ant-x"}, origen=False)[0], 403)
        self.assertEqual(self.post("/api/consejo/clave", {"clave": "sk-ant-x"}, tipo="text/plain")[0], 415)
        self.assertIsNone(servidor.CLAVE["claude"])

    def test_errores_del_consejo_con_mensaje(self):
        st, d = self.post("/api/consejo/proponer", {"proveedor": "nada", "brief": "x"})
        self.assertEqual(st, 422)
        self.assertIn("Proveedor", d["error"])
        st, d = self.post("/api/consejo/proponer", {"proveedor": "ollama", "brief": "x", "modelo": "a b; rm"})
        self.assertEqual(st, 422)


if __name__ == "__main__":
    unittest.main()
