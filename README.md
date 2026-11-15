# AgriMarket · Maquetación inicial del MVP (Actividad 2)

Maquetación en HTML5, CSS y JavaScript mínimo, coherente con el diseño de Figma:
https://www.figma.com/design/0PQp1BITRVnzf8BpYNQNzr](https://www.figma.com/design/0PQp1BITRVnzf8BpYNQNzr/AgriMarket-%E2%80%94-Actividad-2--UI-Kit--wireframes-y-prototipo

## Cómo abrirla
Abre `index.html` en el navegador. No necesita instalación ni servidor.

- Flujo del comprador: `index.html` → `buscar.html` → `producto.html` → `mis-solicitudes.html`
- Flujo del productor: `login.html` → `panel.html` → `publicar.html`, `mis-productos.html`, `solicitudes.html`, `perfil.html`
- Guía de estilos (UI Kit): `guia-estilos.html`
- Modo wireframe: agrega `?wf=1` al final de cualquier dirección (por ejemplo `panel.html?wf=1`).

## Estructura
- `css/styles.css`: variables (tokens) con el mismo nombre que las variables de Figma, componentes y diseño responsivo.
- `js/app.js`: interacciones del prototipo (filtros, vista previa de foto, aceptar/rechazar, pausar).
- `img/`: ilustraciones de producto en SVG (marcadores de fotografía).

Los datos son de ejemplo; no hay base de datos ni inicio de sesión real en esta fase.
