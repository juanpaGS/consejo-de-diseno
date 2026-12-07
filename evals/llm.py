"""Llamada mínima a Claude para generar y juzgar (SDK oficial de Anthropic).

El resto del repositorio no tiene dependencias; esto solo hace falta para volver a generar
ejecuciones o para el juez:  pip install anthropic
Credenciales: `ant auth login` o la variable ANTHROPIC_API_KEY (el SDK las encuentra solo).
"""
import json

MODELO = "claude-opus-5-5"


def cliente(api_key=None):
    """Cliente del SDK. Sin `api_key` usa las credenciales del entorno (`ant auth login` o ANTHROPIC_API_KEY)."""
    try:
        import anthropic
    except ImportError:
        raise SystemExit("Hace falta el SDK de Anthropic: pip install anthropic") from None
    return anthropic.Anthropic(api_key=api_key) if api_key else anthropic.Anthropic()


def pedir_json(sistema, usuario, esquema, modelo=MODELO, esfuerzo="high", cli=None):
    """Pide una respuesta que cumple `esquema` (salidas estructuradas) y la devuelve como dict.

    `usuario` puede ser texto o una lista de bloques (por ejemplo, una imagen y un texto).
    El sistema va con caché porque se repite en cada brief. Si el modelo rechaza la petición,
    la API la reintenta sola con el modelo de respaldo por defecto (`fallbacks`).
    """
    import anthropic
    cli = cli or cliente()
    try:
        with cli.beta.messages.stream(
            model=modelo,
            max_tokens=32000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            system=[{"type": "text", "text": sistema, "cache_control": {"type": "ephemeral"}}],
            output_config={"effort": esfuerzo, "format": {"type": "json_schema", "schema": esquema}},
            messages=[{"role": "user", "content": usuario}],
        ) as stream:
            msg = stream.get_final_message()
    except anthropic.AuthenticationError:
        raise SystemExit("Credenciales no válidas: ejecuta `ant auth login` o define ANTHROPIC_API_KEY") from None
    except anthropic.RateLimitError:
        raise SystemExit("Límite de peticiones alcanzado tras los reintentos; prueba más tarde") from None
    except anthropic.APIStatusError as e:
        raise SystemExit(f"Error de la API ({e.status_code}): {e.message}") from None
    except anthropic.APIConnectionError:
        raise SystemExit("No hay conexión con la API de Anthropic") from None
    if msg.stop_reason == "refusal":
        raise SystemExit("El modelo declinó la petición")
    if msg.stop_reason == "max_tokens":
        raise SystemExit("La respuesta se cortó por max_tokens")
    texto = next(b.text for b in msg.content if b.type == "text")
    return json.loads(texto), msg.model
