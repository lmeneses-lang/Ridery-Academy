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
