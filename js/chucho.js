/* ============================================================
   Ridery Academy · Panel: Chucho, el asistente que arma contigo
   Aparece cuando alguien se queda indeciso en una pantalla
   (mucho rato sin elegir, o va y viene). Al pulsarlo se abre a
   pantalla completa: conversa paso a paso y va armando el módulo
   a la derecha mientras respondes.
   Lo inicia js/admin.js con ElxChucho.iniciar({...}).
   ============================================================ */
(function () {
  'use strict';
  const { esc, icon, youtubeId, toast } = window.Elx;
  let O = null;          // opciones que pasa admin.js
  let vivo = null;       // conversación abierta (para cortarla al cerrar)
  const PARA = {};       // pantallas donde ya dijeron «Ahora no»
  const CHISTES = [
    'Dicen que soy el único del equipo que nunca deja un ticket sin responder… bueno, es que a mí no me escriben.',
    'No manejo, pero sé exactamente dónde está cada viaje.',
    'Prometo no cerrar nada con la última palabra del cliente. Palabra de Chucho.',
    'Tomé tanto café que ya me sé el Admin de memoria.',
    'Vengo armado: con paciencia y con plantillas.'
  ];
  const reducir = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const espera = ms => new Promise(r => setTimeout(r, reducir() ? 0 : ms));
  const PARE = { chucho: 'cerrado' };

  /* ---------- Avatar: el mismo Chucho de AdminCX (img/chucho.png) ---------- */
  function avatar(cls) { return '<span class="chucho-av ' + (cls || '') + '"><img src="img/chucho.png" alt=""></span>'; }
  // Dentro de AdminCX (E-learning) ya hay un Chucho: no se pinta otro. Se le avisa al de AdminCX y él abre este.
  const EMB = /[?&]embebido=1\b/.test(location.search) && window.parent !== window;
  const aPadre = (tipo, extra) => { try { window.parent.postMessage(Object.assign({ origen: 'ridery-academy', tipo }, extra || {}), '*'); } catch (e) {} };
  const avisados = {};

  /* ---------- Burbuja «¿No sabes qué hacer aquí?» ---------- */
  function textoBurbuja(c) {
    if (c.zona === 'armar' && c.celNombre) return '¿No sabes qué armar de ' + c.celNombre + '? Púlsame y lo armamos juntos, paso a paso.';
    if (c.zona === 'formacion' || c.zona === 'armar') return '¿No sabes qué hacer aquí? Púlsame y te ayudo a subir tu video o a armar el módulo.';
    if (c.zona === 'inicio') return '¿No sabes por dónde empezar? Púlsame y te ayudo con un paso a paso de lo que quieras hacer.';
    return '¿Te perdiste? Púlsame y te llevo justo a donde necesitas.';
  }
  function burbuja() {
    if (!O || document.querySelector('.chucho-full, .chucho-bur, .modal-wrap, .guia-ok')) return;
    const c = O.contexto();
    if (PARA[c.clave]) return;
    if (EMB) {   // el Chucho de AdminCX muestra el aviso; al pulsarlo nos pide abrir
      if (avisados[c.clave]) return; avisados[c.clave] = true;
      return aPadre('chucho-ayuda', { titulo: 'Hola, soy Chucho', texto: textoBurbuja(c), clave: c.clave });
    }
    const b = document.createElement('div'); b.className = 'chucho-bur'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Chucho te puede ayudar');
    b.innerHTML = '<button class="chucho-bur-av" data-abrir aria-label="Abrir a Chucho">' + avatar('saluda') + '</button><div class="chucho-bur-txt"><b>Hola, soy Chucho</b><span>' + esc(textoBurbuja(c)) + '</span>' +
      '<div class="row" style="gap:6px;margin-top:8px"><button class="btn btn-primary btn-sm" data-abrir>Sí, ayúdame</button><button class="btn btn-ghost btn-sm" data-no>Ahora no</button></div></div>';
    document.body.appendChild(b);
    b.querySelectorAll('[data-abrir]').forEach(x => x.addEventListener('click', () => { b.remove(); abrir(); }));
    b.querySelector('[data-no]').addEventListener('click', () => { PARA[c.clave] = true; b.classList.add('fuera'); setTimeout(() => b.remove(), 250); });
  }
  const quitarBurbuja = () => { const b = document.querySelector('.chucho-bur'); if (b) b.remove(); };

  /* ---------- Pantalla completa ---------- */
  function abrir() {
    if (!O) return;
    quitarBurbuja();
    const c = O.contexto();
    const w = document.createElement('div'); w.className = 'chucho-full'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Chucho');
    w.innerHTML = '<header class="chucho-top"><span class="chucho-top-av">' + avatar() + '</span><span class="grow"><b>Chucho</b><small>Te ayuda a armar la formación, paso a paso</small></span><button class="btn btn-secondary btn-sm" data-cerrar>' + icon('x') + 'Cerrar a Chucho</button></header>' +
      '<div class="chucho-cuerpo"><section class="chucho-chat"><div class="chucho-msgs" aria-live="polite"></div><div class="chucho-resp"></div></section>' +
      '<aside class="chucho-mod" aria-label="Tu módulo"><div class="chucho-mod-in"></div></aside></div>';
    document.body.appendChild(w); document.body.classList.add('chucho-abierto');
    if (EMB) aPadre('chucho-abierto');   // AdminCX agranda el e-learning a pantalla completa
    const conv = { w, cerrado: false, P: null };
    vivo = conv;
    const cerrar = () => { if (EMB) aPadre('chucho-cerrado'); conv.cerrado = true; vivo = null; w.classList.add('fuera'); document.body.classList.remove('chucho-abierto'); document.removeEventListener('keydown', tecla); setTimeout(() => w.remove(), 260); };
    const tecla = e => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', tecla);
    w.querySelector('[data-cerrar]').addEventListener('click', cerrar);
    conv.cerrar = cerrar;
    pintarModulo(conv);
    charla(conv, c).catch(e => { if (e !== PARE) { console.error(e); toast('Chucho se trabó. Ciérralo y ábrelo de nuevo.', 'bad'); } });
  }

  /* ---------- Piezas de la conversación ---------- */
  const msgs = conv => conv.w.querySelector('.chucho-msgs');
  const resp = conv => conv.w.querySelector('.chucho-resp');
  const vigila = conv => { if (conv.cerrado) throw PARE; };
  const bajar = conv => { const m = msgs(conv); m.scrollTo({ top: m.scrollHeight, behavior: reducir() ? 'auto' : 'smooth' }); };
  async function dice(conv, html, ms) {
    vigila(conv);
    const m = msgs(conv);
    const t = document.createElement('div'); t.className = 'ch-msg ch-el escribe'; t.innerHTML = '<span class="ch-pts"><i></i><i></i><i></i></span>';
    m.appendChild(t); bajar(conv);
    await espera(ms == null ? Math.min(1100, 380 + html.replace(/<[^>]+>/g, '').length * 9) : ms);
    vigila(conv);
    t.classList.remove('escribe'); t.innerHTML = html; bajar(conv);
  }
  function tuyo(conv, texto) {
    const d = document.createElement('div'); d.className = 'ch-msg ch-tu'; d.textContent = texto; msgs(conv).appendChild(d); bajar(conv);
  }
  // Botones de respuesta. ops: [{t, v, d}]
  function elige(conv, ops) {
    vigila(conv);
    return new Promise((ok, mal) => {
      const r = resp(conv);
      r.innerHTML = '<div class="ch-ops">' + ops.map((o, i) => '<button class="ch-op" style="--i:' + i + '" data-i="' + i + '"><span>' + esc(o.t) + (o.d ? '<small>' + esc(o.d) + '</small>' : '') + '</span>' + (o.pill ? '<em>' + esc(o.pill) + '</em>' : '') + '</button>').join('') + '</div>';
      r.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { const o = ops[Number(b.dataset.i)]; r.innerHTML = ''; tuyo(conv, o.eco || o.t); ok(o); }));
      const f = r.querySelector('[data-i]'); if (f) f.focus({ preventScroll: true });
      conv.cancelar = () => mal(PARE);
    });
  }
  // Campo de texto. { ph, largo, sugerencia, validar(v) -> mensaje de error o '', saltar }
  function escribe(conv, o) {
    vigila(conv);
    o = o || {};
    return new Promise((ok, mal) => {
      const r = resp(conv);
      r.innerHTML = (o.sugerencia ? '<button class="ch-sug" data-sug>' + icon('bolt') + '<span>Usar: «' + esc(o.sugerencia) + '»</span></button>' : '') +
        '<form class="ch-form">' + (o.largo ? '<textarea class="textarea" rows="2" placeholder="' + esc(o.ph || '') + '"></textarea>' : '<input class="input" placeholder="' + esc(o.ph || '') + '">') +
        '<button class="btn btn-primary" type="submit">' + icon('send') + '<span class="hide-sm">Enviar</span></button></form>' +
        (o.saltar ? '<button class="ch-saltar" data-saltar>' + esc(o.saltar) + '</button>' : '') + '<span class="ch-err" hidden></span>';
      const campo = r.querySelector('input, textarea'); campo.focus({ preventScroll: true });
      if (o.largo) campo.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); r.querySelector('form').requestSubmit(); } });
      const fin = v => { r.innerHTML = ''; tuyo(conv, v); ok(v); };
      r.querySelector('form').addEventListener('submit', e => {
        e.preventDefault(); const v = campo.value.trim();
        if (!v) { campo.focus(); return; }
        const er = o.validar ? o.validar(v) : '';
        if (er) { const s = r.querySelector('.ch-err'); s.hidden = false; s.textContent = er; campo.classList.add('ch-mal'); setTimeout(() => campo.classList.remove('ch-mal'), 400); return; }
        fin(v);
      });
      const sg = r.querySelector('[data-sug]'); if (sg) sg.addEventListener('click', () => fin(o.sugerencia));
      const sl = r.querySelector('[data-saltar]'); if (sl) sl.addEventListener('click', () => { r.innerHTML = ''; tuyo(conv, o.saltar); ok(''); });
      conv.cancelar = () => mal(PARE);
    });
  }
  // Tres respuestas incorrectas de una vez
  function tresIncorrectas(conv) {
    vigila(conv);
    return new Promise((ok, mal) => {
      const r = resp(conv);
      r.innerHTML = '<form class="ch-form ch-tres">' + [1, 2, 3].map(i => '<input class="input" placeholder="Incorrecta ' + i + '">').join('') + '<button class="btn btn-primary" type="submit">' + icon('send') + '<span class="hide-sm">Enviar</span></button></form><span class="ch-err" hidden></span>';
      const ins = [...r.querySelectorAll('input')]; ins[0].focus({ preventScroll: true });
      r.querySelector('form').addEventListener('submit', e => {
        e.preventDefault(); const v = ins.map(x => x.value.trim());
        if (v.filter(Boolean).length < 2) { const s = r.querySelector('.ch-err'); s.hidden = false; s.textContent = 'Necesito al menos dos incorrectas.'; return; }
        r.innerHTML = ''; tuyo(conv, v.filter(Boolean).join(' · ')); ok(v.filter(Boolean));
      });
      conv.cancelar = () => mal(PARE);
    });
  }

  /* ---------- El módulo que se va armando (panel derecho) ---------- */
  function pintarModulo(conv) {
    const P = conv.P, el = conv.w.querySelector('.chucho-mod-in');
    if (!P) { el.innerHTML = '<div class="chm-vacio">' + avatar('chico') + '<b>Aquí va a aparecer tu módulo</b><span>Mientras me respondes, lo voy armando.</span></div>'; return; }
    const vid = youtubeId(P.youtube || '');
    const n = P.preguntas.length;
    const paso = (ok, t) => '<li class="' + (ok ? 'ok' : '') + '">' + (ok ? icon('check') : '<i></i>') + t + '</li>';
    el.innerHTML = '<span class="eyebrow">Tu módulo · ' + esc(P.celNombre) + (P.existente ? ' · ya existe' : ' · nuevo') + '</span>' +
      '<div class="chm-card">' +
        '<div class="chm-video' + (vid ? ' con' : '') + '">' + (vid ? '<img src="https://i.ytimg.com/vi/' + esc(vid) + '/hqdefault.jpg" alt="" onerror="this.remove()">' : '') + '<span>' + icon('play') + '</span></div>' +
        '<div class="chm-txt"><b class="' + (P.titulo ? 'nuevo' : 'falta') + '">' + esc(P.titulo || 'Título del módulo') + '</b><p class="' + (P.descripcion ? 'nuevo' : 'falta') + '">' + esc(P.descripcion || 'Qué aprende el aspirante…') + '</p></div></div>' +
      '<ul class="chm-pasos">' + paso(!!P.titulo, 'Título') + paso(!!vid, 'Video') + paso(!!P.descripcion, 'Descripción breve') + paso(n >= 3, 'Preguntas de práctica (' + n + ' de 3 recomendadas)') + '</ul>' +
      (n ? '<div class="chm-ps">' + P.preguntas.map((p, i) => '<div class="chm-p' + (i === n - 1 && P.recienPregunta ? ' nuevo' : '') + '"><b>' + (i + 1) + '. ' + esc(p.texto) + '</b><ul>' + p.opciones.map((o, j) => '<li class="' + (j === p.correcta ? 'ok' : '') + '">' + esc(o) + '</li>').join('') + '</ul></div>').join('') + '</div>' : '');
    P.recienPregunta = false;
  }
  const actualiza = (conv, cambios) => { Object.assign(conv.P, cambios); pintarModulo(conv); };

  /* ---------- La conversación ---------- */
  async function charla(conv, c) {
    const nombre = String(O.usuario() || '').split(' ')[0];
    await espera(250);
    conv.w.querySelector('.chucho-top-av .chucho-av').classList.add('saluda');
    await dice(conv, '<b>¡Hola' + (nombre ? ', ' + esc(nombre) : '') + '! Soy Chucho.</b>', 500);
    await dice(conv, esc(CHISTES[Math.floor(Math.random() * CHISTES.length)]));
    if (!O.puedeEditar()) return otraCosa(conv, true);
    await dice(conv, 'Yo te voy a ayudar. Cuéntame: ¿qué quieres hacer?');
    const ops = [
      { k: 'video', t: 'Tengo un video y quiero subirlo', d: 'Lo armamos juntos: enlace, descripción y preguntas' },
      { k: 'grabar', t: 'Quiero armar un módulo y no sé qué grabar', d: 'Te digo qué debe tener y cuánto debe durar' },
      { k: 'preguntas', t: 'Quiero agregar preguntas a un módulo', d: 'Para ver si el aspirante prestó atención' },
      { k: 'otra', t: 'Otra cosa', d: 'Revisar postulaciones, chats, reglas…' }
    ];
    if (c.zona === 'aspirantes' || c.zona === 'panel') ops.unshift(ops.pop());
    const q = await elige(conv, ops);
    if (q.k === 'otra') return otraCosa(conv);
    const lugar = await pideCelula(conv, c);
    if (q.k === 'preguntas') return soloPreguntas(conv, lugar);
    const pz = await pidePieza(conv, lugar, c, q.k);
    if (q.k === 'grabar') {
      await dice(conv, 'Para <b>«' + esc(pz.titulo || 'tu tema') + '»</b> graba un video de <b>' + esc(pz.minutos) + ' minutos</b>, con la pantalla y tu voz.');
      await dice(conv, 'Tiene que mostrar esto, en este orden:<ol class="ch-ol">' + pz.incluir.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>');
      await dice(conv, '<b>Muy importante:</b> nada de datos reales de usuarios o conductores. Usa datos de prueba o difumínalos. Y súbelo a YouTube como «No listado».');
      const g = await elige(conv, [{ k: 'ya', t: 'Ya lo tengo grabado, sigamos' }, { k: 'copiar', t: 'Cópiame la guía para pasársela a quien graba' }, { k: 'luego', t: 'Lo grabo después' }]);
      if (g.k === 'copiar') { try { await navigator.clipboard.writeText(O.textoGuia(pz)); await dice(conv, 'Listo, la copié. Pégala en Slack o WhatsApp. Cuando tengas el video, vuelve a llamarme.'); } catch (e) { await dice(conv, 'No pude copiarla desde aquí, pero la tienes en «Armar paso a paso».'); } return despedida(conv, lugar); }
      if (g.k === 'luego') { await dice(conv, '¡Perfecto! Cuando lo tengas, búscame y seguimos desde aquí.'); return despedida(conv, lugar); }
    }
    return armarConVideo(conv, lugar, pz);
  }
  async function otraCosa(conv, soloIr) {
    await dice(conv, soloIr ? 'Te llevo a donde necesitas. ¿A dónde vamos?' : 'Dale. ¿A dónde te llevo?');
    const destinos = O.destinos();
    const d = await elige(conv, (EMB ? [{ k: 'buscar', t: 'Buscar un caso o una guía', d: 'El Chucho de siempre de AdminCX' }] : []).concat(destinos, [{ k: 'nada', t: 'Nada, gracias' }]));
    if (d.k === 'buscar') { await dice(conv, 'Te abro el buscador de siempre.', 400); await espera(400); conv.cerrar(); return aPadre('chucho-buscar'); }
    if (d.k === 'nada') { await dice(conv, '¡Aquí estoy si me necesitas!', 400); await espera(700); return conv.cerrar(); }
    await dice(conv, 'Vamos para allá…', 400); await espera(500);
    conv.cerrar(); O.ir(d.k);
  }
  async function pideCelula(conv, c) {
    const cels = O.celulas();
    if (c.cel) {
      const n = c.cel === O.COMUN ? 'la base (lo general)' : c.celNombre;
      await dice(conv, 'Veo que estás en <b>' + esc(n) + '</b>. ¿Es para ahí?');
      const r = await elige(conv, [{ k: 'si', t: 'Sí, es para ' + n }, { k: 'no', t: 'No, es para otra' }]);
      if (r.k === 'si') return { cel: c.cel, nombre: c.cel === O.COMUN ? 'la base' : c.celNombre };
    }
    await dice(conv, '¿Para quién es? ¿Lo general, que ven todos, o una célula?');
    const r = await elige(conv, [{ k: O.COMUN, t: 'Lo general (la base que ven todos)', d: 'Ridery, Admin, Office, Panel Zupper' }].concat(cels.map(x => ({ k: x.id, t: x.nombre }))));
    return { cel: r.k, nombre: r.k === O.COMUN ? 'la base' : r.t };
  }
  async function pidePieza(conv, lugar, c, que) {
    const { piezas, mods } = await O.piezas(lugar.cel, lugar.nombre);
    vigila(conv);
    if (c.pieza && c.cel === lugar.cel) {
      const pz = piezas.find(x => x.id === c.pieza);
      if (pz && !pz.otro) {
        await dice(conv, 'Estabas viendo <b>«' + esc(pz.titulo) + '»</b>. ¿Es esa?');
        const r = await elige(conv, [{ k: 'si', t: 'Sí, esa' }, { k: 'no', t: 'No, es otra' }]);
        if (r.k === 'si') return Object.assign(pz, { _mod: O.moduloDePieza(pz, mods) });
      }
    }
    await dice(conv, que === 'grabar' ? '¿Qué quieres mostrar? Así va ' + esc(lugar.nombre === 'la base' ? 'la base' : 'una célula') + ', en orden:' : '¿De qué trata tu video?');
    const r = await elige(conv, piezas.map((pz, i) => ({ k: pz.id, t: pz.otro ? 'Otro tema' : (i + 1) + '. ' + pz.titulo, d: pz.otro ? 'Algo que no está en la lista' : pz.minutos + ' min', pill: pz.otro ? '' : O.estado(O.moduloDePieza(pz, mods)) })));
    const pz = piezas.find(x => x.id === r.k);
    return Object.assign(pz, { _mod: O.moduloDePieza(pz, mods) });
  }
  async function armarConVideo(conv, lugar, pz) {
    const ex = pz._mod;
    conv.P = { cel: lugar.cel, celNombre: lugar.nombre === 'la base' ? 'Base' : lugar.nombre, titulo: '', youtube: '', descripcion: '', preguntas: ex && ex.examen ? JSON.parse(JSON.stringify(ex.examen.preguntas || [])) : [], existente: ex || null, pieza: pz };
    pintarModulo(conv);
    if (ex) await dice(conv, 'Ese módulo ya existe, así que lo voy a completar. Míralo a la derecha.');
    else await dice(conv, '¡Perfecto! Empecemos. A la derecha vas a ver tu módulo armándose.');
    // Video
    await dice(conv, 'Pégame el enlace de YouTube de tu video.');
    const yt = await escribe(conv, { ph: 'https://www.youtube.com/watch?v=…', validar: v => youtubeId(v) ? '' : 'Ese enlace no lo reconozco. En YouTube toca «Compartir» y copia el enlace.' });
    actualiza(conv, { youtube: yt });
    await dice(conv, '¡Lo veo! Ya lo puse en tu módulo.', 500);
    // Título
    const sugT = ex ? ex.titulo : pz.titulo;
    if (sugT) {
      await dice(conv, '¿Le dejamos el título <b>«' + esc(sugT) + '»</b>?');
      const r = await elige(conv, [{ k: 'si', t: 'Sí, así está bien' }, { k: 'no', t: 'Le pongo otro' }]);
      if (r.k === 'si') actualiza(conv, { titulo: sugT });
    }
    if (!conv.P.titulo) { await dice(conv, '¿Cómo se llama el módulo?'); actualiza(conv, { titulo: await escribe(conv, { ph: 'Ej. Cuentas bancarias de conductores' }) }); }
    // Descripción
    await dice(conv, 'En una o dos frases: ¿qué aprende el aspirante con este video?');
    actualiza(conv, { descripcion: (await escribe(conv, { ph: 'Ej. Cómo leer la wallet de un conductor y explicar su saldo.', largo: true, sugerencia: (ex && ex.descripcion) || pz.descripcion || '' })).slice(0, 400) });
    await dice(conv, 'Anotado.', 350);
    await preguntas(conv);
    return guardar(conv, lugar);
  }
  async function soloPreguntas(conv, lugar) {
    const mods = await O.modulos(lugar.cel); vigila(conv);
    if (!mods.length) { await dice(conv, esc(lugar.nombre === 'la base' ? 'La base' : lugar.nombre) + ' todavía no tiene módulos. Armemos uno primero.'); const pz = await pidePieza(conv, lugar, {}, 'video'); return armarConVideo(conv, lugar, pz); }
    await dice(conv, '¿A qué módulo le agregamos preguntas?');
    const r = await elige(conv, mods.map((m, i) => ({ k: m._id, t: (i + 1) + '. ' + m.titulo, pill: ((m.examen && m.examen.preguntas) || []).length + ' preguntas' })));
    const m = mods.find(x => x._id === r.k);
    conv.P = { cel: lugar.cel, celNombre: lugar.nombre === 'la base' ? 'Base' : lugar.nombre, titulo: m.titulo, youtube: (m.lecciones[0] || {}).youtube || '', descripcion: m.descripcion || '', preguntas: JSON.parse(JSON.stringify((m.examen && m.examen.preguntas) || [])), existente: m, pieza: {} };
    pintarModulo(conv);
    await preguntas(conv);
    return guardar(conv, lugar);
  }
  async function preguntas(conv) {
    const P = conv.P, ejemplos = (P.pieza && P.pieza.ejemplos) || [];
    await dice(conv, 'Ahora lo importante: <b>preguntas para saber si prestó atención</b>. Vamos de a una' + (P.preguntas.length ? ' (ya tiene ' + P.preguntas.length + ')' : '') + '.');
    let k = 0;
    while (true) {
      const n = P.preguntas.length + 1;
      await dice(conv, '<b>Pregunta ' + n + ':</b> ¿qué le preguntamos? Piensa en algo que se dice o se muestra en el video.');
      const ej = ejemplos[k];
      const texto = await escribe(conv, { ph: 'Ej. ¿Dónde buscas el ID de un conductor?', sugerencia: ej && !P.preguntas.some(p => p.texto === ej.texto) ? ej.texto : '' });
      const usaEj = ej && texto === ej.texto;
      let correcta, malas, porque;
      if (usaEj) {
        await dice(conv, 'Esa es de mis ejemplos: ya traigo las opciones. Revísalas a la derecha.');
        correcta = ej.opciones[ej.correcta]; malas = ej.opciones.filter((_, j) => j !== ej.correcta); porque = ej.explicacion;
      } else {
        await dice(conv, '¿Cuál es la respuesta <b>correcta</b>?');
        correcta = await escribe(conv, { ph: 'La respuesta correcta' });
        await dice(conv, 'Ahora dame <b>3 respuestas incorrectas</b> que suenen posibles, para que no sea tan fácil.');
        malas = await tresIncorrectas(conv);
        await dice(conv, '¿Por qué es la correcta? En una línea. El aspirante lo lee al terminar.');
        porque = await escribe(conv, { ph: 'Ej. Los conductores están en Service Providers.', saltar: 'Saltar este paso' });
      }
      // la correcta en una posición al azar para que no sea siempre la A
      const pos = Math.floor(Math.random() * (malas.length + 1));
      const opciones = malas.slice(); opciones.splice(pos, 0, correcta);
      P.preguntas.push({ texto, opciones, correcta: pos, explicacion: porque || '' }); P.recienPregunta = true; pintarModulo(conv);
      k++;
      const total = P.preguntas.length;
      await dice(conv, total >= 3 ? '¡Ya van ' + total + '! ¿Agregamos otra o lo dejamos así?' : 'Lista la pregunta ' + total + '. Te recomiendo al menos 3.', 500);
      const r = await elige(conv, total >= 3 ? [{ k: 'otra', t: 'Otra pregunta' }, { k: 'ya', t: 'Ya está, vamos a guardarlo' }] : [{ k: 'otra', t: 'Vamos con la ' + (total + 1) }, { k: 'ya', t: 'Así está bien' }]);
      if (r.k === 'ya') break;
    }
  }
  async function guardar(conv, lugar) {
    const P = conv.P;
    await dice(conv, 'Así quedó tu módulo. Míralo a la derecha. ¿Lo guardo?');
    while (true) {
      const r = await elige(conv, [{ k: 'si', t: 'Sí, guárdalo' }, { k: 'titulo', t: 'Cambiar el título' }, { k: 'desc', t: 'Cambiar la descripción' }].concat(P.preguntas.length ? [{ k: 'quitar', t: 'Quitar la última pregunta' }] : []));
      if (r.k === 'titulo') { await dice(conv, '¿Qué título le ponemos?'); actualiza(conv, { titulo: await escribe(conv, { ph: P.titulo }) }); await dice(conv, 'Cambiado. ¿Lo guardo?', 400); continue; }
      if (r.k === 'desc') { await dice(conv, '¿Qué descripción le ponemos?'); actualiza(conv, { descripcion: (await escribe(conv, { ph: P.descripcion, largo: true })).slice(0, 400) }); await dice(conv, 'Cambiada. ¿Lo guardo?', 400); continue; }
      if (r.k === 'quitar') { P.preguntas.pop(); pintarModulo(conv); await dice(conv, 'Quitada. ¿Lo guardo?', 400); continue; }
      break;
    }
    await dice(conv, 'Guardando…', 300);
    try { await O.guardar(P); }
    catch (e) { await dice(conv, 'Uy, no se pudo guardar: ' + esc(e.message || 'error') + '. Revisa e intenta otra vez.'); return guardar(conv, lugar); }
    vigila(conv);
    conv.w.querySelector('.chucho-mod').classList.add('guardado');
    conv.w.querySelector('.chucho-top-av .chucho-av').classList.add('salta');
    await dice(conv, '<b>¡Listo! Tu módulo ya está en ' + esc(lugar.nombre) + '.</b> Los aspirantes lo verán en su camino, en orden.');
    return despedida(conv, lugar);
  }
  async function despedida(conv, lugar) {
    const r = await elige(conv, [{ k: 'otro', t: 'Armemos otro' }, { k: 'fin', t: 'Eso es todo, gracias Chucho' }]);
    if (r.k === 'otro') { conv.P = null; pintarModulo(conv); conv.w.querySelector('.chucho-mod').classList.remove('guardado'); msgs(conv).innerHTML = ''; return charla(conv, Object.assign(O.contexto(), { cel: lugar.cel, celNombre: lugar.nombre })); }
    await dice(conv, '¡Un placer! Aquí estoy cuando me necesites.', 400);
    await espera(900); conv.cerrar(); O.alTerminar();
  }

  /* ---------- Indecisión: mucho rato sin elegir o ir y venir ---------- */
  let ultimo = Date.now(), vueltas = [];
  function actividad() { ultimo = Date.now(); }
  function volvio() { const t = Date.now(); vueltas = vueltas.filter(x => t - x < 45000).concat(t); if (vueltas.length >= 3) { vueltas = []; burbuja(); } }
  function iniciar(opciones) {
    O = opciones;
    if (EMB) window.addEventListener('message', e => {
      const d = e.data || {};
      if (e.source !== window.parent || d.origen !== 'admincx') return;
      if (d.tipo === 'chucho-abrir' && !vivo) abrir();
      else if (d.tipo === 'chucho-ahora-no' && d.clave) PARA[d.clave] = true;
    });
    // Solo cuentan las decisiones (clics y teclas): mover el mouse sin elegir es justamente estar indeciso
    ['click', 'keydown'].forEach(e => document.addEventListener(e, actividad, { passive: true }));
    setInterval(() => {
      if (!O || document.hidden || vivo) return;
      if (Date.now() - ultimo > (O.esperaMs || 30000)) { ultimo = Date.now(); burbuja(); }
    }, 2000);
  }
  window.ElxChucho = { iniciar, abrir, burbuja, volvio, quitarBurbuja, embebido: EMB };
})();
