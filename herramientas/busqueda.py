"""Búsqueda híbrida en la base de conocimiento (sin dependencias).

Combina dos rankings con fusión por rango recíproco (RRF):
  · BM25 sobre palabras (con una raíz corta para que «cinematográfica» encuentre «cinemático»);
  · vectores locales: TF-IDF de trigramas de caracteres y coseno. Toleran erratas, plurales y
    mezclas de español e inglés sin descargar ningún modelo.
Opcional: si defines CONSEJO_EMBEDDINGS=ollama (y tienes Ollama con un modelo de embeddings,
por defecto «nomic-embed-text»), se suma un tercer ranking semántico. Se guarda en caché
en .cache/embeddings-<modelo>.json, que no va al repositorio.

Lo usan buscar.py (terminal) y el servidor MCP (mcp_servidor.py).
"""
import collections
import json
import math
import os
import pathlib
import re
import unicodedata
import urllib.request

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CONOCIMIENTO = RAIZ / "conocimiento"
CACHE = RAIZ / ".cache"

# Peso de cada campo: el texto de los campos importantes se repite tantas veces como su peso.
PESOS = {
    "id": 3, "nombre": 4, "nombre_en": 4, "etiquetas": 3, "subcategoria": 2,
    "resumen": 2, "esencia_visual": 1, "brilla_en": 1, "fortalezas": 1,
    "referentes": 1, "como_potenciarlo": 1, "implementacion": 1, "parametros": 1,
}
VACIAS = set("""a al algo como con de del el en es esta este la las lo los mas o para pero por que se sin su sus un una y
a an and as at be by for from in is it its of on or the to with""".split())
RRF_K = 60


def normalizar(texto):
    texto = unicodedata.normalize("NFKD", str(texto).lower())
    return "".join(c for c in texto if not unicodedata.combining(c))


def aplanar(valor):
    if isinstance(valor, dict):
        return " ".join(aplanar(v) for v in valor.values())
    if isinstance(valor, list):
        return " ".join(aplanar(v) for v in valor)
    return str(valor)


def palabras(texto):
    """Palabras normalizadas más su raíz de 5 letras (las palabras largas comparten raíz entre idiomas)."""
    out = []
    for p in re.findall(r"[a-z0-9]+", normalizar(texto)):
        if p in VACIAS or len(p) < 2:
            continue
        out.append(p)
        if len(p) > 6:
            out.append(p[:5] + "~")
    return out


def trigramas(texto):
    t = " " + re.sub(r"[^a-z0-9]+", " ", normalizar(texto)).strip() + " "
    return [t[i:i + 3] for i in range(len(t) - 2)]


def cargar():
    entradas = []
    for archivo in sorted(CONOCIMIENTO.glob("*.json")):
        datos = json.loads(archivo.read_text(encoding="utf-8"))
        for e in datos.get("entradas", []):
            e.setdefault("categoria", datos.get("categoria", ""))
            entradas.append(e)
    return entradas


def texto_de(e):
    partes = []
    for campo, peso in PESOS.items():
        if campo in e:
            v = aplanar(e[campo]).replace("-", " ")
            partes.extend([v] * peso)
    return " ".join(partes)


class Indice:
    def __init__(self, entradas=None, k1=1.4, b=0.75):
        self.entradas = entradas if entradas is not None else cargar()
        self.k1, self.b = k1, b
        textos = [texto_de(e) for e in self.entradas]
        # BM25
        self.docs = [collections.Counter(palabras(t)) for t in textos]
        self.largos = [sum(d.values()) for d in self.docs]
        self.medio = sum(self.largos) / max(1, len(self.largos))
        df = collections.Counter(p for d in self.docs for p in d)
        n = len(self.docs)
        self.idf = {p: math.log(1 + (n - f + 0.5) / (f + 0.5)) for p, f in df.items()}
        # Vectores de trigramas (TF-IDF, normalizados)
        tri = [collections.Counter(trigramas(t)) for t in textos]
        dft = collections.Counter(g for d in tri for g in d)
        self.idf_tri = {g: math.log(n / f) + 1 for g, f in dft.items()}
        self.vectores = [self._vector(d) for d in tri]
        self._emb = None

    def _vector(self, cuenta):
        v = {g: (1 + math.log(c)) * self.idf_tri.get(g, 0) for g, c in cuenta.items()}
        norma = math.sqrt(sum(x * x for x in v.values())) or 1
        return {g: x / norma for g, x in v.items()}

    def bm25(self, consulta):
        q = palabras(consulta)
        puntos = []
        for i, d in enumerate(self.docs):
            s = 0.0
            for p in q:
                f = d.get(p)
                if f:
                    s += self.idf[p] * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * self.largos[i] / self.medio))
            puntos.append(s)
        return puntos

    def coseno(self, consulta):
        q = self._vector(collections.Counter(trigramas(consulta)))
        return [sum(x * v.get(g, 0) for g, x in q.items()) for v in self.vectores]

    def _embeddings(self, consulta):
        """Ranking semántico opcional con Ollama. Devuelve None si no está disponible."""
        if os.environ.get("CONSEJO_EMBEDDINGS") != "ollama":
            return None
        modelo = os.environ.get("CONSEJO_MODELO_EMBEDDINGS", "nomic-embed-text")
        try:
            if self._emb is None:
                ruta = CACHE / f"embeddings-{re.sub(r'[^a-z0-9.-]', '_', modelo)}.json"
                guardado = json.loads(ruta.read_text()) if ruta.is_file() else {}
                faltan = [e["id"] for e in self.entradas if e["id"] not in guardado]
                por_id = {e["id"]: e for e in self.entradas}
                for i in range(0, len(faltan), 64):
                    lote = faltan[i:i + 64]
                    vs = _ollama_embed(modelo, [f"{por_id[x]['nombre']}. {por_id[x].get('resumen', '')}" for x in lote])
                    guardado.update(zip(lote, vs))
                if faltan:
                    CACHE.mkdir(exist_ok=True)
                    ruta.write_text(json.dumps(guardado))
                self._emb = [guardado[e["id"]] for e in self.entradas]
            q = _ollama_embed(modelo, [consulta])[0]
            nq = math.sqrt(sum(x * x for x in q)) or 1
            return [sum(a * b for a, b in zip(q, v)) / (nq * (math.sqrt(sum(x * x for x in v)) or 1)) for v in self._emb]
        except (OSError, ValueError, KeyError, TypeError, IndexError):
            # Sin Ollama o con una caché de embeddings dañada: la búsqueda sigue con BM25 y trigramas
            return None

    def buscar(self, consulta, limite=10, categoria=None, agente=None, explicar=False):
        rankings = [self.bm25(consulta), self.coseno(consulta)]
        emb = self._embeddings(consulta)
        if emb:
            rankings.append(emb)
        fusion = collections.defaultdict(float)
        for puntos in rankings:
            orden = sorted((i for i, s in enumerate(puntos) if s > 0), key=lambda i: -puntos[i])
            for pos, i in enumerate(orden[:200]):
                fusion[i] += 1 / (RRF_K + pos + 1)
        bm = rankings[0]
        # Sin coincidencia de palabras, solo entran los más parecidos por trigramas (erratas, otra lengua)
        cos = rankings[1]
        cerca = set(sorted((i for i in range(len(cos)) if cos[i] > 0.08), key=lambda i: -cos[i])[:8])
        candidatos = [i for i in fusion if bm[i] > 0 or i in cerca]
        if categoria:
            candidatos = [i for i in candidatos if normalizar(self.entradas[i]["categoria"]) == normalizar(categoria)]
        if agente:
            candidatos = [i for i in candidatos if agente in self.entradas[i].get("agentes_afines", [])]
        candidatos.sort(key=lambda i: -fusion[i])
        out = []
        for i in candidatos[:limite]:
            e = self.entradas[i]
            if explicar:
                e = {**e, "_puntos": {"rrf": round(fusion[i], 5), "bm25": round(bm[i], 3), "trigramas": round(rankings[1][i], 3)}}
            out.append(e)
        return out


def _ollama_embed(modelo, textos):
    host = os.environ.get("OLLAMA_HOST", "http://localhost:11434").rstrip("/")
    peticion = urllib.request.Request(f"{host}/api/embed", data=json.dumps({"model": modelo, "input": textos}).encode(),
                                      headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(peticion, timeout=60) as r:
        return json.loads(r.read())["embeddings"]
