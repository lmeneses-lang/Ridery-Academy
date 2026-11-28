/* ============================================================
   Ridery Academy · Panel: guía «Armar paso a paso»
   Qué estructura lleva cada módulo y qué hay que grabar.
   Para cambiar duraciones, temas o preguntas de ejemplo, edita
   este archivo: cada pieza es un objeto sencillo.
   {cel} se reemplaza por el nombre de la célula.
   ============================================================ */
window.ElxArmar = {
  /* Reglas que valen para todos los videos */
  reglas: [
    'Un tema por video. Si se pasa del tiempo, divídelo en dos módulos.',
    'Graba la pantalla con tu voz y muestra el clic exacto: dónde entrar, qué buscar y qué revisar.',
    'Nunca muestres datos reales de usuarios o conductores (nombres, teléfonos, cédulas, cuentas). Usa datos de prueba o difumínalos.',
    'Súbelo a YouTube como «No listado» y copia el enlace.',
    'Cierra el video con un resumen de 3 ideas: de ahí salen las preguntas de práctica.'
  ],
  /* Cómo escribir las preguntas de práctica */
  preguntas: [
    'Entre 3 y 5 preguntas, cada una sobre algo que se dice o se muestra en el video.',
    '4 opciones por pregunta y una sola correcta. Las incorrectas deben sonar posibles.',
    'En «Por qué» explica la respuesta en una línea: el aspirante la lee al terminar.'
  ],

  /* Lo general: la base que ve cada aspirante antes de su célula */
  base: [
    { id: 'ridery', titulo: 'Ridery', minutos: '3 a 5', para: [],
      objetivo: 'Que el aspirante entienda qué es Ridery, a quién atiende CX y con qué herramientas.',
      incluir: ['Qué es Ridery y qué es Zupper (Zupper lo atiende Orders).', 'Los dos lados: usuarios (piden y pagan) y conductores (aceptan y cobran).', 'Las células de CX y qué casos atiende cada una.', 'Las plataformas: Zendesk, Admin, Office, Slack y Panel Zupper (solo Orders).'],
      descripcion: 'Qué es Ridery, cómo se organiza CX y qué plataformas usa el equipo.',
      ejemplos: [
        { texto: '¿A quiénes atiende el equipo de CX?', opciones: ['Solo a usuarios', 'Solo a conductores', 'A usuarios y conductores', 'Solo a empresas aliadas'], correcta: 2, explicacion: 'CX atiende a los dos lados de la plataforma.' },
        { texto: '¿Dónde llegan los tickets de los clientes?', opciones: ['Admin', 'Zendesk', 'Office', 'Slack'], correcta: 1, explicacion: 'Los tickets llegan y se responden en Zendesk.' },
        { texto: '¿Qué equipo usa el Panel Zupper?', opciones: ['Payments', 'Supply', 'Orders', 'Todos'], correcta: 2, explicacion: 'Zupper es otro negocio: lo atiende Orders.' }
      ] },
    { id: 'admin', titulo: 'Admin', minutos: '5 a 8', para: 'menos:ORDERS',
      objetivo: 'Que sepa moverse en el Admin y encontrar un viaje, un usuario y un conductor.',
      incluir: ['El menú: Trips (Waiting, Running, Completed, Cancelled y All Trips con «Trip History»).', 'Users para usuarios y Service Providers para conductores.', 'La diferencia entre ID de usuario e ID de conductor: buscar en el módulo equivocado muestra a otra persona.', 'Reviews, Trip Payment y Store: qué hay en cada uno.'],
      descripcion: 'Cómo moverte en el Admin y para qué sirve cada módulo.',
      ejemplos: [
        { texto: 'Un conductor te da su ID. ¿Dónde lo buscas?', opciones: ['Users', 'Service Providers', 'Reviews', 'Settings'], correcta: 1, explicacion: 'Los conductores están en Service Providers.' },
        { texto: 'Un viaje de hace dos años no sale en las listas. ¿Qué usas?', opciones: ['Waiting Requests', 'All Trips con «Trip History»', 'Reviews', 'Store'], correcta: 1, explicacion: 'Los viajes viejos salen en All Trips con «Trip History».' },
        { texto: 'Buscaste un ID y salió otra persona. ¿Qué pasó?', opciones: ['El sistema falló', 'Buscaste en el módulo equivocado', 'La persona cambió de nombre', 'Hay que reiniciar el Admin'], correcta: 1, explicacion: 'El ID de usuario y el de conductor son distintos.' }
      ] },
    { id: 'office', titulo: 'Office', minutos: '3 a 5', para: 'menos:ORDERS',
      objetivo: 'Que sepa para qué sirve Office y cómo cargar una queja o incidencia.',
      incluir: ['Qué queda registrado en Office: quejas, incidencias y reportes.', 'Cómo cargar una queja paso a paso.', 'Revisar si la persona ya tiene registros parecidos antes de cargar.'],
      descripcion: 'Qué es Office y cómo se cargan quejas e incidencias.',
      ejemplos: [
        { texto: 'Un usuario reporta que el conductor fue grosero. ¿Dónde queda la queja?', opciones: ['Zendesk', 'Office', 'Slack', 'Store'], correcta: 1, explicacion: 'Las quejas se cargan en Office.' },
        { texto: '¿Qué conviene revisar antes de cargar una queja?', opciones: ['Nada', 'Si ya tiene registros parecidos', 'La versión de la app', 'El clima'], correcta: 1, explicacion: 'Así ves si es reincidente.' }
      ] },
    { id: 'zupper', titulo: 'Panel Zupper', minutos: '4 a 6', para: ['ORDERS'],
      objetivo: 'Que el aspirante de Orders sepa leer una orden y qué hacer según su estatus.',
      incluir: ['Los tres estatus: comercio, entrega y pago.', 'El menú de cada orden: contactar, asignar repartidor, publicar en Shoppers, devolver o cancelar.', 'Qué hacer con una orden «No iniciada».'],
      descripcion: 'Cómo leer el Panel Zupper: estatus del comercio, de la entrega y del pago.',
      ejemplos: [
        { texto: 'Una orden sigue «No iniciada». ¿Qué haces primero?', opciones: ['Cancelarla', 'Contactar al comercio', 'Asignar repartidor', 'Nada'], correcta: 1, explicacion: 'Primero se contacta al comercio.' }
      ] }
  ],

  /* La formación de una célula: estas piezas en este orden */
  celula: [
    { id: 'bienvenida', titulo: 'Bienvenida a {cel}', minutos: '2 a 3',
      objetivo: 'Que el aspirante sepa qué atiende {cel}, con qué herramientas y a quién acudir.',
      incluir: ['Qué tipos de casos llegan a {cel} (con un ejemplo de cada uno).', 'Las herramientas que usa la célula y para qué.', 'A quién se escala y en qué casos.', 'El horario y los tiempos de respuesta esperados.'],
      descripcion: 'Qué casos atiende {cel} y con qué herramientas.',
      ejemplos: [
        { texto: '¿Cuál de estos casos atiende {cel}?', opciones: ['Escribe un caso de {cel}', 'Un caso de otra célula', 'Otro caso de otra célula', 'Un caso que no es de CX'], correcta: 0, explicacion: 'Explica por qué es de {cel}.' }
      ] },
    { id: 'proceso', titulo: 'Proceso principal de {cel}', minutos: '4 a 6',
      objetivo: 'Que pueda resolver el caso más común de {cel} de principio a fin.',
      incluir: ['Dónde llega el caso y cómo se reconoce.', 'Qué revisar y en qué herramienta, mostrando cada clic.', 'Qué responder (puedes mostrar la macro).', 'Cómo cerrar: tipificación y estado. Recuerda: no se cierra si el último mensaje es del cliente.'],
      descripcion: 'El caso más común de {cel}, de principio a fin.',
      ejemplos: [
        { texto: 'El último mensaje del ticket es del cliente. ¿Lo puedes marcar como resuelto?', opciones: ['Sí, si ya lo resolví', 'No: primero respondo y luego cierro', 'Sí, si es de noche', 'Solo si es un conductor'], correcta: 1, explicacion: 'Nunca se cierra un ticket con la última palabra del cliente.' }
      ] },
    { id: 'casos', titulo: 'Casos comunes de {cel}', minutos: '4 a 6',
      objetivo: 'Que reconozca los 3 a 5 casos que más se repiten y sepa qué hacer en cada uno.',
      incluir: ['Un caso por bloque: cómo llega, qué revisar y qué responder.', 'Los errores que más se cometen en cada uno.', 'Cuándo un caso parece de {cel} pero es de otra célula.'],
      descripcion: 'Los casos que más se repiten en {cel} y cómo resolverlos.',
      ejemplos: [] },
    { id: 'escalar', titulo: 'Escalamientos en {cel}', minutos: '3 a 4',
      objetivo: 'Que sepa cuándo y cómo escalar sin dejar al cliente sin respuesta.',
      incluir: ['Qué casos se escalan y a quién (canal de Slack o persona).', 'Qué información enviar al escalar.', 'Qué responderle al cliente mientras tanto.'],
      descripcion: 'Cuándo y cómo escalar un caso de {cel}.',
      ejemplos: [] }
  ]
};
