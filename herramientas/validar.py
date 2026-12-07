#!/usr/bin/env python3
"""Valida la base de conocimiento: esquema, ids únicos, referencias y tono positivo.

Uso:  python3 herramientas/validar.py           (errores → código de salida 1)
      python3 herramientas/validar.py --estricto (los avisos también fallan)
"""
import json
import pathlib
import re
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
OBLIGATORIOS = ["id", "nombre", "nombre_en", "categoria", "resumen", "fortalezas", "brilla_en", "etiquetas"]
PREFIJOS = {
    "estilo": "est-", "movimiento": "mov-", "transicion": "tra-", "interaccion": "int-",
    "efecto": "efe-", "tipografia": "tip-", "color": "col-", "layout": "lay-",
    "concepto": "glo-", "fuente": "fue-", "producto": "pro-", "sitio": "sit-",
}
NEGATIVAS = re.compile(r"\b(debilidad|debilidades|desventaja|desventajas|contras?|punto d[eé]bil|evitar)\b", re.I)
AGENTES = {p.stem for p in (RAIZ / "agents").glob("*.md")}
REGLAS = ["evita", "exige", "easing", "duracion_ms", "densidad", "radio_max_px", "firma"]


def main():
    estricto = "--estricto" in sys.argv
    errores, avisos = [], []
    ids, refs = {}, []
    total = 0
    for archivo in sorted((RAIZ / "conocimiento").glob("*.json")):
        try:
            datos = json.loads(archivo.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            errores.append(f"{archivo.name}: JSON inválido: {e}")
            continue
        cat = datos.get("categoria")
        if cat not in PREFIJOS:
            errores.append(f"{archivo.name}: categoría desconocida «{cat}»")
        for i, e in enumerate(datos.get("entradas", [])):
            total += 1
            donde = f"{archivo.name}#{e.get('id', i)}"
            for campo in OBLIGATORIOS:
                if not e.get(campo):
                    errores.append(f"{donde}: falta «{campo}»")
            eid = e.get("id", "")
            if eid in ids:
                errores.append(f"{donde}: id duplicado (también en {ids[eid]})")
            ids[eid] = archivo.name
            if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", eid or "-"):
                errores.append(f"{donde}: id no es kebab-case")
            if cat in PREFIJOS and not eid.startswith(PREFIJOS[cat]):
                avisos.append(f"{donde}: id sin prefijo «{PREFIJOS[cat]}»")
            if e.get("categoria") != cat:
                errores.append(f"{donde}: categoria «{e.get('categoria')}» ≠ «{cat}»")
            for a in e.get("agentes_afines", []):
                if a not in AGENTES:
                    errores.append(f"{donde}: agente desconocido «{a}»")
            for r in e.get("combina_con", []):
                refs.append((donde, r))
            for campo in ("fortalezas", "resumen", "brilla_en"):
                if NEGATIVAS.search(json.dumps(e.get(campo, ""), ensure_ascii=False)):
                    avisos.append(f"{donde}: lenguaje negativo en «{campo}»")
    for donde, r in refs:
        if r not in ids:
            avisos.append(f"{donde}: combina_con apunta a id inexistente «{r}»")

    # Frontmatter de skills, agentes y comandos: valores con ": " deben ir entre comillas (YAML)
    for md in list(RAIZ.glob("skills/*/SKILL.md")) + list(RAIZ.glob("agents/*.md")) + list(RAIZ.glob("commands/*.md")):
        partes = md.read_text(encoding="utf-8").split("---")
        if len(partes) < 3:
            errores.append(f"{md.relative_to(RAIZ)}: sin frontmatter")
            continue
        for linea in partes[1].strip().splitlines():
            clave, _, valor = linea.partition(": ")
            if valor and not valor.startswith(('"', "'")) and (": " in valor or valor.startswith(("[", "{", "*", "&", "!", "%", "@", "`"))):
                errores.append(f"{md.relative_to(RAIZ)}: «{clave}» debe ir entre comillas (YAML inválido)")
    # Reglas duras de cada voz artística
    for a in json.loads((RAIZ / "herramientas" / "agentes.json").read_text(encoding="utf-8"))["artistas"]:
        r = a.get("reglas") or {}
        faltan = [k for k in REGLAS if k not in r]
        if faltan:
            errores.append(f"agentes.json#{a['id']}: faltan reglas {faltan}")
        elif not (isinstance(r["duracion_ms"], list) and len(r["duracion_ms"]) == 2 and r["duracion_ms"][0] <= r["duracion_ms"][1]):
            errores.append(f"agentes.json#{a['id']}: duracion_ms debe ser [mín, máx]")

    # Ejemplos del contrato de propuesta
    sys.path.insert(0, str(RAIZ / "herramientas"))
    import contrato
    ids_base, voces = set(ids), contrato.voces()
    for ej in sorted((RAIZ / "docs" / "ejemplos").glob("*.json")):
        for p in contrato.propuestas_de(str(ej)):
            for problema in contrato.validar(p, ids_base, voces):
                errores.append(f"{ej.relative_to(RAIZ)}: {problema}")

    for a in avisos:
        print("⚠", a)
    for e in errores:
        print("✗", e)
    print(f"\n{total} entradas · {len(errores)} errores · {len(avisos)} avisos")
    if errores or (estricto and avisos):
        sys.exit(1)


if __name__ == "__main__":
    main()
