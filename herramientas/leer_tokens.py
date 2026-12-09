#!/usr/bin/env python3
"""Lee el tema que ya tiene un proyecto, lo mide y propone el ajuste para daltonismo.

El camino inverso de `aplicar_tokens.py`: entiende variables CSS (`:root`, `.dark`, `[data-theme]`…), el
`@theme` de Tailwind v4, el `tailwind.config` (v3), variables SCSS y archivos de tokens DTCG (`.json`, también
una propuesta@1). Reconoce cada variable por su nombre (background, foreground, primary…) y resuelve `var(--x)`.

Uso:
  python3 herramientas/leer_tokens.py <archivo> [--json]

Devuelve la paleta clara y oscura, la propuesta compacta que se mide, sus métricas (contraste, tópicos,
las cuatro visiones de «Ver como») y, si alguna visión lo pide, la corrección mínima ya medida de nuevo.
Para llevarla al proyecto: guarda la compacta corregida en un .json y pásala a `aplicar_tokens.py`.
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import aplicar_tokens  # noqa: E402


def leer_y_medir(texto, nombre):
    r = aplicar_tokens.leer(texto, nombre)
    r["metricas"] = aplicar_tokens.medir(r["compacta"])
    return r


def main(args):
    rutas = [a for a in args if not a.startswith("--")]
    if len(rutas) != 1:
        print(__doc__.strip())
        return 2
    archivo = pathlib.Path(rutas[0])
    try:
        r = leer_y_medir(archivo.read_text(encoding="utf-8"), archivo.name)
    except (OSError, UnicodeDecodeError, aplicar_tokens.ErrorTokens) as e:
        print(f"✗ {e}")
        return 1
    print(json.dumps(r, ensure_ascii=False, indent=2) if "--json" in args else aplicar_tokens.informe_lectura(r, archivo.name))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
