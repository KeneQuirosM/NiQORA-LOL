# NIQORA LOL

**Tu rival es el fantasma de tu mejor partida.**

Casi todas las herramientas de League of Legends te comparan con el resto del mundo. NIQORA te compara contigo: reconstruye tus partidas minuto a minuto y te pone a correr contra tu mejor versión, como el fantasma de un juego de carreras.

![Carrera contra el fantasma](docs/img/carrera.png)

## Qué hace

| Sección | Para qué sirve |
|---|---|
| **Carrera** | Tú y tu fantasma sobre el mapa, con tramos cada 5 minutos. Hay tres fantasmas: tu mejor partida, tu partida normal (mediana) y tu partida ideal (tus mejores tramos encadenados). |
| **Franja en vivo** | Mientras juegas, cuántos súbditos, niveles y muertes llevas de ventaja sobre el fantasma. |
| **Autopsia** | En qué minuto se decidió la partida. Borra una muerte tuya y mira cómo cambia la curva. |
| **Draft** | Simula 220 finales posibles de la selección y enseña el pick seguro, el equilibrado y el extremo. Se rellena solo desde el cliente. |
| **Patrones y pactos** | Qué se repite cuando pierdes y con cuánta seguridad estadística. Firmas un pacto de cinco partidas y NIQORA lo verifica con los datos. En modo extremo son tres a la vez y un fallo borra la racha. |

## Instalar en Windows

Descarga `NIQORA-LOL-Instalador` desde la última ejecución correcta de [Instalador de Windows](https://github.com/KeneQuirosM/NiQORA-LOL/actions/workflows/instalador.yml), descomprímelo y ábrelo. No necesitas Node.js.

El instalador no lleva firma digital, así que Windows mostrará «Windows protegió su PC». Pulsa «Más información» y «Ejecutar de todas formas» solo si lo descargaste de este repositorio. Al desinstalar se conservan tus partidas y tu clave; para eliminarlas, usa antes «Borrar todo» en Ajustes.

## Empezar desde el código

Necesitas [Node.js](https://nodejs.org) 20.12 o posterior. Para la versión en el navegador no hay dependencias que instalar.

```bash
npm start
```

Abre http://127.0.0.1:4777. Puedes probarlo con partidas de ejemplo o conectar tu cuenta con una clave de https://developer.riotgames.com.

Para tener la franja encima del juego (en modo «Sin bordes» o «Ventana»):

```bash
npm run desktop
```

`Ctrl+Shift+G` la muestra u oculta. La primera vez descarga Electron.

La clave de desarrollo **caduca cada 24 horas**. Para uso continuado, registra el producto en el portal y pide una clave personal.

## Reglas de Riot

El diseño parte de las normas, no al revés. El detalle, incluido lo que queda por hacer antes de publicarlo, está en [docs/CUMPLIMIENTO.md](docs/CUMPLIMIENTO.md).

## Qué tan fiables son los números

- **Estimación de victoria.** Regresión logística sobre oro, experiencia y objetivos. Los pesos de serie están puestos a mano. «Calibrar con mis partidas» los ajusta con validación cruzada y solo los adopta si aciertan más.
- **Borrar una muerte** quita solo el oro directo que entregó. No inventa lo que habría pasado después.
- **Draft.** Los rasgos de cada campeón (`src/core/champions.js`) son criterio editorial, no estadística. La puntuación mide encaje; no es un porcentaje de victoria.
- **Patrones.** Son asociaciones, no causas.
- **Posiciones.** Riot da una por minuto; el movimiento intermedio está interpolado.

## Código

```
src/core     Análisis puro, sin red ni disco
src/riot     API de Riot: límites de peticiones, regiones, Data Dragon
src/local    Cliente de League y partida en curso, solo lectura
src/server   Servidor local y almacenamiento
src/demo     Generador de partidas de ejemplo
public       Interfaz
desktop      App de escritorio
```

```bash
npm test
```

Para generar el instalador, en Windows:

```bash
npm ci
```

```bash
npm run dist
```

Tipografía Sofia Sans, licencia OFL (`public/fonts/OFL.txt`).

NIQORA LOL no cuenta con el respaldo de Riot Games ni refleja sus opiniones ni las de nadie implicado oficialmente en la producción o gestión de sus propiedades. Riot Games y todas las propiedades asociadas son marcas comerciales o registradas de Riot Games, Inc.
