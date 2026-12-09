"""`consejo`: un único comando para todas las herramientas del Consejo de Diseño.

Instalado (pipx install / uv tool install / pip install) las herramientas, la base y el laboratorio viajan dentro
del paquete; en el repositorio, el comando usa las carpetas del propio repositorio.
"""
import json
import pathlib
import runpy
import sys

from . import __version__

AQUI = pathlib.Path(__file__).resolve().parent
RAIZ = AQUI if (AQUI / "herramientas").is_dir() else AQUI.parent

COMANDOS = {
    "buscar": ("buscar.py", "busca en el atlas: consejo buscar \"glassmorphism\" [--categoria estilo] [--json]"),
    "mcp": ("mcp_servidor.py", "servidor MCP por stdio (herramientas, voces como prompts y fichas como resources)"),
    "laboratorio": ("servidor.py", "abre el laboratorio en http://localhost:8000/laboratorio/ [--puerto N]"),
    "analizar": ("analizar_web.py", "ADN visual de una web: consejo analizar https://…"),
    "aplicar": ("aplicar_tokens.py", "diff de una propuesta sobre tu CSS o Tailwind: consejo aplicar propuesta.json app.css [--escribir]"),
    "leer": ("leer_tokens.py", "lee y mide el tema de tu proyecto (CSS, Tailwind, SCSS o DTCG): consejo leer app.css [--json]"),
    "contrato": ("contrato.py", "valida propuestas propuesta@1 (y vuelve a medir su pasaporte)"),
    "guardian": ("guardian.py", "revisa el diseño de unos archivos o de un PR: consejo guardian [rutas] [--base origin/main]"),
}


def config_mcp():
    return {"mcpServers": {"consejo-de-diseno": {"command": "consejo-mcp", "args": []}}}


def ayuda():
    lineas = [f"consejo {__version__} · Consejo de Diseño", "", "Uso: consejo <comando> [opciones]", ""]
    lineas += [f"  {k:<12} {v[1]}" for k, v in COMANDOS.items()]
    lineas += ["  config-mcp   la configuración para tu cliente MCP (Claude Desktop, Cursor…)",
               "  raiz         dónde están la base, las voces y el laboratorio", ""]
    return "\n".join(lineas)


def ejecutar(script, args):
    ruta = RAIZ / "herramientas" / script
    sys.argv = [str(ruta), *args]
    sys.path.insert(0, str(ruta.parent))
    try:
        runpy.run_path(str(ruta), run_name="__main__")
    except SystemExit as e:
        return e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
    return 0


def main(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    if not args or args[0] in ("-h", "--help", "ayuda"):
        print(ayuda())
        return 0
    cmd, resto = args[0], args[1:]
    if cmd in ("-V", "--version", "version"):
        print(__version__)
        return 0
    if cmd == "config-mcp":
        print(json.dumps(config_mcp(), indent=2))
        return 0
    if cmd == "raiz":
        print(RAIZ)
        return 0
    if cmd not in COMANDOS:
        print(f"No conozco «{cmd}».\n\n{ayuda()}", file=sys.stderr)
        return 2
    return ejecutar(COMANDOS[cmd][0], resto)


def mcp():
    """Entrada directa del servidor MCP (para la configuración de los clientes)."""
    return ejecutar("mcp_servidor.py", sys.argv[1:])
