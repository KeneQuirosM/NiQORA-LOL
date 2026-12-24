# Cumplimiento de las normas de Riot

> Contrastado en diciembre de 2026 con la [documentación oficial de League](https://developer.riotgames.com/docs/lol). La versión del [centro de ayuda](https://support-developer.riotgames.com/hc/en-us/articles/22698698001939-League-of-Legends) no se pudo abrir; léela antes de publicar por si difiere. Este documento es una lectura propia, no una aprobación de Riot.

| Norma | Qué hace NIQORA |
|---|---|
| No revelar información de la partida que el jugador no conocería | En partida solo procesa tu fila. `src/local/live.js` descarta las otras nueve. |
| No dictar ni quitar decisiones; destacar y ofrecer varias opciones sí se permite | El draft enseña siempre al menos dos caminos cuando los hay, con sus riesgos. En partida no hay consejos, solo tu diferencia con el fantasma. |
| No identificar a jugadores anónimos | `src/local/lcu.js` descarta nombres e identificadores en la entrada. Las vistas de partidas muestran campeones, nunca Riot ID ajenos. |
| No crear alternativas al rango o MMR | No hay puntuación de jugador. Solo se muestra el rango oficial. |
| No mostrar porcentajes de victoria de aumentos ni de Arena | Solo se analiza la Grieta del Invocador. |
| No dar cronómetros ni alertas del rival | No existen. |
| No leer la memoria del juego (bloqueado desde octubre de 2026) | Solo API oficiales: Riot API, cliente local y Live Client Data. La franja es una ventana normal, sin inyección. |
| No automatizar | Solo peticiones GET al cliente. No acepta partidas, no elige y no banea. |
| Respetar los límites de peticiones | `src/riot/limiter.js` aplica los de las cabeceras y `Retry-After`. Una partida descargada no se vuelve a pedir. |
| Proteger la clave | Se guarda en tu equipo sin cifrar, con permisos solo para tu usuario en macOS y Linux. Nunca llega al navegador ni a los registros. |

## Zona gris: la franja en vivo

Riot pone como ejemplo aprobado las franjas con «datos estáticos disponibles antes de la partida». El fantasma lo es, pero la diferencia se calcula con tus propias cifras en directo, que ya ves en el marcador. No infringe ninguna prohibición que hayamos encontrado, pero tampoco es literalmente el ejemplo aprobado. **Descríbela al registrar el producto y espera su respuesta antes de distribuirla.**

## Antes de distribuirlo

1. **Registrar el producto** en el portal de desarrolladores, indicando qué rutas usa. Cliente local: `/lol-gameflow/v1/gameflow-phase` y `/lol-champ-select/v1/session`. Partida: `gamestats`, `activeplayername` y `playerlist`.
2. **Pedir una clave de producción y crear un servidor intermedio.** Una clave no puede ir dentro de un programa que descarga otra gente. Hoy cada persona usa la suya.
3. **Si se cobra algo**: producto aprobado o reconocido por Riot, versión gratuita obligatoria, contenido transformador y nada de apuestas.
4. **Texto legal**: el pie de la app traduce el aviso obligatorio de Riot. Al publicar en otros idiomas, usa el original en inglés.
