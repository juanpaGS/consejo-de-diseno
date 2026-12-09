#!/usr/bin/env python3
"""Pone al día los «?v=» de caché del laboratorio con un hash de cada archivo.

Así nadie tiene que acordarse de subir el número a mano: si un archivo cambia,
cambia su versión, y el navegador descarga la nueva.

Uso:  python3 herramientas/versionar.py             (reescribe los ?v=)
      python3 herramientas/versionar.py --comprobar  (CI: sale con 1 si no están al día)
"""
import hashlib
import pathlib
import re
import sys

LAB = pathlib.Path(__file__).resolve().parent.parent / "laboratorio"
# (archivo que contiene las referencias, en orden: primero los que son referenciados por otros)
DONDE = ["tu-pagina.js", "index.html", "batalla.html", "torneo.html"]
REF = re.compile(r'''(["'(])([\w.-]+\.(?:js|css))\?v=([\w]+)''')


def huella(nombre):
    return hashlib.sha256((LAB / nombre).read_bytes()).hexdigest()[:10]


def actualizar(texto):
    def cambiar(m):
        archivo = m.group(2)
        if not (LAB / archivo).is_file():
            return m.group(0)
        return f"{m.group(1)}{archivo}?v={huella(archivo)}"
    return REF.sub(cambiar, texto)


def main():
    comprobar = "--comprobar" in sys.argv
    pendientes = []
    for nombre in DONDE:  # tu-pagina.js primero: su hash depende del ?v= del motor
        ruta = LAB / nombre
        antes = ruta.read_text(encoding="utf-8")
        despues = actualizar(antes)
        if antes != despues:
            pendientes.append(nombre)
            if not comprobar:
                ruta.write_text(despues, encoding="utf-8")
    if comprobar and pendientes:
        print("Los ?v= no están al día en: " + ", ".join(pendientes))
        print("Ejecuta: python3 herramientas/versionar.py")
        return 1
    print("Versiones al día" if not pendientes else "Actualizado: " + ", ".join(pendientes))
    return 0


if __name__ == "__main__":
    sys.exit(main())
