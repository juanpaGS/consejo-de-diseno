#!/usr/bin/env python3
"""Valida propuestas del consejo en formato «consejo-de-diseno/propuesta@1».

Misma lógica que TOKENS.validar (laboratorio/tokens.js), más dos comprobaciones
extra: cada `id` de «conceptos» debe existir en conocimiento/ y, si la propuesta
trae «evidencia» (su pasaporte de diseño), se vuelve a medir y tiene que coincidir.

Uso:  python3 herramientas/contrato.py <archivo.json> [más archivos…]
      Acepta también Markdown: valida cada bloque ```json con el formato.
Salida 0 si todo es válido; 1 si hay problemas (se listan).
"""
import json
import pathlib
import re
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "evals"))
import metricas  # noqa: E402
FORMATO = "consejo-de-diseno/propuesta@1"
HEX = re.compile(r"^#([0-9a-f]{3}|[0-9a-f]{6})$", re.I)
PREFIJOS = re.compile(r"^(est|mov|tra|int|efe|tip|col|lay|pro|sit|fue|glo)-[a-z0-9-]+$")
BLOQUE_JSON = re.compile(r"```json\s*\n(.*?)```", re.S)


def ids_de_la_base():
    ids = set()
    for f in (RAIZ / "conocimiento").glob("*.json"):
        ids.update(e["id"] for e in json.loads(f.read_text(encoding="utf-8")).get("entradas", []))
    return ids


def voces():
    return {p.stem for p in (RAIZ / "agents").glob("*.md")} | {"hibrido", "laboratorio"}


def _rgb(h):
    h = h[1:]
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def _lin(v):
    v /= 255
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def contraste(a, b):
    """Contraste WCAG 2.x entre dos colores hexadecimales (1–21)."""
    la, lb = (sum(k * _lin(c) for k, c in zip((0.2126, 0.7152, 0.0722), _rgb(x))) for x in (a, b))
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def validar(p, ids_validos=None, voces_validas=None):
    """Devuelve la lista de problemas de una propuesta (vacía = válida)."""
    if not isinstance(p, dict):
        return ["No es un objeto JSON"]
    err = []
    if p.get("formato") != FORMATO:
        err.append(f"«formato» debe ser «{FORMATO}»")
    for k in ("voz", "nombre"):
        if not isinstance(p.get(k), str) or not p[k].strip():
            err.append(f"Falta «{k}»")
    if voces_validas and isinstance(p.get("voz"), str) and p["voz"] not in voces_validas:
        err.append(f"Voz desconocida: «{p['voz']}» (usa el nombre de un archivo de agents/ o «hibrido»)")
    if p.get("voz") == "hibrido" and not p.get("origen"):
        err.append("Un híbrido necesita «origen» con las voces que mezcla")
    conceptos = p.get("conceptos")
    if conceptos is not None and not isinstance(conceptos, list):
        err.append("«conceptos» debe ser una lista de id")
        conceptos = []
    for i in conceptos or []:
        if not isinstance(i, str) or not PREFIJOS.match(i):
            err.append(f"id con forma extraña: «{i}»")
        elif ids_validos is not None and i not in ids_validos:
            err.append(f"id que no existe en la base: «{i}»")
    tokens = p.get("tokens")
    c = tokens.get("color") if isinstance(tokens, dict) else None
    if not isinstance(c, dict):
        return err + ["Faltan «tokens.color»"]
    for k in ("fondo", "texto", "acento"):
        v = c.get(k, {}).get("$value") if isinstance(c.get(k), dict) else None
        if not isinstance(v, str) or not HEX.match(v):
            err.append(f'tokens.color.{k} debe ser {{"$type":"color","$value":"#rrggbb"}}')
    if err:
        return err

    def par(a, b, minimo, nombre):
        r = contraste(c[a]["$value"], c[b]["$value"])
        if r < minimo:
            err.append(f"Contraste {nombre} {r:.2f}:1 (mínimo {minimo}:1)")

    par("texto", "fondo", 4.5, "texto/fondo")
    for k, base in (("sobre-acento", "acento"), ("texto-suave", "fondo")):
        if k in c:
            if not HEX.match(str(c[k].get("$value", ""))):
                err.append(f"tokens.color.{k} debe ser un color #rrggbb")
            else:
                par(k, base, 4.5, f"{k}/{base}")
    if "evidencia" in p:
        err += comprobar_evidencia(p)
    for g, items in tokens.items():
        if g.startswith("$") or not isinstance(items, dict):
            continue
        for k, v in items.items():
            if k.startswith("$"):
                continue
            if not isinstance(v, dict) or "$value" not in v:
                err.append(f"tokens.{g}.{k} no es un token DTCG (falta $value)")
    return err


def comprobar_evidencia(p):
    """Vuelve a medir la propuesta y compara con lo que dice su «evidencia» (pasaporte de diseño)."""
    ev = p.get("evidencia")
    if not isinstance(ev, dict):
        return ["«evidencia» debe ser un objeto"]
    if ev.get("metodo") != metricas.METODO:
        return [f"«evidencia.metodo» debe ser «{metricas.METODO}»"]
    medida = metricas.evidencia(p)
    if medida is None:
        return ["La evidencia no se puede volver a medir: faltan colores #rrggbb"]
    err = []
    for k, tol in (("contraste_texto", 0.01), ("contraste_acento", 0.01), ("genericidad", 0.01), ("sello", 1)):
        v = ev.get(k)
        if not isinstance(v, (int, float)) or abs(v - medida[k]) > tol:
            err.append(f"evidencia.{k} dice {v!r} y al volver a medir sale {medida[k]!r}")
    if sorted(ev.get("banderas") or []) != sorted(medida["banderas"]):
        err.append(f"evidencia.banderas dice {ev.get('banderas')!r} y al volver a medir sale {medida['banderas']!r}")
    return err


def propuestas_de(ruta):
    """Lee un .json (una propuesta o una lista) o los bloques ```json de un .md."""
    texto = pathlib.Path(ruta).read_text(encoding="utf-8")
    if ruta.endswith(".md"):
        bloques = [json.loads(b) for b in BLOQUE_JSON.findall(texto) if FORMATO in b]
        return bloques
    datos = json.loads(texto)
    return datos if isinstance(datos, list) else [datos]


def main(rutas):
    if not rutas:
        print(__doc__.strip())
        return 2
    ids, vs, fallos = ids_de_la_base(), voces(), 0
    for ruta in rutas:
        try:
            lista = propuestas_de(ruta)
        except (OSError, json.JSONDecodeError) as e:
            print(f"✗ {ruta}: no se puede leer ({e})")
            fallos += 1
            continue
        if not lista:
            print(f"✗ {ruta}: no contiene ninguna propuesta «{FORMATO}»")
            fallos += 1
        for n, p in enumerate(lista, 1):
            nombre = p.get("nombre", f"#{n}") if isinstance(p, dict) else f"#{n}"
            problemas = validar(p, ids, vs)
            if problemas:
                fallos += 1
                print(f"✗ {ruta} · «{nombre}»")
                for x in problemas:
                    print(f"   - {x}")
            else:
                print(f"✓ {ruta} · «{nombre}» ({p['voz']})")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
