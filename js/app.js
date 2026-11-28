/* ============================================================
   Ridery Academy · aplicación del aspirante
   Inicio: Postúlate (datos + evaluación por secciones → gracias) o
   Inicia sesión (aspirante aprobado o equipo del panel) → ruta (tronco común + célula)
   → lecciones (video, texto, imágenes) → examen → certificado
   ============================================================ */
(function () {
  'use strict';
  const { API, esc, prosa, icon, youtubeId, tipoImagen, toast, confirmar, lightbox, fecha, iniciales } = window.Elx;
  const H = window.ElxHandlers;
  const app = document.getElementById('app');
  // «Ver como aspirante» desde el panel: index.html?vista=CÉLULA dentro de un iframe del panel.
  // Usa la sesión del panel y nada se guarda en la base (el avance de prueba vive en esta pestaña).
  const QS = new URLSearchParams(location.search);
  const VISTA = QS.get('vista'), LIBRE = QS.get('libre') !== '0', IR = QS.get('ir');
  const SOMBRA = 'elx_vista_sombra_' + VISTA;
  const call = VISTA
    ? async (accion, data) => {
      let sombra = {}; try { sombra = JSON.parse(sessionStorage.getItem(SOMBRA) || '{}'); } catch (e) {}
      const r = await API.llamar('admin', 'admin', 'vistaPrevia', { que: accion, data, celula: VISTA, sombra, libre: LIBRE });
      try { sessionStorage.setItem(SOMBRA, JSON.stringify(r.sombra || {})); } catch (e) {}
      return r.r;
    }
    : (accion, data) => API.llamar('asp', 'aspirante', accion, data);
  if (VISTA) document.documentElement.classList.add('modo-vista');
  const S = { asp: null, reglas: null, celulas: [], ruta: null, vista: null, abiertos: {}, post: null, examen: null, seccion: 'formacion', noLeidos: 0, boostActivo: true };
  let limpiezas = [];
  const limpiar = () => { limpiezas.forEach(f => { try { f(); } catch (e) {} }); limpiezas = []; };

  /* ---------- Arranque ---------- */
  async function iniciar() {
    if (VISTA) {
      cargando();
      try {
        await refrescar();
        const [tipo, id] = String(IR || '').split(':');
        if (tipo === 'leccion' && S.ruta.modulos.some(m => m.lecciones.some(l => l.id === id))) verCurso({ tipo: 'leccion', id });
        else if (tipo === 'modulo') { const m = S.ruta.modulos.find(x => x._id === id); const l = m && m.lecciones[0]; verCurso(l ? { tipo: 'leccion', id: l.id } : m ? { tipo: 'examen', modId: m._id } : { tipo: 'inicio' }); }
        else verCurso({ tipo: 'inicio' });
      } catch (e) { app.innerHTML = '<div class="empty" style="padding:60px 20px">' + icon('alert') + '<p>' + esc(e.message || 'No se pudo abrir la vista previa.') + '</p></div>'; }
      return;
    }
    if (!API.token('asp')) return verInicio();
    cargando();
    try { await refrescar(); verCurso({ tipo: 'inicio' }); } catch (e) { manejar(e); }
  }
  async function refrescar() {
    const r = await call('estado');
    S.asp = r.aspirante; S.reglas = r.reglas; S.celulas = r.celulas; S.ruta = r.ruta;
    S.noLeidos = r.noLeidos || 0; S.boostActivo = r.boostActivo !== false;
  }
  function manejar(e) {
    if (e.status === 401) { API.salir('asp'); S.asp = null; S.ruta = null; return verIngreso('Tu sesión expiró. Vuelve a entrar con tu usuario y contraseña.'); }
    toast(e.message || 'Algo falló. Intenta de nuevo.', 'bad');
  }
  function cargando() { limpiar(); app.innerHTML = topbar({}) + '<div class="loading"><div class="spinner" aria-label="Cargando"></div></div>'; enlazarTop(); }
  const celulaDe = id => S.celulas.find(c => c.id === id);

  /* ---------- Barra superior ---------- */
  function topbar({ curso }) {
    const p = S.ruta ? S.ruta.progreso : 0;
    return '<header class="topbar">' +
      (curso ? '<button class="icon-btn drawer-toggle" data-act="drawer" aria-label="Abrir contenido del curso">' + icon('menu') + '</button>' : '') +
      '<a class="brand" href="#" data-act="inicio"><img class="brand-mark" src="img/logo-192.png" alt="Ridery" width="32" height="32"><span>Ridery Academy <small>· Formación CX</small></span></a>' +
      (S.asp ? navAsp() : '') +
      '<div class="grow"></div>' +
      (curso ? '<div class="top-progress" title="Progreso del curso"><div class="bar"><span style="width:' + p + '%"></span></div><span class="small num"><b>' + p + '%</b><span class="hide-sm"> completado</span></span></div>' : '') +
      (S.asp ? '<div style="position:relative"><button class="user-chip" data-act="menu" aria-haspopup="true" aria-expanded="false"><span class="avatar avatar-top">' + icon('user') + '</span><span class="hide-sm small">' + esc(S.asp.nombre.split(' ')[0]) + '</span>' + icon('chev') + '</button>' +
        '<div class="menu" id="user-menu" hidden><div style="padding:8px 10px"><b>' + esc(S.asp.nombre) + '</b><div class="small muted">@' + esc(S.asp.usuario) + ' · C.I. ' + esc(S.asp.cedula) + '</div></div><hr class="divider">' +
        '<button data-act="salir">' + icon('out') + 'Salir</button></div></div>' : '') +
      '</header>';
  }
  /* Navegación del aspirante: Mi formación · Boost · Assessment (en el celular va abajo, como una app) */
  function navAsp() {
    const items = [['formacion', 'Mi formación', 'book'], ['boost', 'Boost', 'bolt'], ['assessment', 'Assessment', 'chat']];
    return '<nav class="asp-nav" aria-label="Secciones">' + items.map(([k, n, ic]) =>
      '<button type="button" data-sec="' + k + '" class="' + (S.seccion === k ? 'active' : '') + '"' + (S.seccion === k ? ' aria-current="page"' : '') + '>' + icon(ic) + '<span>' + n + '</span>' +
      (k === 'assessment' ? '<span class="badge" data-badge' + (S.noLeidos ? '' : ' hidden') + '>' + S.noLeidos + '</span>' : '') + '</button>').join('') + '</nav>';
  }
  function irSeccion(k) {
    if (k === 'boost') return verBoost();
    if (k === 'assessment') return verAssessment();
    verCurso({ tipo: 'inicio' }); window.scrollTo(0, 0);
  }
  function pintarBadge() {
    document.querySelectorAll('[data-badge]').forEach(b => { b.textContent = S.noLeidos; b.hidden = !S.noLeidos; });
  }
  // Revisa mensajes nuevos del equipo cada 20 s cuando no estás en el chat
  setInterval(async () => {
    if (!S.asp || S.seccion === 'assessment' || document.hidden) return;
    try { const r = await call('chatNoLeidos'); if (r.noLeidos !== S.noLeidos) { const nuevo = r.noLeidos > S.noLeidos; S.noLeidos = r.noLeidos; pintarBadge(); if (nuevo) toast('Tienes un mensaje nuevo del equipo en Assessment'); } } catch (e) {}
  }, 20000);

  function enlazarTop() {
    app.querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => irSeccion(b.dataset.sec)));
    app.querySelectorAll('[data-act="inicio"]').forEach(a => a.addEventListener('click', async e => {
      e.preventDefault();
      if (S.asp) return irSeccion('formacion');
      if (S.post && S.post.paso && !S.post.enviado && !await confirmar({ titulo: '¿Salir de la postulación?', texto: 'Tus respuestas quedan guardadas en este dispositivo para continuar después.', ok: 'Salir', cancelar: 'Seguir' })) return;
      verInicio();
    }));
    const m = app.querySelector('[data-act="menu"]');
    if (m) {
      const menu = app.querySelector('#user-menu');
      m.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; m.setAttribute('aria-expanded', String(!menu.hidden)); });

    }
    const s = app.querySelector('[data-act="salir"]');
    if (s) s.addEventListener('click', () => { API.salir('asp'); S.asp = null; S.ruta = null; verInicio(); });
  }

  document.addEventListener('click', e => {
    if (e.target.closest('.menu')) return;
    const menu = document.getElementById('user-menu'); if (menu) menu.hidden = true;
  });

  /* ---------- Inicio: Postúlate / Inicia sesión ---------- */
  function ladoMarca(titulo, texto, items) {
    return '<section class="login-side"><div class="stack-sm"><span class="eyebrow">Ridery Academy</span><h1>' + titulo + '</h1><span class="accent-rule"></span></div>' +
      '<p>' + texto + '</p><ul class="steps">' + items.map(it => '<li><span class="n">' + icon(it[0]) + '</span><div><b>' + it[1] + '</b><span>' + it[2] + '</span></div></li>').join('') + '</ul></section>';
  }
  function verInicio() {
    limpiar(); S.asp = null; S.ruta = null;
    const lado = ladoMarca('Tu camino como agente de <em>CX</em> empieza aquí', 'Elige cómo quieres entrar.', [
      ['plus', 'Postúlate', 'Cuéntanos de ti y responde un test corto. Te diremos en qué célula encajas mejor.'],
      ['book', 'Inicia sesión', 'Si ya te seleccionaron, entra con el usuario y la contraseña que te envió tu reclutador.']]);
    app.innerHTML = topbar({}) + '<main class="center-wrap"><div class="login">' + lado +
      '<div class="login-form"><div class="stack-sm"><h2>¿Cómo quieres entrar?</h2><p class="muted small">Elige una opción para continuar.</p></div><div class="choices">' +
      '<button class="choice" data-ir="postulate"><span class="ic">' + icon('plus') + '</span><span><b>Postúlate</b><span>Es tu primera vez. Completa tus datos y la evaluación (unos 20 minutos).</span></span>' + icon('right') + '</button>' +
      '<button class="choice alt" data-ir="aspirante"><span class="ic">' + icon('book') + '</span><span><b>Inicia sesión</b><span>Ya tienes usuario y contraseña. Entra a tu formación o al panel.</span></span>' + icon('right') + '</button>' +
      '</div></div></div></main>';
    enlazarTop();
    app.querySelector('[data-ir="postulate"]').addEventListener('click', () => verPostulacion());
    app.querySelector('[data-ir="aspirante"]').addEventListener('click', () => verIngreso());
    app.querySelector('.choice').focus();
  }

  /* ---------- Inicia sesión (aspirante o equipo) ---------- */
  function verIngreso(msg) {
    limpiar();
    const lado = ladoMarca('Bienvenido a Ridery Academy', 'Entra con el usuario y la contraseña que te dieron. Te llevamos a tu formación o al panel del equipo, según tu cuenta.', [
      ['book', 'Tronco común', 'Lo que todo agente de CX de Ridery necesita saber.'],
      ['tag', 'Tu célula', 'Videos, material y casos de la célula donde vas a trabajar.'],
      ['award', 'Exámenes', 'Un examen corto al final de cada módulo.']]);
    app.innerHTML = topbar({}) + '<main class="center-wrap"><div class="login">' + lado +
      '<form class="login-form" id="f-login" novalidate><button type="button" class="back-link" data-volver>' + icon('left') + 'Volver</button>' +
      '<div class="stack-sm"><h2>Inicia sesión</h2><p class="muted small">Si eres aspirante, continúas donde lo dejaste.</p></div>' +
      '<div class="form-error" role="alert"' + (msg ? '' : ' hidden') + '>' + esc(msg || '') + '</div>' +
      '<div class="field"><label for="lg-usuario">Usuario</label><input class="input" id="lg-usuario" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>' +
      '<div class="field"><label for="lg-clave">Contraseña</label><div class="pass-wrap"><input class="input" id="lg-clave" type="password" autocomplete="current-password" required>' +
      '<button type="button" class="pass-eye" id="lg-ver" aria-label="Mostrar contraseña">Ver</button></div>' +
      '<span class="hint">Te los envía tu reclutador cuando te selecciona.' + (window.ElxDemo ? ' Demo: aspirante <b>demo</b> / <b>demo1234</b> · panel <b>admin</b> / <b>admin1234</b>.' : '') + '</span></div>' +
      '<button class="btn btn-primary btn-block" type="submit">Entrar' + icon('right') + '</button>' +
      '<p class="small muted">¿Todavía no te postulas? <a href="#" data-post>Postúlate aquí</a></p></form></div></main>';
    enlazarTop();
    const f = app.querySelector('#f-login');
    f.querySelector('[data-volver]').addEventListener('click', verInicio);
    f.querySelector('[data-post]').addEventListener('click', e => { e.preventDefault(); verPostulacion(); });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const errBox = f.querySelector('.form-error');
      const usr = f.querySelector('#lg-usuario').value.trim(), clave = f.querySelector('#lg-clave').value;
      if (!usr || !clave) { errBox.hidden = false; errBox.textContent = 'Escribe tu usuario y tu contraseña.'; return; }
      const btn = f.querySelector('button[type="submit"]'); const txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Entrando…';
      try {
        const r = await API.llamar('asp', 'auth', 'login', { usuario: usr, clave });
        if (r.tipo === 'admin') {
          API.guardarToken('admin', r.token); Elx.Store.set('elx_admin_user', r.usuario);
          btn.textContent = 'Abriendo el panel…';
          location.href = 'admin.html' + (window.ElxDemo && !window.ELX_DEMO ? '?demo=1' : '');
          return;
        }
        API.guardarToken('asp', r.token);
        await iniciar();
      } catch (er) { errBox.hidden = false; errBox.textContent = er.message; btn.disabled = false; btn.innerHTML = txt; }
    });
    const ver = f.querySelector('#lg-ver'), inp = f.querySelector('#lg-clave');
    ver.addEventListener('click', () => { const v = inp.type === 'password'; inp.type = v ? 'text' : 'password'; ver.textContent = v ? 'Ocultar' : 'Ver'; ver.setAttribute('aria-label', v ? 'Ocultar contraseña' : 'Mostrar contraseña'); });
    f.querySelector('#lg-usuario').focus();
  }

  /* ---------- Postúlate: datos → una página por sección → revisión → gracias ----------
     Las secciones y preguntas vienen del servidor (acción "test") y se editan en el panel.
     Las respuestas se guardan en este dispositivo mientras la persona avanza. */
  const POST_KEY = 'elx_postulacion';
  const guardarPost = () => Elx.Store.set(POST_KEY, JSON.stringify({ datos: S.post.datos, resp: S.post.resp }));
  // Secciones que le tocan a esta persona (el servidor las decide según sus respuestas: generales → área → célula)
  const miRuta = () => (S.post && S.post.secciones) ? S.post.secciones.filter(x => (S.post.visibles || []).includes(x.id)) : [];
  const totalPasos = () => 2 + Math.max(1, miRuta().length);
  async function actualizarRuta() {
    const r = await API.llamar('asp', 'auth', 'ruta', { respuestas: S.post.resp });
    S.post.visibles = r.visibles;
  }
  function cabeceraPaso(n, etiqueta) {
    const total = totalPasos();
    return '<div class="stepper-head"><div class="row-between"><span class="eyebrow">Postulación · Paso ' + n + ' de ' + total + '</span><span class="small muted">' + esc(etiqueta) + '</span></div>' +
      '<div class="bar"><span style="width:' + Math.round(n * 100 / total) + '%"></span></div></div>';
  }
  const elegidasDe = v => H.elegidas(v);
  const respondida = (p, v) => {
    if (p.tipo === 'multiple') return elegidasDe(v).length > 0 || !!(v && v.otro && v.otro.trim());
    if (p.tipo === 'corta' || p.tipo === 'larga') return !!String(v || '').trim();
    return v != null && v !== '';
  };
  async function cargarFormulario() {
    if (S.post.preguntas) return;
    const r = await API.llamar('asp', 'auth', 'test', {});
    S.post.secciones = r.secciones; S.post.preguntas = r.preguntas;
  }

  function verPostulacion() {
    limpiar();
    if (!S.post) {
      let guardado = {};
      try { guardado = JSON.parse(Elx.Store.get(POST_KEY) || '{}'); } catch (e) {}
      S.post = { datos: guardado.datos || {}, resp: guardado.resp || {}, preguntas: null, secciones: null, sec: 0 };
    }
    S.post.paso = 1;   // activa el aviso «¿Salir de la postulación?»
    const d = S.post.datos;
    const campo = (id, label, k, attrs) => '<div class="field"><label for="' + id + '">' + label + '</label><input class="input" id="' + id + '" data-k="' + k + '" value="' + esc(d[k] || '') + '" ' + attrs + '></div>';
    app.innerHTML = topbar({}) + '<main class="center-wrap"><form class="panel" id="f-post" novalidate>' + cabeceraPaso(1, 'Tus datos') +
      '<div class="stack-sm"><h1>Cuéntanos de ti</h1><p class="muted">La evaluación toma unos 20 minutos. Responde con sinceridad: no hay trampas, buscamos conocer cómo trabajas.</p></div>' +
      '<div class="form-error" role="alert" hidden></div>' +
      '<div class="card stack">' + campo('p-nombre', 'Nombre y apellido', 'nombre', 'autocomplete="name"') +
      '<div class="two">' + campo('p-cedula', 'Cédula', 'cedula', 'inputmode="numeric" autocomplete="off" placeholder="Solo números"') + campo('p-edad', 'Edad', 'edad', 'inputmode="numeric" maxlength="2" placeholder="Ej. 24"') + '</div>' +
      '<div class="two">' + campo('p-email', 'Correo', 'email', 'type="email" autocomplete="email"') + campo('p-tel', 'Teléfono (WhatsApp)', 'telefono', 'type="tel" autocomplete="tel" placeholder="0414 000 0000"') + '</div>' +
      campo('p-ciudad', 'Ciudad de residencia', 'ciudad', 'autocomplete="address-level2" placeholder="Ej. Caracas"') + '</div>' +
      '<div class="nav-row"><button type="button" class="btn btn-secondary" id="p-back">' + icon('left') + 'Volver</button><button class="btn btn-primary" type="submit">Empezar evaluación' + icon('right') + '</button></div></form></main>';
    enlazarTop();
    const f = app.querySelector('#f-post');
    const leer = () => { f.querySelectorAll('[data-k]').forEach(i => { S.post.datos[i.dataset.k] = i.value.trim(); }); guardarPost(); };
    f.querySelector('#p-back').addEventListener('click', verInicio);
    f.querySelectorAll('input').forEach(i => i.addEventListener('input', leer));
    f.addEventListener('submit', async e => {
      e.preventDefault(); leer();
      const errBox = f.querySelector('.form-error'), v = S.post.datos, edad = Number(v.edad);
      const falta = (v.nombre || '').length < 3 ? 'Escribe tu nombre y apellido.' : !v.cedula ? 'Escribe tu cédula.'
        : !(edad >= 16 && edad <= 80) ? 'Escribe tu edad en números.'
        : !/^\S+@\S+\.\S+$/.test(v.email || '') ? 'Escribe un correo válido, por ejemplo nombre@gmail.com.'
        : (v.telefono || '').replace(/\D/g, '').length < 10 ? 'Escribe tu teléfono con código de área (11 dígitos).'
        : !v.ciudad ? 'Escribe tu ciudad de residencia.' : '';
      if (falta) { errBox.hidden = false; errBox.textContent = falta; window.scrollTo(0, 0); return; }
      const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
      try {
        await API.llamar('asp', 'auth', 'verificarCedula', { cedula: v.cedula });
        await cargarFormulario();
        await actualizarRuta();
        // retoma en la primera sección con algo pendiente
        const t = S.post, lista = miRuta(), i = lista.findIndex(sec => t.preguntas.some(p => p.seccion === sec.id && p.obligatoria && !respondida(p, t.resp[p._id])));
        if (!lista.length) throw new Error('El formulario todavía no tiene preguntas. Intenta más tarde.');
        if (i === -1) verRevisionTest(); else { t.sec = i; verSeccion(); }
      } catch (er) { errBox.hidden = false; errBox.textContent = er.message; btn.disabled = false; window.scrollTo(0, 0); }
    });
    f.querySelector('#p-nombre').focus();
  }

  // Una pregunta dentro de la página de su sección
  function htmlPregunta(p, n) {
    const v = S.post.resp[p._id];
    const cab = '<div class="q-head"><span class="q-num num">' + n + '</span><div class="stack-sm" style="gap:4px"><h3 id="qt-' + esc(p._id) + '">' + esc(p.texto) + (p.obligatoria ? '' : ' <span class="small muted">(opcional)</span>') + '</h3>' +
      (p.ayuda ? '<span class="small muted">' + esc(p.ayuda) + '</span>' : '') + '</div></div>';
    let cuerpo = '';
    if (p.tipo === 'unica' || p.tipo === 'multiple') {
      const multi = p.tipo === 'multiple', sel = elegidasDe(v);
      cuerpo = '<div class="options" role="' + (multi ? 'group' : 'radiogroup') + '" aria-labelledby="qt-' + esc(p._id) + '">' + p.opciones.map((o, i) =>
        '<button type="button" class="option' + (multi ? ' multi' : '') + (sel.includes(i) ? ' selected' : '') + '" role="' + (multi ? 'checkbox' : 'radio') + '" aria-checked="' + sel.includes(i) + '" data-i="' + i + '">' +
        '<span class="key">' + (multi ? icon('check') : String.fromCharCode(65 + i)) + '</span><span>' + esc(o) + '</span></button>').join('') + '</div>' +
        (multi && p.permiteOtro ? '<div class="field"><label class="small" for="ot-' + esc(p._id) + '">Otra (opcional)</label><input class="input" id="ot-' + esc(p._id) + '" data-otro maxlength="200" placeholder="Escribe cuál" value="' + esc((v && v.otro) || '') + '"></div>' : '');
    } else if (p.tipo === 'corta') {
      cuerpo = '<input class="input" data-txt maxlength="300" aria-labelledby="qt-' + esc(p._id) + '" value="' + esc(v || '') + '">';
    } else {
      cuerpo = '<textarea class="textarea" data-txt maxlength="4000" rows="6" aria-labelledby="qt-' + esc(p._id) + '" placeholder="Escribe tu respuesta aquí">' + esc(v || '') + '</textarea>' +
        '<div class="row-between small muted"><span>' + (p.sinPegar ? icon('lock') + ' En esta pregunta no se puede pegar texto: escríbelo tú.' : '') + '</span><span class="num" data-cnt>' + String(v || '').length + ' / 4000</span></div>';
    }
    return '<section class="card stack q-card" data-q="' + esc(p._id) + '"><div class="q-error" role="alert" hidden>Responde esta pregunta para continuar.</div>' + cab + cuerpo + '</section>';
  }

  function verSeccion() {
    limpiar();
    const t = S.post, lista = miRuta(), sec = lista[t.sec];
    const preguntas = t.preguntas.filter(p => p.seccion === sec.id);
    // si alguna sección siguiente depende de las respuestas, todavía no sabemos si esta es la última
    const ultima = t.sec === lista.length - 1 && !t.secciones.slice(t.secciones.findIndex(x => x.id === sec.id) + 1).some(x => x.condicional);
    app.innerHTML = topbar({}) + '<main class="center-wrap"><div class="panel">' + cabeceraPaso(t.sec + 2, sec.titulo) +
      '<div class="stack-sm">' + (sec.condicional ? '<span class="pill pill-brand" style="align-self:flex-start">' + icon('right') + 'Elegida según tus respuestas</span>' : '') + '<h1>' + esc(sec.titulo) + '</h1>' + (sec.descripcion ? '<p class="muted">' + esc(sec.descripcion) + '</p>' : '') + '</div>' +
      preguntas.map((p, i) => htmlPregunta(p, i + 1)).join('') +
      '<div class="nav-row"><button class="btn btn-secondary" id="s-prev">' + icon('left') + 'Atrás</button>' +
      '<button class="btn btn-primary" id="s-next">' + (ultima ? 'Revisar respuestas' : 'Siguiente') + icon('right') + '</button></div></div></main>';
    enlazarTop();
    window.scrollTo(0, 0);
    app.querySelectorAll('.q-card').forEach(card => {
      const p = preguntas.find(x => x._id === card.dataset.q);
      const quitarError = () => { card.classList.remove('invalid'); card.querySelector('.q-error').hidden = true; };
      card.querySelectorAll('.option').forEach(b => b.addEventListener('click', () => {
        const i = Number(b.dataset.i);
        if (p.tipo === 'unica') t.resp[p._id] = i;
        else {
          const v = t.resp[p._id] && typeof t.resp[p._id] === 'object' ? t.resp[p._id] : { sel: [], otro: '' };
          let sel = elegidasDe(v).filter(x => x !== i);
          if (!elegidasDe(v).includes(i)) sel = p.exclusivas.includes(i) ? [i] : sel.filter(x => !p.exclusivas.includes(x)).concat(i);
          t.resp[p._id] = { sel, otro: v.otro || '' };
        }
        const sel = elegidasDe(t.resp[p._id]);
        card.querySelectorAll('.option').forEach(o => { const on = sel.includes(Number(o.dataset.i)); o.classList.toggle('selected', on); o.setAttribute('aria-checked', String(on)); });
        guardarPost(); quitarError();
      }));
      const otro = card.querySelector('[data-otro]');
      if (otro) otro.addEventListener('input', () => { const v = t.resp[p._id] && typeof t.resp[p._id] === 'object' ? t.resp[p._id] : { sel: [] }; t.resp[p._id] = { sel: elegidasDe(v), otro: otro.value }; guardarPost(); quitarError(); });
      const txt = card.querySelector('[data-txt]');
      if (txt) {
        txt.addEventListener('input', () => { t.resp[p._id] = txt.value; guardarPost(); quitarError(); const c = card.querySelector('[data-cnt]'); if (c) c.textContent = txt.value.length + ' / 4000'; });
        if (p.sinPegar) ['paste', 'drop'].forEach(ev => txt.addEventListener(ev, e => { e.preventDefault(); Elx.toast('En esta pregunta no se puede pegar texto.', 'bad'); }));
      }
    });
    app.querySelector('#s-prev').addEventListener('click', () => { if (t.sec === 0) verPostulacion(); else { t.sec--; verSeccion(); } });
    app.querySelector('#s-next').addEventListener('click', async () => {
      const pendientes = preguntas.filter(p => p.obligatoria && !respondida(p, t.resp[p._id]));
      if (pendientes.length) {
        pendientes.forEach(p => { const c = app.querySelector('.q-card[data-q="' + CSS.escape(p._id) + '"]'); c.classList.add('invalid'); c.querySelector('.q-error').hidden = false; });
        app.querySelector('.q-card.invalid').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const b = app.querySelector('#s-next'); b.disabled = true;
      try { await actualizarRuta(); } catch (e) { b.disabled = false; return manejar(e); }
      const nueva = miRuta(), aqui = nueva.findIndex(x => x.id === sec.id);
      if (aqui === -1 || aqui >= nueva.length - 1) verRevisionTest(); else { t.sec = aqui + 1; verSeccion(); }
    });
  }

  function textoRespuesta(p, v) {
    if (!respondida(p, v)) return '<span class="muted">Sin responder</span>';
    if (p.tipo === 'corta' || p.tipo === 'larga') { const s = String(v); return esc(s.length > 160 ? s.slice(0, 160) + '…' : s); }
    const partes = elegidasDe(v).map(i => p.opciones[i]);
    if (v && v.otro) partes.push('Otra: ' + v.otro);
    return esc(partes.join(' · '));
  }
  function verRevisionTest() {
    limpiar();
    const t = S.post, d = t.datos;
    app.innerHTML = topbar({}) + '<main class="center-wrap"><div class="panel">' + cabeceraPaso(totalPasos(), 'Revisión') +
      '<div class="stack-sm"><h1>Revisa y envía</h1><p class="muted">Puedes cambiar lo que quieras. Después de enviar ya no se puede modificar.</p></div>' +
      '<div class="card card-tight review"><div class="review-item"><span class="n">' + icon('users') + '</span><div class="grow stack-sm"><span class="small muted">Tus datos</span><b>' + esc(d.nombre) + ' · C.I. ' + esc(d.cedula) + ' · ' + esc(d.edad) + ' años</b>' +
      '<span class="small">' + esc(d.email) + ' · ' + esc(d.telefono) + ' · ' + esc(d.ciudad) + '</span></div><button class="btn btn-ghost btn-sm" id="r-datos">Cambiar</button></div></div>' +
      miRuta().map((sec, si) => '<div class="card card-tight stack-sm"><div class="row-between"><h3>' + esc(sec.titulo) + '</h3><button class="btn btn-ghost btn-sm" data-ir="' + si + '">Cambiar</button></div><div class="review">' +
        t.preguntas.filter(p => p.seccion === sec.id).map((p, i) => '<div class="review-item"><span class="n num">' + (i + 1) + '</span><div class="grow stack-sm"><span class="small muted">' + esc(p.texto) + '</span><b>' + textoRespuesta(p, t.resp[p._id]) + '</b></div></div>').join('') +
        '</div></div>').join('') +
      '<div class="nav-row"><button class="btn btn-secondary" id="r-back">' + icon('left') + 'Atrás</button><button class="btn btn-primary" id="r-send">Enviar postulación</button></div></div></main>';
    enlazarTop();
    window.scrollTo(0, 0);
    app.querySelector('#r-datos').addEventListener('click', verPostulacion);
    app.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => { t.sec = Number(b.dataset.ir); verSeccion(); }));
    app.querySelector('#r-back').addEventListener('click', () => { t.sec = miRuta().length - 1; verSeccion(); });
    app.querySelector('#r-send').addEventListener('click', async () => {
      const ok = await confirmar({ titulo: '¿Enviar tu postulación?', texto: 'Después de enviarla no podrás cambiar tus respuestas.', ok: 'Enviar' });
      if (!ok) return;
      const btn = app.querySelector('#r-send'); btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        // solo se envían las respuestas de las secciones que le tocaron
        const enviar = {}; t.preguntas.filter(p => (t.visibles || []).includes(p.seccion)).forEach(p => { if (t.resp[p._id] != null) enviar[p._id] = t.resp[p._id]; });
        const r = await API.llamar('asp', 'auth', 'postular', { datos: t.datos, respuestas: enviar });
        Elx.Store.del(POST_KEY); S.post = null;
        verFinPostulacion(r);
      } catch (e) { btn.disabled = false; btn.textContent = 'Enviar postulación'; manejar(e); }
    });
  }
  function verFinPostulacion(r) {
    limpiar();
    app.innerHTML = topbar({}) + '<main class="center-wrap"><div class="panel"><div class="card stack">' +
      '<span class="pill pill-ok" style="align-self:flex-start">' + icon('check') + 'Postulación enviada</span>' +
      '<div class="result-hero"><h1>¡Gracias, ' + esc(String(r.nombre || '').split(' ')[0]) + '!</h1><p class="muted">Recibimos tus respuestas. El equipo de reclutamiento las va a revisar con calma.</p></div>' +
      '<hr class="divider"><div class="stack-sm"><h3>Qué sigue</h3><ul class="steps" style="color:var(--fg)">' +
      '<li><span class="n">' + icon('users') + '</span><div><b>Revisamos tu evaluación</b><span class="muted">Leemos tus respuestas y tu prueba escrita.</span></div></li>' +
      '<li><span class="n">' + icon('chat') + '</span><div><b>Te contactamos</b><span class="muted">Si avanzas, te escribimos por WhatsApp o correo con tu usuario y contraseña.</span></div></li>' +
      '<li><span class="n">' + icon('book') + '</span><div><b>Empiezas tu formación</b><span class="muted">Entras por «Inicia sesión» y haces los módulos de tu célula.</span></div></li></ul></div>' +
      '<div class="row"><button class="btn btn-secondary" id="fin-ok">Volver al inicio</button></div></div></div></main>';
    enlazarTop();
    app.querySelector('#fin-ok').addEventListener('click', verInicio);
  }

  /* ---------- Curso: estructura ---------- */
  function itemsPlanos() {
    const out = [];
    S.ruta.modulos.forEach(m => {
      m.lecciones.forEach(l => out.push({ tipo: 'leccion', id: l.id, modId: m._id }));
      if (m.examen.preguntas) out.push({ tipo: 'examen', modId: m._id });
    });
    if (S.ruta.completo) out.push({ tipo: 'certificado' });
    return out;
  }
  const mismaVista = (a, b) => a && b && a.tipo === b.tipo && (a.id || a.modId || '') === (b.id || b.modId || '');
  function vecino(v, delta) {
    const lista = itemsPlanos();
    const i = lista.findIndex(x => x.tipo === v.tipo && (v.tipo === 'leccion' ? x.id === v.id : x.modId === v.modId));
    const n = lista[i + delta];
    if (!n) return null;
    const m = n.modId && S.ruta.modulos.find(x => x._id === n.modId);
    if (m && m.estado === 'bloqueado') return null;
    return n;
  }
  function siguientePendiente() {
    for (const m of S.ruta.modulos) {
      if (m.estado === 'bloqueado') return null;
      if (m.estado === 'aprobado') continue;
      if (m.estado === 'agotado') return { tipo: 'agotado', m };
      const l = m.lecciones.find(x => !x.completada);
      if (l) return { tipo: 'leccion', id: l.id, modId: m._id, m, l };
      if (m.examen.preguntas) return { tipo: 'examen', modId: m._id, m };
    }
    return null;
  }
  function moduloDe(v) {
    if (v.modId) return S.ruta.modulos.find(m => m._id === v.modId);
    if (v.id) return S.ruta.modulos.find(m => m.lecciones.some(l => l.id === v.id));
    return null;
  }

  /* Tu camino: cada módulo es un paso. Los de «Para todos» (antes «Tronco común») van primero; luego los de su célula. */
  const esComun = m => m.celula === 'COMUN';
  const grupoTxt = m => esComun(m) ? 'Para todos' : 'Tu célula: ' + ((celulaDe(m.celula) || {}).nombre || m.celula);
  const pasoDe = m => S.ruta.modulos.indexOf(m) + 1;
  const estadoPaso = m => m.estado === 'aprobado' ? 'ok' : m.estado === 'bloqueado' ? 'lock' : m.estado === 'agotado' ? 'fail' : 'go';
  function sidebar(v) {
    const r = S.ruta, cel = celulaDe(S.asp.celula);
    const activo = moduloDe(v);
    const sig = siguientePendiente();
    const abrir = activo ? activo._id : (sig && sig.m ? sig.m._id : (r.modulos[0] && r.modulos[0]._id));
    let html = '<aside class="sidebar" id="sidebar" aria-label="Tu camino"><div class="sidebar-head"><div class="row-between"><span class="eyebrow">Tu camino</span>' +
      '<button class="icon-btn drawer-toggle" data-act="drawer" aria-label="Cerrar">' + icon('x') + '</button></div>' +
      '<h3>' + (cel ? 'Célula ' + esc(cel.nombre) : 'Formación CX') + '</h3>' +
      (!cel ? '<span class="pill pill-warn" style="align-self:flex-start">Célula en revisión</span>' : '') +
      '<div class="bar' + (r.completo ? ' ok' : '') + '"><span style="width:' + r.progreso + '%"></span></div><span class="small muted num">' + r.progreso + '% completado</span></div><div class="camino">';
    r.modulos.forEach(m => {
      const n = pasoDe(m), ep = estadoPaso(m);
      const abierto = S.abiertos[m._id] != null ? S.abiertos[m._id] : m._id === abrir;
      const bloq = m.estado === 'bloqueado';
      const hechas = m.lecciones.filter(l => l.completada).length, total = m.lecciones.length + (m.examen.preguntas ? 1 : 0);
      const meta = bloq ? grupoTxt(m) + ' · bloqueado' : m.estado === 'aprobado' ? grupoTxt(m) + ' · listo' : m.estado === 'agotado' ? 'Sin intentos' : grupoTxt(m) + ' · ' + (hechas + (m.examen.aprobado ? 1 : 0)) + ' de ' + total + ' hecho';
      html += '<div class="mod paso-' + ep + (abierto ? ' open' : '') + '" data-mod="' + esc(m._id) + '"><button class="mod-head" aria-expanded="' + abierto + '">' +
        '<span class="bola">' + (ep === 'ok' ? icon('check') : ep === 'fail' ? icon('x') : n) + '</span>' +
        '<span class="grow"><span class="mod-title" style="display:block">Paso ' + n + ' · ' + esc(m.titulo) + '</span><span class="mod-meta">' + esc(meta) + '</span></span>' + icon('chev', 'chev') + '</button><div class="mod-items">';
      m.lecciones.forEach(l => {
        const act = v.tipo === 'leccion' && v.id === l.id;
        html += '<button class="item' + (act ? ' active' : '') + '" data-ir="leccion" data-id="' + esc(l.id) + '"' + (bloq ? ' disabled' : '') + (act ? ' aria-current="page"' : '') + '>' +
          dot(l.completada ? 'done' : bloq ? 'lock' : '') + '<span class="grow">' + esc(l.titulo) + '</span>' + (l.youtube ? '<span class="muted">' + icon('play') + '</span>' : '') + '</button>';
      });
      if (m.examen.preguntas) {
        const act = v.tipo === 'examen' && v.modId === m._id;
        html += '<button class="item' + (act ? ' active' : '') + '" data-ir="examen" data-mod="' + esc(m._id) + '"' + (bloq ? ' disabled' : '') + '>' +
          dot(m.examen.aprobado ? 'done' : m.estado === 'agotado' ? 'fail' : (bloq || !m.examen.habilitado) ? 'lock' : '') +
          '<span class="grow">Examen · ' + m.examen.preguntas + ' preguntas</span><span class="small muted num">' + (m.examen.mejor != null ? m.examen.mejor + '%' : '') + '</span></button>';
      }
      html += '</div></div>';
    });
    const n = r.modulos.length + 1;
    html += '<div class="mod paso-' + (r.completo ? 'go' : 'lock') + '"><button class="mod-head" data-act="practica"><span class="bola">' + n + '</span><span class="grow"><span class="mod-title" style="display:block">Paso ' + n + ' · Practica y demuestra</span><span class="mod-meta">Boost y Assessment</span></span>' + icon('right', 'chev') + '</button></div></div>';
    if (S.asp.celula && !r.tieneCelula) html += '<div class="small muted" style="padding:16px 20px">Tu célula todavía no tiene módulos cargados.</div>';
    if (r.completo) html += '<div class="mod"><button class="item' + (v.tipo === 'certificado' ? ' active' : '') + '" data-ir="certificado" style="padding:14px 20px">' + dot('done') + '<b class="grow">Certificado</b>' + icon('award') + '</button></div>';
    return html + '</aside>';
  }
  function dot(tipo, n) {
    const ic = tipo === 'done' ? icon('check') : tipo === 'lock' ? icon('lock') : tipo === 'fail' ? icon('x') : (n ? '<span class="small num" style="font-weight:700">' + n + '</span>' : '');
    return '<span class="status-dot ' + tipo + '">' + ic + '</span>';
  }

  function verCurso(v) {
    limpiar();
    S.vista = v; S.seccion = 'formacion';
    // Modo foco: dentro de un módulo (lección o examen) se quita el camino y queda solo ese módulo
    const mFoco = (v.tipo === 'leccion' || v.tipo === 'examen') ? moduloDe(v) : null;
    const foco = mFoco && mFoco.estado !== 'bloqueado';
    app.innerHTML = topbar({ curso: !foco }) + (foco
      ? '<div class="course foco">' + barraFoco(mFoco) + '<main class="content" id="main"><div class="content-inner" id="inner"></div></main></div>'
      : '<div class="course">' + sidebar(v) + '<main class="content" id="main"><div class="content-inner" id="inner"></div></main></div>');
    enlazarTop();
    if (foco) {
      app.querySelector('[data-salir-mod]').addEventListener('click', async () => {
        // En pleno examen, no perder respuestas sin avisar
        if (app.querySelector('.exam-q .option.selected') && !(await confirmar({ titulo: '¿Salir sin enviar?', texto: 'Perderás las respuestas marcadas. No se descuenta ningún intento.', ok: 'Salir', cancelar: 'Seguir respondiendo' }))) return;
        S.abiertos[mFoco._id] = true; ir({ tipo: 'inicio' });
      });
      const inner0 = app.querySelector('#inner');
      if (v.tipo === 'leccion') vistaLeccion(inner0, v); else vistaExamenIntro(inner0, v);
      return;
    }
    const sb = app.querySelector('#sidebar');
    let bd = null;
    const cerrarDrawer = () => { sb.classList.remove('show'); if (bd) { bd.remove(); bd = null; } };
    app.querySelectorAll('[data-act="drawer"]').forEach(b => b.addEventListener('click', () => {
      if (sb.classList.contains('show')) return cerrarDrawer();
      sb.classList.add('show'); bd = document.createElement('div'); bd.className = 'backdrop'; bd.addEventListener('click', cerrarDrawer); document.body.appendChild(bd);
    }));
    limpiezas.push(() => { if (bd) bd.remove(); });
    const pr = sb.querySelector('[data-act="practica"]'); if (pr) pr.addEventListener('click', () => irSeccion(S.ruta.completo ? 'assessment' : 'boost'));
    sb.querySelectorAll('.mod-head:not([data-act])').forEach(h => h.addEventListener('click', () => {
      const mod = h.parentElement; const on = !mod.classList.contains('open');
      mod.classList.toggle('open', on); h.setAttribute('aria-expanded', String(on)); S.abiertos[mod.dataset.mod] = on;
    }));
    sb.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => {
      const t = b.dataset.ir;
      ir(t === 'leccion' ? { tipo: t, id: b.dataset.id } : t === 'examen' ? { tipo: t, modId: b.dataset.mod } : { tipo: t });
    }));
    const inner = app.querySelector('#inner');
    if (v.tipo === 'leccion') vistaLeccion(inner, v);
    else if (v.tipo === 'examen') vistaExamenIntro(inner, v);
    else if (v.tipo === 'certificado') vistaCertificado(inner);
    else vistaInicio(inner);
    const act = sb.querySelector('.item.active'); if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
  }
  // Barra del modo foco: salir del módulo, en qué paso estás y cuánto llevas
  function barraFoco(m) {
    const total = m.lecciones.length + (m.examen.preguntas ? 1 : 0);
    const hechas = m.lecciones.filter(l => l.completada).length + (m.examen.aprobado ? 1 : 0);
    return '<div class="foco-bar"><button class="btn btn-ghost btn-sm" data-salir-mod>' + icon('left') + 'Salir de este módulo</button>' +
      '<span class="foco-t"><span class="small muted">Paso ' + pasoDe(m) + ' · ' + esc(grupoTxt(m)) + '</span><b>' + esc(m.titulo) + '</b></span>' +
      '<span class="foco-p small muted">' + hechas + ' de ' + total + '<span class="bar"><span style="width:' + Math.round(hechas / total * 100) + '%"></span></span></span></div>';
  }
  function ir(v) { verCurso(v); window.scrollTo(0, 0); const m = app.querySelector('#main h1'); if (m) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); } }

  /* ---------- Inicio del curso: tu siguiente paso + tu camino ---------- */
  function vistaInicio(el) {
    const r = S.ruta, cel = celulaDe(S.asp.celula), sig = siguientePendiente();
    const notas = r.modulos.filter(m => m.examen.mejor != null).map(m => m.examen.mejor);
    const prom = notas.length ? Math.round(notas.reduce((a, b) => a + b, 0) / notas.length) : null;
    const thr = S.reglas.porcentajeVideo, nm = S.reglas.notaMinima;
    let hero = '';
    if (r.completo) hero = '<div class="hero-paso"><div><small>¡FORMACIÓN COMPLETADA!</small><h2>Aprobaste todos tus pasos</h2><p>Descarga tu certificado y sigue practicando en Boost y Assessment.</p></div><button class="btn btn-primary hero-cta" data-go="certificado">' + icon('award') + 'Ver certificado</button></div>';
    else if (sig && (sig.tipo === 'leccion' || sig.tipo === 'examen')) {
      const m = sig.m, l = sig.l, li = l ? m.lecciones.indexOf(l) + 1 : 0;
      const que = sig.tipo === 'leccion'
        ? [(l.youtube ? 'Mira el video completo (mínimo ' + thr + '%)' : 'Lee la lección completa'), 'Marca la lección como completada', (m.examen.preguntas ? 'Aprueba el examen (' + nm + '%)' : 'Sigue con la próxima lección')]
        : ['Responde las ' + m.examen.preguntas + ' preguntas', 'Revisa tus respuestas antes de enviar', 'Necesitas ' + nm + '% para pasar'];
      hero = '<div class="hero-paso"><div><small>' + (r.progreso ? 'TU SIGUIENTE PASO' : 'EMPIEZA AQUÍ') + '</small><h2>' + esc(sig.tipo === 'leccion' ? l.titulo : 'Examen: ' + m.titulo) + '</h2>' +
        '<p>Paso ' + pasoDe(m) + ' · ' + esc(m.titulo) + ' · ' + (sig.tipo === 'leccion' ? 'Lección ' + li + ' de ' + m.lecciones.length : m.examen.preguntas + ' preguntas') + '</p>' +
        '<div class="hero-que">' + que.map((t, i) => '<span><b>' + (i + 1) + '</b>' + esc(t) + '</span>').join('') + '</div></div>' +
        '<button class="btn btn-primary hero-cta" data-go="sig">' + icon('play') + (sig.tipo === 'examen' ? 'Ir al examen' : r.progreso ? 'Continuar' : 'Empezar') + '</button></div>';
    }
    else if (sig && sig.tipo === 'agotado') hero = '<div class="notice">Usaste todos los intentos del examen de <b>' + esc(sig.m.titulo) + '</b>. Tu supervisor puede habilitarte un nuevo intento.</div>';
    else if (!S.asp.celula) hero = '<div class="notice info">Terminaste los pasos «Para todos». Tu formación de célula se habilita cuando un supervisor te asigne una.</div>';
    else if (!r.tieneCelula) hero = '<div class="notice info">Terminaste los pasos «Para todos». La formación de ' + esc(cel ? cel.nombre : 'tu célula') + ' todavía no tiene módulos cargados; te avisaremos cuando esté lista.</div>';

    const tarjeta = (m, k) => {
      const ep = estadoPaso(m), hechas = m.lecciones.filter(l => l.completada).length + (m.examen.aprobado ? 1 : 0), total = m.lecciones.length + (m.examen.preguntas ? 1 : 0);
      const pct = m.estado === 'aprobado' ? 100 : Math.round(hechas / Math.max(1, total) * 100);
      const etq = { ok: '✓ LISTO', go: (sig && sig.m === m) ? 'TE TOCA' : 'EN CURSO', lock: 'BLOQUEADO', fail: 'SIN INTENTOS' }[ep];
      const pie = ep === 'ok' ? '<span class="chip-ok">' + icon('check') + 'Examen ' + (m.examen.mejor != null ? m.examen.mejor + '%' : 'aprobado') + '</span>'
        : ep === 'lock' ? '<span class="chip-g">' + icon('lock') + 'Se abre al aprobar el Paso ' + (pasoDe(m) - 1) + '</span>'
        : '<span class="chip-g">' + hechas + ' de ' + total + ' hecho' + (m.examen.preguntas && !m.examen.aprobado ? ' · examen pendiente' : '') + '</span>';
      return '<button class="paso-card ' + ep + ((sig && sig.m === m) ? ' toca' : '') + '" style="--i:' + k + '" data-mod-ir="' + esc(m._id) + '"' + (ep === 'lock' ? ' disabled' : '') + '>' +
        '<span class="paso-n">PASO ' + pasoDe(m) + ' · ' + etq + '</span><span class="paso-g">' + esc(grupoTxt(m)) + '</span><h3>' + esc(m.titulo) + '</h3>' +
        (m.descripcion ? '<p>' + esc(m.descripcion) + '</p>' : '<p>' + m.lecciones.length + (m.lecciones.length === 1 ? ' lección' : ' lecciones') + (m.examen.preguntas ? ' y un examen' : '') + '.</p>') +
        '<span class="bar' + (ep === 'ok' ? ' ok' : '') + '"><span style="width:' + pct + '%"></span></span>' + pie + '</button>';
    };
    const nPract = r.modulos.length + 1;
    el.innerHTML = '<div class="stack-sm anim-in"><div class="row-between"><span class="eyebrow">Mi formación</span><button class="btn btn-ghost btn-sm" data-guia>' + icon('book') + '¿Cómo funciona?</button></div><h1>Hola, ' + esc(S.asp.nombre.split(' ')[0]) + '</h1><p class="muted">' + (cel ? 'Célula ' + esc(cel.nombre) : 'Célula en revisión') + ' · <b class="num" data-contar="' + r.progreso + '">' + r.progreso + '</b>% de tu camino' + (prom != null ? ' · promedio de exámenes <b class="num">' + prom + '%</b>' : '') + '</p></div>' +
      (!S.asp.celula ? '<div class="notice">Tu perfil está en revisión. Mientras tanto puedes avanzar con los pasos «Para todos».</div>' : '') + hero +
      '<div class="stack-sm"><h2>Tu camino</h2><div class="pasos-grid">' + r.modulos.map(tarjeta).join('') +
        '<button class="paso-card ' + (r.completo ? 'go' : 'extra') + '" style="--i:' + r.modulos.length + '" data-practica><span class="paso-n">PASO ' + nPract + ' · PRACTICA</span><span class="paso-g">Siempre disponible</span><h3>Practica y demuestra</h3><p>Boost para entrenar escritura y memoria; Assessment con el simulador de tickets.</p><span class="chip-g">' + icon('bolt') + 'Ir a Boost</span></button></div></div>' +
      '<div class="que-es">' + icon('alert') + '<span><b>¿Qué es «Para todos»?</b> Son los temas que todo agente de CX debe saber, sin importar su célula. Cuando los apruebas, sigues con los pasos de tu célula. Haz un paso a la vez: el siguiente se abre al aprobar el examen del anterior.</span></div>';
    el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.go === 'certificado') return ir({ tipo: 'certificado' });
      const s = siguientePendiente(); if (s) ir(s.tipo === 'leccion' ? { tipo: 'leccion', id: s.id } : { tipo: 'examen', modId: s.modId });
    }));
    el.querySelectorAll('[data-mod-ir]').forEach(b => b.addEventListener('click', () => {
      const m = S.ruta.modulos.find(x => x._id === b.dataset.modIr); if (!m) return;
      const l = m.lecciones.find(x => !x.completada) || (m.examen.preguntas && !m.examen.aprobado ? null : m.lecciones[0]);
      ir(l ? { tipo: 'leccion', id: l.id } : { tipo: 'examen', modId: m._id });
    }));
    const pr = el.querySelector('[data-practica]'); if (pr) pr.addEventListener('click', () => irSeccion('boost'));
    contarNumeros(el);
    const gb = el.querySelector('[data-guia]'); if (gb) gb.addEventListener('click', () => guiaBienvenida(true));
    if (!VISTA) guiaBienvenida(false);   // en la vista previa del panel no se interrumpe con la guía
  }
  // Guía de bienvenida: la primera vez (o al tocar «¿Cómo funciona?»). Al cerrarla sigue el recorrido de globitos.
  function guiaBienvenida(forzar) {
    const KEY = 'elx_guia_bienvenida_v1';
    let vista = false; try { vista = !!Elx.Store.get(KEY); } catch (e) { vista = true; }
    if (vista && !forzar) return tourInicio();
    const r = S.ruta, cel = S.celulas.find(c => c.id === S.asp.celula);
    const base = r.modulos.filter(esComun), propios = r.modulos.filter(m => !esComun(m));
    const lista = ms => ms.map(m => '<li><b>Paso ' + pasoDe(m) + '</b> · ' + esc(m.titulo) + '</li>').join('');
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<div class="modal wide guia-bv" role="dialog" aria-modal="true" aria-labelledby="gb-t">' +
      '<div class="stack-sm" style="gap:4px"><span class="eyebrow">Bienvenida</span><h2 id="gb-t">Hola, ' + esc(S.asp.nombre.split(' ')[0]) + '. Así funciona tu formación</h2></div>' +
      '<div class="gb-grid">' +
        '<section><h3>' + icon('list') + 'Tu camino</h3><p class="small">Primero la base que todo agente necesita y después lo de ' + (cel ? 'tu célula, <b>' + esc(cel.nombre) + '</b>' : 'tu célula (cuando te la asignemos)') + '. Cada paso se abre al aprobar el anterior.</p>' +
          '<ol class="gb-ruta">' + lista(base) + (propios.length ? '<li class="gb-sep">' + esc(cel ? cel.nombre : 'Tu célula') + '</li>' + lista(propios) : '') + '</ol></section>' +
        '<section><h3>' + icon('play') + 'Videos y exámenes</h3><p class="small">Cada lección tiene un video o una lectura. El video no se puede adelantar: tienes que ver al menos el <b>' + S.reglas.porcentajeVideo + '%</b> para marcar la lección.</p>' +
          '<p class="small">Al final de cada paso hay un examen. Apruebas con <b>' + S.reglas.notaMinima + '%</b> y tienes <b>' + S.reglas.intentosMax + '</b> intentos.</p></section>' +
        '<section><h3>' + icon('bolt') + 'Boost</h3><p class="small">Práctica libre que no cuenta para tu nota: escritura, memoria, empatía' + (S.asp.celula === 'PAYMENTS' ? ' y el historial de movimientos de un conductor, como en el Admin' : '') + '.</p></section>' +
        '<section><h3>' + icon('chat') + '¿Dudas?</h3><p class="small">Escríbenos por el chat de la Academy. Puedes volver a ver esta guía con «¿Cómo funciona?» en Mi formación.</p></section>' +
      '</div><div class="modal-actions"><button class="btn btn-primary" data-gb-ok>Empezar' + icon('right') + '</button></div></div>';
    document.body.appendChild(w);
    const tecla = e => { if (e.key === 'Escape') cerrar(); };
    const cerrar = () => { w.remove(); document.removeEventListener('keydown', tecla); try { Elx.Store.set(KEY, '1'); } catch (e) {} if (!forzar) tourInicio(); };
    document.addEventListener('keydown', tecla);
    w.addEventListener('click', e => { if (e.target === w) cerrar(); });
    w.querySelector('[data-gb-ok]').addEventListener('click', cerrar);
    w.querySelector('[data-gb-ok]').focus();
    limpiezas.push(() => { w.remove(); document.removeEventListener('keydown', tecla); });
  }
  // Números que suben hasta su valor
  function contarNumeros(el) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.querySelectorAll('[data-contar]').forEach(n => { const fin = Number(n.dataset.contar) || 0; let t0 = null;
      const paso = ts => { if (!t0) t0 = ts; const k = Math.min(1, (ts - t0) / 900); n.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(paso); };
      requestAnimationFrame(paso); });
  }
  // Recorrido de bienvenida (solo la primera vez): 3 globitos
  function tourInicio() {
    const KEY = 'elx_tour_formacion_v1';
    try { if (Elx.Store.get(KEY)) return; } catch (e) { return; }
    const pasos = [['#sidebar .camino', 'Tu camino', 'Tu formación va por pasos. Haz uno a la vez: el siguiente se abre al aprobar el examen del anterior.'],
      ['.hero-cta', 'Tu siguiente paso', 'Este botón siempre te lleva a lo que te toca ahora. Arriba ves qué tienes que hacer.'],
      ['[data-sec="boost"]', 'Practica cuando quieras', 'En Boost entrenas escritura y memoria. En Assessment está el simulador de tickets.']];
    let k = 0, globo = null;
    const fin = () => { if (globo) globo.remove(); globo = null; window.removeEventListener('resize', mostrar); try { Elx.Store.set(KEY, '1'); } catch (e) {} };
    function mostrar() {
      if (globo) globo.remove();
      let t = null;
      while (k < pasos.length) { t = document.querySelector(pasos[k][0]); const rr = t && t.getBoundingClientRect(); if (rr && rr.width > 0 && rr.right > 0 && rr.left < innerWidth) break; t = null; k++; }
      if (!t) return fin();
      const r = t.getBoundingClientRect(), p = pasos[k];
      globo = document.createElement('div'); globo.className = 'tour'; globo.setAttribute('role', 'dialog'); globo.setAttribute('aria-label', p[1]);
      globo.innerHTML = '<b>' + esc(p[1]) + '</b><span>' + esc(p[2]) + '</span><div class="tour-f"><span class="small">' + (k + 1) + ' de ' + pasos.length + '</span><span class="row" style="gap:6px"><button class="btn btn-ghost btn-sm" data-t="saltar">Saltar</button><button class="btn btn-primary btn-sm" data-t="sig">' + (k === pasos.length - 1 ? 'Entendido' : 'Siguiente') + '</button></span></div>';
      document.body.appendChild(globo);
      const g = globo.getBoundingClientRect(), W = innerWidth;
      let left = r.right + 14, top = r.top + scrollY;
      if (left + g.width > W - 12) { left = Math.max(12, Math.min(W - g.width - 12, r.left)); top = r.bottom + scrollY + 12; globo.classList.add('abajo'); }
      globo.style.left = left + 'px'; globo.style.top = Math.max(12, top) + 'px';
      t.classList.add('tour-foco'); setTimeout(() => t.classList.remove('tour-foco'), 2400);
      globo.querySelector('[data-t="sig"]').addEventListener('click', () => { k++; if (k >= pasos.length) fin(); else mostrar(); });
      globo.querySelector('[data-t="saltar"]').addEventListener('click', fin);
      globo.querySelector('[data-t="sig"]').focus();
    }
    window.addEventListener('resize', mostrar);
    limpiezas.push(() => { if (globo) globo.remove(); window.removeEventListener('resize', mostrar); });
    setTimeout(mostrar, 700);
  }

  /* ---------- Lección ---------- */
  function vistaLeccion(el, v) {
    const m = moduloDe(v);
    if (!m || m.estado === 'bloqueado') { el.innerHTML = '<div class="empty">' + icon('lock') + '<p>Esta lección se desbloquea cuando apruebes el módulo anterior.</p></div>'; return; }
    const idx = m.lecciones.findIndex(l => l.id === v.id), l = m.lecciones[idx];
    const vid = youtubeId(l.youtube);
    const thr = S.reglas.porcentajeVideo;
    const prev = vecino(v, -1), next = vecino(v, 1);
    el.innerHTML = '<span class="eyebrow">Paso ' + pasoDe(m) + ' · ' + esc(m.titulo) + ' · ' + esc(grupoTxt(m)) + '</span>' + stepperModulo(m, { tipo: 'leccion', id: l.id }) +
      '<h1>' + esc(l.titulo) + '</h1>' +
      (vid ? '<div class="stack-sm"><div class="video" id="video"></div><div class="watch" id="watch"></div></div>' : '') +
      '<div class="guia" id="guia"></div>' +
      (l.contenido ? '<div class="prose">' + prosa(l.contenido) + '</div>' : '') +
      (l.imagenes.length ? '<div class="stack-sm"><h3>Material de apoyo</h3><div class="gallery">' + l.imagenes.map((u, i) => {
        const t = tipoImagen(u);
        if (t === 'lightshot-pagina') return '<figure><a class="link-card" href="' + esc(u) + '" target="_blank" rel="noopener">' + icon('ext') + '<span>Abrir captura ' + (i + 1) + ' en Lightshot</span></a></figure>';
        if (t !== 'directa') return '';
        return '<figure><button class="thumb" data-src="' + esc(u) + '" aria-label="Ampliar imagen ' + (i + 1) + '"><img src="' + esc(u) + '" alt="Imagen ' + (i + 1) + ' de la lección" loading="lazy"></button><figcaption>Imagen ' + (i + 1) + ' · toca para ampliar</figcaption></figure>';
      }).join('') + '</div></div>' : '') +
      '<div class="lesson-foot"><button class="btn btn-secondary" id="l-prev"' + (prev ? '' : ' disabled') + '>' + icon('left') + 'Anterior</button>' +
      '<button class="btn btn-primary" id="l-next"></button></div>';
    el.querySelectorAll('.thumb').forEach(b => b.addEventListener('click', () => lightbox(b.dataset.src)));
    el.querySelector('#l-prev').addEventListener('click', () => prev && ir(prev));

    const btn = el.querySelector('#l-next');
    let pct = l.pct || 0;
    const pintarBoton = () => {
      if (l.completada) { btn.disabled = !next; btn.innerHTML = next ? 'Siguiente' + icon('right') : 'Lección completada'; }
      else { const falta = vid && pct < thr; btn.disabled = falta; btn.innerHTML = icon('check') + 'Marcar como completada'; btn.title = falta ? 'Mira al menos el ' + thr + '% del video' : ''; }
    };
    let yaListo = !vid || pct >= thr;
    const pintarWatch = () => {
      const ok = !vid || pct >= thr;
      const w = el.querySelector('#watch');
      if (w) w.innerHTML = '<div class="bar' + (ok ? ' ok' : '') + '"><span style="width:' + pct + '%"></span></div><span class="num ' + (ok ? '' : 'muted') + '" style="' + (ok ? 'color:var(--ok);font-weight:700' : '') + '">' +
        (ok ? (l.completada ? 'Video visto ✓' : pct + '% · ¡Listo! Ya puedes marcarla') : 'Visto ' + pct + '% · necesitas ' + thr + '% para continuar') + '</span>';
      // Guía: qué hacer en esta pantalla
      const g = el.querySelector('#guia'), ultima = idx === m.lecciones.length - 1;
      const pasos = [[vid ? 'Mira el video' : 'Lee la lección', vid ? 'Mínimo ' + thr + '%' + (ok ? ' · hecho' : '') : 'Lee todo el contenido', ok],
        ['Marca como completada', l.completada ? 'Hecho' : 'Botón de abajo a la derecha', l.completada],
        ultima && m.examen.preguntas ? ['Presenta el examen', m.examen.preguntas + ' preguntas · nota mínima ' + S.reglas.notaMinima + '%', m.examen.aprobado] : ['Sigue con la próxima lección', (m.lecciones[idx + 1] || {}).titulo || 'Se abre sola al completar', false]];
      const on = pasos.findIndex(x => !x[2]);
      if (g) g.innerHTML = pasos.map((x, i) => '<div class="g ' + (x[2] ? 'ok' : i === on ? 'on' : '') + '"><span class="gn">' + (x[2] ? icon('check') : i + 1) + '</span><div><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></div></div>').join('');
      if (ok && !yaListo) { yaListo = true; btn.classList.add('late'); }
    };
    pintarBoton(); pintarWatch();
    if (yaListo && !l.completada) btn.classList.add('late');

    let ultimoEnvio = pct;
    const reportar = async (forzar) => {
      if (!forzar && pct - ultimoEnvio < 10 && !(pct >= thr && ultimoEnvio < thr)) return;
      ultimoEnvio = pct;
      try { const r = await call('progreso', { leccionId: l.id, pct }); S.ruta = r.ruta; } catch (e) { /* se reintenta en el próximo reporte */ }
    };
    const avanzar = nuevo => { if (nuevo <= pct) return; pct = Math.min(100, nuevo); pintarWatch(); pintarBoton(); reportar(false); };

    btn.addEventListener('click', async () => {
      if (l.completada) { if (next) ir(next); return; }
      btn.disabled = true;
      try {
        const r = await call('progreso', { leccionId: l.id, pct, completar: true });
        S.ruta = r.ruta;
        const n = vecino(v, 1);
        verCurso(v);
        leccionCompletada(n);
      } catch (e) { btn.disabled = false; manejar(e); }
    });

    if (vid) montarVideo(el.querySelector('#video'), vid, l.id, avanzar, () => reportar(true));
  }

  // Barra de avance del módulo: Lección 1 → Lección 2 → Examen
  function stepperModulo(m, v) {
    const items = m.lecciones.map((l, i) => ({ t: 'Lección ' + (i + 1), sub: l.titulo, ok: l.completada, on: v.tipo === 'leccion' && v.id === l.id }));
    if (m.examen.preguntas) items.push({ t: 'Examen', sub: m.examen.preguntas + ' preguntas', ok: m.examen.aprobado, on: v.tipo === 'examen' });
    return '<div class="stepper" aria-label="Avance del paso">' + items.map((x, i) => (i ? '<span class="st-l' + (items[i - 1].ok ? ' ok' : '') + '"></span>' : '') +
      '<span class="st' + (x.ok ? ' ok' : '') + (x.on ? ' on' : '') + '" title="' + esc(x.sub) + '"' + (x.on ? ' aria-current="step"' : '') + '><span class="b">' + (x.ok ? icon('check') : i + 1) + '</span><span class="st-t">' + esc(x.t) + (x.on ? '<small>' + esc(x.sub) + '</small>' : '') + '</span></span>').join('') + '</div>';
  }
  // «¡Lección completada!»: check animado, qué sigue y pasa solo en 3 s (salvo «Quedarme aquí»)
  function leccionCompletada(n) {
    const m = n && n.modId ? S.ruta.modulos.find(x => x._id === n.modId) : n && n.id ? moduloDe(n) : null;
    const sigTxt = !n ? 'Vuelve a tu camino para ver lo que sigue' : n.tipo === 'examen' ? 'Examen de ' + m.titulo : (m.lecciones.find(l => l.id === n.id) || {}).titulo || 'la próxima lección';
    const w = document.createElement('div'); w.className = 'lec-ok'; w.setAttribute('role', 'status');
    w.innerHTML = '<span class="lec-ok-ic">' + icon('check') + '</span><div class="grow"><b>¡Lección completada!</b><span>Ahora sigue: ' + esc(sigTxt) + '</span>' +
      '<div class="lec-ok-auto"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="none" stroke="#2a3040" stroke-width="4"/><circle class="lec-ok-ring" cx="18" cy="18" r="15" fill="none" stroke="#38CEA6" stroke-width="4" stroke-dasharray="94.2" transform="rotate(-90 18 18)"/></svg>' +
      '<span>Continúa en <b data-s>3</b> s</span><button class="lec-ok-link" data-q>Quedarme aquí</button><button class="lec-ok-go" data-y>Ir ahora</button></div></div>';
    document.body.appendChild(w);
    let s = 3; const tic = setInterval(() => { s--; const b = w.querySelector('[data-s]'); if (b) b.textContent = s; if (s <= 0) { cerrar(); ir(n || { tipo: 'inicio' }); } }, 1000);
    function cerrar() { clearInterval(tic); w.classList.add('fuera'); setTimeout(() => w.remove(), 250); }
    w.querySelector('[data-q]').addEventListener('click', cerrar);
    w.querySelector('[data-y]').addEventListener('click', () => { cerrar(); ir(n || { tipo: 'inicio' }); });
    limpiezas.push(() => { clearInterval(tic); w.remove(); });
  }

  /* Reproductor: cuenta solo los segundos realmente reproducidos (adelantar no suma) */
  let ytPromesa = null;
  function cargarYT() {
    if (ytPromesa) return ytPromesa;
    ytPromesa = new Promise((res, rej) => {
      if (window.YT && window.YT.Player) return res();
      const previo = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (previo) previo(); res(); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = rej; document.head.appendChild(s);
    });
    return ytPromesa;
  }
  function montarVideo(cont, vid, lecId, avanzar, alSalir) {
    const key = 'elx_w_' + lecId;
    let vistos = new Set();
    try { vistos = new Set(JSON.parse(Elx.Store.get(key) || '[]')); } catch (e) {}
    const guardar = () => Elx.Store.set(key, JSON.stringify([...vistos]));
    limpiezas.push(alSalir);

    if (window.ElxDemo) {
      // En la demo no se puede incrustar YouTube: se simula la reproducción
      const dur = 60; let t = 0, timer = null;
      cont.innerHTML = '<div class="video-sim"><button class="play" aria-label="Reproducir">' + icon('play') + '</button><b>Vista previa del reproductor</b>' +
        '<span class="small" style="opacity:.8;max-width:42ch">En la versión publicada aquí se ve el video de YouTube. En la demo, presiona reproducir para simularlo.</span>' +
        '<a class="small" style="color:#fff" href="https://www.youtube.com/watch?v=' + vid + '" target="_blank" rel="noopener">Abrir el video en YouTube</a></div>';
      const play = cont.querySelector('.play');
      play.addEventListener('click', () => {
        if (timer) { clearInterval(timer); timer = null; play.innerHTML = icon('play'); return; }
        play.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>';
        timer = setInterval(() => {
          vistos.add(t); t = (t + 1) % dur; guardar();
          avanzar(Math.round(vistos.size * 100 / dur));
          if (vistos.size >= dur) { clearInterval(timer); timer = null; play.innerHTML = icon('check'); }
        }, 80);
      });
      limpiezas.push(() => clearInterval(timer));
      return;
    }

    cont.innerHTML = '<div id="yt-' + lecId + '"></div>';
    let player = null, poll = null, vivo = true;
    limpiezas.push(() => { vivo = false; clearInterval(poll); try { player && player.destroy(); } catch (e) {} });
    cargarYT().then(() => {
      if (!vivo) return;
      player = new YT.Player('yt-' + lecId, {
        videoId: vid, playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onReady: () => {
            poll = setInterval(() => {
              if (!player || typeof player.getPlayerState !== 'function') return;
              if (player.getPlayerState() !== YT.PlayerState.PLAYING) return;
              const d = Math.floor(player.getDuration() || 0); if (!d) return;
              vistos.add(Math.floor(player.getCurrentTime())); guardar();
              avanzar(Math.round(Math.min(vistos.size, d) * 100 / d));
            }, 1000);
          },
          onStateChange: e => { if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) alSalir(); }
        }
      });
    }).catch(() => {
      cont.innerHTML = '<div class="video-sim"><b>No se pudo cargar el video</b><a style="color:#fff" href="https://www.youtube.com/watch?v=' + vid + '" target="_blank" rel="noopener">Abrirlo en YouTube</a></div>';
    });
  }

  /* ---------- Examen ---------- */
  function vistaExamenIntro(el, v) {
    const m = moduloDe(v);
    if (!m || m.estado === 'bloqueado') { el.innerHTML = '<div class="empty">' + icon('lock') + '<p>Este examen se desbloquea cuando apruebes el módulo anterior.</p></div>'; return; }
    const e = m.examen, faltan = m.lecciones.filter(l => !l.completada);
    let cuerpo;
    if (e.aprobado) cuerpo = '<div class="feedback ok">' + icon('check') + '<span class="body">Aprobaste este examen con <b>' + e.mejor + '%</b>.</span></div><div class="row">' + (vecino(v, 1) ? '<button class="btn btn-primary" id="x-next">Siguiente' + icon('right') + '</button>' : '') + '</div>';
    else if (m.estado === 'agotado') cuerpo = '<div class="feedback bad">' + icon('alert') + '<span class="body">Usaste tus ' + S.reglas.intentosMax + ' intentos. Tu mejor nota fue <b>' + (e.mejor || 0) + '%</b>. Tu supervisor puede habilitarte un nuevo intento.</span></div>';
    else if (faltan.length) cuerpo = '<div class="notice">Completa ' + (faltan.length === 1 ? 'la lección pendiente' : 'las ' + faltan.length + ' lecciones pendientes') + ' para habilitar el examen.</div><div class="row"><button class="btn btn-primary" id="x-pend">Ir a «' + esc(faltan[0].titulo) + '»' + icon('right') + '</button></div>';
    else cuerpo = '<div class="row"><button class="btn btn-primary" id="x-start">' + (e.intentos ? 'Intentar de nuevo' : 'Comenzar examen') + icon('right') + '</button></div>';
    el.innerHTML = '<span class="eyebrow">Paso ' + pasoDe(m) + ' · ' + esc(m.titulo) + ' · ' + esc(grupoTxt(m)) + '</span>' + stepperModulo(m, { tipo: 'examen' }) + '<h1>Examen: ' + esc(m.titulo) + '</h1>' +
      '<div class="stats"><div class="stat"><span class="small muted">Preguntas</span><b>' + e.preguntas + '</b></div><div class="stat"><span class="small muted">Nota mínima</span><b>' + S.reglas.notaMinima + '%</b></div><div class="stat"><span class="small muted">Intentos restantes</span><b>' + e.restantes + ' de ' + S.reglas.intentosMax + '</b></div></div>' +
      (e.intentos && !e.aprobado ? '<p class="muted">Tu mejor nota hasta ahora: <b class="num">' + (e.mejor || 0) + '%</b></p>' : '') +
      '<p class="muted">Todas las preguntas son de selección simple. Las preguntas y opciones cambian de orden en cada intento. Antes de enviar podrás revisar tus respuestas.</p>' + cuerpo;
    const b1 = el.querySelector('#x-start'); if (b1) b1.addEventListener('click', () => empezarExamen(el, m));
    const b2 = el.querySelector('#x-pend'); if (b2) b2.addEventListener('click', () => ir({ tipo: 'leccion', id: faltan[0].id }));
    const b3 = el.querySelector('#x-next'); if (b3) b3.addEventListener('click', () => ir(vecino(v, 1)));
  }
  async function empezarExamen(el, m) {
    el.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    let ex;
    try { ex = await call('examen', { moduloId: m._id }); } catch (e) { manejar(e); return verCurso(S.vista); }
    const resp = {};
    el.innerHTML = '<nav class="crumbs"><span>' + esc(m.titulo) + '</span><span>›</span><span>Examen</span></nav><h1>Examen del módulo</h1>' +
      '<p class="muted">Nota mínima ' + ex.notaMinima + '% · intento ' + (S.reglas.intentosMax - ex.restantes + 1) + ' de ' + S.reglas.intentosMax + '</p>' +
      ex.preguntas.map((p, i) => '<fieldset class="exam-q" data-q="' + esc(p.id) + '" style="margin:0"><h3><span class="n num">' + (i + 1) + '.</span><span>' + esc(p.texto) + '</span></h3><div class="options" role="radiogroup">' +
        p.opciones.map((o, j) => '<button type="button" class="option" role="radio" aria-checked="false" data-i="' + o.i + '"><span class="key">' + String.fromCharCode(65 + j) + '</span><span>' + esc(o.texto) + '</span></button>').join('') + '</div></fieldset>').join('') +
      '<div class="sticky-submit"><span class="small num" id="x-count">0 de ' + ex.preguntas.length + ' respondidas</span><div class="row"><button class="btn btn-ghost" id="x-cancel">Salir sin enviar</button><button class="btn btn-primary" id="x-send">Enviar examen</button></div></div>';
    const contar = () => { el.querySelector('#x-count').textContent = Object.keys(resp).length + ' de ' + ex.preguntas.length + ' respondidas'; };
    el.querySelectorAll('.exam-q').forEach(fs => fs.querySelectorAll('.option').forEach(b => b.addEventListener('click', () => {
      resp[fs.dataset.q] = Number(b.dataset.i);
      fs.classList.remove('missing');
      fs.querySelectorAll('.option').forEach(x => { const on = x === b; x.classList.toggle('selected', on); x.setAttribute('aria-checked', String(on)); });
      contar();
    })));
    el.querySelector('#x-cancel').addEventListener('click', async () => {
      if (!Object.keys(resp).length || await confirmar({ titulo: '¿Salir sin enviar?', texto: 'Perderás las respuestas marcadas. No se descuenta ningún intento.', ok: 'Salir', cancelar: 'Seguir respondiendo' })) verCurso(S.vista);
    });
    el.querySelector('#x-send').addEventListener('click', async () => {
      const faltan = ex.preguntas.filter(p => resp[p.id] == null);
      if (faltan.length) {
        faltan.forEach(p => el.querySelector('[data-q="' + CSS.escape(p.id) + '"]').classList.add('missing'));
        el.querySelector('[data-q="' + CSS.escape(faltan[0].id) + '"]').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return toast('Te faltan ' + faltan.length + (faltan.length === 1 ? ' pregunta' : ' preguntas') + ' por responder.', 'bad');
      }
      const ok = await confirmar({ titulo: '¿Enviar examen?', texto: 'Se usará 1 de tus ' + ex.restantes + ' intentos restantes.', ok: 'Enviar' });
      if (!ok) return;
      const b = el.querySelector('#x-send'); b.disabled = true; b.textContent = 'Enviando…';
      try {
        const r = await call('enviarExamen', { moduloId: m._id, respuestas: resp });
        S.ruta = r.ruta;
        if (r.ruta.completo && !S.asp.completadoFecha) S.asp.completadoFecha = new Date().toISOString();
        verCurso(S.vista);
        vistaResultadoExamen(app.querySelector('#inner'), m, r);
        window.scrollTo(0, 0);
      } catch (e) { b.disabled = false; b.textContent = 'Enviar examen'; manejar(e); }
    });
  }
  function anillo(nota, ok) {
    const r = 52, c = 2 * Math.PI * r, off = c * (1 - nota / 100);
    return '<svg class="score-ring" viewBox="0 0 120 120" role="img" aria-label="Nota ' + nota + '%"><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="var(--surface-2)" stroke-width="10"/>' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + (ok ? 'var(--ok)' : 'var(--bad)') + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="73" text-anchor="middle" font-family="Bebas Neue, Urbanist, sans-serif" font-size="38" font-weight="400" fill="var(--fg)">' + nota + '%</text></svg>';
  }
  function vistaResultadoExamen(el, m, r) {
    const siguiente = vecino({ tipo: 'examen', modId: m._id }, 1);
    el.innerHTML = '<nav class="crumbs"><span>' + esc(m.titulo) + '</span><span>›</span><span>Resultado</span></nav>' +
      '<div class="card score">' + anillo(r.nota, r.aprobado) + '<div class="stack-sm grow"><h1>' + (r.aprobado ? '¡Aprobaste!' : 'No alcanzaste la nota mínima') + '</h1>' +
      '<p class="muted">' + r.correctas + ' de ' + r.total + ' correctas · nota mínima ' + r.notaMinima + '%' + (!r.aprobado ? ' · te ' + (r.restantes === 1 ? 'queda 1 intento' : 'quedan ' + r.restantes + ' intentos') : '') + '</p>' +
      '<div class="row">' + (r.aprobado
        ? (r.ruta.completo ? '<button class="btn btn-primary" data-go="cert">Ver certificado' + icon('award') + '</button>' : siguiente ? '<button class="btn btn-primary" data-go="next">Continuar' + icon('right') + '</button>' : '<button class="btn btn-primary" data-go="home">Ir al inicio</button>')
        : (r.restantes ? '<button class="btn btn-secondary" data-go="repaso">Repasar lecciones</button><button class="btn btn-primary" data-go="retry">Intentar de nuevo</button>' : '<button class="btn btn-secondary" data-go="home">Ir al inicio</button>')) + '</div></div></div>' +
      (!r.aprobado && r.restantes === 0 ? '<div class="notice">Usaste todos tus intentos. Tu supervisor puede habilitarte uno nuevo.</div>' : '') +
      '<h2>Tus respuestas</h2>' + r.detalle.map((d, i) =>
        '<div class="exam-q"><h3><span class="n num">' + (i + 1) + '.</span><span>' + esc(d.texto) + '</span></h3>' +
        '<div class="feedback ' + (d.ok ? 'ok' : 'bad') + '">' + icon(d.ok ? 'check' : 'x') + '<div class="body stack-sm" style="gap:4px"><span>Tu respuesta: <b>' + esc(d.elegida) + '</b></span>' +
        (!d.ok && d.correcta ? '<span>Respuesta correcta: <b>' + esc(d.correcta) + '</b></span>' : '') +
        (d.explicacion ? '<span class="muted">' + esc(d.explicacion) + '</span>' : '') + '</div></div></div>').join('') +
      (!r.aprobado && r.restantes ? '<p class="small muted">Las respuestas correctas se muestran cuando apruebas o al terminar tus intentos.</p>' : '');
    celebrarExamen(m, r, siguiente);
    el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
      const g = b.dataset.go;
      if (g === 'next') ir(siguiente);
      else if (g === 'cert') ir({ tipo: 'certificado' });
      else if (g === 'home') ir({ tipo: 'inicio' });
      else if (g === 'repaso') ir({ tipo: 'leccion', id: m.lecciones[0].id });
      else if (g === 'retry') { const mm = moduloDe({ modId: m._id }); empezarExamen(app.querySelector('#inner'), mm); }
    }));
  }

  /* ---------- Celebraciones ---------- */
  function confeti(cont, n) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('div'); c.className = 'confeti'; c.setAttribute('aria-hidden', 'true');
    const col = ['#38CEA6', '#D71D5C', '#272883', '#F5C04A', '#ffffff'];
    for (let k = 0; k < (n || 70); k++) { const i = document.createElement('i'); i.style.left = (k * 37 % 100) + '%'; i.style.background = col[k % 5]; i.style.animationDelay = (k % 14) * 0.09 + 's'; i.style.animationDuration = (2.3 + (k % 5) * .3) + 's'; c.appendChild(i); }
    cont.appendChild(c);
  }
  function modalFiesta(html, alAbrir) {
    const w = document.createElement('div'); w.className = 'fiesta-wrap'; w.innerHTML = html;
    document.body.appendChild(w);
    const cerrar = () => { w.classList.add('fuera'); setTimeout(() => w.remove(), 220); document.removeEventListener('keydown', esc_); };
    const esc_ = e => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', esc_);
    w.addEventListener('click', e => { if (e.target === w) cerrar(); });
    w.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', cerrar));
    limpiezas.push(() => w.remove());
    if (alAbrir) alAbrir(w, cerrar);
    const f = w.querySelector('.btn-primary'); if (f) f.focus();
    return w;
  }
  // Al enviar un examen: «¡Felicidades!», hito al terminar «Para todos» o toda la ruta, o «¡Casi!»
  function celebrarExamen(m, r, siguiente) {
    const nombre = esc(S.asp.nombre.split(' ')[0]);
    const mm = S.ruta.modulos.find(x => x._id === m._id) || m;
    const sigMod = siguiente && siguiente.modId ? S.ruta.modulos.find(x => x._id === siguiente.modId) : siguiente && siguiente.id ? moduloDe(siguiente) : null;
    const irSig = () => siguiente ? ir(siguiente) : ir({ tipo: 'inicio' });
    if (r.aprobado) {
      const terminoBase = esComun(mm) && !S.ruta.modulos.some(x => esComun(x) && x.estado !== 'aprobado');
      if (r.ruta.completo || (terminoBase && sigMod && !esComun(sigMod))) {
        // Hito a pantalla completa
        const total = S.ruta.modulos.length + 1, hechos = S.ruta.modulos.filter(x => x.estado === 'aprobado').length;
        const nodos = Array.from({ length: total }, (_, i) => (i ? '<span class="h-ln' + (i <= hechos ? ' ok' : '') + '"></span>' : '') + '<span class="h-nd' + (i < hechos ? ' ok' : i === hechos ? ' go' : '') + '">' + (i < hechos ? icon('check') : i + 1) + '</span>').join('');
        const cel = celulaDe(S.asp.celula);
        return modalFiesta('<div class="hito" role="dialog" aria-modal="true" aria-labelledby="h-t"><small>¡HITO ALCANZADO!</small><h2 id="h-t">' + (r.ruta.completo ? '¡Completaste toda tu formación, ' + nombre + '!' : 'Terminaste la base que todo agente de CX necesita') + '</h2>' +
          '<p>' + (r.ruta.completo ? 'Aprobaste todos tus pasos. Ya puedes ver tu certificado y seguir practicando en Boost y Assessment.' : 'Ahora empieza lo propio de tu célula' + (cel ? ': <b>' + esc(cel.nombre) + '</b>' : '') + '.') + '</p>' +
          '<div class="h-track">' + nodos + '</div><div class="row" style="justify-content:center"><button class="btn btn-ghost h-sec" data-cerrar>Ver mi resultado</button>' +
          '<button class="btn btn-primary h-cta" data-y>' + (r.ruta.completo ? icon('award') + 'Ver certificado' : 'Empezar ' + esc(sigMod.titulo) + ' →') + '</button></div></div>',
          (w, cerrar) => { confeti(w.querySelector('.hito'), 90); w.querySelector('[data-y]').addEventListener('click', () => { cerrar(); r.ruta.completo ? ir({ tipo: 'certificado' }) : irSig(); }); });
      }
      return modalFiesta('<div class="fiesta" role="dialog" aria-modal="true" aria-labelledby="f-t"><div class="medalla">' + icon('award') + '</div><h2 id="f-t">¡Felicidades, ' + nombre + '!</h2>' +
        '<p class="muted">Completaste <b>' + esc(mm.titulo) + '</b>.' + (mm.descripcion ? ' ' + esc(mm.descripcion) : '') + '</p>' +
        '<div class="f-kp"><div><b class="ok num" data-contar="' + r.nota + '">' + r.nota + '</b><b class="ok">%</b><span>Tu nota</span></div><div><b class="num">' + r.correctas + '/' + r.total + '</b><span>Respuestas correctas</span></div><div><b class="num" data-contar="' + r.ruta.progreso + '">' + r.ruta.progreso + '</b><b>%</b><span>De tu camino</span></div></div>' +
        (sigMod ? '<div class="f-unl"><span class="f-lk">' + icon('check') + '</span><div class="grow"><small>DESBLOQUEASTE</small><b>Paso ' + pasoDe(sigMod) + ' · ' + esc(sigMod.titulo) + '</b></div><button class="btn btn-primary" data-y>Ir ahora →</button></div>' : '<button class="btn btn-primary" data-y>Volver a mi camino</button>') +
        '<button class="btn btn-ghost btn-sm" data-cerrar>Ver mis respuestas</button></div>',
        (w, cerrar) => { confeti(w); contarNumeros(w); w.querySelector('[data-y]').addEventListener('click', () => { cerrar(); irSig(); }); });
    }
    // No aprobó: motivador, con qué repasar
    const casi = r.nota >= r.notaMinima - 20;
    const malas = (r.detalle || []).map((d, i) => ({ d, i })).filter(x => !x.d.ok);
    return modalFiesta('<div class="fiesta casi" role="dialog" aria-modal="true" aria-labelledby="c-t"><div class="nota-anillo">' + anillo(r.nota, false) + '</div><h2 id="c-t">' + (casi ? '¡Casi! Te faltó poco' : 'Todavía no lo logras') + '</h2>' +
      '<p class="muted">Necesitas ' + r.notaMinima + '% para pasar. ' + (r.restantes ? 'Repasa esto y vuelve a intentarlo: te ' + (r.restantes === 1 ? 'queda <b>1 intento</b>' : 'quedan <b>' + r.restantes + ' intentos</b>') + '.' : 'Usaste todos tus intentos; tu supervisor puede habilitarte uno nuevo.') + '</p>' +
      (malas.length ? '<div class="f-rev"><h4>REPASA ESTO</h4>' + malas.slice(0, 5).map(x => '<div>' + icon('alert') + '<span>Pregunta ' + (x.i + 1) + ' · ' + esc(x.d.texto) + '</span></div>').join('') + '<span class="small muted">Vuelve a ver las lecciones de «' + esc(mm.titulo) + '».</span></div>' : '') +
      '<div class="row" style="justify-content:center"><button class="btn btn-secondary" data-rep>Repasar la lección</button>' + (r.restantes ? '<button class="btn btn-primary" data-ret>' + icon('refresh') + 'Intentar de nuevo</button>' : '<button class="btn btn-primary" data-cerrar>Entendido</button>') + '</div></div>',
      (w, cerrar) => {
        w.querySelector('[data-rep]').addEventListener('click', () => { cerrar(); ir({ tipo: 'leccion', id: mm.lecciones[0].id }); });
        const rt = w.querySelector('[data-ret]'); if (rt) rt.addEventListener('click', () => { cerrar(); empezarExamen(app.querySelector('#inner'), moduloDe({ modId: mm._id })); });
      });
  }

  /* ---------- Certificado ---------- */
  function vistaCertificado(el) {
    if (!S.ruta.completo) { el.innerHTML = '<div class="empty">' + icon('award') + '<p>El certificado aparece cuando apruebes todos los módulos.</p></div>'; return; }
    const cel = celulaDe(S.asp.celula);
    const notas = S.ruta.modulos.filter(m => m.examen.mejor != null).map(m => m.examen.mejor);
    const prom = notas.length ? Math.round(notas.reduce((a, b) => a + b, 0) / notas.length) : null;
    el.innerHTML = '<div class="cert"><div class="row-between"><span class="brand"><img class="brand-mark" src="img/logo-192.png" alt="Ridery" width="32" height="32"><span>Ridery Academy</span></span><span class="pill pill-ok">' + icon('check') + 'Completado</span></div>' +
      '<span class="eyebrow">Certificado de formación</span><div class="stack-sm"><span class="muted">Se certifica que</span><span class="name">' + esc(S.asp.nombre) + '</span>' +
      '<span class="muted">completó y aprobó la formación para agentes de CX de la célula <b style="color:var(--fg)">' + esc(cel ? cel.nombre : '') + '</b>.</span></div>' +
      '<hr class="divider"><div class="cert-grid"><div><span class="small muted">Cédula</span><b class="num">' + esc(S.asp.cedula) + '</b></div>' +
      '<div><span class="small muted">Módulos aprobados</span><b class="num">' + S.ruta.modulos.length + '</b></div><div><span class="small muted">Promedio</span><b class="num">' + (prom != null ? prom + '%' : '—') + '</b></div>' +
      '<div><span class="small muted">Fecha</span><b>' + fecha(S.asp.completadoFecha || new Date().toISOString()) + '</b></div></div></div>' +
      '<p class="muted">Tu resultado ya está disponible para tu supervisor. Te contactarán con los siguientes pasos para tu ingreso.</p>' +
      (!window.ElxDemo ? '<div class="row no-print"><button class="btn btn-secondary" id="c-print">' + icon('download') + 'Guardar como PDF</button></div>' : '');
    const p = el.querySelector('#c-print'); if (p) p.addEventListener('click', () => window.print());
  }

  /* ================= Boost ================= */
  function pagina(contenido) {
    app.innerHTML = topbar({}) + '<main class="page"><div class="page-inner" id="inner">' + contenido + '</div></main>';
    enlazarTop();
    return app.querySelector('#inner');
  }
  async function verBoost() {
    limpiar(); S.seccion = 'boost';
    const el = pagina('<div class="loading"><div class="spinner"></div></div>');
    let d;
    try { d = await call('boost'); } catch (e) { return manejar(e); }
    S.boost = d;
    const m = d.mecanografia, r = m.resultados || {};
    const meca = '<article class="boost-card"><div class="row-between"><span class="boost-ic">' + icon('keyboard') + '</span>' +
        (r.mejor != null ? (r.mejor >= m.meta ? '<span class="pill pill-ok">' + icon('check') + 'Meta alcanzada</span>' : '<span class="pill pill-warn">Meta: ' + m.meta + ' PPM</span>') : '<span class="pill">Sin intentos</span>') + '</div>' +
        '<div class="stack-sm" style="gap:4px"><h2>Mecanografía</h2><p class="muted small">Escribe respuestas reales de atención al cliente contra el reloj. Mide tu velocidad (palabras por minuto) y tu precisión.</p></div>' +
        '<div class="boost-stats"><div><span class="small muted">Mejor</span><b class="num">' + (r.mejor != null ? r.mejor : '—') + '</b><span class="small muted">PPM</span></div><div><span class="small muted">Meta</span><b class="num">' + m.meta + '</b><span class="small muted">PPM</span></div><div><span class="small muted">Intentos</span><b class="num">' + (r.intentos || 0) + '</b></div></div>' +
        '<button class="btn btn-primary" id="b-meca">' + icon('timer') + 'Practicar</button></article>';
    el.innerHTML = '<div class="stack-sm"><span class="eyebrow">Boost</span><h1>Entrena tus habilidades</h1><p class="muted" style="max-width:62ch">Actividades cortas para mejorar lo que más usa un agente de CX en su día a día. Practica cuando quieras: no afecta tu ruta de formación, pero tu equipo ve tu mejor resultado.</p></div>' +
      (m.activa && !(d.actividades || []).some(x => x.categoria === 'Escritura') ? '<div class="boost-grid">' + meca + '</div>' : '') +
      (window.ElxBoost && d.actividades && d.actividades.length ? [...new Set(d.actividades.map(x => x.categoria))].map(cat => '<section class="stack-sm"><h2>' + esc(cat) + '</h2><div class="boost-grid">' +
        (cat === 'Escritura' && m.activa ? meca : '') + d.actividades.filter(x => x.categoria === cat).map(window.ElxBoost.tarjeta).join('') + '</div></section>').join('') : '') +
      (!m.activa && !(d.actividades || []).length ? '<div class="card empty">' + icon('bolt') + '<p>Todavía no hay actividades activas. Vuelve pronto.</p></div>' : '');
    const b = el.querySelector('#b-meca'); if (b) b.addEventListener('click', () => verMecanografia());
    el.querySelectorAll('[data-boost]').forEach(x => x.addEventListener('click', () => {
      const act = d.actividades.find(a => a.id === x.dataset.boost);
      limpiar(); S.seccion = 'boost';
      const cont = pagina('');
      limpiezas.push(window.ElxBoost.salir);
      window.ElxBoost.jugar(act, { el: cont, call, volver: verBoost });
      window.scrollTo(0, 0);
    }));
  }

  function textoPractica(textos, segundos) {
    const largo = Math.max(400, segundos * 11);
    const pool = textos.slice().sort(() => Math.random() - .5);
    let t = '', i = 0;
    while (t.length < largo) { t += (t ? ' ' : '') + pool[i % pool.length]; i++; }
    return t;
  }
  function verMecanografia(durElegida) {
    limpiar(); S.seccion = 'boost';
    const m = S.boost.mecanografia, r = m.resultados || {};
    let dur = durElegida || m.duraciones[Math.min(1, m.duraciones.length - 1)];
    const etiquetaDur = d => d < 60 ? d + ' s' : (d / 60) + ' min';
    const el = pagina('');
    const pintarInicio = () => {
      el.innerHTML = '<nav class="crumbs"><a href="#" data-volver>Boost</a><span>›</span><span>Mecanografía</span></nav>' +
        '<div class="stack-sm"><h1>Mecanografía</h1><p class="muted" style="max-width:62ch">Copia el texto lo más rápido y exacto que puedas. El reloj arranca con tu primera tecla. Los errores se marcan en rojo y puedes corregirlos con la tecla de borrar.</p></div>' +
        '<div class="card stack"><div class="stack-sm"><span class="label">Duración</span><div class="seg" role="radiogroup">' + m.duraciones.map(d => '<button type="button" role="radio" aria-checked="' + (d === dur) + '" data-dur="' + d + '" class="' + (d === dur ? 'active' : '') + '">' + etiquetaDur(d) + '</button>').join('') + '</div></div>' +
        '<div class="boost-stats"><div><span class="small muted">Tu mejor marca</span><b class="num">' + (r.mejor != null ? r.mejor : '—') + '</b><span class="small muted">PPM</span></div><div><span class="small muted">Meta del equipo</span><b class="num">' + m.meta + '</b><span class="small muted">PPM</span></div><div><span class="small muted">Precisión esperada</span><b class="num">' + m.precisionMin + '%</b></div></div>' +
        '<div class="row"><button class="btn btn-primary" id="m-go">' + icon('keyboard') + 'Empezar</button></div></div>' +
        historialHTML(r);
      el.querySelector('[data-volver]').addEventListener('click', e => { e.preventDefault(); verBoost(); });
      el.querySelectorAll('[data-dur]').forEach(b => b.addEventListener('click', () => { dur = Number(b.dataset.dur); pintarInicio(); }));
      el.querySelector('#m-go').addEventListener('click', jugar);
    };
    const jugar = () => {
      const texto = textoPractica(m.textos, dur);
      el.innerHTML = '<nav class="crumbs"><a href="#" data-volver>Boost</a><span>›</span><span>Mecanografía · ' + etiquetaDur(dur) + '</span></nav>' +
        '<div class="type-head"><div class="type-timer num" id="t-reloj" aria-live="off">' + fmt(dur) + '</div><div class="type-live"><div><span class="small muted">PPM</span><b class="num" id="t-ppm">0</b></div><div><span class="small muted">Precisión</span><b class="num" id="t-prec">100%</b></div><div><span class="small muted">Errores</span><b class="num" id="t-err">0</b></div></div></div>' +
        '<div class="type-box" id="t-box" tabindex="-1"><div class="type-text" id="t-text">' + [...texto].map(c => '<span>' + esc(c) + '</span>').join('') + '</div>' +
        '<p class="type-hint" id="t-hint">Haz clic aquí y empieza a escribir</p>' +
        '<textarea id="t-in" class="type-input" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Escribe el texto"></textarea></div>' +
        '<div class="row"><button class="btn btn-secondary" id="t-reset">' + icon('refresh') + 'Reiniciar</button><button class="btn btn-ghost" id="t-salir">Terminar ahora</button></div>';
      el.querySelector('[data-volver]').addEventListener('click', e => { e.preventDefault(); verBoost(); });
      const inp = el.querySelector('#t-in'), box = el.querySelector('#t-box'), spans = el.querySelectorAll('#t-text span'), hint = el.querySelector('#t-hint');
      const reloj = el.querySelector('#t-reloj'), oPpm = el.querySelector('#t-ppm'), oPrec = el.querySelector('#t-prec'), oErr = el.querySelector('#t-err');
      let inicio = null, timer = null, terminado = false, previo = 0, teclas = 0, fallos = 0;
      const enfocar = () => { inp.focus({ preventScroll: true }); hint.hidden = true; };
      box.addEventListener('click', enfocar);
      ['paste', 'drop'].forEach(ev => inp.addEventListener(ev, e => { e.preventDefault(); toast('Aquí no se puede pegar texto: escríbelo.'); }));
      const estado = () => {
        const v = inp.value; let ok = 0;
        for (let i = 0; i < v.length; i++) if (v[i] === texto[i]) ok++;
        const seg = inicio ? Math.max(1, (Date.now() - inicio) / 1000) : 1;
        return { ok, escritos: v.length, errores: v.length - ok, ppm: inicio ? Math.round((ok / 5) / (seg / 60)) : 0, precision: teclas ? Math.max(0, Math.round((teclas - fallos) * 100 / teclas)) : 100, seg };
      };
      const pintarVivo = () => { const e = estado(); oPpm.textContent = e.ppm; oPrec.textContent = e.precision + '%'; oErr.textContent = e.errores; };
      const terminar = async () => {
        if (terminado) return; terminado = true; clearInterval(timer); inp.disabled = true;
        const e = estado();
        if (!inicio || e.escritos < 5) { toast('No alcanzaste a escribir. Intenta de nuevo.'); return pintarInicio(); }
        const usados = Math.min(dur, Math.round(e.seg));
        let resp = null;
        try { resp = await call('boostGuardar', { actividad: 'mecanografia', ppm: e.ppm, precision: e.precision, duracion: usados, errores: e.errores, caracteres: e.escritos }); S.boost.mecanografia.resultados = resp.resultados; } catch (x) { manejar(x); }
        resultado(e, usados, resp && resp.record);
      };
      inp.addEventListener('input', () => {
        if (terminado) return;
        if (!inicio) {
          inicio = Date.now();
          timer = setInterval(() => { const q = dur - Math.floor((Date.now() - inicio) / 1000); reloj.textContent = fmt(Math.max(0, q)); reloj.classList.toggle('low', q <= 10); pintarVivo(); if (q <= 0) terminar(); }, 250);
        }
        const v = inp.value;
        if (v.length > previo) { for (let i = previo; i < v.length; i++) { teclas++; if (v[i] !== texto[i]) fallos++; } }
        const desde = Math.min(previo, v.length), hasta = Math.max(previo, v.length) + 1;
        for (let i = Math.max(0, desde - 1); i < Math.min(spans.length, hasta + 1); i++) {
          spans[i].className = i < v.length ? (v[i] === texto[i] ? 'ok' : 'bad') : (i === v.length ? 'cur' : '');
        }
        previo = v.length;
        const cur = spans[v.length]; if (cur) { const top = cur.offsetTop - box.querySelector('#t-text').offsetTop; box.scrollTop = Math.max(0, top - 40); }
        pintarVivo();
        if (v.length >= texto.length) terminar();
      });
      spans[0] && (spans[0].className = 'cur');
      el.querySelector('#t-reset').addEventListener('click', () => { clearInterval(timer); jugar(); });
      el.querySelector('#t-salir').addEventListener('click', () => inicio ? terminar() : pintarInicio());
      limpiezas.push(() => clearInterval(timer));
      enfocar();
    };
    const resultado = (e, usados, record) => {
      const r2 = S.boost.mecanografia.resultados || {};
      const okMeta = e.ppm >= m.meta, okPrec = e.precision >= m.precisionMin;
      el.innerHTML = '<nav class="crumbs"><a href="#" data-volver>Boost</a><span>›</span><span>Resultado</span></nav>' +
        '<div class="card stack"><div class="row-between"><span class="eyebrow">Mecanografía · ' + etiquetaDur(dur) + '</span>' + (record ? '<span class="pill pill-ok">' + icon('award') + '¡Nuevo récord!</span>' : '') + '</div>' +
        '<div class="type-result"><div><b class="num">' + e.ppm + '</b><span>palabras por minuto</span></div><div><b class="num">' + e.precision + '%</b><span>precisión</span></div><div><b class="num">' + e.errores + '</b><span>errores sin corregir</span></div></div>' +
        '<div class="feedback ' + (okMeta && okPrec ? 'ok' : 'bad') + '">' + icon(okMeta && okPrec ? 'check' : 'alert') + '<span class="body">' +
        (okMeta && okPrec ? 'Cumpliste la meta del equipo: ' + m.meta + ' PPM con al menos ' + m.precisionMin + '% de precisión.' :
          !okMeta ? 'Te faltan ' + (m.meta - e.ppm) + ' PPM para la meta de ' + m.meta + '. Practica unos minutos al día y verás el avance.' :
          'Buena velocidad. Cuida la precisión: la meta es ' + m.precisionMin + '% y lograste ' + e.precision + '%.') + '</span></div>' +
        '<div class="row"><button class="btn btn-primary" id="r-otra">' + icon('refresh') + 'Intentar de nuevo</button><button class="btn btn-secondary" id="r-boost">Volver a Boost</button></div></div>' + historialHTML(r2);
      el.querySelector('[data-volver]').addEventListener('click', ev => { ev.preventDefault(); verBoost(); });
      el.querySelector('#r-otra').addEventListener('click', () => verMecanografia(dur));
      el.querySelector('#r-boost').addEventListener('click', verBoost);
    };
    pintarInicio();
  }
  const fmt = sg => Math.floor(sg / 60) + ':' + String(sg % 60).padStart(2, '0');
  function historialHTML(r) {
    const h = (r && r.historial) || [];
    if (!h.length) return '';
    return '<div class="stack-sm"><h3>Tus últimos intentos</h3><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Duración</th><th>PPM</th><th>Precisión</th><th>Errores</th></tr></thead><tbody>' +
      h.slice(0, 8).map(x => '<tr><td class="small">' + Elx.fechaHora(x.fecha) + '</td><td class="num">' + fmt(x.duracion) + '</td><td class="num"><b>' + x.ppm + '</b></td><td class="num">' + x.precision + '%</td><td class="num">' + x.errores + '</td></tr>').join('') + '</tbody></table></div></div>';
  }

  /* ================= Assessment (chat con el equipo) ================= */
  function burbuja(m, propio) {
    return '<div class="msg ' + (propio ? 'me' : 'them') + '" data-id="' + esc(m._id) + '">' + (!propio ? '<span class="msg-autor">' + esc(m.autor || 'Equipo') + '</span>' : '') +
      '<div class="msg-txt">' + esc(m.texto).replace(/\n/g, '<br>') + '</div><span class="msg-hora">' + new Date(m.fecha).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }) + '</span></div>';
  }
  function separadorDia(fecha) { return '<div class="msg-dia"><span>' + Elx.fecha(fecha) + '</span></div>'; }
  // Monta un chat con consulta periódica. opts: { lista, form, traer(desde), enviar(texto), propio(m), vacio }
  function montarChat(opts) {
    const vistos = new Set(); let ultimo = null, ultimoDia = null, vivo = true, t = null;
    const agregar = ms => {
      if (!ms.length) return;
      const abajo = opts.lista.scrollHeight - opts.lista.scrollTop - opts.lista.clientHeight < 80;
      const vacio = opts.lista.querySelector('.chat-vacio'); if (vacio) vacio.remove();
      let html = '';
      ms.forEach(m => {
        if (vistos.has(m._id)) return; vistos.add(m._id);
        const dia = String(m.fecha).slice(0, 10); if (dia !== ultimoDia) { html += separadorDia(m.fecha); ultimoDia = dia; }
        html += burbuja(m, opts.propio(m));
        if (!ultimo || String(m.fecha) > ultimo) ultimo = m.fecha;
      });
      if (html) { opts.lista.insertAdjacentHTML('beforeend', html); if (abajo || opts.forzarAbajo) opts.lista.scrollTop = opts.lista.scrollHeight; opts.forzarAbajo = false; }
    };
    const ciclo = async () => {
      if (!vivo) return;
      if (!document.hidden) { try { agregar((await opts.traer(ultimo)).mensajes); } catch (e) { if (e.status === 401) { vivo = false; return manejar(e); } } }
      t = setTimeout(ciclo, document.hidden ? 8000 : 2000);
    };
    opts.lista.innerHTML = '<div class="chat-vacio">' + icon('chat') + '<p>' + opts.vacio + '</p></div>';
    opts.forzarAbajo = true;
    ciclo();
    const ta = opts.form.querySelector('textarea'), btn = opts.form.querySelector('button');
    const ajustar = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
    ta.addEventListener('input', ajustar);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); opts.form.requestSubmit(); } });
    opts.form.addEventListener('submit', async e => {
      e.preventDefault();
      const texto = ta.value.trim(); if (!texto) return;
      btn.disabled = true;
      try { const r = await opts.enviar(texto); ta.value = ''; ajustar(); opts.forzarAbajo = true; agregar([r.mensaje]); } catch (x) { manejar(x); }
      btn.disabled = false; ta.focus();
    });
    return () => { vivo = false; clearTimeout(t); };
  }
  function verAssessment() {
    limpiar(); S.seccion = 'assessment'; S.noLeidos = 0;
    const el = pagina('<div class="stack-sm"><span class="eyebrow">Assessment</span><h1>Assessment</h1><p class="muted" style="max-width:62ch">Practica con tickets y órdenes como en un turno real, y habla con el equipo de Ridery cuando lo necesites.</p></div>' +
      '<section class="card sim-card" id="sim-card" aria-label="Simulador de tickets"><div class="loading" style="min-height:80px"><div class="spinner"></div></div></section>' +
      '<div class="stack-sm"><h2>Habla con el equipo</h2><p class="muted small" style="max-width:62ch">Dudas sobre la formación, seguimiento de tu proceso o tus evaluaciones. Te responden aquí mismo.</p></div>' +
      '<section class="chat card" aria-label="Chat con el equipo"><div class="chat-list" id="c-list" aria-live="polite"></div>' +
      '<form class="chat-form" id="c-form"><textarea class="textarea" rows="1" placeholder="Escribe un mensaje…" aria-label="Mensaje" maxlength="2000"></textarea><button class="btn btn-primary" type="submit" aria-label="Enviar">' + icon('send') + '<span class="hide-sm">Enviar</span></button></form>' +
      '<p class="small muted chat-nota">Enter para enviar · Shift + Enter para nueva línea</p></section>');
    pintarBadge();
    const parar = montarChat({ lista: el.querySelector('#c-list'), form: el.querySelector('#c-form'), vacio: 'Aún no hay mensajes. Escribe tu primera pregunta y el equipo te responderá aquí.',
      traer: desde => call('chat', { desde }), enviar: texto => call('chatEnviar', { texto }), propio: m => m.de === 'aspirante' });
    limpiezas.push(parar);
    pintarSimulador(el.querySelector('#sim-card'));
  }

  /* ---------- Simulador de tickets (js/simulador.js) ---------- */
  async function pintarSimulador(card) {
    if (!card || !window.ElxSimulador) { if (card) card.hidden = true; return; }
    let r;
    try { r = await call('simEstado'); } catch (e) { card.hidden = true; return; }
    if (!card.isConnected) return;
    const curso = r.niveles.find(n => n.enCurso);
    // Niveles recién desbloqueados (desde la última vez que se pintó) para avisar y resaltarlos
    const antes = S.simBloq || {}, nuevos = r.niveles.filter(n => antes[n.id] === true && !n.bloqueado);
    S.simBloq = Object.fromEntries(r.niveles.map(n => [n.id, n.bloqueado]));
    if (nuevos.length) toast('Nivel desbloqueado: ' + nuevos.map(n => n.etapa + ' · ' + n.nombre).join(', '));
    const pend = r.niveles.filter(n => !n.bloqueado && !n.aprobado && !n.enCurso);
    const nivelHTML = (n, k) => {
      const tocaYa = !curso && pend.find(x => x.ruta === n.ruta) === n;      // el siguiente que le toca en esa etapa
      const cls = n.enCurso ? 'go' : n.bloqueado ? 'lock' : n.aprobado ? 'ok' : tocaYa ? 'go' : '';
      const est = n.enCurso ? '<span class="sim-est go">En curso</span>' : n.bloqueado ? '<span class="sim-est lk">' + icon('lock') + 'Bloqueado</span>' : n.aprobado ? '<span class="sim-est ok">' + icon('check') + 'Logrado</span>' : tocaYa ? '<span class="sim-est go">Te toca</span>' : '';
      let btn;
      if (n.enCurso) btn = '<button class="btn btn-primary sim-cta" data-nivel="' + esc(n.id) + '">' + icon('play') + 'Continuar intento #' + n.intento + '</button>';
      else if (n.bloqueado) btn = '<button class="btn btn-secondary sim-cta" disabled>' + icon('lock') + 'Bloqueado</button>';
      else if (curso) btn = '<button class="btn btn-secondary sim-cta" disabled>Termina primero el nivel en curso</button>';
      else if (n.ilimitado || n.quedan) btn = '<button class="btn ' + (cls === 'go' ? 'btn-primary' : 'btn-secondary') + ' sim-cta" data-nivel="' + esc(n.id) + '">' + icon(n.usadas ? 'refresh' : 'play') +
        (n.aprobado ? 'Practicar de nuevo' : n.usadas ? 'Intentar de nuevo · #' + n.intento : 'Empezar') + '</button>';
      else btn = '<span class="pill pill-ok">' + icon('check') + 'Enviado</span>';
      const dots = n.usadas ? '<div class="sim-dots">' + Array.from({ length: Math.min(n.usadas, 8) }, (_, i) => '<i class="' + (n.aprobadoEn === i + 1 ? 'w' : 'f') + '"></i>').join('') + (n.usadas > 8 ? '<span>+' + (n.usadas - 8) + '</span>' : '') +
        '<span>' + n.usadas + (n.usadas === 1 ? ' intento' : ' intentos') + (n.aprobado ? '' : ' · aún no lo logras') + '</span></div>' : (n.bloqueado ? '' : '<div class="sim-dots"><span>' + (n.ilimitado ? 'Intentos sin límite' : n.quedan + ' intentos') + '</span></div>');
      return '<article class="sim-mc ' + cls + (nuevos.includes(n) ? ' nuevo' : '') + '" style="--i:' + k + '">' + est + '<div class="sim-nodo">' + String(k + 1).padStart(2, '0') + '</div>' +
        '<h3>' + esc(n.nombre) + '</h3><p class="small muted">' + esc(n.descripcion) + '</p>' +
        '<div class="sim-meta"><span>' + icon('chat') + n.tickets + ' tickets</span><span>' + icon('timer') + n.minutos + ' min</span></div>' +
        (n.aprobado ? '<div class="sim-logro">' + icon('award') + 'Lo lograste en el intento #' + n.aprobadoEn + '</div>' : '') + dots + btn + '</article>';
    };
    const ult = r.ultimas[0];
    // Zupper y Ridery van separados: cada grupo tiene sus etapas y una no depende de la otra
    const grupos = (r.grupos || []).filter(g => r.niveles.some(n => n.grupo === g.id));
    if (!grupos.some(g => g.id === S.simGrupo)) S.simGrupo = (curso && curso.grupo) || (grupos[0] || {}).id;
    const etapaHTML = ruta => { const ns = r.niveles.filter(n => n.ruta === ruta), h = ns[0].herramientasEtapa || [], ok = ns.filter(n => n.aprobado).length;
      return '<div class="sim-ruta"><div class="sim-etapa"><h3>' + esc(ns[0].etapa || ns[0].rutaNombre || ruta) + '</h3><div class="sim-herr">' + h.map(x => '<span class="sim-chip">' + esc(x) + '</span>').join('') + '</div>' +
        '<div class="sim-prog"><span>' + ok + ' de ' + ns.length + ' logrados</span><span class="sim-bar"><i style="--p:' + Math.round(ok / ns.length * 100) + '%"></i></span></div></div>' +
        '<div class="sim-path">' + ns.map(nivelHTML).join('') + '</div></div>'; };
    const g = grupos.find(x => x.id === S.simGrupo);
    card.innerHTML = '<div class="sim-card-in"><span class="boost-ic">' + icon('chat') + '</span><div class="stack-sm" style="gap:6px;flex:1;min-width:0"><h2>Simulador de tickets</h2>' +
      '<p class="muted small">Una bandeja igual a la que usarás en el trabajo: tickets por WhatsApp con sonido, motivo de contacto y estatus del ticket, junto a las herramientas de cada empresa. Zupper y Ridery van por separado: puedes avanzar en una sin terminar la otra. Usa computadora y activa el sonido.</p></div></div>' +
      (r.activo ? '<div class="sim-grupos" role="tablist" aria-label="Herramientas">' + grupos.map(x => '<button role="tab" aria-selected="' + (x.id === S.simGrupo) + '" class="sim-gtab' + (x.id === S.simGrupo ? ' act' : '') + '" data-grupo="' + esc(x.id) + '">' + esc(x.nombre) +
          (r.niveles.some(n => n.grupo === x.id && n.enCurso) ? ' <span class="pill pill-brand">En curso</span>' : '') + '</button>').join('') + '</div>' +
        (g ? '<div class="sim-gcont"><p class="small muted sim-gdesc">' + esc(g.descripcion) + '</p>' + [...new Set(r.niveles.filter(n => n.grupo === g.id).map(n => n.ruta))].map(etapaHTML).join('') + '</div>' : '')
        : '<span class="pill">No disponible por ahora</span>') +
      (ult ? '<p class="small muted">Último intento (' + esc(ult.nivel) + '): ' + Elx.fechaHora(ult.fecha) + ' · ' + ult.resueltos + '/' + ult.total + ' tickets atendidos. Tu resultado lo revisa el equipo.</p>' : '');
    card.querySelectorAll('[data-grupo]').forEach(b => b.addEventListener('click', () => { if (S.simGrupo === b.dataset.grupo) return; S.simGrupo = b.dataset.grupo; pintarSimulador(card); }));
    card.querySelectorAll('[data-nivel]').forEach(go => go.addEventListener('click', async () => {
      const n = r.niveles.find(x => x.id === go.dataset.nivel);
      if (!n.enCurso && !await briefing(n, r.niveles.filter(x => x.ruta === n.ruta).indexOf(n))) return;
      go.disabled = true;
      try {
        if (!n.enCurso) await window.ElxSimulador.cuenta(n.nombre, n.intento);
        await window.ElxSimulador.abrir({ call, nivel: n.id, alSalir: e => { if (e && e.status === 401) return manejar(e); if (S.seccion === 'assessment') pintarSimulador(document.getElementById('sim-card')); } });
      } catch (e) { manejar(e); }
      go.disabled = false;
    }));
  }
  // Instrucciones antes de empezar: objetivo, herramientas, reloj y cómo se evalúa. Hay que confirmar el sonido.
  function briefing(n, k) {
    return new Promise(resolve => {
      const w = document.createElement('div'); w.className = 'modal-wrap sim-brief-wrap';
      const herr = (n.herramientasEtapa || []).join(', ');
      const llegan = n.maxAbiertos === 1 ? 'Te llega un ticket a la vez.' : n.maxAbiertos ? 'Hasta ' + n.maxAbiertos + ' tickets abiertos a la vez.' : 'Los tickets llegan por tiempo, aunque no hayas terminado los anteriores.';
      const reglas = [(n.admin || n.panel ? 'Revisa ' + (n.panel ? 'la orden en el Panel Zupper' : 'el viaje, usuario o conductor en el Admin') + ' <b>antes</b> de responder.' : 'Lee bien lo que pide el cliente antes de responder.'),
        'Elige el motivo de contacto correcto' + (n.estados ? ' y el estatus indicado' : '') + ' y envía el ticket.', 'Tus clientes te califican Bien o Mal según cómo les respondes.'];
      w.innerHTML = '<div class="sim-brief" role="dialog" aria-modal="true" aria-labelledby="sb-t"><div class="sim-brief-top"><div class="sim-brief-lvl">' + String(k + 1).padStart(2, '0') + '</div><div><small>' + esc(n.etapa) + '</small><h2 id="sb-t">Nivel ' + esc(n.nombre) + '</h2></div>' +
        (n.ilimitado || n.usadas ? '<div class="sim-brief-it">INTENTO<b>#' + n.intento + '</b></div>' : '') + '</div>' +
        '<div class="sim-brief-b"><div class="sim-tiles"><div class="sim-tile"><span class="sim-tile-ic">' + icon('award') + '</span><b>Tu objetivo</b><span>Resolver ' + n.tickets + ' tickets de clientes. ' + esc(llegan) + '</span></div>' +
          '<div class="sim-tile"><span class="sim-tile-ic">' + icon('gear') + '</span><b>Herramientas</b><span>' + esc(herr || 'Zendesk') + '. Cámbialas con las pestañas de arriba.</span></div>' +
          '<div class="sim-tile"><span class="sim-tile-ic">' + icon('timer') + '</span><b>' + n.minutos + ' minutos</b><span>El reloj no se detiene aunque salgas.' + (n.abandono ? ' Si el cliente espera ' + Math.round(n.abandono / 60) + ' min sin respuesta, se va.' : '') + '</span></div></div>' +
          '<div class="sim-reglas"><h4>CÓMO TE EVALÚAN</h4>' + reglas.map(x => '<div>' + icon('check') + '<span>' + x + '</span></div>').join('') + '</div>' +
          '<label class="sim-check"><input type="checkbox" id="sb-ok"><span>Tengo el sonido activo y estoy en computadora</span></label></div>' +
        '<div class="sim-brief-pie"><button class="btn btn-secondary" data-no>Cancelar</button><button class="btn btn-primary" data-si disabled>' + icon('play') + (n.ilimitado || n.usadas ? 'Comenzar intento #' + n.intento : 'Comenzar') + '</button></div></div>';
      document.body.appendChild(w);
      const fin = v => { w.classList.add('saliendo'); setTimeout(() => w.remove(), 180); document.removeEventListener('keydown', esc_); resolve(v); };
      const esc_ = e => { if (e.key === 'Escape') fin(false); };
      document.addEventListener('keydown', esc_);
      const si = w.querySelector('[data-si]');
      w.querySelector('#sb-ok').addEventListener('change', e => { si.disabled = !e.target.checked; if (e.target.checked) si.focus(); });
      si.addEventListener('click', () => fin(true));
      w.querySelector('[data-no]').addEventListener('click', () => fin(false));
      w.addEventListener('click', e => { if (e.target === w) fin(false); });
      w.querySelector('#sb-ok').focus();
    });
  }

  if (!VISTA) Elx.barraDemo('admin.html' + (window.ElxDemo && !window.ELX_DEMO ? '?demo=1' : ''), 'Abrir panel admin');
  iniciar();
})();
