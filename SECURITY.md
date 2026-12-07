# Seguridad

El Consejo de Diseño se ejecuta en tu equipo: el laboratorio es una página estática y
`herramientas/servidor.py` solo escucha en `127.0.0.1`. Aun así, el laboratorio abre tu código y
páginas de terceros, y lee webs de internet. Este documento explica qué se protege y cómo.

## Informar de un problema

Si encuentras una vulnerabilidad, abre un aviso privado desde la pestaña **Security → Report a
vulnerability** del repositorio en GitHub, en lugar de un issue público. Incluye los pasos para
reproducirlo. Responderemos lo antes posible.

## Modelo de amenazas

| Activo | Amenaza | Defensa |
|---|---|---|
| Datos del laboratorio (proyectos, autoguardado en `localStorage`) | El JavaScript de una página importada intenta leerlos | «Tu página» nunca comparte origen con el laboratorio (ver abajo) |
| Archivos de tu disco | Leer fuera de la carpeta del proyecto (`../`) o archivos ocultos (`.git`, `.env`) | Cada ruta se resuelve y se comprueba dentro de la carpeta; los segmentos que empiezan por `.` dan 404; no hay listados de carpetas |
| Tu red local (router, servicios internos, metadatos de la nube) | SSRF: pedir a `/api/pagina` que lea `http://192.168.1.1` | Solo IP globales (`ip.is_global`, también IPv4 mapeada y CGNAT); la conexión va a la IP ya comprobada (sin segunda resolución, contra el *DNS rebinding*); cada redirección se vuelve a comprobar; sin proxies del sistema |
| El servidor local | Otra web que visitas llama a `localhost` (*CSRF*, *DNS rebinding*) | Solo se acepta la cabecera `Host` de este equipo; `/api` exige `Sec-Fetch-Site` del mismo origen y un `Origin` del propio laboratorio |
| Tu clave de Claude (consejo en vivo) | Que quede guardada o que otra web la use | Vive solo en la memoria del servidor local (`CLAVE`), nunca en disco, `localStorage` ni cookies; se olvida al cerrarlo o con «Olvidar clave». Los `POST` exigen un `Origin` del propio laboratorio y `Content-Type: application/json`; el servidor nunca escribe la clave ni el cuerpo en sus registros |
| El consejo en vivo y el servidor MCP | Que un modelo devuelva HTML o CSS malicioso | Las propuestas se reducen a un formato compacto validado (hex, números, nombres de fuente); los ids salen de la base, no del modelo; las capturas solo se aceptan como PNG, JPEG, WebP o GIF de hasta 6 MB |
| El laboratorio | XSS a través de textos, imágenes o un `.json` compartido | Todo el texto pasa por `h()` o `textContent`; al abrir un proyecto solo se aceptan imágenes `data:image/…;base64` |

## Aislamiento de «Tu página»

El laboratorio nunca toca el documento de tu página. Un pequeño motor
(`laboratorio/tu-pagina-motor.js`) se ejecuta dentro de ella y recibe solo el diseño elegido por
`postMessage`: colores, fuentes, radios, movimiento y efectos. El motor valida esos datos antes de
convertirlos en CSS.

| Cómo llega tu página | Origen en el iframe | Sus scripts |
|---|---|---|
| Carpeta del ordenador | Opaco (`sandbox` sin `allow-same-origin`); sus archivos viajan como `data:` | Sí. `localStorage` y las cookies funcionan en memoria |
| `servidor.py --proyecto` | **Otro puerto** (`:8001` por defecto), con su propio almacenamiento | Sí |
| Web publicada o código pegado | Opaco | No: se eliminan scripts, `on*` y `javascript:`; solo corre el motor |

Ninguno de esos orígenes puede leer el `localStorage` del laboratorio, acceder a `window.parent` ni
usar su API.

## Lo que no protege

- Abrir tu propio proyecto ejecuta su JavaScript. Hazlo solo con código en el que confíes, igual que
  harías con `npm run dev`.
- `analizar_web.py` descarga páginas públicas como lo haría un navegador, con un *User-Agent*
  identificable y límites de tamaño y tiempo. Respeta las condiciones de uso de cada web.
