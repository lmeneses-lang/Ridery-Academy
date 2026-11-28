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
