"""Recorrido completo del MVP en un navegador real con Playwright (opcional).
Verifica cada historia de usuario desde la interfaz y toma capturas en tests/navegador/capturas/.

Requisitos (una sola vez):  pip install playwright   y   python -m playwright install chromium
Uso:  npm run reset  ->  npm start  ->  en otra terminal:  python tests/navegador/recorrido.py
El recorrido modifica los datos: vuelve a ejecutar "npm run reset" antes de repetirlo."""
import os, sys, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

AQUI = Path(__file__).resolve().parent
BASE = os.environ.get('AGRIMARKET_URL', 'http://localhost:3000')
CAP = AQUI / 'capturas'
CAP.mkdir(exist_ok=True)
FOTO = str(AQUI / 'foto-prueba.jpg')
resultados = []
errores_consola = []


def paso(nombre, fn):
    t = time.time()
    try:
        fn()
        resultados.append((nombre, 'OK', round(time.time() - t, 2)))
        print('OK  ', nombre)
    except Exception as e:
        resultados.append((nombre, 'FALLA: ' + str(e).split('\n')[0][:200], round(time.time() - t, 2)))
        print('FALLA', nombre, '\n     ', str(e)[:600])


def nueva_pagina(ctx):
    p = ctx.new_page()
    p.on('console', lambda m: errores_consola.append((p.url, m.text)) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    p.on('pageerror', lambda e: errores_consola.append((p.url, 'pageerror: ' + str(e))))
    return p


def cap(page, nombre, full=True):
    if full:
        page.evaluate('window.scrollTo(0, 0)')
    page.wait_for_timeout(300)
    page.screenshot(path=str(CAP / f'{nombre}.png'), full_page=full)


with sync_playwright() as pw:
    nav = pw.chromium.launch()
    esc = nav.new_context(viewport={'width': 1280, 'height': 860}, locale='es-CO', timezone_id='America/Bogota')
    p = nueva_pagina(esc)

    # ---------- Visitante ----------
    def inicio():
        p.goto(BASE + '/')
        expect(p.locator('[data-recientes] .product-card')).to_have_count(3)
        expect(p.locator('#menu')).to_contain_text('Registrarme')
        cap(p, '01-inicio')
    paso('Inicio carga 3 productos recientes desde la API', inicio)

    def busqueda():
        p.goto(BASE + '/buscar.html')
        expect(p.locator('[data-result-count]')).to_have_text('7 productos disponibles')
        p.fill('#fq', 'frijol')  # sin tilde
        expect(p.locator('[data-resultados] .product-card h3')).to_have_text(['Fríjol cargamanto'])
        p.fill('#fq', '')
        p.click('.chip[data-cat="verduras"]')
        expect(p.locator('[data-result-count]')).to_have_text('3 productos disponibles')
        p.select_option('#fmun', 'Dosquebradas')
        expect(p.locator('[data-resultados] .product-card h3')).to_have_text(['Plátano hartón'])
        cap(p, '02-busqueda-filtros')
        p.select_option('#fmun', 'Pereira')
        expect(p.locator('[data-vacio]')).to_be_visible()
        expect(p.locator('[data-vacio] h2')).to_have_text('No encontramos productos')
        cap(p, '03-busqueda-vacia', full=False)
        p.click('[data-quitar]')
        expect(p.locator('[data-result-count]')).to_have_text('7 productos disponibles')
    paso('HU-03 Búsqueda por nombre (sin tildes), categoría y municipio + estado vacío', busqueda)

    def detalle_visitante():
        p.goto(BASE + '/buscar.html?q=aguacate')
        p.click('text=Ver producto')
        expect(p.locator('h1')).to_have_text('Aguacate Hass')
        expect(p.locator('text=Quién lo cultiva')).to_be_visible()
        expect(p.locator('text=Ingresar y pedir')).to_be_visible()
        href = p.locator('a.btn-whatsapp').get_attribute('href')
        assert href.startswith('https://wa.me/573000000001?text=') and 'Aguacate' in href, href
        cap(p, '04-detalle-visitante')
    paso('HU-04/HU-07 Detalle con productor y WhatsApp prellenado (visitante)', detalle_visitante)

    def pedir_requiere_sesion():
        p.click('text=Ingresar y pedir')
        expect(p).to_have_url(BASE + '/login.html?next=producto.html%3Fid%3D1')
        cap(p, '05-ingreso', full=False)
        p.click('text=Entrar como compradora')
        expect(p).to_have_url(BASE + '/producto.html?id=1')
        expect(p.locator('[data-pedido]')).to_be_visible()
    paso('HU-05 Pedir exige sesión y vuelve al producto después de ingresar', pedir_requiere_sesion)

    def solicitud():
        p.fill('#cantidad', '50')
        p.click('text=Enviar solicitud')
        expect(p.locator('#error-cantidad')).to_contain_text('entre 1 y 40')
        cap(p, '06-error-cantidad', full=False)
        p.fill('#cantidad', '3')
        expect(p.locator('[data-total]')).to_have_text('Total aproximado: $16.500')
        p.fill('#mensaje', '¿Lo puede dejar en Pereira el viernes?')
        cap(p, '07-detalle-comprador')
        p.click('text=Enviar solicitud')
        expect(p).to_have_url(BASE + '/mis-solicitudes.html')
        expect(p.locator('[data-alerta-enviada]')).to_contain_text('Tu solicitud fue enviada')
        expect(p.locator('.request').first).to_contain_text('Pendiente')
        cap(p, '08-mis-solicitudes')
    paso('HU-05 Solicitud: valida cantidad máxima, queda Pendiente y muestra confirmación', solicitud)

    def repetida():
        p.goto(BASE + '/producto.html?id=1')
        p.fill('#cantidad', '2')
        p.click('text=Enviar solicitud')
        expect(p.locator('[data-error-gen]')).to_contain_text('Ya tienes una solicitud pendiente')
    paso('Prevención de errores: no permite una segunda solicitud pendiente del mismo producto', repetida)

    def salir():
        p.click('[data-salir]')
        expect(p).to_have_url(BASE + '/index.html')
        expect(p.locator('#menu')).to_contain_text('Ingresar')
    paso('RF-02 Cerrar sesión', salir)

    # ---------- Productor ----------
    def panel():
        p.goto(BASE + '/panel.html')
        expect(p).to_have_url(BASE + '/login.html?next=panel.html')
        p.fill('#correo', 'hernan@agrimarket.co')
        p.fill('#clave', 'malaclave')
        p.click('button[type=submit]')
        expect(p.locator('[data-error-gen]')).to_contain_text('no coinciden')
        p.fill('#clave', 'campo123')
        p.click('button[type=submit]')
        expect(p).to_have_url(BASE + '/panel.html')
        expect(p.locator('[data-saludo]')).to_have_text('Hola, Hernán')
        expect(p.locator('.kpi .value').first).to_have_text('4')
        expect(p.locator('#menu .nav-count')).to_have_text('4')
        cap(p, '09-panel')
    paso('RF-02 Ingreso con error claro y panel con contador de pendientes', panel)

    def aceptar():
        p.goto(BASE + '/solicitudes.html')
        tarjeta = p.locator('.request', has_text='Laura Martínez pide 3 kg')
        expect(tarjeta).to_be_visible()
        cap(p, '10-solicitudes-pendientes')
        tarjeta.locator('[data-aceptar]').click()
        expect(p.locator('[data-toast]')).to_contain_text('Aceptaste el pedido de Laura Martínez')
        expect(p.locator('[data-conteo="pendiente"]')).to_have_text('3')
        expect(p.locator('#menu .nav-count')).to_have_text('3')
    paso('HU-06 Aceptar solicitud: cambia estado y baja el contador', aceptar)

    def rechazar():
        tarjeta = p.locator('.request', has_text='Ana Lucía Ospina')
        tarjeta.locator('[data-rechazar]').click()
        expect(p.locator('dialog.dialogo')).to_be_visible()
        cap(p, '11-dialogo-rechazo', full=False)
        p.click('dialog >> text=Cancelar')
        expect(p.locator('dialog')).to_have_count(0)
        expect(p.locator('[data-conteo="pendiente"]')).to_have_text('3')
        tarjeta.locator('[data-rechazar]').click()
        p.check('dialog input[value="No alcanzo a entregar en esa zona"]')
        p.click('dialog >> text=Sí, rechazar')
        expect(p.locator('[data-conteo="pendiente"]')).to_have_text('2')
        p.click('[data-tab="rechazada"]')
        expect(p.locator('.request', has_text='Mazorca tierna')).to_contain_text('Motivo: No alcanzo a entregar en esa zona')
        p.click('[data-tab="aceptada"]')
        wa = p.locator('.request', has_text='Laura Martínez pide 3 kg').locator('a.btn-whatsapp').get_attribute('href')
        assert wa.startswith('https://wa.me/573000000004'), wa
        cap(p, '12-solicitudes-aceptadas')
    paso('HU-06 Rechazar con confirmación y motivo; aceptada ofrece WhatsApp del comprador', rechazar)

    def stock():
        r = p.request.get(BASE + '/api/productos/1').json()
        assert r['producto']['cantidad'] == 37, r['producto']['cantidad']
    paso('Regla de negocio: aceptar descuenta la cantidad vendida (40 → 37 kg)', stock)

    def publicar():
        p.goto(BASE + '/publicar.html')
        p.click('button[type=submit]')
        expect(p.locator('#error-foto')).to_contain_text('Agrega una foto')
        expect(p.locator('#error-nombre')).to_be_visible()
        cap(p, '13-publicar-errores')
        inicio = time.time()
        p.set_input_files('#foto', FOTO)
        expect(p.locator('[data-preview]')).to_be_visible()
        p.fill('#nombre', 'Limón Tahití')
        p.click('label.choice:has-text("Frutas")')
        p.click('label.choice:has-text("Por kilo")')
        expect(p.locator('label[for=precio]')).to_have_text('Precio por kilo')
        p.click('label.choice:has-text("Por docena")')
        expect(p.locator('label[for=precio]')).to_have_text('Precio por docena')
        p.click('label.choice:has-text("Por kilo")')
        p.fill('#precio', '3.800')
        p.fill('#cantidad', '25')
        p.fill('#descripcion', 'Limón jugoso, recogido esta semana.')
        cap(p, '14-publicar-completo')
        p.click('button[type=submit]')
        expect(p).to_have_url(BASE + '/mis-productos.html')
        expect(p.locator('[data-guardado]')).to_contain_text('Tu producto ya está publicado')
        expect(p.locator('tr', has_text='Limón Tahití')).to_contain_text('$3.800 / kg')
        cap(p, '15-mis-productos')
        p.goto(BASE + '/buscar.html?q=limon')
        expect(p.locator('[data-resultados] .product-card h3')).to_have_text(['Limón Tahití'])
        img = p.locator('[data-resultados] img').get_attribute('src')
        assert img.startswith('uploads/') and img.endswith('.jpg'), img
    paso('HU-02 Publicar con foto: valida campos, cambia etiqueta por unidad y aparece en búsquedas', publicar)

    def pausar():
        p.goto(BASE + '/mis-productos.html')
        fila = p.locator('tr', has_text='Limón Tahití')
        fila.locator('[data-pausar]').click()
        expect(p.locator('[data-toast]')).to_contain_text('Ya no aparece en las búsquedas')
        expect(p.locator('tr', has_text='Limón Tahití')).to_contain_text('Pausado')
        r = p.request.get(BASE + '/api/productos?q=limon').json()
        assert r['total'] == 0, r
        perfil = p.request.get(BASE + '/api/productores/1').json()
        assert any(x['nombre'] == 'Limón Tahití' for x in perfil['productos'])
        p.locator('tr', has_text='Limón Tahití').locator('[data-activar]').click()
        expect(p.locator('tr', has_text='Limón Tahití')).to_contain_text('Publicado')
    paso('HU-08 Pausar: sale de las búsquedas pero sigue en el perfil; activar lo devuelve', pausar)

    def editar():
        p.locator('tr', has_text='Limón Tahití').locator('text=Editar').click()
        expect(p.locator('[data-titulo]')).to_have_text('Editar producto')
        expect(p.locator('#nombre')).to_have_value('Limón Tahití')
        p.fill('#precio', '4000')
        p.click('text=Guardar cambios')
        expect(p.locator('tr', has_text='Limón Tahití')).to_contain_text('$4.000 / kg')
    paso('RF-05 Editar producto', editar)

    def eliminar():
        fila = p.locator('tr', has_text='Aguacate Hass')
        fila.locator('[data-eliminar]').click()
        p.click('dialog >> text=Sí, eliminar')
        expect(p.locator('[data-toast]')).to_contain_text('solicitud')
        expect(p.locator('tr', has_text='Aguacate Hass')).to_be_visible()
        p.locator('tr', has_text='Limón Tahití').locator('[data-eliminar]').click()
        cap(p, '16-dialogo-eliminar', full=False)
        p.click('dialog >> text=Sí, eliminar')
        expect(p.locator('tr', has_text='Limón Tahití')).to_have_count(0)
    paso('RF-05 Eliminar con confirmación; bloqueado si hay solicitudes pendientes', eliminar)

    def perfil():
        p.goto(BASE + '/perfil.html')
        expect(p.locator('#nombre')).to_have_value('Hernán Gómez')
        p.fill('#descripcion', 'Cultivo aguacate, tomate y mazorca en tres hectáreas. Entrego en Santa Rosa y Dosquebradas los sábados.')
        p.click('text=Guardar cambios')
        expect(p.locator('[data-toast]')).to_contain_text('Guardamos tus cambios')
        cap(p, '17-perfil')
        p.click('text=Ver cómo me ven')
        expect(p.locator('h1')).to_have_text('Hernán Gómez')
        expect(p.locator('text=Vista previa')).to_be_visible()
        cap(p, '18-perfil-publico')
    paso('RF-03 Editar perfil y "Ver cómo me ven"', perfil)

    def proteccion():
        p.goto(BASE + '/mis-solicitudes.html')
        expect(p).to_have_url(BASE + '/panel.html')
        p.goto(BASE + '/panel.html')
        cap(p, '19-panel-actualizado')
        p.click('[data-salir]')
        p.wait_for_url(BASE + '/index.html')
    paso('Seguridad: un productor no entra a páginas de comprador', proteccion)

    # ---------- Registro ----------
    def registro():
        p.goto(BASE + '/registro.html')
        p.click('button[type=submit]')
        expect(p.locator('#error-nombre')).to_be_visible()
        p.fill('#nombre', 'Rosa Elena Valencia')
        p.fill('#celular', '300 000 0099')
        p.fill('#correo', 'hernan@agrimarket.co')
        p.fill('#clave', 'secreta1')
        p.select_option('#municipio', 'Pereira')
        p.fill('#finca', 'Finca Villa Rosa')
        p.check('input[name=autoriza]')
        p.click('button[type=submit]')
        expect(p.locator('#error-correo')).to_contain_text('Este correo ya tiene una cuenta')
        cap(p, '20-registro-correo-repetido', full=False)
        p.fill('#correo', 'rosa@correo.com')
        inicio = time.time()
        p.click('button[type=submit]')
        expect(p).to_have_url(BASE + '/panel.html')
        expect(p.locator('[data-bienvenida]')).to_be_visible()
        expect(p.locator('[data-saludo]')).to_have_text('Hola, Rosa')
        cap(p, '21-panel-nuevo')
        p.click('[data-salir]')
        p.wait_for_url(BASE + '/index.html')
        p.goto(BASE + '/registro.html?rol=comprador')
        expect(p.locator('input[value=comprador]')).to_be_checked()
        expect(p.locator('#finca')).to_be_hidden()
        cap(p, '22-registro-comprador')
    paso('HU-01 Registro: errores junto al campo, correo repetido y cuenta nueva entra al panel', registro)

    # ---------- Compradora ve el resultado ----------
    def ver_respuesta():
        p.goto(BASE + '/login.html')
        p.click('text=Entrar como compradora')
        p.wait_for_url(BASE + '/buscar.html')
        p.goto(BASE + '/mis-solicitudes.html')
        expect(p.locator('.request', has_text='Aguacate Hass').first).to_contain_text('Aceptada')
        expect(p.locator('.request', has_text='Mora de Castilla')).to_contain_text('Motivo')
        cap(p, '23-mis-solicitudes-respuesta')
    paso('RF-09 La compradora ve la respuesta del productor', ver_respuesta)

    # ---------- Celular (390 px) ----------
    movil = nav.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-CO', timezone_id='America/Bogota')
    m = nueva_pagina(movil)

    def responsive():
        for ruta, nombre in [('/', 'm01-inicio'), ('/buscar.html?cat=frutas', 'm02-buscar'), ('/producto.html?id=5', 'm03-detalle')]:
            m.goto(BASE + ruta)
            m.wait_for_load_state('networkidle')
            ancho = m.evaluate('document.documentElement.scrollWidth')
            assert ancho <= 390, f'{ruta}: desplazamiento horizontal ({ancho}px)'
            cap(m, nombre, full=False)
        m.goto(BASE + '/login.html')
        m.click('text=Entrar como productor')
        m.wait_for_url(BASE + '/panel.html')
        for ruta, nombre in [('/panel.html', 'm04-panel'), ('/mis-productos.html', 'm05-mis-productos'), ('/solicitudes.html', 'm06-solicitudes'), ('/publicar.html', 'm07-publicar')]:
            m.goto(BASE + ruta)
            m.wait_for_load_state('networkidle')
            ancho = m.evaluate('document.documentElement.scrollWidth')
            assert ancho <= 390, f'{ruta}: desplazamiento horizontal ({ancho}px)'
            cap(m, nombre, full=False)
        m.click('[data-nav-toggle]')
        expect(m.locator('#menu')).to_be_visible()
        cap(m, 'm08-menu', full=False)
    paso('Adaptabilidad: 7 pantallas a 390 px sin desplazamiento horizontal', responsive)

    nav.close()

ok = sum(1 for r in resultados if r[1] == 'OK')
print(f'\n{ok}/{len(resultados)} pasos OK')
print('Errores de consola:', json.dumps(errores_consola, ensure_ascii=False, indent=1) if errores_consola else 'ninguno')
(AQUI / 'resultados.json').write_text(json.dumps({'pasos': resultados, 'consola': errores_consola}, ensure_ascii=False, indent=1))
sys.exit(0 if ok == len(resultados) else 1)
