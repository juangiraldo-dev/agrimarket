# AgriMarket · MVP funcional (Actividad 3)

Plataforma web que conecta a pequeños productores agrícolas con compradores, sin intermediarios.
Esta versión convierte la maquetación de la Actividad 2 en un sistema que funciona de verdad: tiene servidor, base de datos, inicio de sesión y fotos reales.

- Diseño en Figma: https://www.figma.com/design/0PQp1BITRVnzf8BpYNQNzr/AgriMarket-%E2%80%94-Actividad-2--UI-Kit--wireframes-y-prototipo
- Equipo: Juan Diego Giraldo Zuluaga, Cristian Anacona y Víctor Manuel Henao Quintero
- Curso: Análisis y Diseño de Sistemas · Universidad Iberoamericana de Colombia

## Funcionalidad principal del MVP

**Solicitud de compra directa**, de punta a punta:

1. El productor se registra y publica un producto con foto, precio, unidad y cantidad.
2. El comprador lo encuentra por nombre, categoría o municipio y envía una solicitud.
3. El productor la acepta o la rechaza (con motivo). Al aceptar, la cantidad disponible baja sola.
4. El comprador ve la respuesta y ambos acuerdan entrega y pago por WhatsApp.

Cubre los 10 requisitos funcionales (RF-01 a RF-10) y las 8 historias de usuario (HU-01 a HU-08) del ERS.

## Cómo ejecutarlo

Requisito: **Node.js 22.13 o superior** (descarga la versión LTS en https://nodejs.org).

```bash
npm install      # solo la primera vez
npm start        # abre http://localhost:3000
```

La primera vez se crea la base de datos `data/agrimarket.db` con datos de demostración.

### Cuentas de demostración

Todas usan la contraseña **campo123**. En la pantalla de ingreso hay dos botones para entrar con un clic.

| Rol | Correo | Nombre |
|---|---|---|
| Productor | hernan@agrimarket.co | Hernán Gómez · Finca La Esperanza |
| Productora | marleny@agrimarket.co | Marleny Restrepo · Finca El Roble |
| Productor | luis@agrimarket.co | Luis Ángel Cardona · Finca Los Alpes |
| Compradora | laura@agrimarket.co | Laura Martínez |
| Comprador | carlos@agrimarket.co | Carlos Ruiz |
| Compradora | ana@agrimarket.co | Ana Lucía Ospina |

Los celulares de estas cuentas son ficticios (300 000 000X). Para probar el botón de WhatsApp, cambia el celular en **Mi perfil** por uno real.

### Otros comandos

| Comando | Para qué sirve |
|---|---|
| `npm test` | Pruebas automatizadas de la API, organizadas por historia de usuario (30 pruebas) |
| `npm run rendimiento` | Prueba del RNF-04: tiempo de búsqueda con 1.000 productos |
| `npm run reset` | Deja la base como recién instalada (detén el servidor antes). Útil antes de grabar el video o de una prueba con usuarios |
| `npm run dev` | Igual que `npm start`, pero reinicia el servidor al guardar cambios |

### Probar desde un celular

Con el servidor encendido, conecta el celular a la misma red Wi-Fi del computador y abre `http://<IP del computador>:3000`. La IP aparece con `ipconfig` (Windows) o `ifconfig` (Mac/Linux). Si Windows pregunta por el firewall, permite el acceso en redes privadas.

### Recorrido automático en navegador (opcional)

`tests/navegador/recorrido.py` usa Playwright para recorrer las 8 historias de usuario en Chrome (20 pasos) y guardar capturas en `tests/navegador/capturas/`.

```bash
pip install playwright
python -m playwright install chromium
npm run reset && npm start          # en una terminal
python tests/navegador/recorrido.py # en otra terminal
```

## Arquitectura

Cliente-servidor en tres capas:

- **Presentación** (`public/`): HTML5 semántico, la misma hoja `css/styles.css` del UI Kit y JavaScript sin frameworks. `js/comun.js` conecta con la API mediante `fetch`; cada página tiene su script en `js/paginas/`.
- **Lógica** (`server.js`, `src/api.js`): Node.js con Express. API REST en `/api` que valida los datos y aplica las reglas del negocio.
- **Datos** (`src/db.js`): SQLite integrado en Node.js (`node:sqlite`). Las fotos se guardan en `data/uploads/`.

```
agrimarket/
├── server.js              Servidor web y manejo de errores
├── src/
│   ├── api.js             Rutas de la API (registro, productos, solicitudes, panel, perfil)
│   ├── db.js              Esquema de la base de datos
│   ├── catalogos.js       Categorías, unidades, municipios y motivos de rechazo
│   ├── imagenes.js        Validación y guardado de fotos
│   ├── seed.js            Datos de demostración
│   └── reset.js           Reinicio de la base
├── public/                Páginas, estilos, scripts e imágenes
├── tests/
│   ├── api.test.js        Pruebas por historia de usuario
│   ├── rendimiento.js     Prueba del RNF-04
│   └── navegador/         Recorrido automático en Chrome (opcional)
└── data/                  Base de datos y fotos (no se sube a GitHub)
```

### Rutas principales de la API

| Método y ruta | Uso | Requisito |
|---|---|---|
| `POST /api/auth/registro` · `POST /api/auth/ingreso` · `POST /api/auth/salida` | Cuenta y sesión | RF-01, RF-02 |
| `GET /api/productos?q=&cat=&mun=` | Búsqueda pública | RF-06 |
| `GET /api/productos/:id` · `GET /api/productores/:id` | Detalle y perfil público | RF-07 |
| `GET/POST /api/mis-productos` · `PUT/DELETE /api/mis-productos/:id` · `PATCH /api/mis-productos/:id/estado` | Catálogo del productor | RF-04, RF-05 |
| `POST /api/solicitudes` · `GET /api/mis-solicitudes` | Pedidos del comprador | RF-08 |
| `GET /api/solicitudes-recibidas` · `PATCH /api/solicitudes-recibidas/:id` | Aceptar o rechazar | RF-09 |
| `GET /api/panel` · `GET/PUT /api/perfil` | Resumen del mes y perfil | RF-03 |

## Seguridad y datos personales

- Contraseñas con hash bcrypt (RNF-05); sesión en cookie `HttpOnly` y `SameSite=Lax`.
- Toda la información se valida en el servidor, aunque el navegador ya la haya revisado.
- Las fotos se verifican por su contenido real (JPG, PNG o WEBP, máximo 3 MB).
- El correo nunca se muestra a otros usuarios. Se guarda la fecha de autorización de datos (Ley 1581 de 2012, RNF-06).
- Para publicarlo en internet se debe usar HTTPS (por ejemplo, con un servicio de hosting que lo incluya).

## Control de versiones

Convención de mensajes para el repositorio:

- `feat:` funcionalidad nueva (p. ej. `feat: solicitud de compra con validación de cantidad`)
- `fix:` corrección (p. ej. `fix: el contador de pendientes no bajaba al rechazar`)
- `test:` pruebas · `docs:` documentación · `style:` cambios visuales sin lógica

Rama `main` para versiones estables y ramas por historia de usuario (`hu-05-solicitud`, `hu-06-responder`) que se unen con pull request.
