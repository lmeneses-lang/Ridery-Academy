/* ============================================================
   Ridery Academy · panel de administración
   ============================================================ */
(function () {
  'use strict';
  const { API, esc, icon, youtubeId, tipoImagen, toast, confirmar, fecha, fechaHora, iniciales } = window.Elx;
  const H = window.ElxHandlers;
  const app = document.getElementById('app');
  const call = (accion, data) => API.llamar('admin', 'admin', accion, data);
  const A = { usuario: null, celulas: [], reglas: {}, cohortes: [], tab: 'aspirantes', filtros: { q: '', cohorte: '', celula: '', estado: 'postulado' }, celContenido: H.COMUN, aspirantes: [] };
  const TABS = [
    ['aspirantes', 'Postulaciones', 'users'], ['assessment', 'Assessment', 'chat'], ['simulador', 'Simulador', 'play'], ['test', 'Formulario', 'list'], ['contenido', 'Contenido', 'book'],
    ['boost', 'Boost', 'bolt'], ['metricas', 'Métricas', 'chart'], ['usuarios', 'Usuarios', 'lock'], ['ajustes', 'Ajustes', 'gear']
  ];
  // Menú agrupado: cada grupo tiene sus submódulos (se despliegan solo los del grupo abierto)
  const GRUPOS = [
    ['formacion', 'Formación', 'book', [['contenido', 'Contenido'], ['boost', 'Boost']]],
    ['evaluacion', 'Assessment', 'chat', [['assessment', 'Chats'], ['simulador', 'Simulador']]],
    ['personas', 'Aspirantes y equipo', 'users', [['aspirantes', 'Postulaciones'], ['test', 'Formulario'], ['metricas', 'Métricas'], ['usuarios', 'Usuarios del panel']]],
    ['ajustes', 'Ajustes', 'gear', [['ajustes', 'Reglas'], ['celulas', 'Células']]]
  ];
  const grupoDe = tab => GRUPOS.find(g => g[3].some(x => x[0] === tab));
  // Qué ve cada rol en el menú (el servidor también valida cada acción)
  const TABS_ROL = { admin: TABS.map(t => t[0]).concat('celulas'), reclutador: ['aspirantes', 'assessment', 'simulador', 'metricas'], calidad: ['aspirantes', 'assessment', 'simulador', 'metricas'] };
  const ROL_NOMBRE = { admin: 'Admin', reclutador: 'Reclutador', calidad: 'Calidad' };
  const ROL_TEXTO = { admin: 'Todo el panel: contenido, test, ajustes y usuarios.', reclutador: 'Postulaciones: aprobar, descartar, agregar aspirantes y darles acceso. Chat de Assessment, Simulador y métricas.', calidad: 'Ver postulaciones, aspirantes y métricas, responder en Assessment y calificar el Simulador. No puede editar.' };
  const puede = (...roles) => roles.includes(A.yo && A.yo.perfil);
  const nombreCel = id => id === H.COMUN ? 'Base' : ((A.celulas.find(c => c.id === id) || {}).nombre || id || '—');
  const opcionesCel = (sel, extra) => (extra || '') + A.celulas.map(c => '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.nombre) + '</option>').join('');
  let main = null;
  let dirty = false;

  // Abierto dentro de AdminCX (E-learning): sin barra propia y la sesión la da AdminCX.
  const EMBEBIDO = /[?&]embebido=1\b/.test(location.search) && window.parent !== window;
  if (EMBEBIDO) document.body.classList.add('embebido');
  function avisarAdminCX(tipo) { try { window.parent.postMessage({ origen: 'ridery-academy', tipo }, '*'); } catch (e) { /* sin AdminCX */ } }

  function manejar(e) {
    if (e.status === 401 && EMBEBIDO) { API.salir('admin'); avisarAdminCX('sesion-vencida'); app.innerHTML = '<main class="center-wrap"><p class="muted">Tu sesión venció. Renovando desde AdminCX…</p></main>'; return; }
    if (e.status === 401) { API.salir('admin'); return verLogin('Tu sesión expiró. Vuelve a entrar.'); }
    toast(e.message || 'Algo falló.', 'bad');
  }

  /* ---------- Acceso ---------- */
  function verLogin(msg) {
    app.innerHTML = '<header class="topbar"><span class="brand"><img class="brand-mark" src="img/logo-192.png" alt="Ridery" width="32" height="32"><span>Ridery Academy <small>· Panel</small></span></span></header>' +
      '<main class="center-wrap"><form class="card stack" id="f" style="width:100%;max-width:400px" novalidate><div class="stack-sm"><h1>Inicia sesión</h1><p class="muted small">Panel del equipo de Ridery Academy.</p></div>' +
      '<div class="form-error" role="alert"' + (msg ? '' : ' hidden') + '>' + esc(msg || '') + '</div>' +
      '<div class="field"><label for="a-u">Usuario</label><input class="input" id="a-u" autocomplete="username"></div>' +
      '<div class="field"><label for="a-p">Clave</label><input class="input" id="a-p" type="password" autocomplete="current-password"></div>' +
      (window.ElxDemo ? '<p class="small muted">Demo: usuario <b>admin</b> y clave <b>admin1234</b>.</p>' : '') +
      '<button class="btn btn-primary btn-block" type="submit">Entrar</button></form></main>';
    const f = app.querySelector('#f');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const er = f.querySelector('.form-error'), b = f.querySelector('button');
      b.disabled = true;
      try {
        const r = await API.llamar('admin', 'auth', 'login', { usuario: f.querySelector('#a-u').value.trim(), clave: f.querySelector('#a-p').value });
        if (r.tipo === 'aspirante') {   // un aspirante entró por aquí: lo llevamos a su formación
          API.guardarToken('asp', r.token);
          location.href = 'index.html' + (window.ElxDemo && !window.ELX_DEMO ? '?demo=1' : '');
          return;
        }
        API.guardarToken('admin', r.token); Elx.Store.set('elx_admin_user', r.usuario);
        iniciar();
      } catch (x) { er.hidden = false; er.textContent = x.message; b.disabled = false; }
    });
    f.querySelector('#a-u').focus();
  }

  async function iniciar() {
    if (!API.token('admin')) return verLogin();
    A.usuario = Elx.Store.get('elx_admin_user') || 'admin';
    app.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    try {
      const r = await call('resumen');
      A.celulas = r.celulas; A.reglas = r.reglas; A.cohortes = r.cohortes; A.yo = r.yo;
      try { A.celActiva = Elx.Store.get('elx_cel_activa') || ''; } catch (x) { A.celActiva = ''; }
      if (A.celActiva && A.celActiva !== H.COMUN && !A.celulas.some(c => c.id === A.celActiva)) A.celActiva = '';
      if (A.celActiva) { A.celContenido = A.celActiva; A.filtros.celula = A.celActiva === H.COMUN ? '' : A.celActiva; }
      A.usuario = r.yo.nombre || r.yo.usuario;
      if (!TABS_ROL[A.yo.perfil].includes(A.tab)) A.tab = TABS_ROL[A.yo.perfil][0];
      A.guiado = true;   // al abrir el panel: «¿Qué quieres hacer hoy?»
      iniciarChucho();
      shell(); if (A.guiado) guiado([]); else abrir(A.tab);
      call('chats').then(x => pintarBadge(x.noLeidos), () => {});
      A.boostNombres = { ruta: '¿Dónde lo busco?', pares: 'Pares de memoria', flash: 'Flash de procesos', redaccion: 'Redacción', minuto: 'Respuesta en 1 minuto', esto: '¿Esto o esto?', frases: 'Frases prohibidas', triage: 'Triage de prioridades', tono: 'Tono del cliente' };
    } catch (e) { manejar(e); }
  }

  function shell() {
    app.innerHTML = '<header class="topbar"><span class="brand"><img class="brand-mark" src="img/logo-192.png" alt="Ridery" width="32" height="32"><span>Ridery Academy <small>· Panel</small></span></span><div class="grow"></div>' +
      '<button class="btn btn-ver-asp btn-sm" id="ver-asp" title="Ver la formación como la ve un aspirante, sin salir del panel">' + icon('user') + '<span class="hide-sm">Ver como aspirante</span></button>' +
      '<div style="position:relative"><button class="user-chip" id="um" aria-haspopup="true"><span class="avatar avatar-top">' + icon('user') + '</span><span class="hide-sm small">' + esc(A.usuario) + '</span>' + icon('chev') + '</button>' +
      '<div class="menu" id="user-menu" hidden><div style="padding:8px 10px"><b>' + esc(A.usuario) + '</b><div class="small muted">' + esc(ROL_NOMBRE[A.yo.perfil]) + (A.yo.principal ? ' · cuenta principal' : ' · @' + esc(A.yo.usuario)) + '</div></div><hr class="divider">' +
      (A.yo.principal ? '' : '<button id="mi-clave">' + icon('lock') + 'Cambiar mi clave</button>') + '<button id="salir">' + icon('out') + 'Salir</button></div></div></header>' +
      (A.guiado
        ? '<div class="admin guiado"><div class="guia-bar"><nav class="guia-crumbs" id="guia-crumbs" aria-label="Paso a paso"></nav><button class="btn btn-secondary btn-sm" id="a-manual">' + icon('gear') + 'Salir del paso a paso<span class="hide-sm"> · configurar manual</span></button><div class="guia-prog"><i id="guia-prog"></i></div></div><main class="admin-main" id="main"></main></div>'
        : '<div class="admin"><nav class="admin-nav" aria-label="Secciones"><button class="nav-guia" id="a-guia">' + icon('bolt') + '¿Qué quieres hacer hoy?<small>Paso a paso</small></button><button class="nav-armar" id="a-armar">' + icon('plus') + 'Armar la base o una célula</button>' +
          '<div class="nav-cel"><label class="small muted" for="nav-cel">Trabajando en</label><select class="select" id="nav-cel"><option value="">Todas las células</option><option value="' + H.COMUN + '"' + (A.celActiva === H.COMUN ? ' selected' : '') + '>Base · para todos</option>' + opcionesCel(A.celActiva) + '</select></div>' +
          GRUPOS.map(g => { const subs = g[3].filter(x => TABS_ROL[A.yo.perfil].includes(x[0])); if (!subs.length) return '';
            return '<div class="nav-grupo" data-grupo="' + g[0] + '"><button class="nav-g" data-g="' + g[0] + '">' + icon(g[2]) + g[1] + (g[0] === 'evaluacion' ? '<span class="badge" data-badge hidden>0</span>' : '') + icon('chev', 'chev') + '</button><div class="nav-subs">' +
              subs.map(x => '<button data-tab="' + x[0] + '">' + x[1] + (x[0] === 'assessment' ? '<span class="badge" data-badge hidden>0</span>' : '') + '</button>').join('') + '</div></div>'; }).join('') +
          '</nav><main class="admin-main" id="main"></main></div>');
    main = app.querySelector('#main');
    const menu = app.querySelector('#user-menu');
    app.querySelector('#um').addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; });
    document.addEventListener('click', e => { if (!e.target.closest('.menu')) menu.hidden = true; });
    app.querySelector('#salir').addEventListener('click', () => { API.salir('admin'); location.href = 'index.html' + (window.ElxDemo && !window.ELX_DEMO ? '?demo=1' : ''); });
    app.querySelector('#ver-asp').addEventListener('click', () => verComoAspirante());
    const mc = app.querySelector('#mi-clave'); if (mc) mc.addEventListener('click', cambiarMiClave);
    const aGuia = app.querySelector('#a-guia'); if (aGuia) aGuia.addEventListener('click', async () => {
      if (dirty && !await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Tienes cambios sin guardar en este módulo.', ok: 'Salir sin guardar', peligro: true })) return;
      dirty = false; A.guiado = true; if (A.parar) { A.parar(); A.parar = null; } shell(); guiado([]);
    });
    const aArm = app.querySelector('#a-armar'); if (aArm) { if (!TABS_ROL[A.yo.perfil].includes('contenido')) aArm.remove(); else aArm.addEventListener('click', async () => {
      if (dirty && !await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Tienes cambios sin guardar en este módulo.', ok: 'Salir sin guardar', peligro: true })) return;
      dirty = false; A.guiado = true; if (A.parar) { A.parar(); A.parar = null; } shell(); guiado([{ k: 'armar', t: 'Armar paso a paso' }]);
    }); }
    const aMan = app.querySelector('#a-manual'); if (aMan) aMan.addEventListener('click', async () => {
      if (dirty && !await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Tienes cambios sin guardar en este módulo.', ok: 'Salir sin guardar', peligro: true })) return;
      dirty = false; A.guiado = false; const t = A.tab; shell(); abrir(TABS_ROL[A.yo.perfil].includes(t) ? t : TABS_ROL[A.yo.perfil][0]);
    });
    app.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', async () => {
      const g = GRUPOS.find(x => x[0] === b.dataset.g), sub = g[3].find(x => TABS_ROL[A.yo.perfil].includes(x[0]));
      if (!sub || (grupoDe(A.tab) || [])[0] === g[0]) return;
      if (dirty && !await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Tienes cambios sin guardar en este módulo.', ok: 'Salir sin guardar', peligro: true })) return;
      dirty = false; abrir(sub[0]);
    }));
    const navCel = app.querySelector('#nav-cel'); if (navCel) navCel.addEventListener('change', async e => {
      if (dirty && !await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Tienes cambios sin guardar en este módulo.', ok: 'Salir sin guardar', peligro: true })) { e.target.value = A.celActiva; return; }
      dirty = false; A.celActiva = e.target.value; try { Elx.Store.set('elx_cel_activa', A.celActiva); } catch (x) {}
      if (A.celActiva) { A.celContenido = A.celActiva; A.filtros.celula = A.celActiva === H.COMUN ? '' : A.celActiva; } else A.filtros.celula = '';
      if (A.celActiva) toast('Ahora ves solo ' + nombreCelActiva());
      abrir(A.tab);
    });
    app.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', async () => {
      if (dirty && !await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Tienes cambios sin guardar en este módulo.', ok: 'Salir sin guardar', peligro: true })) return;
      dirty = false; abrir(b.dataset.tab);
    }));
  }
  function abrir(tab, extra) {
    if (A.parar) { A.parar(); A.parar = null; }
    A.tab = tab;
    app.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('active', b.dataset.tab === tab); b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'); });
    const g = grupoDe(tab); app.querySelectorAll('.nav-grupo').forEach(x => x.classList.toggle('open', !!g && x.dataset.grupo === g[0]));
    main.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    ({ aspirantes: tabAspirantes, assessment: tabAssessment, simulador: tabSimulador, test: tabTest, contenido: tabContenido, boost: tabBoost, metricas: tabMetricas, usuarios: tabUsuarios, ajustes: tabAjustes, celulas: () => tabAjustes('celulas') })[tab](extra);
  }
  function pintarBadge(n) {
    A.noLeidos = n;
    document.querySelectorAll('[data-badge]').forEach(b => { b.textContent = n; b.hidden = !n; });
  }
  // Revisa chats nuevos cada 15 s mientras no estés en Assessment
  setInterval(async () => {
    if (!A.yo || A.tab === 'assessment' || document.hidden || !API.token('admin')) return;
    try { const r = await call('chats'); if (r.noLeidos > (A.noLeidos || 0)) toast('Nuevo mensaje en Assessment'); pintarBadge(r.noLeidos); } catch (e) {}
  }, 15000);
  const nombreCelActiva = () => A.celActiva === H.COMUN ? 'la base (para todos)' : nombreCel(A.celActiva);
  const encabezado = (titulo, sub, acciones) => '<div class="row-between"><div class="stack-sm" style="gap:4px"><h1>' + titulo + (A.celActiva ? ' <span class="pill pill-brand cel-activa">' + esc(A.celActiva === H.COMUN ? 'Base' : nombreCel(A.celActiva)) + '</span>' : '') + '</h1>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div><div class="row">' + (acciones || '') + '</div></div>';

  /* ============ Paso a paso: «¿Qué quieres hacer hoy?» ============ */
  // Cada paso es una pregunta con opciones en lista. Al final abre la pantalla exacta (el editor en la lección y el campo justos).
  const GUIA = {
    raiz: [
      { k: 'formacion', t: 'Modificar la formación', d: 'Videos, lecciones, exámenes y módulos', i: 'book', tab: 'contenido' },
      { k: 'aspirantes', t: 'Revisar a los aspirantes', d: 'Postulaciones, chats, simulador y métricas', i: 'users' },
      { k: 'panel', t: 'Ajustar el panel', d: 'Formulario, Boost, reglas, células y usuarios', i: 'gear' }
    ],
    formacion: [
      { k: 'armar', t: 'Armar la base o una célula desde cero', d: 'Te decimos qué grabar, cuánto debe durar y qué preguntas poner', i: 'bolt' },
      { k: 'video', t: 'Agregar o cambiar un video', d: 'Pegas el enlace de YouTube en la lección que elijas', i: 'play' },
      { k: 'texto', t: 'Cambiar el texto o las imágenes de una lección', i: 'edit' },
      { k: 'leccion', t: 'Agregar una lección nueva a un módulo', i: 'plus' },
      { k: 'examen', t: 'Cambiar las preguntas de un examen', i: 'quiz' },
      { k: 'modulo', t: 'Crear un módulo nuevo', i: 'book' },
      { k: 'quien', t: 'Elegir qué células ven un módulo de la base', d: 'Por ejemplo, Admin y Office para todas menos Orders', i: 'users' },
      { k: 'orden', t: 'Cambiar el orden de los módulos', i: 'list' },
      { k: 'ver', t: 'Ver la formación como la ve un aspirante', d: 'Sin abrir otra pestaña: eliges la célula y la recorres', i: 'user' }
    ],
    aspirantes: [
      { k: 'aspirantes', t: 'Revisar postulaciones', d: 'Aprobar, descartar o dar acceso a la formación', i: 'users', tab: 'aspirantes' },
      { k: 'assessment', t: 'Responder chats de Assessment', i: 'chat', tab: 'assessment' },
      { k: 'simulador', t: 'Ver o calificar el simulador de tickets', i: 'play', tab: 'simulador' },
      { k: 'metricas', t: 'Ver cómo van los aspirantes', d: 'Avance, notas y en qué se traban', i: 'chart', tab: 'metricas' }
    ],
    panel: [
      { k: 'test', t: 'Cambiar el formulario de postulación', i: 'list', tab: 'test' },
      { k: 'boost', t: 'Activar o cambiar actividades de Boost', i: 'bolt', tab: 'boost' },
      { k: 'ajustes', t: 'Cambiar la nota mínima, los intentos o el % de video', i: 'gear', tab: 'ajustes' },
      { k: 'celulas', t: 'Agregar o renombrar una célula', i: 'tag', tab: 'celulas' },
      { k: 'usuarios', t: 'Dar acceso al panel a alguien del equipo', i: 'lock', tab: 'usuarios' }
    ]
  };
  const PREGUNTA = { formacion: '¿Qué quieres modificar exactamente?', aspirantes: '¿Qué quieres revisar?', panel: '¿Qué quieres ajustar?' };
  function guiaCrumbs(sel, final) {
    const nav = app.querySelector('#guia-crumbs'); if (!nav) return;
    const items = [{ t: '¿Qué quieres hacer hoy?' }].concat(sel).concat(final ? [{ t: final }] : []);
    const prev = A.guiaCrumbN || 0; A.guiaCrumbN = items.length;
    if (final) A.guiaLen = sel.length + 1;
    nav.innerHTML = items.map((x, i) => '<span class="cr' + (i >= prev - 1 && i > 0 ? ' nuevo' : '') + '">' + (i < items.length - 1 ? '<button data-cr="' + i + '">' + esc(x.t) + '</button><span class="sep" aria-hidden="true">›</span>' : '<b>' + esc(x.t) + '</b>') + '</span>').join('');
    const pg = app.querySelector('#guia-prog'); if (pg) pg.style.width = Math.min(100, Math.round((items.length - 1) / 5 * 100)) + '%';
    nav.querySelectorAll('[data-cr]').forEach(b => b.addEventListener('click', async () => {
      if (dirty && !await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Tienes cambios sin guardar en este módulo.', ok: 'Salir sin guardar', peligro: true })) return;
      dirty = false; guiado(sel.slice(0, Number(b.dataset.cr)));
    }));
  }
  // Dirección del movimiento entre pasos: adelante entra desde la derecha, atrás desde la izquierda
  function dirGuia(sel) { const d = sel.length >= (A.guiaLen || 0) ? 'fwd' : 'back'; A.guiaLen = sel.length; if (d === 'back' && window.ElxChucho) ElxChucho.volvio(); return d; }
  function pasoGuia(sel, pregunta, ayuda, ops, alElegir) {
    guiaCrumbs(sel);
    const cartas = !sel.length;   // la primera pregunta (3 opciones) va en tarjetas flotantes; las demás, en lista
    const opsHtml = cartas
      ? '<div class="guia-cartas">' + ops.map((o, i) => '<button class="guia-carta" style="--i:' + i + '" data-op="' + i + '"><span class="guia-ic">' + icon(o.i || 'right') + '</span><b>' + esc(o.t) + '</b>' + (o.d ? '<span class="d">' + esc(o.d) + '</span>' : '') + '<span class="ir">Empezar' + icon('right') + '</span></button>').join('') + '</div>'
      : '<div class="guia-lista">' + ops.map((o, i) => '<button class="guia-op" style="--i:' + i + '" data-op="' + i + '"><span class="guia-ic">' + icon(o.i || 'right') + '</span><span class="grow"><b>' + esc(o.t) + '</b>' + (o.d ? '<span>' + esc(o.d) + '</span>' : '') + '</span>' + (o.pill ? '<span class="pill">' + esc(o.pill) + '</span>' : '') + icon('right', 'chev') + '</button>').join('') + '</div>';
    main.innerHTML = '<div class="guia guia-' + dirGuia(sel) + '"><div class="stack-sm guia-cab" style="gap:4px"><span class="eyebrow">' + (sel.length ? 'Paso ' + (sel.length + 1) : 'Hola, ' + esc(String(A.usuario).split(' ')[0])) + '</span><h1>' + esc(pregunta) + '</h1>' + (ayuda ? '<p class="muted">' + ayuda + '</p>' : '') + '</div>' +
      opsHtml + (sel.length ? '<div><button class="btn btn-ghost btn-sm" data-atras>' + icon('left') + 'Atrás</button></div>' : '') + '</div>';
    let yendo = false;
    main.querySelectorAll('[data-op]').forEach(b => b.addEventListener('click', () => {
      if (yendo) return; yendo = true;
      b.classList.add('elegida'); b.parentElement.classList.add('decidiendo');
      setTimeout(() => alElegir(ops[Number(b.dataset.op)]), reducirMov() ? 0 : cartas ? 320 : 180);
    }));
    const at = main.querySelector('[data-atras]'); if (at) at.addEventListener('click', () => guiado(sel.slice(0, -1)));
    window.scrollTo(0, 0);
  }
  const reducirMov = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Check que se dibuja al guardar desde el paso a paso; luego vuelve a «¿Qué quieres hacer hoy?»
  function guardadoGuia(texto, destino, volverTxt) {
    const w = document.createElement('div'); w.className = 'guia-ok'; w.setAttribute('role', 'status');
    w.innerHTML = '<div class="guia-ok-c"><svg width="72" height="72" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25" fill="none" stroke="#38CEA6" stroke-width="4"/><path d="M19 31l7 7 15-15" fill="none" stroke="#0F111E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><b>' + esc(texto) + '</b><span>' + esc(volverTxt || 'Volviendo a «¿Qué quieres hacer hoy?»…') + '</span></div>';
    document.body.appendChild(w);
    setTimeout(() => { w.remove(); if (A.guiado) guiado(destino || []); }, reducirMov() ? 900 : 1700);
  }
  /* ---------- Ver como aspirante (sin salir del panel) ---------- */
  // Abre la vista del aspirante de una célula en una capa encima del panel. Nada de lo que hagas ahí cuenta.
  async function verComoAspirante(op) {
    op = op || {};
    if (document.querySelector('.vista-wrap')) return;
    let cel = op.celula && op.celula !== H.COMUN ? op.celula : null;
    if (!cel && op.modulo && (op.modulo.paraCelulas || []).length) cel = op.modulo.paraCelulas.includes(A.celActiva) ? A.celActiva : op.modulo.paraCelulas[0];
    if (!cel && A.celActiva && A.celActiva !== H.COMUN) cel = A.celActiva;
    if (!cel) { try { cel = Elx.Store.get('elx_vista_cel'); } catch (e) {} if (!A.celulas.some(c => c.id === cel)) cel = null; }
    if (!cel) {   // la primera célula que ya tenga módulos propios
      try { const t = (await call('modulos', {})).modulos; cel = (A.celulas.find(c => t.some(m => m.celula === c.id)) || {}).id; } catch (e) {}
      cel = cel || (A.celulas[0] || {}).id;
    }
    let libre = true;
    const demo = /[?&]demo=1\b/.test(location.search) ? '&demo=1' : '';
    const w = document.createElement('div'); w.className = 'vista-wrap'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Ver como aspirante');
    w.innerHTML = '<div class="vista-bar"><span class="vista-tag">' + icon('user') + 'Viendo como aspirante</span>' +
      '<label class="vista-campo"><span class="hide-sm">Célula</span><select class="select" id="vista-cel">' + A.celulas.map(c => '<option value="' + esc(c.id) + '"' + (c.id === cel ? ' selected' : '') + '>' + esc(c.nombre) + '</option>').join('') + '</select></label>' +
      '<label class="vista-check" title="Para revisar cualquier módulo sin tener que aprobar los anteriores"><input type="checkbox" id="vista-libre" checked>Todo abierto</label>' +
      '<button class="btn btn-ghost btn-sm vista-btn" id="vista-cero" title="Borra el avance de prueba y empieza como aspirante nuevo">' + icon('refresh') + '<span class="hide-sm">Empezar de cero</span></button>' +
      '<span class="grow"></span><span class="vista-nota hide-sm">Nada de lo que hagas aquí cuenta</span>' +
      '<button class="btn btn-primary btn-sm" id="vista-salir">' + icon('left') + 'Volver al panel</button></div>' +
      '<iframe class="vista-frame" title="Vista del aspirante"></iframe>';
    document.body.appendChild(w); document.body.classList.add('vista-abierta');
    const fr = w.querySelector('iframe');
    const cargar = ir => { fr.src = 'index.html?vista=' + encodeURIComponent(cel) + '&libre=' + (libre ? 1 : 0) + (ir ? '&ir=' + encodeURIComponent(ir) : '') + demo; };
    cargar(op.ir);
    w.querySelector('#vista-cel').addEventListener('change', e => { cel = e.target.value; try { Elx.Store.set('elx_vista_cel', cel); } catch (x) {} cargar(); toast('Ahora ves la formación de ' + nombreCel(cel)); });
    w.querySelector('#vista-libre').addEventListener('change', e => { libre = e.target.checked; cargar(); toast(libre ? 'Todo abierto: puedes entrar a cualquier módulo' : 'Como aspirante nuevo: los módulos se abren uno por uno'); });
    w.querySelector('#vista-cero').addEventListener('click', () => { try { Object.keys(sessionStorage).filter(k => k.startsWith('elx_vista_sombra_')).forEach(k => sessionStorage.removeItem(k)); } catch (e) {} cargar(); toast('Avance de prueba borrado'); });
    const tecla = e => { if (e.key === 'Escape') cerrar(); };
    const cerrar = () => { document.removeEventListener('keydown', tecla); w.classList.add('fuera'); document.body.classList.remove('vista-abierta'); setTimeout(() => w.remove(), 260); };
    w.querySelector('#vista-salir').addEventListener('click', cerrar);
    document.addEventListener('keydown', tecla);
    w.querySelector('#vista-salir').focus();
  }

  /* ---------- Chucho: aparece si te quedas indeciso y arma el módulo contigo ---------- */
  function contextoChucho() {
    const c = { zona: 'inicio', cel: null, celNombre: '', pieza: null };
    if (A.guiado) {
      const s = A.guiaSel || [], v = k => (s.find(x => x.k === k) || {}).v;
      if (s.length) c.zona = s[0].k === 'armar' ? 'armar' : s[0].k === 'formacion' ? 'formacion' : s[0].k;
      const que = v('que');
      c.cel = que === 'base' || (s[1] && s[1].k === 'quien') ? H.COMUN : v('cel') || null;
      c.pieza = v('pieza') || null;
    } else {
      const g = grupoDe(A.tab);
      c.zona = !g ? 'inicio' : g[0] === 'formacion' ? 'formacion' : g[0] === 'personas' || g[0] === 'evaluacion' ? 'aspirantes' : 'panel';
      if (A.tab === 'contenido') c.cel = A.celContenido || null;
    }
    if (c.cel) c.celNombre = c.cel === H.COMUN ? 'la base' : nombreCel(c.cel);
    c.clave = [A.guiado ? 'g' : 'm', c.zona, c.cel, c.pieza, A.guiado ? (A.guiaSel || []).length : A.tab].join('|');
    return c;
  }
  function iniciarChucho() {
    if (!window.ElxChucho || A.chuchoListo) return; A.chuchoListo = true;
    const todosMods = async () => (await call('modulos', {})).modulos;
    const DEST = [['aspirantes', 'Revisar postulaciones'], ['assessment', 'Responder chats de Assessment'], ['simulador', 'Ver el simulador de tickets'], ['metricas', 'Ver cómo van los aspirantes'], ['contenido', 'Ver los módulos (Contenido)'], ['boost', 'Boost'], ['test', 'El formulario de postulación'], ['ajustes', 'Reglas: nota mínima, intentos, % de video'], ['celulas', 'Células'], ['usuarios', 'Usuarios del panel']];
    ElxChucho.iniciar({
      contexto: contextoChucho, usuario: () => A.usuario, COMUN: H.COMUN, celulas: () => A.celulas,
      puedeEditar: () => TABS_ROL[A.yo.perfil].includes('contenido'),
      piezas: async (cel, nombre) => { const t = await todosMods(); return { piezas: piezasDe(cel === H.COMUN ? 'base' : 'celula', nombre), mods: t.filter(m => m.celula === cel) }; },
      modulos: async cel => (await todosMods()).filter(m => m.celula === cel),
      moduloDePieza, estado: estadoPieza, textoGuia,
      destinos: () => DEST.filter(d => TABS_ROL[A.yo.perfil].includes(d[0])).map(d => ({ k: d[0], t: d[1] })),
      ir: tab => { dirty = false; if (A.guiado) guiaCrumbs([], (DEST.find(d => d[0] === tab) || [])[1]); abrir(tab); },
      guardar: async P => {
        let m;
        if (P.existente) {
          m = JSON.parse(JSON.stringify(P.existente));
          m.titulo = P.titulo; m.descripcion = P.descripcion;
          if (!m.lecciones.length) m.lecciones.push({ titulo: P.titulo, youtube: '', contenido: '', imagenes: [] });
          if (P.youtube) m.lecciones[0].youtube = P.youtube;
          if (!m.lecciones[0].contenido) m.lecciones[0].contenido = P.descripcion;
          m.examen = { preguntas: P.preguntas };
        } else {
          const pz = P.pieza || {};
          m = { celula: P.cel, titulo: P.titulo, descripcion: P.descripcion, lecciones: [{ titulo: P.titulo, youtube: P.youtube, contenido: P.descripcion, imagenes: [] }], examen: { preguntas: P.preguntas } };
          if (P.cel === H.COMUN) m.paraCelulas = pz.para === 'menos:ORDERS' ? A.celulas.map(c => c.id).filter(id => id !== 'ORDERS') : Array.isArray(pz.para) ? pz.para : [];
        }
        return call('guardarModulo', { modulo: m });
      },
      alTerminar: () => { dirty = false; if (A.guiado) guiado(A.guiaSel || []); else abrir(A.tab); }
    });
  }

  /* ---------- Armar paso a paso: estructura, qué grabar y preguntas de práctica ---------- */
  const conCel = (t, cel) => String(t || '').split('{cel}').join(cel);
  function piezasDe(tipo, celNombre) {
    const G = window.ElxArmar || { base: [], celula: [] };
    const lista = (tipo === 'base' ? G.base : G.celula).map(x => JSON.parse(conCel(JSON.stringify(x), celNombre)));
    return lista.concat([{ id: 'otro', titulo: '', minutos: '3 a 6', otro: true, para: [], objetivo: 'Explicar un tema o proceso que no está en la lista.',
      incluir: ['Para qué sirve el tema y cuándo lo va a usar el aspirante.', 'El paso a paso en la herramienta, mostrando cada clic.', 'Un ejemplo real (con datos de prueba).', 'Un resumen de 3 ideas al final.'], descripcion: '', ejemplos: [] }]);
  }
  const moduloDePieza = (pz, mods) => pz.otro ? null : mods.find(m => m.titulo.trim().toLowerCase() === pz.titulo.trim().toLowerCase());
  function estadoPieza(m) { if (!m) return 'Por armar'; const l = m.lecciones[0]; if (!l || !l.youtube) return 'Le falta el video'; if (!(m.examen && m.examen.preguntas && m.examen.preguntas.length)) return 'Le faltan preguntas'; return 'Listo'; }
  function textoGuia(pz) {
    const G = window.ElxArmar || { reglas: [], preguntas: [] };
    return 'GUÍA PARA GRABAR · ' + (pz.titulo || 'Tema nuevo') + '\nDuración: ' + pz.minutos + ' minutos\nObjetivo: ' + pz.objetivo + '\n\nQué debe incluir:\n' + pz.incluir.map((x, i) => (i + 1) + '. ' + x).join('\n') +
      '\n\nReglas para todos los videos:\n' + G.reglas.map(x => '- ' + x).join('\n') + '\n\nPreguntas de práctica:\n' + G.preguntas.map(x => '- ' + x).join('\n');
  }
  async function armar(sel) {
    const G = window.ElxArmar || { reglas: [], preguntas: [] };
    const sig = o => guiado(sel.concat([{ k: o.k, t: o.t, v: o.v }]));
    const elegido = k => (sel.find(x => x.k === k) || {}).v;
    if (sel.length === 1) return pasoGuia(sel, '¿Qué quieres armar?', 'Te decimos qué estructura lleva, qué grabar y cuánto debe durar cada video. Al final agregas el video, una descripción breve y preguntas de práctica.', [
      { k: 'que', v: 'base', t: 'Lo general: la base que ven todos', d: 'Ridery, Admin, Office y Panel Zupper (solo Orders)', i: 'users' },
      { k: 'que', v: 'celula', t: 'La formación de una célula', d: 'Bienvenida, proceso principal, casos comunes y escalamientos', i: 'tag' }], sig);
    let todos;
    try { main.innerHTML = '<div class="loading"><div class="spinner"></div></div>'; todos = (await call('modulos', {})).modulos; } catch (e) { return manejar(e); }
    const tipo = elegido('que');
    const cel = tipo === 'base' ? H.COMUN : elegido('cel');
    if (cel == null) return pasoGuia(sel, '¿Qué célula vas a armar?', '', A.celulas.map(c => ({ k: 'cel', v: c.id, t: c.nombre, i: 'tag', pill: todos.filter(m => m.celula === c.id).length + ' módulos' })).sort((a, b) => (b.v === A.celActiva) - (a.v === A.celActiva)), sig);
    const celNombre = tipo === 'base' ? 'la base' : nombreCel(cel);
    const mods = todos.filter(m => m.celula === cel);
    const piezas = piezasDe(tipo, celNombre);
    const piezaId = elegido('pieza');
    const nivelPiezas = sel.findIndex(x => x.k === 'pieza');
    if (!piezaId) {
      const ops = piezas.map((pz, i) => ({ k: 'pieza', v: pz.id, t: pz.otro ? 'Otro tema' : (i + 1) + '. ' + pz.titulo, i: pz.otro ? 'plus' : 'play',
        d: pz.otro ? 'Un tema o proceso que no está en la lista' : 'Video de ' + pz.minutos + ' min · ' + pz.objetivo, pill: pz.otro ? '' : estadoPieza(moduloDePieza(pz, mods)) }));
      return pasoGuia(sel, tipo === 'base' ? '¿Qué quieres mostrar de lo general?' : '¿Qué quieres mostrar de ' + celNombre + '?',
        tipo === 'base' ? 'Así va la base, en este orden. Cada pieza es un módulo: un video, una descripción breve y preguntas de práctica.' : 'Así va la formación de una célula, en este orden. Cada pieza es un módulo: un video, una descripción breve y preguntas de práctica.', ops, sig);
    }
    const pz = piezas.find(x => x.id === piezaId); if (!pz) return guiado(sel.slice(0, -1));
    const existente = moduloDePieza(pz, mods);
    const destino = sel.slice(0, nivelPiezas);
    if (!elegido('form')) {
      // Guía para grabar
      guiaCrumbs(sel);
      main.innerHTML = '<div class="guia guia-' + dirGuia(sel) + ' armar"><div class="stack-sm guia-cab" style="gap:4px"><span class="eyebrow">Antes de grabar</span><h1>' + esc(pz.titulo || 'Un tema nuevo') + '</h1><p class="muted">' + esc(pz.objetivo) + '</p></div>' +
        '<div class="armar-datos"><div class="armar-dato"><span class="guia-ic">' + icon('timer') + '</span><span><small>Duración</small><b>' + esc(pz.minutos) + ' minutos</b></span></div><div class="armar-dato"><span class="guia-ic">' + icon('play') + '</span><span><small>Formato</small><b>Pantalla + tu voz</b></span></div><div class="armar-dato"><span class="guia-ic">' + icon('quiz') + '</span><span><small>Preguntas</small><b>3 a 5</b></span></div></div>' +
        '<div class="card stack armar-bloque"><h2>' + icon('list') + 'Qué debe incluir el video</h2><ol class="armar-ol">' + pz.incluir.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol></div>' +
        '<div class="card stack armar-bloque"><h2>' + icon('alert') + 'Reglas para todos los videos</h2><ul class="armar-ul">' + G.reglas.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
        '<div class="card stack armar-bloque"><h2>' + icon('quiz') + 'Después agregas</h2><ul class="armar-ul"><li>El enlace del video.</li><li>Una descripción breve: qué aprende el aspirante.</li>' + G.preguntas.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
        '<div class="row armar-acciones"><button class="btn btn-primary" data-ya>Ya tengo el video, sigamos' + icon('right') + '</button><button class="btn btn-secondary" data-copiar>' + icon('file') + 'Copiar la guía para quien graba</button><button class="btn btn-ghost" data-despues>Lo grabo después</button></div></div>';
      main.querySelector('[data-ya]').addEventListener('click', () => guiado(sel.concat([{ k: 'form', t: 'Video y preguntas', v: 1 }])));
      main.querySelector('[data-despues]').addEventListener('click', () => guiado(destino));
      main.querySelector('[data-copiar]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(textoGuia(pz)); toast('Guía copiada: pégala en Slack o WhatsApp a quien va a grabar'); } catch (e) { toast('No se pudo copiar. Selecciona el texto y cópialo a mano.', 'bad'); } });
      window.scrollTo(0, 0); return;
    }
    // Formulario: video, descripción breve y preguntas de práctica
    guiaCrumbs(sel);
    const l0 = existente && existente.lecciones[0];
    const f = { titulo: existente ? existente.titulo : pz.titulo, youtube: (l0 && l0.youtube) || '', descripcion: existente ? (existente.descripcion || (l0 && l0.contenido) || '') : pz.descripcion,
      preguntas: existente && existente.examen && existente.examen.preguntas ? JSON.parse(JSON.stringify(existente.examen.preguntas)) : [] };
    const vacia = () => ({ texto: '', opciones: ['', '', '', ''], correcta: 0, explicacion: '' });
    if (!f.preguntas.length) f.preguntas.push(vacia());
    const ytTxt = u => !u ? 'Pega el enlace de YouTube (puede ser «No listado»).' : youtubeId(u) ? '<span style="color:var(--ok)">✓ Video detectado. El aspirante debe ver el ' + A.reglas.porcentajeVideo + '% para continuar.</span>' : '<span style="color:var(--bad)">No reconozco ese enlace. Copia la URL del video desde YouTube.</span>';
    const pintar = (primera) => {
      const n = f.preguntas.filter(p => p.texto.trim()).length;
      main.innerHTML = '<div class="guia' + (primera ? ' guia-' + dirGuia(sel) : '') + ' armar"><div class="stack-sm guia-cab" style="gap:4px"><span class="eyebrow">Último paso</span><h1>Video, descripción y preguntas</h1><p class="muted">' + (existente ? 'Este módulo ya existe: lo que cambies aquí lo actualiza.' : 'Se crea el módulo en ' + esc(tipo === 'base' ? 'la base' : nombreCel(cel)) + ', al final de la lista.') + '</p></div>' +
        '<div class="card stack"><div class="field"><label for="ar-t">Título del módulo</label><input class="input" id="ar-t" value="' + esc(f.titulo) + '" placeholder="Ej. Cuentas bancarias de conductores"></div>' +
        '<div class="field"><label for="ar-y">Enlace del video</label><input class="input" id="ar-y" value="' + esc(f.youtube) + '" placeholder="https://www.youtube.com/watch?v=…"><span class="hint" id="ar-yh">' + ytTxt(f.youtube) + '</span></div>' +
        '<div class="field"><label for="ar-d">Descripción breve</label><textarea class="textarea" id="ar-d" rows="3" placeholder="Qué aprende el aspirante en este video, en 1 o 2 frases.">' + esc(f.descripcion) + '</textarea></div></div>' +
        '<div class="row-between"><div class="stack-sm" style="gap:2px"><h2>Preguntas de práctica</h2><span class="small muted">Sobre lo que se dice en el video, para ver si prestó atención. Aprueba con ' + A.reglas.notaMinima + '%.</span></div><span class="pill ' + (n >= 3 ? 'pill-ok' : 'pill-warn') + '">' + n + (n === 1 ? ' pregunta' : ' preguntas') + (n >= 3 ? ' ✓' : ' · recomendadas 3 a 5') + '</span></div>' +
        '<div class="stack" id="ar-ps">' + f.preguntas.map((p, i) => '<div class="card stack armar-p" data-p="' + i + '"><div class="row-between"><b>Pregunta ' + (i + 1) + '</b><button class="icon-btn" data-del="' + i + '" aria-label="Quitar pregunta">' + icon('trash') + '</button></div>' +
          '<input class="input" data-k="texto" value="' + esc(p.texto) + '" placeholder="Ej. ¿Dónde buscas el ID de un conductor?">' +
          '<div class="armar-ops">' + p.opciones.map((o, j) => '<label class="armar-op' + (j === p.correcta ? ' ok' : '') + '"><input type="radio" name="ok-' + i + '" data-ok="' + j + '"' + (j === p.correcta ? ' checked' : '') + ' aria-label="Marcar como correcta"><input class="input" data-op="' + j + '" value="' + esc(o) + '" placeholder="Opción ' + String.fromCharCode(65 + j) + '"></label>').join('') + '</div>' +
          '<span class="small muted">Marca el círculo de la respuesta correcta.</span><input class="input" data-k="explicacion" value="' + esc(p.explicacion || '') + '" placeholder="Por qué es la correcta (lo lee el aspirante al terminar)"></div>').join('') + '</div>' +
        '<div class="row"><button class="btn btn-secondary btn-sm" id="ar-add">' + icon('plus') + 'Agregar pregunta</button>' + (pz.ejemplos && pz.ejemplos.length && n < 3 ? '<button class="btn btn-ghost btn-sm" id="ar-ej">' + icon('bolt') + 'Usar las preguntas de ejemplo de la guía</button>' : '') + '</div>' +
        '<div class="sticky-submit"><button class="btn btn-ghost" id="ar-guia">' + icon('left') + 'Ver la guía otra vez</button><button class="btn btn-primary" id="ar-save">' + icon('check') + 'Guardar módulo</button></div></div>';
      const $ = q => main.querySelector(q);
      $('#ar-t').addEventListener('input', e => { f.titulo = e.target.value; dirty = true; });
      $('#ar-y').addEventListener('input', e => { f.youtube = e.target.value.trim(); $('#ar-yh').innerHTML = ytTxt(f.youtube); dirty = true; });
      $('#ar-d').addEventListener('input', e => { f.descripcion = e.target.value; dirty = true; });
      main.querySelectorAll('.armar-p').forEach(c => { const p = f.preguntas[Number(c.dataset.p)];
        c.querySelectorAll('[data-k]').forEach(x => x.addEventListener('input', () => { p[x.dataset.k] = x.value; dirty = true; }));
        c.querySelectorAll('[data-op]').forEach(x => x.addEventListener('input', () => { p.opciones[Number(x.dataset.op)] = x.value; dirty = true; }));
        c.querySelectorAll('[data-ok]').forEach(x => x.addEventListener('change', () => { p.correcta = Number(x.dataset.ok); c.querySelectorAll('.armar-op').forEach((lb, j) => lb.classList.toggle('ok', j === p.correcta)); dirty = true; }));
      });
      main.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { f.preguntas.splice(Number(b.dataset.del), 1); if (!f.preguntas.length) f.preguntas.push(vacia()); dirty = true; pintar(); }));
      $('#ar-add').addEventListener('click', () => { f.preguntas.push(vacia()); dirty = true; pintar(); const ps = main.querySelectorAll('.armar-p'); const u = ps[ps.length - 1]; u.scrollIntoView({ behavior: 'smooth', block: 'center' }); u.querySelector('[data-k="texto"]').focus({ preventScroll: true }); });
      const ej = $('#ar-ej'); if (ej) ej.addEventListener('click', () => { const ya = new Set(f.preguntas.map(p => p.texto.trim().toLowerCase())); f.preguntas = f.preguntas.filter(p => p.texto.trim()).concat(JSON.parse(JSON.stringify(pz.ejemplos)).filter(p => !ya.has(p.texto.trim().toLowerCase()))); dirty = true; pintar(); toast('Listo: revísalas y ajústalas a lo que dice tu video'); });
      $('#ar-guia').addEventListener('click', async () => { if (dirty && !await confirmar({ titulo: '¿Volver a la guía?', texto: 'Perderás lo que escribiste aquí.', ok: 'Volver', peligro: true })) return; dirty = false; guiado(sel.slice(0, -1)); });
      $('#ar-save').addEventListener('click', async () => {
        if (!f.titulo.trim()) { $('#ar-t').focus(); return toast('Ponle título al módulo.', 'bad'); }
        const preguntas = f.preguntas.filter(p => p.texto.trim() || p.opciones.some(o => o.trim()));
        if (!f.youtube && !await confirmar({ titulo: '¿Guardar sin video?', texto: 'Puedes pegar el enlace después desde «Agregar o cambiar un video».', ok: 'Guardar sin video' })) return;
        if (preguntas.length < 3 && !await confirmar({ titulo: 'Tienes ' + preguntas.length + (preguntas.length === 1 ? ' pregunta' : ' preguntas'), texto: 'Recomendamos 3 a 5 para saber si prestó atención. ¿Guardar así?', ok: 'Guardar así' })) return;
        let m;
        if (existente) {
          m = JSON.parse(JSON.stringify(existente));
          m.titulo = f.titulo.trim(); m.descripcion = f.descripcion.trim().slice(0, 400);
          if (!m.lecciones.length) m.lecciones.push({ titulo: f.titulo.trim(), youtube: '', contenido: '', imagenes: [] });
          m.lecciones[0].youtube = f.youtube; if (!m.lecciones[0].contenido) m.lecciones[0].contenido = f.descripcion.trim();
          m.examen = { preguntas };
        } else {
          const para = pz.para === 'menos:ORDERS' ? A.celulas.map(c => c.id).filter(id => id !== 'ORDERS') : Array.isArray(pz.para) ? pz.para : [];
          m = { celula: cel, titulo: f.titulo.trim(), descripcion: f.descripcion.trim().slice(0, 400), lecciones: [{ titulo: f.titulo.trim(), youtube: f.youtube, contenido: f.descripcion.trim(), imagenes: [] }], examen: { preguntas } };
          if (cel === H.COMUN) m.paraCelulas = para;
        }
        const b = $('#ar-save'); b.disabled = true;
        try { await call('guardarModulo', { modulo: m }); dirty = false; guardadoGuia('Módulo guardado', destino, 'Volviendo a las piezas de ' + celNombre + '…'); }
        catch (e) { b.disabled = false; manejar(e); }
      });
      if (primera) window.scrollTo(0, 0);
    };
    pintar(true);
  }
  async function guiado(sel) {
    if (A.parar) { A.parar(); A.parar = null; }
    A.guiaSel = sel;
    dirty = false;
    const permitido = o => !o.tab || TABS_ROL[A.yo.perfil].includes(o.tab);
    const sig = o => guiado(sel.concat([{ k: o.k, t: o.t, v: o.v }]));
    if (!sel.length) {
      const ops = GUIA.raiz.filter(o => o.k === 'formacion' ? permitido(o) : GUIA[o.k].some(permitido));
      pasoGuia(sel, '¿Qué quieres hacer hoy?', 'Elige una opción y te llevamos paso a paso. Si prefieres moverte solo, usa «Salir del paso a paso» arriba.', ops, sig);
      if (permitido({ tab: 'contenido' })) {
        let nuevo = false; try { nuevo = !Elx.Store.get('elx_armar_visto'); } catch (e) {}
        const ban = document.createElement('button'); ban.className = 'armar-ban' + (nuevo ? ' nuevo' : '');
        ban.innerHTML = '<span class="guia-ic">' + icon('bolt') + '</span><span class="grow"><b>¿Primera vez armando la base, una célula o un proceso?</b><span>Te guiamos: qué estructura lleva, qué grabar, cuánto debe durar y qué preguntas poner.</span></span>' + (nuevo ? '<span class="pill pill-brand">Nuevo</span>' : '') + '<span class="armar-cta">Pulsa aquí' + icon('right') + '</span>';
        ban.addEventListener('click', () => { try { Elx.Store.set('elx_armar_visto', '1'); } catch (e) {} guiado([{ k: 'armar', t: 'Armar paso a paso' }]); });
        main.querySelector('.guia').appendChild(ban);
      }
      return;
    }
    if (sel[0].k === 'armar') return armar(sel);
    const grupo = sel[0].k;
    if (sel.length === 1) return pasoGuia(sel, PREGUNTA[grupo], '', GUIA[grupo].filter(permitido), o => {
      if (o.k === 'armar') return guiado([{ k: 'armar', t: 'Armar paso a paso' }]);
      if (o.k === 'ver') return verComoAspirante();
      if (o.tab) { guiaCrumbs(sel, o.t); abrir(o.tab); if (!reducirMov() && main.animate) main.animate([{ opacity: 0, transform: 'translateX(48px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); return; }
      sig(o);
    });
    // --- Formación: célula → módulo → lección ---
    const que = sel[1].k;
    let todos;
    try { main.innerHTML = '<div class="loading"><div class="spinner"></div></div>'; todos = (await call('modulos', {})).modulos; } catch (e) { return manejar(e); }
    const elegido = k => (sel.find(x => x.k === k) || {}).v;
    const cel = que === 'quien' ? H.COMUN : elegido('cel');
    if (cel == null) {
      const cels = [{ id: H.COMUN, nombre: 'Base · para todos' }].concat(A.celulas);
      const ops = cels.map(c => ({ k: 'cel', v: c.id, t: c.nombre, i: c.id === H.COMUN ? 'users' : 'tag', pill: todos.filter(m => m.celula === c.id).length + ' módulos' }));
      if (A.celActiva) ops.sort((a, b) => (b.v === A.celActiva) - (a.v === A.celActiva));
      return pasoGuia(sel, que === 'modulo' ? '¿Para qué célula es el módulo?' : '¿De qué célula?', 'La base la ven todas las células (o las que elijas en cada módulo).', ops, sig);
    }
    if (que === 'modulo') {
      guiaCrumbs(sel, 'Nuevo módulo');
      return editorModulo({ celula: cel, titulo: '', descripcion: '', lecciones: [{ titulo: '', youtube: '', contenido: '', imagenes: [] }], examen: { preguntas: [] } },
        { titulo: true, aviso: 'Escribe el título y la primera lección. Cuando termines, presiona <b>«Guardar módulo»</b> abajo.' });
    }
    if (que === 'orden') { A.celContenido = cel; guiaCrumbs(sel, 'Ordenar módulos'); return abrir('contenido'); }
    const mods = todos.filter(m => m.celula === cel);
    const modId = elegido('mod');
    if (!modId) {
      if (!mods.length) { guiaCrumbs(sel); main.innerHTML = '<div class="guia"><h1>' + esc(nombreCel(cel)) + ' todavía no tiene módulos</h1><p class="muted">Primero crea uno.</p><div class="row"><button class="btn btn-primary" data-crear>' + icon('plus') + 'Crear un módulo para ' + esc(nombreCel(cel)) + '</button><button class="btn btn-ghost" data-atras>' + icon('left') + 'Atrás</button></div></div>';
        main.querySelector('[data-crear]').addEventListener('click', () => guiado([sel[0], { k: 'modulo', t: 'Crear un módulo nuevo' }, sel[2]]));
        main.querySelector('[data-atras]').addEventListener('click', () => guiado(sel.slice(0, -1))); return; }
      return pasoGuia(sel, '¿En qué módulo?', '', mods.map((m, i) => ({ k: 'mod', v: m._id, t: (i + 1) + '. ' + m.titulo, i: 'book',
        d: que === 'quien' ? quienVe(m) : m.lecciones.length + (m.lecciones.length === 1 ? ' lección' : ' lecciones') + ' · ' + m.lecciones.filter(l => l.youtube).length + ' con video' + (m.examen && m.examen.preguntas ? ' · ' + m.examen.preguntas.length + ' preguntas' : '') })), sig);
    }
    const m = mods.find(x => x._id === modId); if (!m) return guiado(sel.slice(0, -1));
    if (que === 'examen') { guiaCrumbs(sel, 'Examen'); return editorModulo(m, { examen: true, aviso: 'Las preguntas están en «Examen». Ábrelas para editarlas o usa «Agregar pregunta». Luego presiona <b>«Guardar módulo»</b>.' }); }
    if (que === 'quien') { guiaCrumbs(sel, 'Quién lo ve'); return editorModulo(m, { celulas: true, aviso: 'Marca las células que ven este módulo. Si no marcas ninguna, lo ven todas. Luego presiona <b>«Guardar módulo»</b>.' }); }
    if (que === 'leccion') { guiaCrumbs(sel, 'Lección nueva'); return editorModulo(m, { leccionNueva: true, campo: 'titulo', aviso: 'Ponle título a la lección nueva y agrega su video o texto. Luego presiona <b>«Guardar módulo»</b>.' }); }
    const lecK = elegido('lec');
    if (lecK == null) {
      const ops = m.lecciones.map((l, i) => ({ k: 'lec', v: i, t: (i + 1) + '. ' + (l.titulo || 'Lección sin título'), i: l.youtube ? 'play' : 'file', pill: l.youtube ? 'Tiene video' : 'Sin video' }));
      if (que === 'video') ops.push({ k: 'lec', v: 'nueva', t: 'En una lección nueva', d: 'Se agrega al final del módulo', i: 'plus' });
      return pasoGuia(sel, '¿En qué lección?', que === 'video' ? 'Si la lección ya tiene video, el nuevo enlace lo reemplaza.' : '', ops, sig);
    }
    guiaCrumbs(sel, que === 'video' ? 'Pegar el enlace' : 'Editar lección');
    if (que === 'video') return editorModulo(m, lecK === 'nueva' ? { leccionNueva: true, campo: 'youtube', aviso: 'Pega el enlace de YouTube y ponle título a la lección. Luego presiona <b>«Guardar módulo»</b> abajo.' } : { leccion: Number(lecK), campo: 'youtube', aviso: 'Pega el enlace de YouTube en el campo marcado. Luego presiona <b>«Guardar módulo»</b> abajo.' });
    return editorModulo(m, { leccion: Number(lecK), campo: 'contenido', aviso: 'Cambia el texto en el campo marcado; las imágenes están justo debajo. Luego presiona <b>«Guardar módulo»</b>.' });
  }

  /* ============ Postulaciones y aspirantes ============ */
  const ESTADOS = [['postulado', 'Por revisar'], ['aprobado', 'Aspirantes'], ['descartado', 'Descartados']];
  function pillEstado(a) {
    if (a.estado === 'aprobado') return '<span class="pill pill-ok">Aspirante</span>';
    if (a.estado === 'descartado') return '<span class="pill">' + (a.autoDescartado ? 'Descartado · filtro' : 'Descartado') + '</span>';
    return a.celulaSugerida ? '<span class="pill pill-brand">Por revisar</span>' : '<span class="pill pill-warn">Por revisar · sin célula</span>';
  }
  const notaPill = n => n == null ? '<span class="muted">—</span>' : '<span class="pill ' + (n >= A.reglas.notaMinima ? 'pill-ok' : n >= 50 ? 'pill-warn' : 'pill-bad') + '">' + n + '%</span>';
  async function tabAspirantes() {
    try { A.aspirantes = (await call('aspirantes')).aspirantes; } catch (e) { return manejar(e); }
    if (A.tab !== 'aspirantes') return;   // el usuario ya cambió de sección
    const f = A.filtros;
    if (!f.estado || !ESTADOS.some(x => x[0] === f.estado)) f.estado = 'postulado';
    const cuenta = e => A.aspirantes.filter(a => a.estado === e).length;
    main.innerHTML = encabezado('Postulaciones', 'Quien se postula aparece en «Por revisar». Al aprobarlo pasa a «Aspirantes» y puede entrar a la formación.', '<button class="btn btn-secondary" id="csv">' + icon('download') + 'Exportar CSV</button>' + (puede('admin', 'reclutador') ? '<button class="btn btn-primary" id="nuevo-asp">' + icon('plus') + 'Agregar aspirante</button>' : '')) +
      '<div class="seg" role="tablist">' + ESTADOS.map(([k, n]) => '<button role="tab" data-est="' + k + '" class="' + (f.estado === k ? 'active' : '') + '" aria-selected="' + (f.estado === k) + '">' + n + ' <span class="num" style="opacity:.6">' + cuenta(k) + '</span></button>').join('') + '</div>' +
      '<div class="filters"><input class="input" id="f-q" placeholder="Buscar por nombre o cédula" value="' + esc(f.q) + '">' +
      '<select class="select" id="f-cel"><option value="">Todas las células</option><option value="__sin"' + (f.celula === '__sin' ? ' selected' : '') + '>Sin célula</option>' + opcionesCel(f.celula) + '</select>' +
      '</div>' +
      '<div id="tabla"></div>';
    const pintar = () => {
      const q = f.q.toLowerCase();
      const lista = A.aspirantes.filter(a => a.estado === f.estado &&
        (!q || a.nombre.toLowerCase().includes(q) || a.cedula.toLowerCase().includes(q)) &&
        (!f.celula || (f.celula === '__sin' ? !a.celula : a.celula === f.celula)) &&
        true);
      A.filtrados = lista;
      const t = main.querySelector('#tabla');
      if (!lista.length) {
        const vacio = { postulado: A.aspirantes.length ? 'No hay postulaciones por revisar con estos filtros.' : 'Todavía no hay postulaciones. Comparte el enlace de la página para que la gente se postule.', aprobado: 'Todavía no apruebas aspirantes. Revisa las postulaciones y aprueba a quien quieras formar.', descartado: 'No hay postulaciones descartadas.' }[f.estado];
        t.innerHTML = '<div class="card empty">' + icon('users') + '<p>' + vacio + '</p></div>'; return;
      }
      const esAsp = f.estado === 'aprobado';
      t.innerHTML = '<p class="small muted num">' + lista.length + ' resultado' + (lista.length === 1 ? '' : 's') + '</p><div class="table-wrap"><table><thead><tr><th>Persona</th><th>Contacto</th><th>' + (esAsp ? 'Célula' : 'Célula sugerida') + '</th>' +
        (esAsp ? '<th>Usuario</th><th>Progreso</th><th>Promedio</th><th>Último acceso</th>' : '<th>Casos</th><th>Estado</th><th>Fecha</th>') + '</tr></thead><tbody>' +
        lista.map(a => '<tr class="click" data-id="' + esc(a._id) + '" tabindex="0"><td><b>' + esc(a.nombre) + '</b><div class="small muted num">C.I. ' + esc(a.cedula) + (a.ciudad ? ' · ' + esc(a.ciudad) : '') + '</div></td>' +
          '<td class="small">' + esc(a.telefono || '—') + '<div class="muted">' + esc(a.email || '') + '</div></td><td>' + esc(a.celula ? nombreCel(a.celula) : '—') + '</td>' +
          (esAsp
            ? '<td class="num">' + (a.usuario && a.tieneClave ? '@' + esc(a.usuario) : '<span class="pill pill-warn">Sin acceso</span>') + '</td><td><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="bar' + (a.completo ? ' ok' : '') + '"><span style="width:' + a.progreso + '%"></span></div><span class="small num">' + a.progreso + '%</span></div></td>' +
              '<td class="num">' + (a.promedio != null ? a.promedio + '%' : '—') + '</td><td class="small muted">' + (a.ultimoAcceso ? fechaHora(a.ultimoAcceso) : 'Sin entrar') + '</td>'
            : '<td class="num">' + notaPill(a.nota) + '</td><td><div class="row" style="gap:6px">' + pillEstado(a) + (a.alertas ? '<span class="pill pill-bad">' + icon('alert') + a.alertas + '</span>' : '') + '</div></td><td class="small muted">' + fechaHora(a.creado) + '</td>') + '</tr>').join('') + '</tbody></table></div>';
      t.querySelectorAll('tr.click').forEach(tr => {
        tr.addEventListener('click', () => detalleAspirante(tr.dataset.id));
        tr.addEventListener('keydown', e => { if (e.key === 'Enter') detalleAspirante(tr.dataset.id); });
      });
    };
    main.querySelectorAll('[data-est]').forEach(b => b.addEventListener('click', () => { f.estado = b.dataset.est; tabAspirantes(); }));
    main.querySelector('#f-q').addEventListener('input', e => { f.q = e.target.value; pintar(); });
    main.querySelector('#f-cel').addEventListener('change', e => { f.celula = e.target.value; pintar(); });
    main.querySelector('#csv').addEventListener('click', () => exportarCSV(A.filtrados || []));
    const na = main.querySelector('#nuevo-asp'); if (na) na.addEventListener('click', modalNuevoAspirante);
    pintar();
  }

  // Campos de acceso del aspirante (usuario + contraseña con botón Generar)
  function camposAcceso(pref, usuario, nueva) {
    return '<div class="two"><div class="field"><label for="' + pref + '-usr">Usuario</label><input class="input" id="' + pref + '-usr" value="' + esc(usuario || '') + '" autocomplete="off" autocapitalize="none" spellcheck="false"><span class="hint">Sin espacios. Por defecto, su cédula.</span></div>' +
      '<div class="field"><label for="' + pref + '-pass">' + (nueva ? 'Contraseña' : 'Nueva contraseña (opcional)') + '</label><div class="row" style="flex-wrap:nowrap"><input class="input" id="' + pref + '-pass" autocomplete="new-password" placeholder="' + (nueva ? 'Mínimo 8 caracteres' : 'Déjala vacía para no cambiarla') + '">' +
      '<button type="button" class="btn btn-secondary" data-gen="' + pref + '">Generar</button></div></div></div>';
  }
  function enlazarGenerar(raiz) {
    raiz.querySelectorAll('[data-gen]').forEach(b => b.addEventListener('click', () => { const i = raiz.querySelector('#' + b.dataset.gen + '-pass'); i.value = claveAleatoria().slice(0, 8); i.select(); }));
  }
  // Muestra el acceso una sola vez y permite copiar el mensaje para WhatsApp
  async function mostrarAcceso(nombre, usuario, clave, celula) {
    const url = location.origin + location.pathname.replace(/admin\.html$/, '');
    const msg = 'Hola ' + nombre.split(' ')[0] + ', fuiste seleccionado para la formación de agentes CX de Ridery' + (celula ? ' (célula ' + nombreCel(celula) + ')' : '') + '.\n' +
      'Entra en ' + url + ' → «Inicia sesión»\nUsuario: ' + usuario + '\nContraseña: ' + clave;
    const ok = await confirmar({ titulo: 'Acceso de ' + nombre.split(' ')[0], texto: 'Usuario <b>' + esc(usuario) + '</b> · contraseña <b class="num">' + esc(clave) + '</b><br>Envíaselo ahora: la contraseña no se puede volver a ver.', ok: 'Copiar mensaje', cancelar: 'Cerrar' });
    if (ok) navigator.clipboard.writeText(msg).then(() => toast('Mensaje copiado. Pégalo en WhatsApp.'), () => toast('No se pudo copiar. Anótalo a mano.', 'bad'));
  }

  function modalNuevoAspirante() {
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<form class="modal" role="dialog" aria-modal="true" aria-labelledby="na-t" novalidate><div class="row-between"><h2 id="na-t">Agregar aspirante</h2><button type="button" class="icon-btn" data-x aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<p class="small muted">Queda aprobado de una vez, sin pasar por el test. Úsalo para referidos o reingresos.</p><div class="form-error" role="alert" hidden></div>' +
      '<div class="field"><label for="na-nombre">Nombre y apellido</label><input class="input" id="na-nombre" required></div>' +
      '<div class="two"><div class="field"><label for="na-cedula">Cédula</label><input class="input" id="na-cedula" inputmode="numeric" required></div><div class="field"><label for="na-ciudad">Ciudad</label><input class="input" id="na-ciudad"></div></div>' +
      '<div class="two"><div class="field"><label for="na-email">Correo</label><input class="input" id="na-email" type="email"></div><div class="field"><label for="na-tel">Teléfono</label><input class="input" id="na-tel" type="tel"></div></div>' +
      '<div class="field"><label for="na-cel">Célula</label><select class="select" id="na-cel"><option value="">Elige una célula</option>' + opcionesCel('') + '</select></div>' +
      camposAcceso('na', '', true) +
      '<div class="field"><label for="na-nota">Nota interna (opcional)</label><input class="input" id="na-nota" placeholder="Ej. referido por supervisor de Payments"></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-secondary" data-x>Cancelar</button><button class="btn btn-primary" type="submit">' + icon('check') + 'Agregar aspirante</button></div></form>';
    const cerrar = () => w.remove();
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) cerrar(); });
    document.body.appendChild(w);
    const f = w.querySelector('form'), v = id => f.querySelector('#' + id).value.trim();
    enlazarGenerar(f);
    f.querySelector('#na-cedula').addEventListener('input', e => { const u = f.querySelector('#na-usr'); if (!u.dataset.tocado) u.value = e.target.value.replace(/\D/g, ''); });
    f.querySelector('#na-usr').addEventListener('input', e => { e.target.dataset.tocado = '1'; });
    f.querySelector('#na-nombre').focus();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const er = f.querySelector('.form-error'), b = f.querySelector('[type="submit"]');
      b.disabled = true;
      try {
        const clave = v('na-pass');
        const r = await call('crearAspirante', { aspirante: { nombre: v('na-nombre'), cedula: v('na-cedula'), ciudad: v('na-ciudad'), email: v('na-email'), telefono: v('na-tel'), celula: v('na-cel'), usuario: v('na-usr'), clave, nota: v('na-nota') } });
        cerrar(); A.filtros.estado = 'aprobado'; tabAspirantes();
        mostrarAcceso(v('na-nombre'), r.usuario, clave, v('na-cel'));
      } catch (x) { er.hidden = false; er.textContent = x.message; b.disabled = false; }
    });
  }

  function cambiarMiClave() {
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<form class="modal" role="dialog" aria-modal="true" novalidate><h2>Cambiar mi clave</h2><div class="form-error" role="alert" hidden></div>' +
      '<div class="field"><label for="mc-a">Clave actual</label><input class="input" id="mc-a" type="password" autocomplete="current-password"></div>' +
      '<div class="field"><label for="mc-n">Clave nueva</label><input class="input" id="mc-n" type="password" autocomplete="new-password"><span class="hint">Mínimo 8 caracteres.</span></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-secondary" data-x>Cancelar</button><button class="btn btn-primary" type="submit">Guardar</button></div></form>';
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) w.remove(); });
    document.body.appendChild(w);
    const f = w.querySelector('form'); f.querySelector('#mc-a').focus();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      try { const r = await call('cambiarMiClave', { actual: f.querySelector('#mc-a').value, nueva: f.querySelector('#mc-n').value }); if (r.token) API.guardarToken('admin', r.token); w.remove(); toast('Clave actualizada. Se cerró tu sesión en otros dispositivos.'); }
      catch (x) { const er = f.querySelector('.form-error'); er.hidden = false; er.textContent = x.message; }
    });
  }
  function exportarCSV(lista) {
    const cols = ['Nombre', 'Cédula', 'Edad', 'Nota casos %', 'Alertas', 'Correo', 'Teléfono', 'Ciudad', 'Estado', 'Célula', 'Célula sugerida', 'Usuario', 'Progreso %', 'Promedio %', 'Mecanografía PPM', 'Completó', 'Postulación', 'Aprobado', 'Último acceso'];
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const est = { postulado: 'Por revisar', aprobado: 'Aspirante', descartado: 'Descartado' };
    const filas = lista.map(a => [a.nombre, a.cedula, a.edad, a.nota, a.alertas, a.email, a.telefono, a.ciudad, est[a.estado], a.celula ? nombreCel(a.celula) : '', a.celulaSugerida ? nombreCel(a.celulaSugerida) : '', a.usuario, a.progreso, a.promedio, a.ppm, a.completo ? 'Sí' : 'No', a.creado, a.aprobadoFecha, a.ultimoAcceso].map(q).join(';'));
    const blob = new Blob(['﻿' + [cols.map(q).join(';')].concat(filas).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const el = document.createElement('a'); el.href = URL.createObjectURL(blob); el.download = 'postulaciones-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(el); el.click(); el.remove();
    toast('CSV exportado (' + lista.length + ')');
  }

  // Resultado de Postúlate en la ficha: nota de casos, alertas, célula sugerida y respuestas por sección
  function bloqueEvaluacion(a) {
    const t = a.test;
    if (!t) return '<div class="stack-sm"><h3>Evaluación</h3><p class="small muted">' + (a.origen === 'manual' ? 'Agregado a mano: no hizo la evaluación.' : 'Sin evaluación.') + '</p></div>';
    const ev = t.evaluacion, max = Math.max(1, ...Object.values(t.puntajes || {}));
    const secs = A.secciones || [];
    const grupos = {};
    Object.values(t.respuestas || {}).forEach(x => { const k = x.seccion || '_'; (grupos[k] = grupos[k] || []).push(x); });
    const tituloSec = k => k === '_' ? 'Test de perfil' : ((secs.find(s => s.id === k) || {}).titulo || k);
    const orden = Object.keys(grupos).sort((x, y) => secs.findIndex(s => s.id === x) - secs.findIndex(s => s.id === y));
    const item = (x, i) => {
      const largo = x.tipo === 'larga' || x.tipo === 'corta';
      const marca = x.acierto === true ? '<span class="pill pill-ok">' + icon('check') + 'Correcta</span>' : x.acierto === false ? '<span class="pill pill-bad">' + icon('x') + 'Incorrecta</span>' : '';
      return '<div class="review-item"><span class="n num">' + (i + 1) + '</span><div class="grow stack-sm" style="gap:4px"><span class="small muted">' + esc(x.pregunta) + '</span>' +
        (largo ? '<div class="texto-libre">' + esc(x.texto) + '</div>' : '<b>' + esc(x.texto) + '</b>') +
        (x.acierto === false && x.correcta ? '<span class="small muted">Correcta: ' + esc(x.correcta) + '</span>' : '') + '</div>' + marca + '</div>';
    };
    return '<div class="stack"><div class="row-between"><h3>Evaluación</h3><span class="small muted">' + fechaHora(t.fecha) + '</span></div>' +
      (a.motivoDescarte ? '<div class="notice" style="border-color:var(--bad)">' + icon('alert') + ' ' + esc(a.motivoDescarte) + '. Si fue un error, usa «Volver a Por revisar».</div>' : '') +
      '<div class="cert-grid small">' +
      '<div><span class="muted">Nota de casos</span><b class="num">' + (ev && ev.total ? ev.correctas + ' de ' + ev.total + ' · ' + ev.nota + '%' : '—') + '</b></div>' +
      '<div><span class="muted">Célula sugerida</span><b>' + esc(t.celulaSugerida ? nombreCel(t.celulaSugerida) : 'Ninguna') + '</b></div>' +
      '<div><span class="muted">Alertas</span><b>' + ((t.alertas || []).length ? t.alertas.map(x => '<span class="pill pill-bad">' + esc(x) + '</span>').join(' ') : 'Ninguna') + '</b></div></div>' +
      (t.motivo ? '<p class="small muted">Célula: ' + esc(t.motivo) + '</p>' : '') +
      ((t.recorrido || []).length ? '<p class="small"><span class="muted">Recorrido:</span> ' + t.recorrido.map(id => esc(tituloSec(id))).join(' → ') + '</p>' : '') +
      ((t.ranking || []).length ? '<div class="stack-sm">' + t.ranking.map(([c, v]) => '<div class="hbar"><span>' + esc(nombreCel(c)) + '</span><div class="bar"><span style="width:' + Math.round(v * 100 / max) + '%"></span></div><span class="num small">' + v + '</span></div>').join('') + '</div>' : '') +
      orden.map(k => '<details' + (grupos[k].some(x => x.tipo === 'larga') ? ' open' : '') + '><summary class="small" style="cursor:pointer;font-weight:700">' + esc(tituloSec(k)) + ' (' + grupos[k].length + ')' +
        (grupos[k].some(x => x.acierto != null) ? ' · ' + grupos[k].filter(x => x.acierto).length + '/' + grupos[k].filter(x => x.acierto != null).length + ' correctas' : '') + '</summary><div class="review">' + grupos[k].map(item).join('') + '</div></details>').join('') +
      '</div>';
  }
  async function detalleAspirante(id) {
    if (!A.secciones) { try { A.secciones = (await call('preguntas')).secciones; } catch (e) { A.secciones = []; } }
    let d;
    try { d = await call('aspirante', { id }); } catch (e) { return manejar(e); }
    const a = d.aspirante, t = a.test, r = d.resumen;
    const max = t ? Math.max(1, ...Object.values(t.puntajes || {})) : 1;
    let acciones;
    if (!puede('admin', 'reclutador')) acciones = '';
    else if (r.estado === 'postulado') acciones = '<div class="card card-tight stack-sm" style="background:var(--brand-soft);border-color:transparent"><h3>Aprobar como aspirante</h3><p class="small muted">Elige su célula y créale un usuario y contraseña. Con eso entra por «Inicia sesión».</p>' +
      '<div class="field"><label for="d-cel">Célula</label><select class="select" id="d-cel" style="width:auto"><option value="">Elige una célula</option>' + opcionesCel(a.celula) + '</select></div>' +
      camposAcceso('d', a.usuario || a.cedula, !a.hash && !r.tieneClave) +
      '<div class="row"><button class="btn btn-primary" id="d-aprobar">' + icon('check') + 'Aprobar</button><button class="btn btn-danger" id="d-desc">Descartar</button></div></div>';
    else if (r.estado === 'descartado') acciones = '<div class="notice">Esta postulación fue descartada.</div><div class="row"><button class="btn btn-secondary" id="d-rev">Volver a «Por revisar»</button></div>';
    else acciones = '<div class="card card-tight stack-sm"><div class="row-between"><h3>Célula y acceso</h3>' + (r.tieneClave ? '<span class="small muted">Entra como <b>@' + esc(r.usuario) + '</b></span>' : '<span class="pill pill-warn">Sin contraseña: no puede entrar</span>') + '</div>' +
      '<div class="field"><label for="d-cel">Célula</label><select class="select" id="d-cel" style="width:auto">' + opcionesCel(a.celula) + '</select></div>' +
      camposAcceso('d', a.usuario || a.cedula, !r.tieneClave) +
      '<div class="row"><button class="btn btn-primary btn-sm" id="d-save">Guardar cambios</button><button class="btn btn-ghost btn-sm" id="d-rev">Quitar acceso (volver a «Por revisar»)</button></div>' +
      '<p class="small muted">Si olvidó su contraseña, genera una nueva y guárdala: te mostramos el mensaje para enviársela.</p></div>';
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="dt"><div class="row-between"><div class="row"><span class="avatar">' + esc(iniciales(a.nombre)) + '</span><div><h2 id="dt">' + esc(a.nombre) + '</h2><span class="small muted num">C.I. ' + esc(a.cedula) + '</span></div>' + pillEstado(r) + '</div><button class="icon-btn" data-x aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<div class="cert-grid small"><div><span class="muted">Correo</span><b>' + esc(a.email || '—') + '</b></div><div><span class="muted">Teléfono</span><b>' + esc(a.telefono || '—') + '</b></div>' + (a.edad ? '<div><span class="muted">Edad</span><b class="num">' + esc(a.edad) + ' años</b></div>' : '') + '<div><span class="muted">Ciudad</span><b>' + esc(a.ciudad || '—') + '</b></div><div><span class="muted">Postulación</span><b>' + fecha(a.creado) + '</b></div>' +
      (r.estado === 'aprobado' ? '<div><span class="muted">Progreso</span><b class="num">' + r.progreso + '%' + (r.completo ? ' · completó' : '') + '</b></div>' : '') + '</div>' +
      acciones +
      '<hr class="divider">' + bloqueEvaluacion(a) +
      (r.estado === 'aprobado' ? '<hr class="divider"><div class="stack-sm"><h3>Módulos</h3>' + (d.ruta.modulos.length ? '<div class="table-wrap"><table><thead><tr><th>Módulo</th><th>Estado</th><th>Intentos</th><th>Mejor nota</th><th></th></tr></thead><tbody>' +
        d.ruta.modulos.map(m => '<tr><td><b>' + esc(m.titulo) + '</b><div class="small muted">' + esc(nombreCel(m.celula)) + '</div></td><td>' + ({ aprobado: '<span class="pill pill-ok">Aprobado</span>', disponible: '<span class="pill pill-brand">En curso</span>', bloqueado: '<span class="pill">Bloqueado</span>', agotado: '<span class="pill pill-bad">Sin intentos</span>' }[m.estado]) + '</td>' +
          '<td class="num">' + m.examen.intentos + ' / ' + A.reglas.intentosMax + '</td><td class="num">' + (m.examen.mejor != null ? m.examen.mejor + '%' : '—') + '</td>' +
          '<td>' + (m.examen.intentos && !m.examen.aprobado && puede('admin', 'reclutador') ? '<button class="btn btn-secondary btn-sm" data-reset="' + esc(m._id) + '">Reiniciar intentos</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="small muted">Sin módulos en su ruta.</p>') + '</div>' : '') +
      (r.estado === 'aprobado' ? '<hr class="divider"><div class="stack-sm"><div class="row-between"><h3>Boost · Mecanografía</h3><button class="btn btn-secondary btn-sm" id="d-chat">' + icon('chat') + 'Abrir chat</button></div>' +
        (a.boost && a.boost.mecanografia && a.boost.mecanografia.intentos
          ? (() => { const b = a.boost.mecanografia, u = b.historial[0] || {}; return '<div class="cert-grid small"><div><span class="muted">Mejor marca</span><b class="num">' + b.mejor + ' PPM</b></div><div><span class="muted">Último intento</span><b class="num">' + u.ppm + ' PPM · ' + u.precision + '%</b></div><div><span class="muted">Intentos</span><b class="num">' + b.intentos + '</b></div><div><span class="muted">Última práctica</span><b>' + fecha(u.fecha) + '</b></div></div>'; })()
          : '<p class="small muted">Todavía no ha practicado.</p>') +
        (a.boost ? (() => { const otros = Object.entries(a.boost).filter(([k, v]) => k !== 'mecanografia' && v && v.intentos); return otros.length ? '<h3>Boost · Otras actividades</h3><div class="table-wrap"><table><thead><tr><th>Actividad</th><th>Mejor</th><th>Último</th><th>Intentos</th></tr></thead><tbody>' + otros.map(([k, v]) => '<tr><td>' + esc((A.boostNombres || {})[k] || k) + '</td><td class="num"><b>' + v.mejor + '%</b></td><td class="num">' + ((v.historial || [])[0] || {}).puntaje + '%</td><td class="num">' + v.intentos + '</td></tr>').join('') + '</tbody></table></div>' : ''; })() : '') + '</div>' : '') +
      (a.origen === 'manual' ? '<p class="small muted">Agregado a mano desde el panel' + (a.nota ? ': ' + esc(a.nota) : '') + '</p>' : '') +
      '<div class="modal-actions" style="justify-content:space-between">' + (puede('admin') ? '<button class="btn btn-danger btn-sm" id="d-del">' + icon('trash') + 'Eliminar registro</button>' : '<span></span>') + '<button class="btn btn-secondary" data-x>Cerrar</button></div></div>';
    const cerrar = () => { w.remove(); document.removeEventListener('keydown', k); };
    const k = e => { if (e.key === 'Escape' && !document.querySelector('.modal-wrap + .modal-wrap')) cerrar(); };
    document.addEventListener('keydown', k);
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) cerrar(); });
    document.body.appendChild(w);
    const recargar = async () => { cerrar(); await tabAspirantes(); await detalleAspirante(id); };
    const $ = sel => w.querySelector(sel);
    enlazarGenerar(w);
    if ($('#d-aprobar')) $('#d-aprobar').addEventListener('click', async () => {
      const celula = $('#d-cel').value, usuario = $('#d-usr').value.trim(), clave = $('#d-pass').value;
      if (!celula) return toast('Elige la célula antes de aprobar.', 'bad');
      try {
        const x = await call('aprobar', { id, celula, usuario, clave });
        A.filtros.estado = 'aprobado'; await recargar();
        if (clave) mostrarAcceso(a.nombre, x.usuario, clave, celula); else toast(a.nombre.split(' ')[0] + ' ya es aspirante (usa su contraseña anterior).');
      } catch (e) { manejar(e); }
    });
    if ($('#d-chat')) $('#d-chat').addEventListener('click', () => { cerrar(); abrir('assessment', id); });
    if ($('#d-desc')) $('#d-desc').addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Descartar a ' + a.nombre + '?', texto: 'No podrá entrar a la formación. Puedes devolverlo a «Por revisar» después.', ok: 'Descartar', peligro: true })) return;
      try { await call('cambiarEstado', { id, estado: 'descartado' }); toast('Postulación descartada'); cerrar(); tabAspirantes(); } catch (e) { manejar(e); }
    });
    if ($('#d-rev')) $('#d-rev').addEventListener('click', async () => {
      if (r.estado === 'aprobado' && !await confirmar({ titulo: '¿Quitarle el acceso?', texto: 'Ya no podrá entrar a la formación. Su progreso se conserva por si lo vuelves a aprobar.', ok: 'Quitar acceso', peligro: true })) return;
      try { await call('cambiarEstado', { id, estado: 'postulado' }); toast('Volvió a «Por revisar»'); A.filtros.estado = 'postulado'; recargar(); } catch (e) { manejar(e); }
    });
    if ($('#d-save')) $('#d-save').addEventListener('click', async () => {
      const celula = $('#d-cel').value, usuario = $('#d-usr').value.trim(), clave = $('#d-pass').value;
      try {
        const x = await call('guardarAcceso', { id, celula, usuario, clave });
        await recargar();
        if (clave) mostrarAcceso(a.nombre, x.usuario, clave, celula); else toast('Cambios guardados');
      } catch (e) { manejar(e); }
    });
    w.querySelectorAll('[data-reset]').forEach(b => b.addEventListener('click', async () => {
      try { await call('reiniciarIntentos', { id, moduloId: b.dataset.reset }); toast('Intentos reiniciados'); recargar(); } catch (e) { manejar(e); }
    }));
    if ($('#d-del')) $('#d-del').addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Eliminar a ' + a.nombre + '?', texto: 'Se borra su postulación, test y progreso. Podrá postularse de nuevo con la misma cédula.', ok: 'Eliminar', peligro: true })) return;
      try { await call('eliminarAspirante', { id }); cerrar(); toast('Registro eliminado'); tabAspirantes(); } catch (e) { manejar(e); }
    });
  }

  /* ============ Formulario de postulación ============
     Secciones (una página cada una para el aspirante) con sus preguntas.
     Cada opción puede: sumar puntos a células, ser la correcta (cuenta en la nota de casos)
     o tener un filtro (marcar alerta / descartar automáticamente). */
  const FILTRO_NOMBRE = { '': 'Sin filtro', alerta: 'Marcar alerta', descarta: 'Descartar automáticamente' };
  async function tabTest() {
    let r;
    try { r = await call('preguntas'); } catch (e) { return manejar(e); }
    if (A.tab !== 'test') return;   // el usuario ya cambió de sección
    A.preguntas = r.preguntas; A.secciones = r.secciones;
    const activas = r.preguntas.filter(p => p.activa !== false).length;
    main.innerHTML = encabezado('Formulario de postulación', activas + ' preguntas activas en ' + r.secciones.length + ' secciones. Cada sección es una página para el aspirante.',
      '<button class="btn btn-secondary" id="imp">Importar</button><button class="btn btn-secondary" id="exp">' + icon('download') + 'Exportar</button>' +
      '<button class="btn btn-secondary" id="sim">Probar ruta</button><button class="btn btn-primary" id="nsec">' + icon('plus') + 'Nueva sección</button>') +
      '<div class="info-grid small">' +
      '<div class="card card-tight stack-sm"><span class="pill pill-brand">Célula</span><span class="muted">Las opciones con puntos suman a una célula. Gana la que llegue a <b>' + A.reglas.minPuntos + '</b> y le saque <b>' + A.reglas.margenEmpate + '</b> a la segunda (Ajustes).</span></div>' +
      '<div class="card card-tight stack-sm"><span class="pill pill-ok">Nota de casos</span><span class="muted">Las preguntas con una respuesta <b>correcta</b> marcada cuentan para la nota que ves en cada postulación.</span></div>' +
      '<div class="card card-tight stack-sm"><span class="pill pill-brand">Ruta</span><span class="muted">Una sección puede mostrarse <b>solo si</b> ciertas células van entre las de más puntos. Así pasas de preguntas generales a las de un área y luego a las de la célula.</span></div>' +
      '<div class="card card-tight stack-sm"><span class="pill pill-bad">Filtros</span><span class="muted">Una opción puede <b>marcar alerta</b> o <b>descartar automáticamente</b>. El aspirante nunca lo ve.</span></div></div>' +
      '<div class="stack" id="secs"></div>';
    const cont = main.querySelector('#secs');
    r.secciones.forEach((sec, si) => cont.appendChild(bloqueSeccion(sec, si)));
    if (!r.secciones.length) cont.innerHTML = '<div class="card empty">' + icon('list') + '<p>El formulario está vacío. Usa <b>Importar</b> para cargar un archivo de preguntas, o crea la primera sección.</p></div>';
    main.querySelector('#imp').addEventListener('click', modalImportar);
    main.querySelector('#exp').addEventListener('click', async () => {
      try {
        const { archivo } = await call('exportarFormulario');
        const blob = new Blob([JSON.stringify(archivo, null, 1)], { type: 'application/json' });
        const el = document.createElement('a'); el.href = URL.createObjectURL(blob); el.download = 'formulario-ridery-academy-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(el.href), 2000);
        toast('Formulario exportado');
      } catch (e) { manejar(e); }
    });
    main.querySelector('#nsec').addEventListener('click', () => modalSeccion(null));
    main.querySelector('#sim').addEventListener('click', () => simulador());
  }
  function bloqueSeccion(sec, si) {
    const card = document.createElement('div'); card.className = 'card stack';
    const preguntas = A.preguntas.filter(p => p.seccion === sec.id);
    const cond = sec.condicion ? '<span class="pill pill-brand" style="align-self:flex-start">Ruta · solo si ' + sec.condicion.celulas.map(nombreCel).map(esc).join(', ') + ' está' + (sec.condicion.celulas.length > 1 ? 'n' : '') + ' en el top ' + sec.condicion.top + '</span>' : '<span class="pill" style="align-self:flex-start">Todos la ven</span>';
    card.innerHTML = '<div class="row-between"><div class="stack-sm" style="gap:4px"><span class="eyebrow">Sección ' + (si + 1) + '</span><h2>' + esc(sec.titulo) + '</h2>' + (sec.descripcion ? '<span class="small muted">' + esc(sec.descripcion) + '</span>' : '') + cond + '</div>' +
      '<div class="row"><button class="icon-btn" data-smv="-1" aria-label="Subir sección"' + (si === 0 ? ' disabled' : '') + '>' + icon('up') + '</button><button class="icon-btn" data-smv="1" aria-label="Bajar sección"' + (si === A.secciones.length - 1 ? ' disabled' : '') + '>' + icon('down') + '</button>' +
      '<button class="btn btn-secondary btn-sm" data-sed>' + icon('edit') + 'Editar</button></div></div><div class="stack-sm" data-lista></div>' +
      '<div><button class="btn btn-ghost btn-sm" data-nq>' + icon('plus') + 'Nueva pregunta en esta sección</button></div>';
    const lista = card.querySelector('[data-lista]');
    if (!preguntas.length) lista.innerHTML = '<p class="small muted">Sin preguntas. Esta sección no se le muestra al aspirante hasta que tenga al menos una activa.</p>';
    preguntas.forEach((p, i) => lista.appendChild(bloquePregunta(p, i, preguntas)));
    card.querySelector('[data-sed]').addEventListener('click', () => modalSeccion(sec));
    card.querySelectorAll('[data-smv]').forEach(b => b.addEventListener('click', async () => {
      const lst = A.secciones.slice(), j = si + Number(b.dataset.smv); [lst[si], lst[j]] = [lst[j], lst[si]];
      try { await call('guardarSecciones', { secciones: lst }); tabTest(); } catch (e) { manejar(e); }
    }));
    card.querySelector('[data-nq]').addEventListener('click', () => {
      const p = { seccion: sec.id, tipo: 'unica', texto: '', ayuda: '', activa: true, obligatoria: true, opciones: [{ texto: '', puntos: {} }, { texto: '', puntos: {} }] };
      const vacio = lista.querySelector('p.muted'); if (vacio) vacio.remove();
      const blk = bloquePregunta(p, preguntas.length, preguntas.concat(p), true);
      lista.appendChild(blk); blk.querySelector('textarea').focus();
    });
    return card;
  }
  // Importar un archivo .json de formulario (el mismo formato que descarga «Exportar»)
  function modalImportar() {
    let archivo = null;
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<form class="modal" role="dialog" aria-modal="true" novalidate><h2>Importar preguntas</h2>' +
      '<p class="small muted">Carga un archivo <b>.json</b> de formulario de Ridery Academy (el mismo que descarga «Exportar»). Las preguntas quedan guardadas en la base de datos.</p>' +
      '<div class="form-error" role="alert" hidden></div>' +
      '<div class="field"><label for="im-f">Archivo</label><input class="input" id="im-f" type="file" accept=".json,application/json"></div>' +
      '<div id="im-res" class="small" hidden></div>' +
      '<div class="stack-sm"><label class="switch"><input type="radio" name="im-m" value="agregar" checked><span><b>Agregar</b> · suma lo del archivo y actualiza lo que ya exista. No borra nada.</span></label>' +
      '<label class="switch"><input type="radio" name="im-m" value="reemplazar"><span><b>Reemplazar todo</b> · borra todas las preguntas actuales y deja solo las del archivo.</span></label></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-secondary" data-x>Cancelar</button><button class="btn btn-primary" type="submit" disabled>Importar</button></div></form>';
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) w.remove(); });
    document.body.appendChild(w);
    const f = w.querySelector('form'), er = f.querySelector('.form-error'), res = f.querySelector('#im-res'), ok = f.querySelector('[type="submit"]');
    f.querySelector('#im-f').addEventListener('change', e => {
      const file = e.target.files[0]; archivo = null; ok.disabled = true; er.hidden = true; res.hidden = true;
      if (!file) return;
      if (file.size > 3 * 1024 * 1024) { er.hidden = false; er.textContent = 'El archivo pesa más de 3 MB.'; return; }
      const lector = new FileReader();
      lector.onload = () => {
        try { archivo = JSON.parse(lector.result); } catch (x) { er.hidden = false; er.textContent = 'El archivo no es un JSON válido.'; return; }
        if (!archivo || archivo.formato !== H.FORMATO_ARCHIVO) { archivo = null; er.hidden = false; er.textContent = 'Este archivo no es un formulario de Ridery Academy.'; return; }
        const ps = archivo.preguntas || [], ss = archivo.secciones || [];
        res.hidden = false;
        res.innerHTML = '<div class="notice info">' + ss.length + ' secciones · ' + ps.length + ' preguntas · ' + ps.filter(p => (p.opciones || []).some(o => o.correcta)).length + ' con respuesta correcta</div>' +
          '<div class="chips">' + ss.map(x => '<span class="chip">' + esc(x.titulo) + ' · ' + ps.filter(p => p.seccion === x.id).length + '</span>').join('') + '</div>';
        ok.disabled = false;
      };
      lector.readAsText(file);
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!archivo) return;
      const modo = f.querySelector('[name="im-m"]:checked').value;
      if (modo === 'reemplazar' && !await confirmar({ titulo: '¿Reemplazar todo el formulario?', texto: 'Se borran todas las preguntas actuales. Las postulaciones ya enviadas conservan sus respuestas.', ok: 'Reemplazar', peligro: true })) return;
      ok.disabled = true; ok.textContent = 'Importando…';
      try {
        const r = await call('importarFormulario', { archivo, modo });
        w.remove(); toast('Listo: ' + r.preguntas + ' preguntas en ' + r.secciones + ' secciones'); tabTest();
      } catch (x) { er.hidden = false; er.textContent = x.message; ok.disabled = false; ok.textContent = 'Importar'; }
    });
  }
  function modalSeccion(sec) {
    const nueva = !sec; sec = sec || { id: '', titulo: '', descripcion: '' };
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<form class="modal" role="dialog" aria-modal="true" novalidate><h2>' + (nueva ? 'Nueva sección' : 'Editar sección') + '</h2><div class="form-error" role="alert" hidden></div>' +
      '<div class="field"><label for="sc-t">Título</label><input class="input" id="sc-t" value="' + esc(sec.titulo) + '" placeholder="Ej. Conocimientos de pagos"></div>' +
      '<div class="field"><label for="sc-d">Descripción para el aspirante</label><textarea class="textarea" id="sc-d" style="min-height:80px">' + esc(sec.descripcion) + '</textarea></div>' +
      '<div class="field"><span class="label">¿Quién ve esta sección?</span>' +
      '<label class="switch"><input type="radio" name="sc-v" value="todos"' + (sec.condicion ? '' : ' checked') + '>Todos los aspirantes</label>' +
      '<label class="switch"><input type="radio" name="sc-v" value="ruta"' + (sec.condicion ? ' checked' : '') + '>Solo si alguna de estas células va entre las que tienen más puntos</label>' +
      '<div class="stack-sm" id="sc-ruta" style="padding-left:28px"' + (sec.condicion ? '' : ' hidden') + '><div class="row">' + A.celulas.map(c => '<label class="switch small"><input type="checkbox" data-sc-cel value="' + esc(c.id) + '"' + (sec.condicion && sec.condicion.celulas.includes(c.id) ? ' checked' : '') + '>' + esc(c.nombre) + '</label>').join('') + '</div>' +
      '<label class="small row" style="gap:8px">Entre las <select class="select" id="sc-top" style="width:auto;min-height:34px;padding:4px 8px">' + [1, 2, 3, 4, 5].map(n => '<option' + ((sec.condicion ? sec.condicion.top : 2) === n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select> células con más puntos hasta esta sección</label>' +
      '<span class="hint">Cuentan los puntos de las preguntas de perfil (sin respuesta correcta) de las secciones anteriores. Las secciones con ruta que van seguidas y con el mismo número se deciden juntas.</span></div></div>' +
      '<div class="modal-actions" style="justify-content:space-between">' + (nueva ? '<span></span>' : '<button type="button" class="btn btn-danger btn-sm" id="sc-del">' + icon('trash') + 'Eliminar sección</button>') +
      '<div class="row"><button type="button" class="btn btn-secondary" data-x>Cancelar</button><button class="btn btn-primary" type="submit">Guardar</button></div></div></form>';
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) w.remove(); });
    document.body.appendChild(w);
    const f = w.querySelector('form'), er = f.querySelector('.form-error');
    f.querySelector('#sc-t').focus();
    f.querySelectorAll('[name="sc-v"]').forEach(r => r.addEventListener('change', () => { f.querySelector('#sc-ruta').hidden = f.querySelector('[name="sc-v"]:checked').value !== 'ruta'; }));
    const guardar = async lista => {
      try { await call('guardarSecciones', { secciones: lista }); w.remove(); toast('Sección guardada'); tabTest(); }
      catch (x) { er.hidden = false; er.textContent = x.message; }
    };
    f.addEventListener('submit', e => {
      e.preventDefault();
      const datos = { titulo: f.querySelector('#sc-t').value, descripcion: f.querySelector('#sc-d').value, condicion: null };
      if (f.querySelector('[name="sc-v"]:checked').value === 'ruta') {
        const celulas = [...f.querySelectorAll('[data-sc-cel]:checked')].map(x => x.value);
        if (!celulas.length) { er.hidden = false; er.textContent = 'Marca al menos una célula o elige «Todos los aspirantes».'; return; }
        datos.condicion = { celulas, top: Number(f.querySelector('#sc-top').value) };
      }
      const id = nueva ? datos.titulo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) + '-' + Date.now().toString(36).slice(-3) : sec.id;
      guardar(nueva ? A.secciones.concat(Object.assign({ id }, datos)) : A.secciones.map(x => x.id === sec.id ? Object.assign({}, x, datos) : x));
    });
    const del = f.querySelector('#sc-del');
    if (del) del.addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Eliminar «' + sec.titulo + '»?', texto: 'Solo se puede si ya no tiene preguntas.', ok: 'Eliminar', peligro: true })) return;
      guardar(A.secciones.filter(x => x.id !== sec.id));
    });
  }
  function bloquePregunta(p, i, hermanas, abierto) {
    const d = document.createElement('details'); d.className = 'editor-block'; if (abierto) d.open = true;
    const estado = JSON.parse(JSON.stringify(p));
    estado.tipo = estado.tipo || 'unica'; estado.opciones = estado.opciones || [];
    const total = hermanas.length;
    const conOpciones = () => estado.tipo === 'unica' || estado.tipo === 'multiple';
    const etiquetas = () => {
      const ops = estado.opciones || [], out = ['<span class="pill">' + esc(H.TIPOS[estado.tipo]) + '</span>'];
      if (ops.some(o => o.correcta)) out.push('<span class="pill pill-ok">Evaluada</span>');
      if (ops.some(o => Object.keys(o.puntos || {}).length)) out.push('<span class="pill pill-brand">Célula</span>');
      if (ops.some(o => o.filtro)) out.push('<span class="pill pill-bad">Filtro</span>');
      if (estado.activa === false) out.push('<span class="pill">Inactiva</span>');
      return out.join('');
    };
    const resumen = () => '<summary><span class="status-dot"><span class="small num" style="font-weight:700">' + (i + 1) + '</span></span><span class="grow">' + esc(estado.texto || 'Pregunta nueva') + '</span>' + etiquetas() +
      (p._id ? '<button class="icon-btn" data-mv="-1" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + icon('up') + '</button><button class="icon-btn" data-mv="1" aria-label="Bajar"' + (i >= total - 1 ? ' disabled' : '') + '>' + icon('down') + '</button>' : '') + '</summary>';
    const filaOpcion = (o, j) => {
      const unica = estado.tipo === 'unica', multi = estado.tipo === 'multiple';
      return '<div class="opt-row" data-o="' + j + '"><span class="key">' + String.fromCharCode(65 + j) + '</span><div class="stack-sm"><input class="input" data-ot value="' + esc(o.texto) + '" placeholder="Texto de la opción">' +
        '<div class="row" style="gap:14px">' +
        (unica ? '<label class="switch small"><input type="radio" name="ok-' + esc(estado._id || 'nueva') + '-' + i + '" data-ok' + (o.correcta ? ' checked' : '') + '>Respuesta correcta</label>' : '') +
        (multi ? '<label class="switch small"><input type="checkbox" data-ex' + (o.exclusiva ? ' checked' : '') + '>Desmarca las demás</label>' : '') +
        '<label class="small row" style="gap:6px">Filtro <select class="select" data-fi style="width:auto;min-height:34px;padding:4px 8px">' + Object.entries(FILTRO_NOMBRE).map(([k, n]) => '<option value="' + k + '"' + ((o.filtro || '') === k ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label></div>' +
        '<div class="chips">' + Object.entries(o.puntos || {}).map(([c, v]) => '<span class="chip">' + esc(nombreCel(c)) + ' +' + v + '<button data-rm="' + esc(c) + '" aria-label="Quitar">' + icon('x') + '</button></span>').join('') + '</div>' +
        '<div class="add-points"><select class="select" data-pc>' + opcionesCel('') + '</select><input class="input num" type="number" min="1" max="10" value="2" data-pv aria-label="Puntos"><button class="btn btn-secondary btn-sm" data-add>' + icon('plus') + 'Sumar puntos a célula</button></div></div>' +
        '<button class="icon-btn" data-del-o aria-label="Quitar opción"' + (estado.opciones.length <= 2 ? ' disabled' : '') + '>' + icon('trash') + '</button></div>';
    };
    const pintar = () => {
      d.innerHTML = resumen() + '<div class="editor-body">' +
        '<div class="two"><div class="field"><label>Tipo</label><select class="select" data-f="tipo">' + Object.entries(H.TIPOS).map(([k, n]) => '<option value="' + k + '"' + (estado.tipo === k ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></div>' +
        '<div class="field"><label>Sección</label><select class="select" data-f="seccion">' + A.secciones.map(x => '<option value="' + esc(x.id) + '"' + (estado.seccion === x.id ? ' selected' : '') + '>' + esc(x.titulo) + '</option>').join('') + '</select></div></div>' +
        '<div class="field"><label>Pregunta</label><textarea class="textarea" style="min-height:70px" data-f="texto">' + esc(estado.texto) + '</textarea></div>' +
        '<div class="field"><label>Texto de ayuda (opcional)</label><input class="input" data-f="ayuda" value="' + esc(estado.ayuda || '') + '" placeholder="Ej. Marca todas las que apliquen."></div>' +
        (conOpciones() ? '<div class="stack-sm"><span class="label">Opciones</span>' + estado.opciones.map(filaOpcion).join('') +
          '<div class="row"><button class="btn btn-ghost btn-sm" data-add-o>' + icon('plus') + 'Agregar opción</button>' +
          (estado.tipo === 'unica' && estado.opciones.some(o => o.correcta) ? '<button class="btn btn-ghost btn-sm" data-sin-ok>Quitar respuesta correcta</button>' : '') + '</div></div>' : '') +
        '<div class="row" style="gap:18px">' +
        '<label class="switch"><input type="checkbox" data-f="obligatoria"' + (estado.obligatoria !== false ? ' checked' : '') + '>Obligatoria</label>' +
        (estado.tipo === 'multiple' ? '<label class="switch"><input type="checkbox" data-f="permiteOtro"' + (estado.permiteOtro ? ' checked' : '') + '>Permitir «Otra» con texto</label>' : '') +
        (estado.tipo === 'larga' ? '<label class="switch"><input type="checkbox" data-f="sinPegar"' + (estado.sinPegar ? ' checked' : '') + '>No permitir pegar texto</label>' : '') +
        '<label class="switch"><input type="checkbox" data-f="activa"' + (estado.activa !== false ? ' checked' : '') + '>Activa</label></div>' +
        '<div class="row" style="justify-content:flex-end">' + (p._id ? '<button class="btn btn-danger btn-sm" data-borrar>' + icon('trash') + 'Eliminar</button>' : '') + '<button class="btn btn-primary btn-sm" data-guardar>Guardar pregunta</button></div></div>';
      const $ = sel => d.querySelector(sel);
      $('[data-f="texto"]').addEventListener('input', e => { estado.texto = e.target.value; });
      $('[data-f="ayuda"]').addEventListener('input', e => { estado.ayuda = e.target.value; });
      $('[data-f="seccion"]').addEventListener('change', e => { estado.seccion = e.target.value; });
      $('[data-f="tipo"]').addEventListener('change', e => {
        estado.tipo = e.target.value;
        if (conOpciones() && estado.opciones.length < 2) estado.opciones = [{ texto: '', puntos: {} }, { texto: '', puntos: {} }];
        pintar();
      });
      ['obligatoria', 'activa', 'permiteOtro', 'sinPegar'].forEach(k => { const el = $('[data-f="' + k + '"]'); if (el) el.addEventListener('change', () => { estado[k] = el.checked; }); });
      d.querySelectorAll('.opt-row').forEach(row => {
        const o = estado.opciones[Number(row.dataset.o)];
        row.querySelector('[data-ot]').addEventListener('input', e => { o.texto = e.target.value; });
        const okR = row.querySelector('[data-ok]'); if (okR) okR.addEventListener('change', () => { estado.opciones.forEach(x => { delete x.correcta; }); o.correcta = true; pintar(); });
        const ex = row.querySelector('[data-ex]'); if (ex) ex.addEventListener('change', () => { o.exclusiva = ex.checked; });
        row.querySelector('[data-fi]').addEventListener('change', e => { if (e.target.value) o.filtro = e.target.value; else delete o.filtro; pintar(); });
        row.querySelector('[data-add]').addEventListener('click', () => { const c = row.querySelector('[data-pc]').value, v = Number(row.querySelector('[data-pv]').value) || 0; if (!v) return; o.puntos = o.puntos || {}; o.puntos[c] = v; pintar(); });
        row.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { delete o.puntos[b.dataset.rm]; pintar(); }));
        row.querySelector('[data-del-o]').addEventListener('click', () => { estado.opciones.splice(Number(row.dataset.o), 1); pintar(); });
      });
      const addO = $('[data-add-o]'); if (addO) addO.addEventListener('click', () => { estado.opciones.push({ texto: '', puntos: {} }); pintar(); });
      const sinOk = $('[data-sin-ok]'); if (sinOk) sinOk.addEventListener('click', () => { estado.opciones.forEach(x => { delete x.correcta; }); pintar(); });
      $('[data-guardar]').addEventListener('click', async () => {
        try { await call('guardarPregunta', { pregunta: estado }); toast('Pregunta guardada'); tabTest(); } catch (e) { manejar(e); }
      });
      const bo = $('[data-borrar]');
      if (bo) bo.addEventListener('click', async () => {
        if (!await confirmar({ titulo: '¿Eliminar esta pregunta?', texto: 'Las postulaciones ya enviadas conservan sus respuestas.', ok: 'Eliminar', peligro: true })) return;
        try { await call('eliminarPregunta', { id: p._id }); toast('Pregunta eliminada'); tabTest(); } catch (e) { manejar(e); }
      });
      d.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', async e => {
        e.preventDefault(); e.stopPropagation();
        const ids = hermanas.filter(x => x._id).map(x => x._id), j = i + Number(b.dataset.mv);
        [ids[i], ids[j]] = [ids[j], ids[i]];
        try { await call('ordenarPreguntas', { ids }); tabTest(); } catch (er) { manejar(er); }
      }));
    };
    pintar();
    return d;
  }
  // Simula la ruta: responde las preguntas que suman puntos y mira qué secciones le tocarían y qué célula sale
  function simulador() {
    const resp = {};
    const todas = A.preguntas.filter(p => p.activa !== false);
    const conPuntos = p => (p.opciones || []).some(o => Object.keys(o.puntos || {}).length);
    const w = document.createElement('div'); w.className = 'modal-wrap';
    const pintar = () => {
      const visibles = H.seccionesVisibles(A.secciones, todas, resp);
      const enRuta = todas.filter(p => visibles.includes(p.seccion) && conPuntos(p));
      const r = H.calcularCelula(enRuta, resp, A.reglas);
      const max = Math.max(1, ...r.ranking.map(x => x[1]));
      const secTitulo = id => (A.secciones.find(x => x.id === id) || {}).titulo || id;
      w.innerHTML = '<div class="modal wide" role="dialog" aria-modal="true"><div class="row-between"><h2>Probar ruta</h2><button class="icon-btn" data-x aria-label="Cerrar">' + icon('x') + '</button></div>' +
        '<p class="small muted">Responde como lo haría un aspirante. Solo aparecen las preguntas que suman puntos, y van apareciendo las secciones que le tocarían. No se guarda nada.</p>' +
        '<div class="card card-tight stack-sm"><b class="small">Recorrido</b><div class="chips">' + A.secciones.filter(x => todas.some(p => p.seccion === x.id)).map(x => '<span class="chip"' + (visibles.includes(x.id) ? '' : ' style="opacity:.4;text-decoration:line-through"') + '>' + esc(x.titulo) + '</span>').join('') + '</div></div>' +
        (enRuta.length ? '' : '<div class="notice">Ninguna pregunta activa suma puntos todavía.</div>') +
        visibles.map(id => {
          const ps = enRuta.filter(p => p.seccion === id);
          if (!ps.length) return '';
          return '<div class="stack-sm"><span class="eyebrow">' + esc(secTitulo(id)) + '</span>' + ps.map(p => '<div class="stack-sm"><b>' + esc(p.texto) + '</b>' + (p.tipo === 'multiple'
            ? '<div class="row">' + p.opciones.map((o, j) => '<label class="switch small"><input type="checkbox" data-m="' + esc(p._id) + '" value="' + j + '"' + ((resp[p._id] || []).includes(j) ? ' checked' : '') + '>' + esc(o.texto) + '</label>').join('') + '</div>'
            : '<select class="select" data-q="' + esc(p._id) + '"><option value="">Elige una opción</option>' + p.opciones.map((o, j) => '<option value="' + j + '"' + (resp[p._id] === j ? ' selected' : '') + '>' + String.fromCharCode(65 + j) + '. ' + esc(o.texto) + (o.correcta ? ' ✓' : '') + '</option>').join('') + '</select>') + '</div>').join('') + '</div>';
        }).join('') +
        '<hr class="divider"><div class="stack-sm"><h3>Resultado</h3>' + (r.ranking.length ? r.ranking.map(([c, v]) => '<div class="hbar"><span>' + esc(nombreCel(c)) + '</span><div class="bar"><span style="width:' + Math.round(v * 100 / max) + '%"></span></div><span class="num small">' + v + '</span></div>').join('') : '<p class="small muted">Elige opciones para ver los puntos.</p>') +
        (r.ranking.length ? (r.celula ? '<div class="feedback ok">' + icon('check') + '<span class="body">Se sugeriría <b>' + esc(nombreCel(r.celula)) + '</b>.</span></div>' : '<div class="notice">Quedaría en revisión: ' + esc(r.motivo) + '.</div>') : '') + '</div></div>';
      const y = () => w.querySelector('.modal').scrollTop;
      w.querySelectorAll('[data-q]').forEach(sl => sl.addEventListener('change', () => { const t = y(); if (sl.value === '') delete resp[sl.dataset.q]; else resp[sl.dataset.q] = Number(sl.value); pintar(); w.querySelector('.modal').scrollTop = t; }));
      w.querySelectorAll('[data-m]').forEach(c => c.addEventListener('change', () => { const t = y(); resp[c.dataset.m] = [...w.querySelectorAll('[data-m="' + CSS.escape(c.dataset.m) + '"]:checked')].map(x => Number(x.value)); pintar(); w.querySelector('.modal').scrollTop = t; }));
    };
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) w.remove(); });
    pintar(); document.body.appendChild(w);
  }

  /* ============ Contenido ============ */
  async function tabContenido() {
    let todos;
    try { todos = (await call('modulos', {})).modulos; } catch (e) { return manejar(e); }
    if (A.tab !== 'contenido') return;   // el usuario ya cambió de sección
    const cel = A.celContenido;
    const mods = todos.filter(m => m.celula === cel);
    const cuenta = id => todos.filter(m => m.celula === id).length;
    main.innerHTML = encabezado('Contenido', cel === H.COMUN ? 'Módulos base. En cada uno eliges qué células lo ven (por ejemplo, Admin y Office para todas menos Orders).' : 'Cada aspirante ve su base y luego solo los módulos de su célula.', '<button class="btn btn-primary" id="nuevo">' + icon('plus') + 'Nuevo módulo</button>') +
      '<div class="seg" role="tablist">' + [[H.COMUN, 'Base · para todos']].concat(A.celulas.map(c => [c.id, c.nombre])).filter(([id]) => !A.celActiva || id === H.COMUN || id === A.celActiva).map(([id, n]) =>
        '<button role="tab" data-cel="' + esc(id) + '" class="' + (id === cel ? 'active' : '') + '" aria-selected="' + (id === cel) + '">' + esc(n) + ' <span class="num" style="opacity:.6">' + cuenta(id) + '</span></button>').join('') + '</div>' +
      '<div class="mod-list" id="mods">' + (mods.length ? mods.map((m, i) =>
        '<div class="mod-card"><span class="idx num">' + String(i + 1).padStart(2, '0') + '</span><div class="stack-sm" style="gap:2px;min-width:0"><b>' + esc(m.titulo) + '</b>' + (m.celula === H.COMUN ? '<span class="small" style="color:var(--brand-text);font-weight:600">' + esc(quienVe(m)) + '</span>' : '') + '<span class="small muted">' + m.lecciones.length + ' lecciones · ' + m.lecciones.filter(l => l.youtube).length + ' videos · ' + ((m.examen && m.examen.preguntas.length) || 0) + ' preguntas de examen</span></div>' +
        '<div class="row" style="gap:6px"><button class="icon-btn" data-mv="-1" data-i="' + i + '" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + icon('up') + '</button><button class="icon-btn" data-mv="1" data-i="' + i + '" aria-label="Bajar"' + (i === mods.length - 1 ? ' disabled' : '') + '>' + icon('down') + '</button>' +
        '<button class="btn btn-secondary btn-sm" data-edit="' + esc(m._id) + '">' + icon('edit') + 'Editar</button></div></div>').join('')
        : '<div class="card empty">' + icon('book') + '<p>' + esc(nombreCel(cel)) + ' todavía no tiene módulos.</p><button class="btn btn-primary btn-sm" id="nuevo2">' + icon('plus') + 'Crear el primero</button></div>') + '</div>' +
      (mods.length > 1 ? '<p class="small muted">Los aspirantes los ven en este orden y se desbloquean uno por uno.</p>' : '');
    main.querySelectorAll('[data-cel]').forEach(b => b.addEventListener('click', () => { A.celContenido = b.dataset.cel; tabContenido(); }));
    const nuevo = () => editorModulo({ celula: cel, titulo: '', descripcion: '', lecciones: [{ titulo: '', youtube: '', contenido: '', imagenes: [] }], examen: { preguntas: [] } });
    main.querySelector('#nuevo').addEventListener('click', nuevo);
    const n2 = main.querySelector('#nuevo2'); if (n2) n2.addEventListener('click', nuevo);
    main.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => editorModulo(mods.find(m => m._id === b.dataset.edit))));
    main.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', async () => {
      const ids = mods.map(m => m._id), i = Number(b.dataset.i), j = i + Number(b.dataset.mv);
      [ids[i], ids[j]] = [ids[j], ids[i]];
      try { await call('ordenarModulos', { ids }); tabContenido(); } catch (e) { manejar(e); }
    }));
  }

  // Módulos base: qué células los ven (vacío = todas)
  function quienVe(m) {
    const p = m.paraCelulas || [];
    if (!p.length) return 'Lo ven todas las células';
    const fuera = A.celulas.filter(c => !p.includes(c.id));
    if (fuera.length && fuera.length <= 2) return 'Lo ven todas menos ' + fuera.map(c => c.nombre).join(' y ');
    return 'Lo ve: ' + p.map(nombreCel).join(', ');
  }
  // Al salir del editor: al paso a paso si vienes de ahí; si no, a Contenido
  const volverContenido = () => A.guiado ? guiado([]) : tabContenido();
  function editorModulo(original, foco) {
    const m = JSON.parse(JSON.stringify(original));
    m.examen = m.examen || { preguntas: [] };
    dirty = false;
    const abiertos = { l: new Set(m._id ? [] : [0]), e: new Set() };
    if (foco && foco.leccionNueva) { m.lecciones.push({ titulo: '', youtube: '', contenido: '', imagenes: [] }); foco.leccion = m.lecciones.length - 1; dirty = true; }
    if (foco && foco.leccion != null) abiertos.l.add(foco.leccion);
    const marcar = () => { dirty = true; };
    const mover = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; };

    const pintar = () => {
      main.innerHTML = '<div><button class="btn btn-ghost btn-sm" id="volver">' + icon('left') + (A.guiado ? 'Volver a «¿Qué quieres hacer hoy?»' : 'Módulos de ' + esc(nombreCel(m.celula))) + '</button></div>' +
        (foco && foco.aviso ? '<div class="notice guia-aviso">' + icon('bolt') + '<span>' + foco.aviso + '</span></div>' : '') +
        encabezado(m._id ? 'Editar módulo' : 'Nuevo módulo', esc(nombreCel(m.celula)), m._id ? '<button class="btn btn-secondary" id="ver-mod">' + icon('user') + 'Ver este módulo como aspirante</button>' : '') +
        '<div class="card stack"><div class="field"><label for="m-t">Título del módulo</label><input class="input" id="m-t" value="' + esc(m.titulo) + '" placeholder="Ej. Pagos y reembolsos"></div>' +
        '<div class="field"><label for="m-d">Descripción corta</label><input class="input" id="m-d" value="' + esc(m.descripcion) + '" placeholder="Qué aprende el aspirante en este módulo"></div>' +
        (m.celula === H.COMUN ? '<div class="field"><span class="label-like">¿Qué células ven este módulo?</span><span class="hint">Si no marcas ninguna, lo ven todas. Ejemplo: Admin y Office para todas menos Orders; Panel Zupper solo para Orders.</span><div class="checks" id="m-cels">' +
          A.celulas.map(c => '<label class="check-chip"><input type="checkbox" value="' + esc(c.id) + '"' + ((m.paraCelulas || []).includes(c.id) ? ' checked' : '') + '>' + esc(c.nombre) + '</label>').join('') + '</div></div>' : '') + '</div>' +
        '<div class="row-between"><h2>Lecciones</h2><button class="btn btn-secondary btn-sm" id="add-l">' + icon('plus') + 'Agregar lección</button></div>' +
        '<div class="stack" id="lecs">' + (m.lecciones.length ? '' : '<p class="muted small">Sin lecciones.</p>') + '</div>' +
        '<div class="row-between"><div class="stack-sm" style="gap:2px"><h2>Examen</h2><span class="small muted">Selección simple · nota mínima ' + A.reglas.notaMinima + '% · ' + A.reglas.intentosMax + ' intentos</span></div><button class="btn btn-secondary btn-sm" id="add-e">' + icon('plus') + 'Agregar pregunta</button></div>' +
        '<div class="stack" id="exs">' + (m.examen.preguntas.length ? '' : '<p class="muted small">Sin examen: el módulo se aprueba al completar todas las lecciones.</p>') + '</div>' +
        '<div class="sticky-submit"><div>' + (m._id ? '<button class="btn btn-danger" id="del-m">' + icon('trash') + 'Eliminar módulo</button>' : '') + '</div><div class="row"><button class="btn btn-secondary" id="cancel">Cancelar</button><button class="btn btn-primary" id="save">Guardar módulo</button></div></div>';

      main.querySelector('#m-t').addEventListener('input', e => { m.titulo = e.target.value; marcar(); });
      main.querySelector('#m-d').addEventListener('input', e => { m.descripcion = e.target.value; marcar(); });
      const mc = main.querySelector('#m-cels'); if (mc) mc.addEventListener('change', () => { m.paraCelulas = [...mc.querySelectorAll('input:checked')].map(x => x.value); marcar(); });
      const lecs = main.querySelector('#lecs');
      m.lecciones.forEach((l, i) => lecs.appendChild(bloqueLeccion(l, i)));
      const exs = main.querySelector('#exs');
      m.examen.preguntas.forEach((p, i) => exs.appendChild(bloqueExamen(p, i)));

      main.querySelector('#add-l').addEventListener('click', () => { m.lecciones.push({ titulo: '', youtube: '', contenido: '', imagenes: [] }); abiertos.l.add(m.lecciones.length - 1); marcar(); pintar(); });
      main.querySelector('#add-e').addEventListener('click', () => { m.examen.preguntas.push({ texto: '', opciones: ['', '', '', ''], correcta: 0, explicacion: '' }); abiertos.e.add(m.examen.preguntas.length - 1); marcar(); pintar(); });
      const salir = async () => { if (dirty && !await confirmar({ titulo: '¿Salir sin guardar?', texto: 'Perderás los cambios de este módulo.', ok: 'Salir sin guardar', peligro: true })) return; dirty = false; volverContenido(); };
      main.querySelector('#volver').addEventListener('click', salir);
      const vm = main.querySelector('#ver-mod'); if (vm) vm.addEventListener('click', async () => {
        if (dirty && !await confirmar({ titulo: 'Tienes cambios sin guardar', texto: 'La vista previa muestra lo último guardado. Guarda primero si quieres ver tus cambios.', ok: 'Ver igual', cancelar: 'Seguir editando' })) return;
        verComoAspirante({ celula: m.celula, ir: 'modulo:' + m._id, modulo: m });
      });
      main.querySelector('#cancel').addEventListener('click', salir);
      main.querySelector('#save').addEventListener('click', async () => {
        const peso = JSON.stringify(m).length;
        if (peso > 4000000) return toast('El módulo pesa ' + (peso / 1e6).toFixed(1) + ' MB con las imágenes subidas. El máximo es 4 MB: usa enlaces de Lightshot para algunas o divide el módulo.', 'bad');
        const b = main.querySelector('#save'); b.disabled = true;
        try {
          const r = await call('guardarModulo', { modulo: m });
          Object.assign(m, r.modulo); dirty = false;
          if (A.guiado && foco) return guardadoGuia(foco.leccion != null && foco.campo === 'youtube' ? 'Video guardado' : 'Módulo guardado');
          toast('Módulo guardado'); pintar();
        } catch (e) { manejar(e); b.disabled = false; }
      });
      const dm = main.querySelector('#del-m');
      if (dm) dm.addEventListener('click', async () => {
        if (!await confirmar({ titulo: '¿Eliminar «' + (m.titulo || 'módulo') + '»?', texto: 'Se borran sus lecciones y su examen. El progreso de los aspirantes en este módulo deja de contar.', ok: 'Eliminar', peligro: true })) return;
        try { await call('eliminarModulo', { id: m._id }); dirty = false; toast('Módulo eliminado'); volverContenido(); } catch (e) { manejar(e); }
      });
    };

    function bloqueLeccion(l, i) {
      const d = document.createElement('details'); d.className = 'editor-block'; d.open = abiertos.l.has(i);
      d.addEventListener('toggle', () => { d.open ? abiertos.l.add(i) : abiertos.l.delete(i); });
      const vid = youtubeId(l.youtube);
      d.innerHTML = '<summary><span class="status-dot"><span class="small num" style="font-weight:700">' + (i + 1) + '</span></span><span class="grow">' + esc(l.titulo || 'Lección sin título') + '</span>' +
        (vid ? '<span class="pill">' + icon('play') + 'Video</span>' : '') + (l.imagenes.length ? '<span class="pill">' + icon('img') + l.imagenes.length + '</span>' : '') +
        '<button class="icon-btn" data-mv="-1" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + icon('up') + '</button><button class="icon-btn" data-mv="1" aria-label="Bajar"' + (i === m.lecciones.length - 1 ? ' disabled' : '') + '>' + icon('down') + '</button></summary>' +
        '<div class="editor-body"><div class="field"><label>Título</label><input class="input" data-f="titulo" value="' + esc(l.titulo) + '"></div>' +
        '<div class="field"><label>Enlace de YouTube</label><input class="input" data-f="youtube" value="' + esc(l.youtube) + '" placeholder="https://www.youtube.com/watch?v=…">' +
        '<span class="hint" data-yt>' + ytHint(l.youtube) + '</span></div>' +
        '<div class="field"><label>Texto de la lección</label><textarea class="textarea" data-f="contenido">' + esc(l.contenido) + '</textarea><span class="hint">Deja una línea en blanco para separar párrafos. Empieza una línea con «- » para hacer una lista.</span></div>' +
        '<div class="field"><span class="label">Imágenes</span><div class="img-list">' + l.imagenes.map((u, j) => {
          const t = tipoImagen(u);
          return '<div class="img-row"><span class="prev">' + (t === 'directa' ? '<img src="' + esc(u) + '" alt="">' : icon('ext')) + '</span><div class="stack-sm" style="gap:2px;min-width:0"><span class="url">' + esc(u.startsWith('data:') ? 'Imagen cargada (' + Math.round(u.length / 1365) + ' KB)' : u) + '</span>' +
            (t === 'lightshot-pagina' ? '<span class="small" style="color:var(--warn)">Enlace de página: se mostrará como botón, no como imagen.</span>' : '') + '</div>' +
            '<div class="row" style="gap:4px;flex-wrap:nowrap"><button class="icon-btn" data-im="-1" data-j="' + j + '" aria-label="Subir"' + (j === 0 ? ' disabled' : '') + '>' + icon('up') + '</button><button class="icon-btn" data-im="1" data-j="' + j + '" aria-label="Bajar"' + (j === l.imagenes.length - 1 ? ' disabled' : '') + '>' + icon('down') + '</button><button class="icon-btn" data-ir="' + j + '" aria-label="Quitar">' + icon('trash') + '</button></div></div>';
        }).join('') + '</div>' +
        '<div class="row" style="flex-wrap:nowrap"><input class="input" data-new-img placeholder="Pega el enlace de la imagen (Lightshot, Imgur…)"><button class="btn btn-secondary" data-add-img>Agregar</button></div>' +
        '<div class="row"><label class="btn btn-ghost btn-sm" style="cursor:pointer">' + icon('img') + 'Subir desde mi equipo<input type="file" accept="image/*" multiple data-file hidden></label><span class="hint">Se comprime automáticamente (máx. 1280 px).</span></div>' +
        '<span class="hint">Con Lightshot: abre tu enlace prnt.sc, haz clic derecho sobre la imagen → «Copiar dirección de la imagen» y pega ese enlace (empieza con https://image.prntscr.com/…). Así se ve dentro de la lección.</span></div>' +
        '<div class="row" style="justify-content:flex-end"><button class="btn btn-danger btn-sm" data-del-l>' + icon('trash') + 'Quitar lección</button></div></div>';
      d.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('input', () => {
        l[inp.dataset.f] = inp.value; marcar();
        if (inp.dataset.f === 'youtube') d.querySelector('[data-yt]').innerHTML = ytHint(inp.value);
        if (inp.dataset.f === 'titulo') d.querySelector('summary .grow').textContent = inp.value || 'Lección sin título';
      }));
      d.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); mover(m.lecciones, i, Number(b.dataset.mv)); abiertos.l.clear(); marcar(); pintar(); }));
      d.querySelectorAll('[data-im]').forEach(b => b.addEventListener('click', () => { mover(l.imagenes, Number(b.dataset.j), Number(b.dataset.im)); marcar(); pintar(); }));
      d.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => { l.imagenes.splice(Number(b.dataset.ir), 1); marcar(); pintar(); }));
      const agregar = () => {
        const inp = d.querySelector('[data-new-img]'), u = inp.value.trim();
        if (!u) return;
        const t = tipoImagen(u);
        if (t === 'invalida') return toast('Ese enlace no es válido. Debe empezar con https://', 'bad');
        l.imagenes.push(u); marcar(); pintar();
        if (t === 'lightshot-pagina') toast('Agregado como enlace. Para verla dentro de la lección usa la dirección directa de la imagen.');
      };
      d.querySelector('[data-add-img]').addEventListener('click', agregar);
      d.querySelector('[data-file]').addEventListener('change', async e => {
        const files = [...e.target.files];
        for (const f of files) { try { l.imagenes.push(await comprimir(f)); } catch (x) { toast('No se pudo leer ' + f.name, 'bad'); } }
        if (files.length) { marcar(); pintar(); }
      });
      d.querySelector('[data-new-img]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } });
      d.querySelector('[data-del-l]').addEventListener('click', async () => {
        if (!await confirmar({ titulo: '¿Quitar esta lección?', texto: 'Se aplica cuando guardes el módulo.', ok: 'Quitar', peligro: true })) return;
        m.lecciones.splice(i, 1); abiertos.l.clear(); marcar(); pintar();
      });
      return d;
    }
    function comprimir(file) {
      return new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onerror = rej;
        fr.onload = () => {
          const img = new Image();
          img.onerror = rej;
          img.onload = () => {
            const k = Math.min(1, 1280 / Math.max(img.width, img.height));
            const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
            const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
            res(c.toDataURL('image/jpeg', 0.82));
          };
          img.src = fr.result;
        };
        fr.readAsDataURL(file);
      });
    }
    function ytHint(u) {
      if (!u) return 'Opcional. Puede ser un video no listado.';
      const id = youtubeId(u);
      return id ? '<span style="color:var(--ok)">✓ Video detectado (' + esc(id) + '). El aspirante debe ver el ' + A.reglas.porcentajeVideo + '% para continuar.</span>' : '<span style="color:var(--bad)">No reconozco ese enlace. Copia la URL del video desde YouTube.</span>';
    }
    function bloqueExamen(p, i) {
      const d = document.createElement('details'); d.className = 'editor-block'; d.open = abiertos.e.has(i);
      d.addEventListener('toggle', () => { d.open ? abiertos.e.add(i) : abiertos.e.delete(i); });
      d.innerHTML = '<summary><span class="status-dot"><span class="small num" style="font-weight:700">' + (i + 1) + '</span></span><span class="grow">' + esc(p.texto || 'Pregunta nueva') + '</span>' +
        '<button class="icon-btn" data-mv="-1" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + icon('up') + '</button><button class="icon-btn" data-mv="1" aria-label="Bajar"' + (i === m.examen.preguntas.length - 1 ? ' disabled' : '') + '>' + icon('down') + '</button></summary>' +
        '<div class="editor-body"><div class="field"><label>Pregunta</label><textarea class="textarea" style="min-height:64px" data-f="texto">' + esc(p.texto) + '</textarea></div>' +
        '<div class="stack-sm"><span class="label">Opciones · marca la correcta</span>' + p.opciones.map((o, j) =>
          '<div class="row" style="flex-wrap:nowrap"><label class="switch" title="Respuesta correcta"><input type="radio" name="ok-' + i + '" data-ok="' + j + '"' + (Number(p.correcta) === j ? ' checked' : '') + '><span class="key" style="font-weight:700">' + String.fromCharCode(65 + j) + '</span></label>' +
          '<input class="input" data-op="' + j + '" value="' + esc(o) + '" placeholder="Opción ' + String.fromCharCode(65 + j) + '"><button class="icon-btn" data-del-op="' + j + '" aria-label="Quitar opción"' + (p.opciones.length <= 2 ? ' disabled' : '') + '>' + icon('trash') + '</button></div>').join('') +
        '<div><button class="btn btn-ghost btn-sm" data-add-op>' + icon('plus') + 'Agregar opción</button></div></div>' +
        '<div class="field"><label>Explicación</label><input class="input" data-f="explicacion" value="' + esc(p.explicacion) + '" placeholder="Por qué esa es la respuesta correcta"><span class="hint">Se muestra al aprobar o al terminar los intentos.</span></div>' +
        '<div class="row" style="justify-content:flex-end"><button class="btn btn-danger btn-sm" data-del-p>' + icon('trash') + 'Quitar pregunta</button></div></div>';
      d.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('input', () => { p[inp.dataset.f] = inp.value; marcar(); if (inp.dataset.f === 'texto') d.querySelector('summary .grow').textContent = inp.value || 'Pregunta nueva'; }));
      d.querySelectorAll('[data-op]').forEach(inp => inp.addEventListener('input', () => { p.opciones[Number(inp.dataset.op)] = inp.value; marcar(); }));
      d.querySelectorAll('[data-ok]').forEach(r => r.addEventListener('change', () => { p.correcta = Number(r.dataset.ok); marcar(); }));
      d.querySelectorAll('[data-del-op]').forEach(b => b.addEventListener('click', () => {
        const j = Number(b.dataset.delOp); p.opciones.splice(j, 1);
        if (p.correcta === j) p.correcta = 0; else if (p.correcta > j) p.correcta--;
        marcar(); pintar();
      }));
      d.querySelector('[data-add-op]').addEventListener('click', () => { p.opciones.push(''); marcar(); pintar(); });
      d.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); mover(m.examen.preguntas, i, Number(b.dataset.mv)); abiertos.e.clear(); marcar(); pintar(); }));
      d.querySelector('[data-del-p]').addEventListener('click', () => { m.examen.preguntas.splice(i, 1); abiertos.e.clear(); marcar(); pintar(); });
      return d;
    }
    pintar();
    window.scrollTo(0, 0);
    if (A.guiado && foco && !reducirMov() && main.animate) main.animate([{ opacity: 0, transform: 'translateX(48px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (foco) setTimeout(() => {
      let t = null;
      if (foco.leccion != null) { const d = main.querySelectorAll('#lecs > details')[foco.leccion]; t = d && d.querySelector('[data-f="' + (foco.campo || 'youtube') + '"]'); }
      else if (foco.examen) t = main.querySelector('#add-e');
      else if (foco.celulas) t = main.querySelector('#m-cels');
      else if (foco.titulo) t = main.querySelector('#m-t');
      if (!t) return;
      const caja = t.closest('.field') || t; caja.classList.add('guia-foco');
      if (foco.aviso) { const tip = document.createElement('div'); tip.className = 'guia-tip'; tip.innerHTML = icon('bolt') + '<span>' + foco.aviso + '</span>'; caja.parentNode.insertBefore(tip, caja); }
      t.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (t.focus) t.focus({ preventScroll: true });
    }, 60);
  }

  /* ============ Métricas ============ */
  async function tabMetricas() {
    let r;
    try { r = await call('metricas'); } catch (e) { return manejar(e); }
    if (A.tab !== 'metricas') return;   // el usuario ya cambió de sección
    const filas = Object.entries(r.porCelula).map(([k, v]) => [k === 'REVISION' ? 'Sin célula sugerida' : nombreCel(k), v]).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...filas.map(f => f[1]));
    main.innerHTML = encabezado('Métricas') +
      '<div class="kpis"><div class="stat"><span class="small muted">Postulaciones</span><b>' + r.total + '</b></div><div class="stat"><span class="small muted">Por revisar</span><b style="color:' + (r.porRevisar ? 'var(--warn)' : 'inherit') + '">' + r.porRevisar + '</b></div>' +
      '<div class="stat"><span class="small muted">Aspirantes aprobados</span><b>' + r.aprobados + '</b></div><div class="stat"><span class="small muted">Completaron la formación</span><b style="color:var(--ok)">' + r.completados + '</b></div></div>' +
      '<div class="card stack"><h2>Postulaciones por célula</h2><p class="small muted">Célula sugerida por el test o asignada al aprobar.</p>' + (filas.length ? filas.map(([n, v]) => '<div class="hbar"><span>' + esc(n) + '</span><div class="bar"><span style="width:' + Math.round(v * 100 / max) + '%"></span></div><span class="num small">' + v + '</span></div>').join('') : '<p class="muted small">Sin datos todavía.</p>') + '</div>' +
      '<div class="stack-sm"><h2>Exámenes por módulo</h2>' + (r.porModulo.length ? '<div class="table-wrap"><table><thead><tr><th>Módulo</th><th>Célula</th><th>Personas</th><th>Aprobaron</th><th>Intentos</th><th>Nota promedio</th></tr></thead><tbody>' +
        r.porModulo.map(m => '<tr><td><b>' + esc(m.titulo) + '</b></td><td>' + esc(nombreCel(m.celula)) + '</td><td class="num">' + m.personas + '</td><td class="num">' + m.aprobaron + ' <span class="muted small">(' + Math.round(m.aprobaron * 100 / Math.max(1, m.personas)) + '%)</span></td><td class="num">' + m.intentos + '</td><td class="num">' + (m.promedio != null ? m.promedio + '%' : '—') + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="card empty"><p>Aún nadie presentó exámenes.</p></div>') + '</div>' +
      '<div class="stack-sm"><h2>Preguntas que más se fallan</h2><p class="small muted">Si una pregunta tiene una tasa de error muy alta, revisa si la lección la explica bien o si la pregunta es confusa.</p>' + (r.masFalladas.length ? '<div class="table-wrap"><table><thead><tr><th>Pregunta</th><th>Módulo</th><th>Respuestas</th><th>% de error</th></tr></thead><tbody>' +
        r.masFalladas.map(f => '<tr><td>' + esc(f.texto) + '</td><td class="small">' + esc(f.moduloTitulo) + '</td><td class="num">' + f.total + '</td><td><span class="pill ' + (f.tasa >= 50 ? 'pill-bad' : f.tasa >= 25 ? 'pill-warn' : '') + ' num">' + f.tasa + '%</span></td></tr>').join('') + '</tbody></table></div>' : '<div class="card empty"><p>Sin errores registrados todavía.</p></div>') + '</div>';
  }

  /* ============ Assessment (chat con aspirantes) ============ */
  async function tabAssessment(abrirId) {
    let lista = [], actual = abrirId || A.chatActual || null, q = '', pararHilo = null, vivo = true, t = null;
    main.innerHTML = encabezado('Assessment', 'Conversa con los aspirantes en tiempo real: dudas, seguimiento y evaluaciones.') +
      '<section class="card inbox" id="inbox"><aside class="inbox-side"><input class="input" id="ib-q" placeholder="Buscar aspirante" aria-label="Buscar aspirante"><div class="inbox-list" id="ib-list"></div></aside>' +
      '<div class="inbox-main" id="ib-main"><div class="inbox-vacio">' + icon('chat') + '<p>Elige un aspirante de la lista para ver o empezar la conversación.</p></div></div></section>';
    const box = main.querySelector('#inbox'), ul = main.querySelector('#ib-list'), panel = main.querySelector('#ib-main');
    const hace = iso => { if (!iso) return ''; const d = new Date(iso), h = new Date(); return d.toDateString() === h.toDateString() ? d.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' }); };
    const pintarLista = () => {
      const f = lista.filter(c => !q || c.nombre.toLowerCase().includes(q) || (c.usuario || '').includes(q));
      const borrar = puede('admin', 'reclutador');
      ul.innerHTML = f.length ? f.map(c => '<div class="inbox-item' + (c.id === actual ? ' active' : '') + '" data-id="' + esc(c.id) + '" role="button" tabindex="0"><span class="avatar">' + esc(iniciales(c.nombre)) + '</span>' +
        '<span style="min-width:0"><b>' + esc(c.nombre) + '</b><span class="prev">' + (c.ultimoTexto ? (c.ultimoDe === 'equipo' ? 'Tú: ' : '') + esc(c.ultimoTexto) : esc(nombreCel(c.celula)) + ' · sin mensajes') + '</span></span>' +
        '<span class="meta">' + (borrar && c.ultimo ? '<button class="inbox-x" data-del="' + esc(c.id) + '" aria-label="Eliminar el chat con ' + esc(c.nombre) + '" title="Eliminar chat">' + icon('x') + '</button>' : '') +
        hace(c.ultimo) + (c.noLeidos ? '<span class="badge">' + c.noLeidos + '</span>' : '') + '</span></div>').join('')
        : '<p class="small muted" style="padding:16px">' + (lista.length ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay aspirantes aprobados.') + '</p>';
      ul.querySelectorAll('.inbox-item').forEach(b => {
        b.addEventListener('click', e => { if (!e.target.closest('[data-del]')) abrirHilo(b.dataset.id); });
        b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === b) { e.preventDefault(); abrirHilo(b.dataset.id); } });
      });
      ul.querySelectorAll('[data-del]').forEach(x => x.addEventListener('click', async e => {
        e.stopPropagation();
        const c = lista.find(y => y.id === x.dataset.del);
        if (!await confirmar({ titulo: '¿Eliminar el chat con ' + c.nombre + '?', texto: 'Se borran todos los mensajes de esta conversación, también para el aspirante. No se puede deshacer.', ok: 'Eliminar chat', peligro: true })) return;
        try {
          await call('chatEliminar', { id: c.id });
          toast('Chat eliminado');
          if (actual === c.id) { if (pararHilo) pararHilo(); pararHilo = null; actual = null; A.chatActual = null; box.classList.remove('viendo'); panel.innerHTML = '<div class="inbox-vacio">' + icon('chat') + '<p>Elige un aspirante de la lista para ver o empezar la conversación.</p></div>'; }
          await cargarLista();
        } catch (er) { manejar(er); }
      }));
    };
    const cargarLista = async () => {
      try { const r = await call('chats'); lista = r.chats; pintarBadge(r.noLeidos); pintarLista(); } catch (e) { if (e.status === 401) { vivo = false; manejar(e); } }
    };
    const abrirHilo = id => {
      if (pararHilo) pararHilo();
      actual = id; A.chatActual = id;
      const c = lista.find(x => x.id === id) || { nombre: 'Aspirante', celula: '' };
      c.noLeidos = 0; pintarLista(); pintarBadge(lista.reduce((t, x) => t + (x.noLeidos || 0), 0));
      box.classList.add('viendo');
      panel.innerHTML = '<div class="inbox-head"><button class="icon-btn" id="ib-back" aria-label="Volver a la lista">' + icon('left') + '</button><span class="avatar">' + esc(iniciales(c.nombre)) + '</span>' +
        '<div class="grow" style="min-width:0"><b>' + esc(c.nombre) + '</b><div class="small muted">' + esc(nombreCel(c.celula)) + (c.usuario ? ' · @' + esc(c.usuario) : '') + '</div></div><button class="btn btn-ghost btn-sm" id="ib-ficha">Ver ficha</button></div>' +
        '<div class="chat-list" id="ib-msgs" aria-live="polite"></div>' +
        '<form class="chat-form" id="ib-form"><textarea class="textarea" rows="1" placeholder="Escribe a ' + esc(c.nombre.split(' ')[0]) + '…" aria-label="Mensaje" maxlength="2000"></textarea><button class="btn btn-primary" type="submit" aria-label="Enviar">' + icon('send') + '<span class="hide-sm">Enviar</span></button></form>';
      panel.querySelector('#ib-back').addEventListener('click', () => { box.classList.remove('viendo'); });
      panel.querySelector('#ib-ficha').addEventListener('click', () => detalleAspirante(id));
      pararHilo = montarChatAdmin(panel.querySelector('#ib-msgs'), panel.querySelector('#ib-form'), id);
      panel.querySelector('textarea').focus();
    };
    main.querySelector('#ib-q').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); pintarLista(); });
    A.parar = () => { vivo = false; clearTimeout(t); if (pararHilo) pararHilo(); };
    await cargarLista();
    if (A.tab !== 'assessment' || !vivo) return;
    if (actual && lista.some(c => c.id === actual)) abrirHilo(actual);
    const ciclo = async () => { if (!vivo) return; if (!document.hidden) await cargarLista(); t = setTimeout(ciclo, 6000); };
    t = setTimeout(ciclo, 6000);
    A.parar = () => { vivo = false; clearTimeout(t); if (pararHilo) pararHilo(); };
  }
  function montarChatAdmin(lista, form, id) {
    const vistos = new Set(); let ultimo = null, ultimoDia = null, vivo = true, t = null, abajo1 = true;
    const burbuja = m => '<div class="msg ' + (m.de === 'equipo' ? 'me' : 'them') + '">' + '<span class="msg-autor"' + (m.de === 'equipo' ? ' style="color:inherit;opacity:.75"' : '') + '>' + esc(m.autor || '') + '</span>' +
      '<div class="msg-txt">' + esc(m.texto).replace(/\n/g, '<br>') + '</div><span class="msg-hora">' + new Date(m.fecha).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }) + '</span></div>';
    const agregar = ms => {
      const vacio = lista.querySelector('.chat-vacio');
      const nuevos = ms.filter(m => !vistos.has(m._id));
      if (!nuevos.length) { if (vacio === null && !vistos.size) lista.innerHTML = '<div class="chat-vacio">' + icon('chat') + '<p>No hay mensajes todavía. Escribe el primero.</p></div>'; return; }
      if (vacio) vacio.remove();
      const pegado = abajo1 || lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80;
      let html = '';
      nuevos.forEach(m => { vistos.add(m._id); const dia = String(m.fecha).slice(0, 10); if (dia !== ultimoDia) { html += '<div class="msg-dia"><span>' + fecha(m.fecha) + '</span></div>'; ultimoDia = dia; } html += burbuja(m); if (!ultimo || String(m.fecha) > ultimo) ultimo = m.fecha; });
      lista.insertAdjacentHTML('beforeend', html);
      if (pegado) lista.scrollTop = lista.scrollHeight; abajo1 = false;
    };
    const ciclo = async () => {
      if (!vivo) return;
      if (!document.hidden) { try { agregar((await call('chatHilo', { id, desde: ultimo })).mensajes); } catch (e) { if (e.status === 401) { vivo = false; return manejar(e); } } }
      t = setTimeout(ciclo, document.hidden ? 8000 : 2000);
    };
    ciclo();
    const ta = form.querySelector('textarea'), btn = form.querySelector('button');
    const ajustar = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
    ta.addEventListener('input', ajustar);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const texto = ta.value.trim(); if (!texto) return;
      btn.disabled = true;
      try { const r = await call('chatResponder', { id, texto }); ta.value = ''; ajustar(); abajo1 = true; agregar([r.mensaje]); } catch (x) { manejar(x); }
      btn.disabled = false; ta.focus();
    });
    return () => { vivo = false; clearTimeout(t); };
  }

  /* ============ Boost (configuración) ============ */
  async function tabBoost() {
    let b;
    let acts = {};
    try { const x = await call('boostConfig'); b = x.boost; acts = x.actividades || {}; } catch (e) { return manejar(e); }
    if (A.tab !== 'boost') return;   // el usuario ya cambió de sección
    const m = b.mecanografia;
    const DUR = [[30, '30 s'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']];
    main.innerHTML = encabezado('Boost', 'Actividades que el aspirante puede practicar en cualquier momento para mejorar sus cuellos de botella.') +
      '<div class="card stack"><div class="row-between"><div class="row"><span class="boost-ic">' + icon('keyboard') + '</span><div><h2>Mecanografía</h2><span class="small muted">Copiar textos de atención al cliente contra el reloj.</span></div></div>' +
      '<label class="switch"><input type="checkbox" id="bo-act"' + (m.activa ? ' checked' : '') + '>Activa</label></div>' +
      '<div class="two"><div class="field"><label for="bo-meta">Meta de velocidad</label><div class="row" style="flex-wrap:nowrap"><input class="input num" type="number" id="bo-meta" value="' + m.meta + '" style="max-width:110px"><span class="muted">palabras por minuto</span></div><span class="hint">Referencia común para agentes de chat: 35 a 45 PPM.</span></div>' +
      '<div class="field"><label for="bo-prec">Precisión esperada</label><div class="row" style="flex-wrap:nowrap"><input class="input num" type="number" id="bo-prec" value="' + m.precisionMin + '" style="max-width:110px"><span class="muted">%</span></div></div></div>' +
      '<div class="field"><span class="label">Duraciones disponibles</span><div class="row">' + DUR.map(([d, n]) => '<label class="switch"><input type="checkbox" data-dur="' + d + '"' + (m.duraciones.includes(d) ? ' checked' : '') + '>' + n + '</label>').join('') + '</div></div>' +
      '<div class="field"><label for="bo-txt">Textos de práctica</label><textarea class="textarea" id="bo-txt" style="min-height:260px">' + esc(m.textos.join('\n\n')) + '</textarea>' +
      '<span class="hint">Separa cada texto con una línea en blanco. Se mezclan al azar en cada intento. Usa frases reales de atención (sin datos de clientes).</span></div>' +
      '<div class="row"><button class="btn btn-primary" id="bo-save">Guardar</button><span class="small muted" id="bo-count"></span></div></div>' +
      '<div class="card stack"><div class="stack-sm"><h2>Otras actividades</h2><span class="small muted">Memoria y navegación, escritura, empatía y criterio. El contenido de cada ejercicio está en js/boost-contenido.js. Se guardan con el botón Guardar de arriba.</span></div>' +
      [...new Set(Object.values(acts).map(a => a.categoria))].map(cat => '<div class="stack-sm"><span class="label">' + esc(cat) + '</span><div class="row">' + Object.entries(acts).filter(([, a]) => a.categoria === cat).map(([k, a]) => '<label class="switch"><input type="checkbox" data-extra="' + k + '"' + ((b.extra || {})[k] !== false ? ' checked' : '') + '>' + esc(a.nombre) + '</label>').join('') + '</div></div>').join('') + '</div>' +
      '<div class="notice info">Los resultados de cada aspirante (mejor marca e intentos de cada actividad) aparecen en su ficha, en Postulaciones → Aspirantes.</div>';
    const txt = main.querySelector('#bo-txt'), cnt = main.querySelector('#bo-count');
    const textos = () => txt.value.split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
    const contar = () => { cnt.textContent = textos().length + ' textos'; };
    txt.addEventListener('input', contar); contar();
    main.querySelector('#bo-save').addEventListener('click', async () => {
      try {
        await call('guardarBoost', { mecanografia: { activa: main.querySelector('#bo-act').checked, meta: main.querySelector('#bo-meta').value, precisionMin: main.querySelector('#bo-prec').value,
          duraciones: [...main.querySelectorAll('[data-dur]:checked')].map(x => Number(x.dataset.dur)), textos: textos() },
          extra: Object.fromEntries([...main.querySelectorAll('[data-extra]')].map(x => [x.dataset.extra, x.checked])) });
        toast('Boost guardado');
      } catch (e) { manejar(e); }
    });
  }

  /* ============ Simulador de tickets ============ */
  const V_PILL = { buena: '<span class="pill pill-ok">Buena</span>', regular: '<span class="pill pill-warn">Regular</span>', mala: '<span class="pill pill-bad">Mala</span>', pendiente: '<span class="pill pill-brand">Por revisar</span>' };
  const mmss = s => s == null ? '—' : Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
  async function tabSimulador() {
    let r;
    try { r = await call('simResultados'); } catch (e) { return manejar(e); }
    if (A.tab !== 'simulador') return;
    if (A.celActiva && A.celActiva !== H.COMUN) r.filas = r.filas.filter(f => f.celula === A.celActiva);
    const c = r.config;
    const porRevisar = r.filas.reduce((t, f) => t + f.pendientes, 0);
    main.innerHTML = encabezado('Simulador de tickets', 'Bandeja tipo Zendesk + Panel de órdenes. Revisa cómo atendió cada aspirante y califica las respuestas escritas con «Otro».',
      puede('admin') ? '<button class="btn btn-secondary" id="sm-conf">' + icon('gear') + 'Configurar</button>' : '') +
      '<div class="stats sim-stats"><div class="stat"><span class="small muted">Simulaciones</span><b>' + r.filas.length + '</b></div><div class="stat"><span class="small muted">Respuestas por revisar</span><b>' + porRevisar + '</b></div>' +
      '<div class="stat"><span class="small muted">Tickets · órdenes</span><b>' + c.tickets + ' · ' + c.ordenes + '</b></div><div class="stat"><span class="small muted">Niveles · intentos</span><b>' + c.niveles.length + ' · ' + (Number(c.intentos) > 0 ? c.intentos : 'sin límite') + '</b></div></div>' +
      (c.activo ? '' : '<div class="notice">El simulador está desactivado: los aspirantes no lo ven.</div>') +
      '<p class="small muted">' + (c.ordenNiveles ? 'Niveles en orden: cada nivel se desbloquea al terminar el anterior.' : 'Niveles libres: el aspirante elige el nivel que quiera.') + '</p>' +
      (r.filas.length ? '<div class="table-wrap"><table><thead><tr><th>Aspirante</th><th>Fecha</th><th>Nivel</th><th>Nota</th><th>Clientes</th><th>Tickets</th><th>1.ª respuesta</th><th>Panel</th><th>Escritas</th></tr></thead><tbody>' +
        r.filas.map(f => '<tr class="clickable" data-id="' + esc(f.id) + '" data-s="' + esc(f.sesion) + '" tabindex="0"><td><b>' + esc(f.nombre) + '</b><div class="small muted">' + esc(nombreCel(f.celula)) + '</div></td><td class="small">' + fechaHora(f.inicio) + '</td>' +
          '<td>' + esc(f.nivel) + (f.intento ? '<div class="small muted">Intento #' + f.intento + (f.aprobadoEn ? ' · lo logró en el #' + f.aprobadoEn : '') + '</div>' : '') + (f.estado === 'terminada' ? '' : ' <span class="pill pill-brand">En curso</span>') + '</td><td class="num"><b>' + f.nota + '%</b>' + (f.pendientes ? '<div class="small muted">provisional</div>' : '') + '</td>' +
          '<td class="small">' + (f.csat ? '<span class="pill pill-ok">' + f.csat.bien + ' bien</span> <span class="pill pill-bad">' + f.csat.mal + ' mal</span>' : '—') + '</td>' +
          '<td class="num">' + f.resueltos + '/' + f.total + '</td><td class="num">' + mmss(f.primeraPromedio) + '</td>' +
          '<td class="small">' + (!f.panel ? '<span class="muted">—</span>' : (f.malas ? '<span class="pill pill-bad">' + f.malas + ' malas</span> ' : '') + (f.sinGestion ? '<span class="pill pill-warn">' + f.sinGestion + ' sin gestión</span>' : (f.malas ? '' : '<span class="pill pill-ok">Bien</span>'))) + '</td>' +
          '<td>' + (f.pendientes ? '<span class="pill pill-brand">' + f.pendientes + ' por revisar</span> ' : '') + (f.ortografia ? '<span class="pill pill-warn">' + f.ortografia + ' con ortografía</span>' : '') + (!f.pendientes && !f.ortografia ? '<span class="small muted">—</span>' : '') + '</td></tr>').join('') + '</tbody></table></div>'
        : '<div class="card empty">' + icon('chat') + '<p>Todavía nadie ha hecho la simulación. Los aspirantes la encuentran en su sección Assessment.</p></div>') +
      '<div class="notice info">Cómo se califica: cada respuesta sugerida vale 2 (buena), 1 (regular) o 0 (mala); el motivo de contacto correcto suma 2 por ticket, la nota interna antes de transferir (cuando se pide) suma 2 y el estatus correcto (Abierto, En gestión, Cliente o conductor no responde, Incidencia técnica reportada o Resuelto) otros 2; en el panel, cada acción esperada vale 2. Las respuestas escritas no cuentan hasta que las revises (se marcan las fallas de ortografía). «Clientes» es la calificación que daría cada cliente según cómo quedó.</div>';
    main.querySelectorAll('tr[data-id]').forEach(tr => {
      const ver = () => detalleSim(tr.dataset.id, tr.dataset.s);
      tr.addEventListener('click', ver); tr.addEventListener('keydown', e => { if (e.key === 'Enter') ver(); });
    });
    const cf = main.querySelector('#sm-conf'); if (cf) cf.addEventListener('click', configSim);
  }

  async function detalleSim(id, sesion) {
    let d;
    try { d = await call('simDetalle', { id, sesion }); } catch (e) { return manejar(e); }
    const s = d.sesion, rs = s.resumen;
    const w = document.createElement('div'); w.className = 'modal-wrap';
    const turno = (t, r) => '<div class="sim-turno"><div class="row-between"><span class="small muted">Turno ' + (r.paso + 1) + ' · ' + mmss(r.seg) + ' desde que llegó</span>' + (V_PILL[r.v] || '') + '</div>' +
      '<p class="sim-resp' + (r.otro ? ' otro' : '') + '">' + (r.otro ? '<b>Escribió:</b> ' : '') + esc(r.t) + '</p>' +
      (r.otro ? (r.ortografia.length ? '<ul class="sim-orto">' + r.ortografia.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<span class="small muted">Sin fallas de ortografía detectadas.</span>') : '') +
      (r.otro ? '<div class="row sim-cal"><span class="small muted">Califica:</span>' + ['buena', 'regular', 'mala'].map(v => '<button class="btn btn-sm ' + (r.v === v ? 'btn-primary' : 'btn-secondary') + '" data-cal="' + v + '" data-t="' + esc(t.id) + '" data-k="' + r.k + '">' + v[0].toUpperCase() + v.slice(1) + '</button>').join('') + '</div>' : '') +
      '<details><summary class="small">Ver las opciones de este turno</summary><ul class="sim-ops">' + r.opciones.map(o => '<li>' + (V_PILL[o.v] || '') + ' ' + esc(o.t) + '</li>').join('') + '</ul></details></div>';
    w.innerHTML = '<div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="sm-t"><div class="row-between"><div><h2 id="sm-t">' + esc(d.aspirante.nombre) + '</h2><span class="small muted">Nivel ' + esc(s.nivel) + ' · ' + esc(nombreCel(d.aspirante.celula)) + ' · ' + fechaHora(s.inicio) + (s.estado === 'terminada' ? '' : ' · en curso') + '</span></div><button class="icon-btn" data-x aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<div class="cert-grid small"><div><span class="muted">Nota' + (rs.pendientes ? ' (provisional)' : '') + '</span><b class="num">' + rs.nota + '%</b></div><div><span class="muted">Tickets</span><b class="num">' + rs.tickets.pts + '/' + rs.tickets.max + ' pts · ' + rs.tickets.resueltos + '/' + rs.tickets.total + ' resueltos</b></div>' +
      (rs.verificacion && rs.verificacion.total ? '<div><span class="muted">Revisó antes de responder</span><b class="num">' + rs.verificacion.hechas + '/' + rs.verificacion.total + ' casos</b></div>' : '') + '<div><span class="muted">Clientes</span><b class="num">' + (rs.csat ? rs.csat.bien + ' bien · ' + rs.csat.mal + ' mal' : '—') + '</b></div>' + (s.panel ? '<div><span class="muted">Panel de órdenes</span><b class="num">' + rs.ordenes.pts + '/' + rs.ordenes.max + ' pts</b></div>' : '') + '<div><span class="muted">1.ª respuesta promedio</span><b class="num">' + mmss(rs.primeraPromedio) + '</b></div></div>' +
      '<h3>Tickets</h3>' + d.tickets.map(t => '<details class="sim-ticket"' + (t.respuestas.some(r => r.v === 'pendiente') ? ' open' : '') + '><summary><span><b>#' + t.numero + ' · ' + esc(t.asunto) + '</b><span class="small muted"> — ' + esc(t.cliente) + '</span></span>' +
        '<span class="row" style="gap:6px">' + (t.fueraDeAlcance ? '<span class="pill">No es de su célula</span>' : '') + (t.calificacion === 'Bien' ? '<span class="pill pill-ok">Cliente: Bien</span>' : t.calificacion === 'Mal' ? '<span class="pill pill-bad">Cliente: Mal</span>' : '<span class="pill">Sin atender</span>') +
        (t.motivo ? (t.motivoOk ? '<span class="pill pill-ok">Motivo correcto</span>' : '<span class="pill pill-bad">Motivo errado</span>') : '') + '</span></summary>' +
        '<div class="stack-sm" style="padding:10px 0"><p class="small">Motivo elegido: <b>' + esc(t.motivo || '—') + '</b> · correcto: <b>' + esc(t.motivoCorrecto) + '</b> · estatus: <b>' + esc(t.estadoTicket) + '</b>' + (s.conEstados ? ' (correcto: ' + esc(t.estadosCorrectos.join(' o ')) + ')' : '') + ' · 1.ª respuesta: <b>' + mmss(t.primera) + '</b> · humor final del cliente: <b>' + esc(t.humor) + '</b></p>' +
        (t.consulta ? '<p class="small">' + (t.consulta.verifico ? '✅ Revisó' : t.consulta.verifico === false ? '❌ No revisó' : '— No llegó a revisar') + ' ' + (t.consulta.herramienta === 'Admin' ? 'el viaje' : 'la orden') + ' <b>' + esc(t.consulta.id) + '</b> en el ' + esc(t.consulta.herramienta) + ' antes de responder.</p>' : '') +
        (t.respuestas.length ? t.respuestas.map(r => turno(t, r)).join('') : '<p class="small muted">No respondió este ticket.</p>') +
        '<details><summary class="small">Ver la conversación completa</summary><div class="sim-chat">' + t.chat.map(m => '<div class="' + (m.de === 'cliente' ? 'c' : 'a') + '"><b>' + (m.de === 'nota' ? 'Nota interna' : m.de === 'sistema' ? 'Sistema' : m.de === 'cliente' ? (/^\[Ridebot\]/.test(m.t) ? 'Ridebot' : esc(t.cliente.split(' ')[0])) : 'Aspirante') + ':</b> ' + esc(String(m.t).replace(/^\[Ridebot\]\s*/, '')) + '</div>').join('') + '</div></details></div></details>').join('') +
      (d.viajesAcciones && d.viajesAcciones.length ? '<h3>Acciones en el Admin</h3><ul class="small">' + d.viajesAcciones.map(x => '<li>' + (x.v ? V_PILL[x.v] : '') + ' ' + (x.texto ? esc(x.texto) : 'Canceló el viaje <b>' + esc(x.viaje) + '</b>') + ' · ' + esc(x.nota || '') + '</li>').join('') + '</ul>' : '') +
      (!s.panel ? '' : '<h3>Panel de órdenes</h3>' + (d.ordenes.length ? '<div class="table-wrap"><table><thead><tr><th>Orden</th><th>Lo que hizo</th><th>Lo esperado</th></tr></thead><tbody>' + d.ordenes.map(o => '<tr><td><b class="num">' + esc(o.id) + '</b><div class="small muted">' + esc(o.comercio) + '</div></td>' +
        '<td class="small">' + (o.acciones.length ? o.acciones.map(a => '<div>' + (a.v ? V_PILL[a.v] : '<span class="pill">Sin puntaje</span>') + ' ' + esc(a.accion) + ' <span class="muted">· min ' + Math.round(a.min) + '</span><div class="muted">' + esc(a.nota || '') + '</div></div>').join('') : '<span class="muted">Nada</span>') + '</td>' +
        '<td class="small">' + (o.esperadas.length ? o.esperadas.map(x => '<div>' + (x.hecha ? '✅' : '❌') + ' ' + esc(x.accion) + '<div class="muted">' + esc(x.nota) + '</div></div>').join('') : '<span class="muted">Ninguna (orden de ticket o en tiempo)</span>') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="small muted">Sin órdenes con reglas.</p>') +
      '<p class="small muted">El minuto es del reloj acelerado del panel (×' + s.velocidad + ').</p>') +
      '<div class="modal-actions" style="justify-content:space-between">' + (puede('admin', 'reclutador') ? '<button class="btn btn-secondary btn-sm" id="sm-otro">' + icon('refresh') + 'Darle otro intento</button>' : '<span></span>') + '<button class="btn btn-secondary" data-x>Cerrar</button></div></div>';
    const cerrar = () => { w.remove(); document.removeEventListener('keydown', k); };
    const k = e => { if (e.key === 'Escape' && !document.querySelector('.modal-wrap + .modal-wrap')) cerrar(); };
    document.addEventListener('keydown', k);
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) cerrar(); });
    document.body.appendChild(w);
    w.querySelectorAll('[data-cal]').forEach(b => b.addEventListener('click', async () => {
      try {
        await call('simCalificar', { id, sesion, ticket: b.dataset.t, k: Number(b.dataset.k), v: b.dataset.cal });
        toast('Respuesta calificada'); cerrar(); if (A.tab === 'simulador') await tabSimulador(); detalleSim(id, sesion);
      } catch (e) { manejar(e); }
    }));
    const otro = w.querySelector('#sm-otro');
    if (otro) otro.addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Darle otro intento a ' + d.aspirante.nombre + '?', texto: 'Podrá hacer la simulación una vez más. Sus intentos anteriores se conservan.', ok: 'Dar otro intento' })) return;
      try { await call('simReiniciar', { id, nivel: d.sesion.nivelId }); toast('Listo: ya puede intentar este nivel de nuevo'); cerrar(); tabSimulador(); } catch (e) { manejar(e); }
    });
  }

  async function configSim() {
    let r;
    try { r = await call('simConfig'); } catch (e) { return manejar(e); }
    const c = r.simulador;
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<form class="modal" role="dialog" aria-modal="true" novalidate><div class="row-between"><h2>Configurar simulador</h2><button type="button" class="icon-btn" data-x aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<div class="form-error" role="alert" hidden></div>' +
      '<label class="switch"><input type="checkbox" id="sc-act"' + (c.activo ? ' checked' : '') + '>Visible para los aspirantes</label>' +
      '<div class="field"><label class="switch"><input type="checkbox" id="sc-orden"' + (c.ordenNiveles ? ' checked' : '') + '>Niveles en orden</label><span class="hint">Encendido: cada nivel se desbloquea al terminar el anterior. Apagado: el aspirante elige el nivel que quiera desde el principio.</span></div>' +
      '<div class="field"><label for="sc-int">Intentos por nivel</label><input class="input num" type="number" min="0" id="sc-int" value="' + c.intentos + '"><span class="hint"><b>0 = sin límite</b>: el aspirante puede reiniciar la prueba las veces que quiera y ve en qué intento lo logró. Con un número, ese es el máximo; para darle uno extra a una persona, usa «Darle otro intento».</span></div>' +
      '<div class="field"><label for="sc-apr">Nota para «lo hizo bien» (%)</label><input class="input num" type="number" min="1" max="100" id="sc-apr" value="' + (c.aprobacion || 80) + '"><span class="hint">Si el intento llega a esta nota, el aspirante ve «Lo lograste en el intento #…». No ve la nota.</span></div>' +
      '<div class="field"><span class="label">Niveles</span><ul class="small muted" style="margin:0;padding-left:18px">' + c.niveles.map(n => '<li><b>' + esc(n.nombre) + '</b>: ' + n.casos.length + ' tickets, ' + n.minutos + ' min' + (n.maxAbiertos ? ', máx. ' + n.maxAbiertos + ' a la vez' : ', llegan por tiempo') + (n.panel ? ', con panel' : '') + (n.estados ? ', con estatus' : '') + '</li>').join('') + '</ul><span class="hint">Se editan en el archivo de casos (niveles).</span></div>' +
      '<div class="field"><label for="sc-vel">Velocidad del reloj del panel</label><input class="input num" type="number" id="sc-vel" value="' + c.velocidad + '"><span class="hint">Minutos del panel por cada minuto real. Con 10, los «10 minutos sin iniciar» pasan en 1 minuto real.</span></div>' +
      '<div class="field"><span class="label">Casos y órdenes</span><p class="small muted">' + c.casos.length + ' tickets · ' + c.ordenes.length + ' órdenes · ' + c.niveles.length + ' niveles · ' + c.motivos.length + ' motivos de contacto. Para editarlos, exporta el archivo, cámbialo y vuelve a importarlo.</p>' +
      '<div class="row"><button type="button" class="btn btn-secondary btn-sm" id="sc-exp">' + icon('download') + 'Exportar casos (.json)</button><label class="btn btn-secondary btn-sm">' + icon('plus') + 'Importar archivo<input type="file" id="sc-file" accept=".json,application/json" hidden></label></div><span class="hint" id="sc-nom"></span></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-secondary" data-x>Cancelar</button><button class="btn btn-primary" type="submit">Guardar</button></div></form>';
    const cerrar = () => w.remove();
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) cerrar(); });
    document.body.appendChild(w);
    let archivo = null;
    w.querySelector('#sc-exp').addEventListener('click', () => {
      const out = { formato: c.formato, niveles: c.niveles, motivos: c.motivos, casos: c.casos, ordenes: c.ordenes, ayuda: { acciones: r.acciones, estadosTicket: r.estadosTicket, estatusComercio: r.estComercio, estatusEntrega: r.estEntrega } };
      const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
      const el = document.createElement('a'); el.href = URL.createObjectURL(blob); el.download = 'simulador-ridery-academy-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(el); el.click(); el.remove();
    });
    w.querySelector('#sc-file').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { archivo = JSON.parse(await f.text()); w.querySelector('#sc-nom').textContent = f.name + ': ' + (archivo.casos || []).length + ' tickets y ' + (archivo.ordenes || []).length + ' órdenes. Se aplica al guardar.'; }
      catch (x) { archivo = null; toast('El archivo no es un .json válido.', 'bad'); }
    });
    w.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      const er = w.querySelector('.form-error');
      try {
        const x = await call('simGuardarConfig', { activo: w.querySelector('#sc-act').checked, ordenNiveles: w.querySelector('#sc-orden').checked, intentos: w.querySelector('#sc-int').value, aprobacion: w.querySelector('#sc-apr').value, velocidad: w.querySelector('#sc-vel').value, archivo });
        toast('Simulador guardado: ' + x.tickets + ' tickets, ' + x.ordenes + ' órdenes y ' + x.niveles + ' niveles'); cerrar(); tabSimulador();
      } catch (x) { er.hidden = false; er.textContent = x.message; }
    });
  }

  /* ============ Usuarios del panel ============ */
  async function tabUsuarios() {
    let us;
    try { us = (await call('usuarios')).usuarios; } catch (e) { return manejar(e); }
    if (A.tab !== 'usuarios') return;   // el usuario ya cambió de sección
    const pill = p => '<span class="pill ' + (p === 'admin' ? 'pill-brand' : p === 'reclutador' ? 'pill-ok' : '') + '">' + esc(ROL_NOMBRE[p] || p) + '</span>';
    main.innerHTML = encabezado('Usuarios', 'Cuentas para entrar a este panel. Cada persona entra con su usuario y su clave.', '<button class="btn btn-primary" id="nu">' + icon('plus') + 'Nuevo usuario</button>') +
      '<div class="cert-grid">' + Object.keys(ROL_NOMBRE).map(k => '<div class="card card-tight stack-sm">' + pill(k) + '<span class="small muted">' + ROL_TEXTO[k] + '</span></div>').join('') + '</div>' +
      '<div class="notice info">La cuenta principal (usuario y clave de Vercel) siempre funciona como Admin, aunque no aparezca en esta lista. Úsala si alguien pierde el acceso.</div>' +
      (us.length ? '<div class="table-wrap"><table><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th><th>Último acceso</th><th></th></tr></thead><tbody>' +
        us.map(u => '<tr><td class="num"><b>@' + esc(u.usuario) + '</b></td><td>' + esc(u.nombre) + '</td><td>' + pill(u.perfil) + '</td><td>' + (u.activo ? '<span class="pill pill-ok">Activo</span>' : '<span class="pill">Desactivado</span>') + '</td>' +
          '<td class="small muted">' + (u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : 'Nunca') + '</td><td><button class="btn btn-secondary btn-sm" data-ed="' + esc(u.usuario) + '">' + icon('edit') + 'Editar</button></td></tr>').join('') + '</tbody></table></div>'
        : '<div class="card empty">' + icon('users') + '<p>Todavía no hay usuarios. Crea uno para cada persona que vaya a usar el panel.</p></div>');
    main.querySelector('#nu').addEventListener('click', () => modalUsuario(null));
    main.querySelectorAll('[data-ed]').forEach(b => b.addEventListener('click', () => modalUsuario(us.find(u => u.usuario === b.dataset.ed))));
    pintarActividad();
  }

  /* ---------- Actividad reciente (bitácora de seguridad) ---------- */
  const ACCION_NOMBRE = {
    aprobar: 'Aprobó postulación', cambiarEstado: 'Cambió estado', crearAspirante: 'Agregó aspirante', guardarAcceso: 'Cambió acceso de aspirante',
    reiniciarIntentos: 'Reinició intentos', eliminarAspirante: 'Eliminó aspirante', guardarPregunta: 'Editó pregunta del test', ordenarPreguntas: 'Reordenó el test',
    eliminarPregunta: 'Eliminó pregunta del test', guardarModulo: 'Editó módulo', ordenarModulos: 'Reordenó módulos', eliminarModulo: 'Eliminó módulo',
    guardarCohorte: 'Editó cohorte', guardarConfig: 'Cambió ajustes', guardarUsuario: 'Creó o editó usuario', eliminarUsuario: 'Eliminó usuario',
    guardarBoost: 'Cambió Boost', chatEliminar: 'Eliminó chat', cambiarMiClave: 'Cambió su clave'
  };
  function textoEvento(e) {
    if (e.tipo === 'login') return '<span class="pill pill-ok">Entró al panel</span>';
    if (e.tipo === 'login-fallido') return '<span class="pill">Clave errada</span>';
    if (e.tipo === 'bloqueo') return '<span class="pill pill-bad">Bloqueado 15 min</span>';
    return esc(ACCION_NOMBRE[e.accion] || e.accion);
  }
  async function pintarActividad() {
    const zona = document.createElement('div'); zona.className = 'card stack'; zona.id = 'actividad';
    zona.innerHTML = '<div class="row-between"><h2>Actividad reciente</h2><span class="small muted">Quién entró y qué cambió en el panel. Se guarda 180 días.</span></div><div class="loading"><div class="spinner"></div></div>';
    main.appendChild(zona);
    let ev;
    try { ev = (await call('auditoria')).eventos; } catch (e) { zona.querySelector('.loading').outerHTML = '<p class="small muted">' + esc(e.message) + '</p>'; return; }
    if (A.tab !== 'usuarios') return;
    zona.querySelector('.loading').outerHTML = ev.length
      ? '<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Quién</th><th>Qué</th><th>Sobre</th><th>IP</th></tr></thead><tbody>' +
        ev.map(e => '<tr><td class="small muted">' + fechaHora(e.fecha) + '</td><td class="num">' + (e.usuario ? '@' + esc(e.usuario) : '—') + '</td><td>' + textoEvento(e) + '</td>' +
          '<td class="small">' + esc(e.objetivo || e.detalle) + '</td><td class="small muted num">' + esc(e.ip) + '</td></tr>').join('') + '</tbody></table></div>'
      : '<p class="small muted">Todavía no hay actividad registrada.</p>';
  }
  function claveAleatoria() {
    const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const a = new Uint32Array(12); crypto.getRandomValues(a);
    return [...a].map(n => c[n % c.length]).join('');
  }
  function modalUsuario(u) {
    const nuevo = !u; u = u || { usuario: '', nombre: '', perfil: 'reclutador', activo: true };
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<form class="modal" role="dialog" aria-modal="true" novalidate><div class="row-between"><h2>' + (nuevo ? 'Nuevo usuario' : 'Editar @' + esc(u.usuario)) + '</h2><button type="button" class="icon-btn" data-x aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<div class="form-error" role="alert" hidden></div>' +
      '<div class="two"><div class="field"><label for="u-u">Usuario</label><input class="input" id="u-u" value="' + esc(u.usuario) + '"' + (nuevo ? '' : ' disabled') + ' placeholder="ej. maria.lopez" autocomplete="off"></div>' +
      '<div class="field"><label for="u-n">Nombre</label><input class="input" id="u-n" value="' + esc(u.nombre) + '" placeholder="María López"></div></div>' +
      '<div class="field"><label for="u-r">Rol</label><select class="select" id="u-r">' + Object.keys(ROL_NOMBRE).map(k => '<option value="' + k + '"' + (u.perfil === k ? ' selected' : '') + '>' + ROL_NOMBRE[k] + ' — ' + ROL_TEXTO[k] + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="u-c">' + (nuevo ? 'Clave' : 'Nueva clave (déjalo vacío para no cambiarla)') + '</label><div class="row" style="flex-wrap:nowrap"><input class="input" id="u-c" autocomplete="new-password" placeholder="Mínimo 8 caracteres"><button type="button" class="btn btn-secondary" id="u-gen">Generar</button></div>' +
      '<span class="hint">Cópiala y envíasela a la persona. Después no se puede ver de nuevo.</span></div>' +
      (nuevo ? '' : '<label class="switch"><input type="checkbox" id="u-a"' + (u.activo ? ' checked' : '') + '>Cuenta activa (si la desactivas, se cierra su sesión)</label>') +
      '<div class="modal-actions" style="justify-content:space-between">' + (nuevo ? '<span></span>' : '<button type="button" class="btn btn-danger btn-sm" id="u-del">' + icon('trash') + 'Eliminar</button>') +
      '<div class="row"><button type="button" class="btn btn-secondary" data-x>Cancelar</button><button class="btn btn-primary" type="submit">' + (nuevo ? 'Crear usuario' : 'Guardar') + '</button></div></div></form>';
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) w.remove(); });
    document.body.appendChild(w);
    const f = w.querySelector('form'), $ = s2 => f.querySelector(s2);
    $('#u-gen').addEventListener('click', () => { $('#u-c').value = claveAleatoria(); $('#u-c').select(); });
    (nuevo ? $('#u-u') : $('#u-n')).focus();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const clave = $('#u-c').value;
      try {
        await call('guardarUsuario', { usuario: { nuevo, usuario: nuevo ? $('#u-u').value : u.usuario, nombre: $('#u-n').value, perfil: $('#u-r').value, clave, activo: nuevo ? true : $('#u-a').checked } });
        w.remove();
        if (clave) {
          const usr = (nuevo ? $('#u-u').value : u.usuario).trim().toLowerCase();
          const msg = 'Tu acceso al panel de Ridery Academy: ' + location.origin + location.pathname + ' · usuario: ' + usr + ' · clave: ' + clave;
          const ok = await confirmar({ titulo: nuevo ? 'Usuario creado' : 'Clave actualizada', texto: 'Usuario <b>' + esc(usr) + '</b> · clave <b class="num">' + esc(clave) + '</b><br>Envíasela a la persona. Después no se puede volver a ver.', ok: 'Copiar mensaje', cancelar: 'Cerrar' });
          if (ok) navigator.clipboard.writeText(msg).then(() => toast('Mensaje copiado'), () => toast('No se pudo copiar. Anótala a mano.', 'bad'));
        } else toast('Cambios guardados');
        tabUsuarios();
      } catch (x) { const er = $('.form-error'); er.hidden = false; er.textContent = x.message; }
    });
    const del = $('#u-del');
    if (del) del.addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Eliminar a @' + u.usuario + '?', texto: 'Ya no podrá entrar al panel.', ok: 'Eliminar', peligro: true })) return;
      try { await call('eliminarUsuario', { id: u.usuario }); w.remove(); toast('Usuario eliminado'); tabUsuarios(); } catch (x) { manejar(x); }
    });
  }

  /* ============ Ajustes ============ */
  function tabAjustes(parte) {
    const soloCel = parte === 'celulas';
    const r = Object.assign({}, A.reglas);
    const cels = JSON.parse(JSON.stringify(A.celulas));
    const campo = (k, label, hint, suf) => '<div class="field"><label for="r-' + k + '">' + label + '</label><div class="row" style="flex-wrap:nowrap"><input class="input num" type="number" id="r-' + k + '" data-r="' + k + '" value="' + r[k] + '" style="max-width:110px">' + (suf ? '<span class="muted">' + suf + '</span>' : '') + '</div><span class="hint">' + hint + '</span></div>';
    const pintar = () => {
      main.innerHTML = encabezado(soloCel ? 'Células' : 'Reglas', soloCel ? 'Las células a las que se asigna cada aspirante y cómo las ve.' : 'Cómo se asigna la célula y qué se necesita para aprobar.') +
        '<div class="card stack"' + (soloCel ? ' hidden' : '') + '><h2>Asignación por test</h2><div class="two">' +
        campo('minPuntos', 'Puntaje mínimo', 'La célula ganadora necesita al menos estos puntos. Si no, el aspirante queda en revisión.', 'puntos') +
        campo('margenEmpate', 'Diferencia mínima con la segunda', 'Si la 1.ª y la 2.ª célula quedan más cerca que esto, se considera empate y va a revisión.', 'puntos') + '</div>' +
        '<h2>Formación y exámenes</h2><div class="two">' +
        campo('notaMinima', 'Nota mínima para aprobar', 'Porcentaje de respuestas correctas.', '%') +
        campo('intentosMax', 'Intentos por examen', 'Al agotarlos, puedes reiniciarlos desde el detalle del aspirante.', 'intentos') +
        campo('porcentajeVideo', 'Porcentaje de video obligatorio', 'Adelantar el video no cuenta: solo suma lo que se reproduce.', '%') + '</div>' +
        '<div class="row"><button class="btn btn-primary" id="save-r">Guardar reglas</button></div></div>' +
        '<div class="card stack"' + (soloCel ? '' : ' hidden') + '><div class="row-between"><h2>Células</h2><span class="small muted">El código no se puede cambiar: es el que usan los puntos del test.</span></div>' +
        '<div class="table-wrap"><table><thead><tr><th>Código</th><th>Nombre visible</th><th>Descripción para el aspirante</th></tr></thead><tbody>' +
        cels.map((c, i) => '<tr><td class="num small"><b>' + esc(c.id) + '</b></td><td><input class="input" data-c="' + i + '" data-k="nombre" value="' + esc(c.nombre) + '"></td><td><input class="input" data-c="' + i + '" data-k="descripcion" value="' + esc(c.descripcion) + '"></td></tr>').join('') +
        '</tbody></table></div><form class="row" id="f-cel" style="align-items:flex-end"><div class="field"><label for="nc-id">Nueva célula · código</label><input class="input" id="nc-id" placeholder="Ej. B2B" style="text-transform:uppercase"></div>' +
        '<div class="field grow"><label for="nc-n">Nombre</label><input class="input" id="nc-n"></div><button class="btn btn-secondary" type="submit">' + icon('plus') + 'Agregar</button></form>' +
        '<div class="row"><button class="btn btn-primary" id="save-c">Guardar células</button></div></div>';
      main.querySelectorAll('[data-r]').forEach(i => i.addEventListener('input', () => { r[i.dataset.r] = i.value; }));
      main.querySelectorAll('[data-c]').forEach(i => i.addEventListener('input', () => { cels[Number(i.dataset.c)][i.dataset.k] = i.value; }));
      main.querySelector('#save-r').addEventListener('click', async () => {
        try { const x = await call('guardarConfig', { reglas: r }); A.reglas = x.reglas; toast('Reglas guardadas'); } catch (e) { manejar(e); }
      });
      main.querySelector('#save-c').addEventListener('click', async () => {
        try { const x = await call('guardarConfig', { celulas: cels }); A.celulas = x.celulas; toast('Células guardadas'); } catch (e) { manejar(e); }
      });
      main.querySelector('#f-cel').addEventListener('submit', e => {
        e.preventDefault();
        const id = main.querySelector('#nc-id').value.trim().toUpperCase();
        if (!id) return toast('Escribe el código de la célula.', 'bad');
        if (cels.some(c => c.id === id) || id === H.COMUN) return toast('Ya existe una célula con ese código.', 'bad');
        cels.push({ id, nombre: main.querySelector('#nc-n').value.trim() || id, descripcion: '' }); pintar();
        toast('Agregada. Presiona «Guardar células» para confirmar.');
      });
    };
    pintar();
  }

  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  Elx.barraDemo('index.html' + (window.ElxDemo && !window.ELX_DEMO ? '?demo=1' : ''), 'Ver como aspirante');

  // Entrada desde AdminCX: llega un pase de 60 s en el #. Se cambia por una
  // sesión del panel, se borra de la barra de direcciones y se entra directo.
  const pase = (location.hash.match(/[#&]puente=([^&]+)/) || [])[1];
  if (pase) {
    history.replaceState(null, '', location.pathname + location.search);
    app.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    API.llamar('admin', 'auth', 'puente', { token: decodeURIComponent(pase) }).then(r => {
      API.guardarToken('admin', r.token); Elx.Store.set('elx_admin_user', r.usuario);
      avisarAdminCX('listo');
      iniciar();
    }).catch(e => {
      if (EMBEBIDO) { avisarAdminCX('error'); app.innerHTML = '<main class="center-wrap"><div class="card stack" style="max-width:420px"><h2>No se pudo entrar</h2><p class="muted">' + esc(e.message) + '</p></div></main>'; }
      else verLogin(e.message);
    });
  } else iniciar();
})();
