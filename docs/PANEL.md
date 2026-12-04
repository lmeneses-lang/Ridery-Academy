# Panel del equipo: paso a paso y menú agrupado (v16)

Todo está en `js/admin.js` (funciones `guiado`, `pasoGuia`, `guiaCrumbs`, `guardadoGuia` y el menú `GRUPOS`) y en `css/styles.css` (al final, secciones «Panel · menú agrupado» y «Paso a paso · animaciones»).

## Paso a paso: «¿Qué quieres hacer hoy?»

- Es lo primero que se ve al entrar al panel.
- **Paso 1** (tarjetas flotantes): Modificar la formación · Revisar a los aspirantes · Ajustar el panel.
- **Paso 2** (lista): qué exactamente.
  - Formación: agregar o cambiar un video, cambiar el texto de una lección, agregar una lección, cambiar un examen, crear un módulo, elegir qué células ven un módulo de la base, cambiar el orden.
  - Aspirantes: postulaciones, chats de Assessment, simulador, métricas.
  - Panel: formulario, Boost, reglas, células, usuarios.
- **Formación** sigue con ¿De qué célula? → ¿En qué módulo? → ¿En qué lección? y abre el editor justo en el campo que toca. El campo queda marcado en verde, con una indicación arriba.
- **Al guardar** sale un check que se dibuja («Video guardado» o «Módulo guardado») y vuelve a «¿Qué quieres hacer hoy?».
- **Arriba:**
  - el camino recorrido; cada parte se puede tocar para volver a ese paso;
  - una barra verde que se llena según avanzas;
  - el botón «Salir del paso a paso · configurar manual».
- Cada rol ve solo las opciones que le permite su perfil.

## Modo manual: menú agrupado

- Formación (Contenido, Boost) · Assessment (Chats, Simulador) · Aspirantes y equipo (Postulaciones, Formulario, Métricas, Usuarios del panel) · Ajustes (Reglas, Células).
- Solo se despliegan los submódulos del grupo abierto.
- El botón «¿Qué quieres hacer hoy?» arriba del menú vuelve al paso a paso.

## Animaciones

- Tarjetas que flotan desfasadas y se levantan al pasar el mouse. Filas que entran una tras otra, con línea verde y el ícono que gira un poco.
- Entre pasos, la pantalla entra deslizándose: desde la derecha al avanzar, desde la izquierda al volver.
- Todas duran menos de medio segundo (salvo el flotar) y se apagan con «reducir movimiento».

## Armar paso a paso (v17)

Sirve para quien arma la formación por primera vez (analista o supervisor): le dice qué estructura lleva, qué grabar y cuánto debe durar cada video.

- **Dónde está:**
  - en «¿Qué quieres hacer hoy?», el recuadro «¿Primera vez armando la base, una célula o un proceso? Pulsa aquí» (la primera vez dice «Nuevo» y late);
  - en Modificar la formación, la opción «Armar la base o una célula desde cero»;
  - en el menú manual, «Armar la base o una célula».
- **Pasos:**
  1. ¿Qué quieres armar? → Lo general (la base) o La formación de una célula (y cuál).
  2. ¿Qué quieres mostrar? → Las piezas en orden, cada una con su duración y su estado: Por armar, Le falta el video, Le faltan preguntas o Listo.
     - Base: Ridery · Admin · Office · Panel Zupper.
     - Célula: Bienvenida · Proceso principal · Casos comunes · Escalamientos.
     - Siempre hay «Otro tema».
  3. **Antes de grabar:** objetivo, duración, formato, qué debe incluir el video, reglas para todos los videos (entre ellas, no mostrar datos reales) y qué se agrega después. El botón «Copiar la guía para quien graba» la deja lista para pegar en Slack o WhatsApp.
  4. **Video, descripción y preguntas:** título, enlace de YouTube, descripción breve y preguntas de práctica de selección (4 opciones, la correcta marcada y el porqué). Hay preguntas de ejemplo para empezar.
- **Al guardar:**
  - crea el módulo o, si ya existe, lo actualiza;
  - las preguntas quedan como el examen del módulo;
  - vuelve a la lista de piezas.
- **Para cambiar las duraciones, los temas o las preguntas de ejemplo**, edita `js/armar-guia.js`.

## Chucho (v18)

Asistente que aparece cuando alguien se queda indeciso en el panel. Todo está en `js/chucho.js`; `js/admin.js` le pasa el contexto y cómo guardar.

- **Cuándo aparece:** si pasan 30 segundos sin un clic ni una tecla, o si la persona se devuelve 3 veces en menos de 45 segundos. Sale abajo a la derecha: «Hola, soy Chucho. ¿No sabes qué hacer aquí? Púlsame…».
  - El texto depende de la pantalla. Por ejemplo, en las piezas de Payments dice «¿No sabes qué armar de Payments?».
  - Con «Ahora no» no vuelve a salir en esa pantalla.
- **Al pulsarlo** se abre a pantalla completa:
  - a la izquierda, la conversación;
  - a la derecha, «Tu módulo», que se va armando con cada respuesta.
- **Saluda con un chiste y pregunta qué quieres hacer:**
  - Tengo un video y quiero subirlo.
  - Quiero armar un módulo y no sé qué grabar: dice la duración, qué incluir y las reglas, y puede copiar la guía.
  - Quiero agregar preguntas a un módulo.
  - Otra cosa: lleva a postulaciones, chats, reglas, etc.
- **Sabe dónde estabas.** Si estabas en Payments o en una pieza, pregunta «¿Es para Payments?» o «¿Es esa?».
- **Arma el módulo pidiendo una cosa a la vez:**
  1. el enlace (lo valida);
  2. el título (sugiere uno);
  3. la descripción (sugiere una);
  4. las preguntas, de una en una: la pregunta, la correcta, 3 incorrectas y el porqué. La correcta queda en una posición al azar.
- **Antes de guardar** deja cambiar el título o la descripción, o quitar la última pregunta. Si la pieza ya existía, la completa.
- **Para cambiar los chistes**, edita `CHISTES` al inicio de `js/chucho.js`. El dibujo de Chucho es la función `avatar()`.

## Ver como aspirante (v19)

Para revisar cómo queda lo que cambias sin abrir otra pestaña ni usar una cuenta de aspirante.

- **Dónde está:**
  - el botón «Ver como aspirante» arriba a la derecha del panel (siempre visible);
  - «Ver este módulo como aspirante» dentro del editor de cada módulo, que abre la vista justo en ese módulo;
  - en el paso a paso: Modificar la formación › «Ver la formación como la ve un aspirante».
- **Se abre una capa encima del panel** con la vista real del aspirante (Mi formación, Boost y Assessment). Arriba hay una barra con:
  - **Célula:** cambias y ves la ruta de esa célula. Por ejemplo, Orders ve Ridery → Panel Zupper.
  - **Todo abierto:** entras a cualquier módulo sin aprobar los anteriores. Desmárcalo para verla como un aspirante nuevo, que avanza uno por uno.
  - **Empezar de cero:** borra el avance de prueba.
  - **Volver al panel** (o la tecla Esc).
- **Nada de lo que hagas ahí cuenta.** El servidor corre las mismas acciones del aspirante con un «Aspirante de prueba» que no se guarda en la base. El avance de prueba vive solo en esa pestaña del navegador. No aparece en Postulaciones ni en Métricas.
- **Técnico:**
  - acción `vistaPrevia` en `js/handlers.js` (la pueden usar todos los roles);
  - modo `?vista=CÉLULA` en `js/app.js`;
  - `verComoAspirante()` en `js/admin.js`.

## Un solo Chucho (v20)

- Chucho usa la imagen oficial de AdminCX (`img/chucho.png`) y su burbuja tiene el mismo estilo: redonda, con un globo blanco al lado.
- **Dentro de AdminCX (E-learning, `admin.html?embebido=1`)**, la Academia no pinta su propio Chucho:
  - si la persona se queda indecisa, la Academia avisa a AdminCX (`chucho-ayuda`) y el Chucho de AdminCX muestra el globo «¿No sabes qué hacer aquí?…»;
  - al tocar a Chucho estando en E-learning, AdminCX le pide a la Academia abrir el asistente (`chucho-abrir`), y el e-learning pasa a pantalla completa mientras está abierto (`chucho-abierto` / `chucho-cerrado`);
  - en «Otra cosa», la opción «Buscar un caso o una guía» abre el Chucho de siempre (`chucho-buscar`);
  - en el resto de AdminCX, Chucho funciona como siempre.
- Esto necesita el cambio en AdminCX `modules/administracion/elearning.js`.
- **Abriendo la Academia sola** (fuera de AdminCX), Chucho aparece con su propia burbuja, que es la misma imagen y el mismo estilo.
