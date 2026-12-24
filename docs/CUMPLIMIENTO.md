# Cumplimiento de las normas de Riot

> Redactado en diciembre de 2026 a partir de extractos de las páginas de Riot obtenidos con un buscador; las páginas completas no se pudieron abrir. **Lee los originales antes de registrar o publicar el producto**: [normas de League](https://support-developer.riotgames.com/hc/en-us/articles/22698698001939-League-of-Legends) y [normas generales](https://support-developer.riotgames.com/hc/en-us/articles/22698591841939-General-Policies).

| Norma | Qué hace NIQORA |
|---|---|
| No revelar información de la partida que el jugador no conocería | En partida solo procesa tu fila. `src/local/live.js` descarta las otras nueve. |
| No dictar decisiones | El draft enseña varias opciones con sus riesgos. En partida no hay consejos, solo tu diferencia con el fantasma. |
| No identificar a jugadores anónimos | `src/local/lcu.js` descarta nombres e identificadores en la entrada. Las vistas de partidas muestran campeones, nunca Riot ID ajenos. |
| No crear alternativas al rango o MMR | No hay puntuación de jugador. Solo se muestra el rango oficial. |
| No mostrar porcentajes de victoria de aumentos ni de Arena | Solo se analiza la Grieta del Invocador. |
| No dar cronómetros ni alertas del rival | No existen. |
| No leer la memoria del juego (bloqueado desde octubre de 2026) | Solo API oficiales: Riot API, cliente local y Live Client Data. La franja es una ventana normal, sin inyección. |
| No automatizar | Solo peticiones GET al cliente. No acepta partidas, no elige y no banea. |
| Respetar los límites de peticiones | `src/riot/limiter.js` aplica los de las cabeceras y `Retry-After`. Una partida descargada no se vuelve a pedir. |
| Proteger la clave | Se guarda en tu equipo sin cifrar, con permisos solo para tu usuario en macOS y Linux. Nunca llega al navegador ni a los registros. |

## Antes de distribuirlo

1. **Registrar el producto** en el portal de desarrolladores, indicando que usa el cliente local (LCU) y Live Client Data.
2. **Pedir una clave de producción y crear un servidor intermedio.** Una clave no puede ir dentro de un programa que descarga otra gente. Hoy cada persona usa la suya.
3. **Confirmar las normas de monetización** si algún día se cobra algo.
4. **Revisar el texto legal** del pie con la redacción vigente de Riot.
