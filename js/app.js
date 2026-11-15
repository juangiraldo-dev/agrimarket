// AgriMarket — interacciones mínimas del prototipo (sin backend).
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const params = new URLSearchParams(location.search);

  // Modo wireframe: agregar ?wf=1 a cualquier página
  if (params.get('wf') === '1') document.documentElement.classList.add('wf');

  // Menú en móvil
  const toggle = $('[data-nav-toggle]');
  if (toggle) toggle.addEventListener('click', () => {
    const menu = $('#menu');
    const open = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  // Mostrar contraseña
  $$('[data-show-pass]').forEach(cb => cb.addEventListener('change', () => {
    $('#' + cb.dataset.showPass).type = cb.checked ? 'text' : 'password';
  }));

  // Validación sencilla con mensajes en lenguaje claro
  $$('form[data-validate]').forEach(form => form.addEventListener('submit', e => {
    let ok = true;
    $$('input[required], select[required]', form).forEach(input => {
      const valid = input.type === 'checkbox' ? input.checked : input.checkValidity();
      const field = input.closest('.field');
      const err = $('#' + input.id + '-error');
      if (field) field.classList.toggle('has-error', !valid);
      if (err) err.classList.toggle('hidden', valid);
      input.setAttribute('aria-invalid', String(!valid));
      if (err) input.setAttribute('aria-describedby', err.id);
      if (!valid && ok) { input.focus(); ok = false; }
    });
    if (!ok) e.preventDefault();
  }));

  // Registro: campos según el tipo de usuario y destino
  const reg = $('form[data-register]');
  if (reg) {
    if (params.get('rol') === 'comprador') $('input[value="comprador"]', reg).checked = true;
    const sync = () => {
      const rol = $('input[name="rol"]:checked', reg).value;
      $$('[data-only="productor"]', reg).forEach(el => el.classList.toggle('hidden', rol !== 'productor'));
      reg.action = rol === 'productor' ? 'panel.html' : 'buscar.html';
    };
    $$('input[name="rol"]', reg).forEach(r => r.addEventListener('change', sync));
    sync();
  }

  // Búsqueda: filtros por nombre, categoría y municipio
  const filters = $('form[data-filters]');
  if (filters) {
    let cat = params.get('cat') || '';
    const q = $('#fq'), mun = $('#fmun');
    if (params.get('q')) q.value = params.get('q');
    if (params.get('mun')) mun.value = params.get('mun');
    const apply = () => {
      let n = 0;
      $$('[data-results] .product-card').forEach(card => {
        const show = (!cat || card.dataset.cat === cat) &&
          (!mun.value || card.dataset.mun === mun.value) &&
          (!q.value || card.dataset.name.includes(q.value.trim().toLowerCase()));
        card.classList.toggle('hidden', !show);
        if (show) n++;
      });
      $$('.chip', filters).forEach(ch => ch.setAttribute('aria-pressed', String(ch.dataset.cat === cat)));
      $('[data-empty]').classList.toggle('hidden', n > 0);
      $('[data-result-count]').textContent = n === 1 ? '1 producto disponible' : n + ' productos disponibles';
    };
    $$('.chip', filters).forEach(ch => ch.addEventListener('click', () => { cat = ch.dataset.cat; apply(); }));
    q.addEventListener('input', apply);
    mun.addEventListener('change', apply);
    filters.addEventListener('submit', e => { e.preventDefault(); apply(); });
    $('[data-clear]').addEventListener('click', () => { cat = ''; q.value = ''; mun.value = ''; apply(); });
    apply();
  }

  // Confirmación tras enviar una solicitud (mejora de la prueba de usabilidad)
  if (params.get('enviada') === '1') {
    const a = $('[data-sent-alert]');
    if (a) { a.classList.remove('hidden'); a.setAttribute('tabindex', '-1'); a.focus(); }
  }

  // Publicar: vista previa de la foto y etiqueta del precio según la unidad
  const photo = $('[data-photo]');
  if (photo) photo.addEventListener('change', () => {
    const file = photo.files[0];
    if (!file) return;
    const img = $('[data-preview]');
    img.src = URL.createObjectURL(file);
    img.classList.remove('hidden');
    $$('.stepper li')[0].className = 'done';
    $$('.stepper li')[1].className = 'current';
  });
  const UNITS = { kg: ['kilo', 'kilos'], libra: ['libra', 'libras'], docena: ['docena', 'docenas'], unidad: ['unidad', 'unidades'] };
  $$('[data-unit] input').forEach(r => r.addEventListener('change', () => {
    const [s, p] = UNITS[r.value];
    $('[data-unit-label]').textContent = s;
    $('[data-unit-label-plural]').textContent = p;
  }));
  const pub = $('form[data-publish]');
  if (pub) pub.addEventListener('submit', e => {
    if (!$('#pnombre').value || !$('#precio').value || !$('#cantidad').value) {
      e.preventDefault();
      alert('Faltan datos: revisa el nombre, el precio y la cantidad.');
    }
  });

  // Solicitudes: aceptar / rechazar con confirmación
  const toast = $('[data-toast]');
  const showToast = (text) => {
    if (!toast) return;
    $('[data-toast-text]').textContent = text;
    toast.classList.remove('hidden');
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => toast.classList.add('hidden'), 4500);
  };
  const BADGES = {
    accepted: '<span class="badge badge-accepted" data-badge>Aceptada</span>',
    rejected: '<span class="badge badge-rejected" data-badge>Rechazada</span>',
  };
  const updateCount = () => {
    const n = $$('[data-request][data-state="pending"]').length;
    $$('[data-pending-count]').forEach(el => { el.textContent = n; });
  };
  const decide = (btn, state) => {
    const card = btn.closest('[data-request]');
    const who = card.querySelector('h3').textContent.split(' pide')[0];
    if (state === 'rejected' && !confirm('¿Seguro que quieres rechazar el pedido de ' + who + '? El comprador verá que no puedes atenderlo.')) return;
    card.dataset.state = state;
    card.querySelector('[data-badge]').outerHTML = BADGES[state];
    card.querySelector('[data-actions]').innerHTML = state === 'accepted'
      ? '<a class="btn btn-whatsapp" href="https://wa.me/573001234567" target="_blank" rel="noopener">Escribir a ' + who.split(' ')[0] + ' por WhatsApp</a>'
      : '';
    updateCount();
    filterTab();
    showToast(state === 'accepted'
      ? 'Aceptaste el pedido de ' + who + '. Escríbele por WhatsApp para acordar la entrega.'
      : 'Rechazaste el pedido de ' + who + '.');
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-accept]'); if (a) decide(a, 'accepted');
    const r = e.target.closest('[data-reject]'); if (r) decide(r, 'rejected');
  });

  // Pestañas de solicitudes
  let tab = 'pending';
  function filterTab() {
    const list = $('[data-request-list]');
    if (!list) return;
    let n = 0;
    $$('[data-request]', list).forEach(c => { const s = c.dataset.state === tab; c.classList.toggle('hidden', !s); if (s) n++; });
    $('[data-request-empty]').classList.toggle('hidden', n > 0);
  }
  $$('[data-tab]').forEach(t => t.addEventListener('click', () => {
    tab = t.dataset.tab;
    $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', String(x === t)));
    filterTab();
  }));
  filterTab();

  // Mis productos: pausar / activar / eliminar
  document.addEventListener('click', e => {
    const p = e.target.closest('[data-toggle-pause]');
    if (p) {
      const row = p.closest('tr');
      const paused = p.textContent.includes('Activar');
      row.querySelector('[data-status]').innerHTML = paused
        ? '<span class="badge badge-live">Publicado</span>'
        : '<span class="badge badge-paused">Pausado</span>';
      p.textContent = paused ? 'Pausar' : 'Activar';
    }
    const d = e.target.closest('[data-delete]');
    if (d && confirm('¿Eliminar este producto? Esta acción no se puede deshacer.')) d.closest('tr').remove();
  });
})();
