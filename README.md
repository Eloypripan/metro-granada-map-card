# Metro de Granada Map Card

Tarjeta Lovelace para Home Assistant que pinta en un mapa los trenes del
Metro de Granada moviéndose en tiempo (casi) real, estimados a partir de
los minutos de llegada por estación. No es GPS: las posiciones se
reconstruyen cruzando los minutos de las 26 estaciones en ambos sentidos.

![Estado](https://img.shields.io/badge/Home%20Assistant-tarjeta%20Lovelace-blue)

## Qué hace

- Reconstruye todos los trenes en circulación desde los minutos del
  próximo tren en cada estación y sentido, y los mueve suavemente entre
  actualizaciones con su propio reloj.
- Aprende los segundos reales por tramo y de parada en cada estación
  (con el flujo de Node-RED incluido) y los mezcla con los tiempos por
  distancia según el número de muestras. La parada pintada nunca baja
  del mínimo medido en esa estación.
- Giro en terminales: al llegar a Albolote o Armilla el tren se convierte
  en el de sentido contrario y espera el tiempo de giro (aprendido, por
  defecto el doble de una parada normal). Solo se genera un metro
  esperando si al que viene no le da tiempo a llegar y girar para la
  siguiente salida; puede haber 2 esperando por terminal.
- Carril único entre Fernando de los Ríos y Armilla: el que va a Armilla
  espera en Fernando si viene uno hacia Albolote por el tramo.
- Trenes que terminan en Cerrillo de Maracena en rojo clarito; al acabar
  siguen por la línea discontinua hasta las cocheras y se acumulan
  aparcados en vías paralelas. De noche todos duermen allí y por la
  mañana van despertando conforme entran en servicio. La flota máxima
  se aprende (9 por defecto, guardado en el navegador).
- Prolongación sur Armilla–Las Gabias pintada en discontinuo con sus 7
  estaciones (San Cayetano, La Paz, Churriana de la Vega, Arabuleila,
  La Gloria, Los Chopos y Las Gabias), sin trenes mientras no abra.
- Al acercar el zoom salen los minutos por estación en ambos sentidos.
- Geometría de la línea y coordenadas de estaciones de OpenStreetMap
  (relación 6776360), línea suavizada pasando por el centro de cada
  estación. Mapa Leaflet con teselas Esri World Street Map.

## Sensores necesarios

La tarjeta lee dos sensores con un atributo por estación con los minutos
del próximo tren en ese sentido:

- `sensor.metro_sentido_albolote`
- `sensor.metro_sentido_armilla`

Atributos (clave por estación, en orden Albolote → Armilla):
`albolote`, `juncaril`, `vicuna`, `anfiteatro`, `maracena`,
`cerrillo_de_maracena`, `jaen`, `estacion_de_autobuses`, `argentinita`,
`luis_amador`, `villarejo`, `caleta`, `estacion_de_ferrocarril`,
`universidad`, `mendez_nunez`, `recogidas`, `alcazar_genil`, `hipica`,
`andres_segovia`, `palacio_de_deportes`, `nuevo_los_carmenes`, `dilar`,
`parque_tecnologico`, `sierra_nevada`, `fernando_de_los_rios`, `armilla`.
Valor en minutos (0 = tren en la estación) o `-`/sin valor si no hay
tren anunciado. El estado o el atributo `Fecha` indican cuándo se
actualizó la fuente.

Opcional pero recomendado:

- `sensor.metro_aprendido` con los segundos aprendidos por tramo y
  parada. Lo crea el flujo de Node-RED de `node-red/` por descubrimiento
  MQTT. Sin él, la tarjeta usa tiempos estimados por distancia.

## Instalación

### HACS (plugin)

Añade este repositorio como repositorio personalizado de tipo
«Dashboard» en HACS e instala «Metro de Granada Map Card».

### Manual

Copia `dist/metro-granada-map-card.js` a `/config/www/` y añade el
recurso en Ajustes → Paneles → Recursos:

```yaml
url: /local/metro-granada-map-card.js
type: module
```

## Ejemplo

```yaml
type: custom:metro-granada-map-card
entity_albolote: sensor.metro_sentido_albolote
entity_armilla: sensor.metro_sentido_armilla
entity_aprendido: sensor.metro_aprendido # opcional
height: 520px
```

Opciones: `entity_albolote`, `entity_armilla`, `entity_aprendido`,
`height` (por defecto `520px`) y `zoom` inicial (por defecto 12).
Ver también `ejemplo.yaml`.

## Aprendizaje con Node-RED

`node-red/metro-aprendizaje-flow.json` es un flujo importable que:

1. Escucha por MQTT el topic con los minutos por estación
   (por defecto `metro/paradas`; cámbialo por el tuyo).
2. Detecta llegadas (minutos a 0) y salidas (deja de ser 0) y aprende
   segundos por tramo y de parada en ambos sentidos, con mediana de las
   últimas muestras y rechazo de valores atípicos.
3. Publica lo aprendido retenido en `metro/aprendido` y crea
   `sensor.metro_aprendido` en Home Assistant por descubrimiento MQTT.

Al importar, elige tu broker MQTT en los nodos MQTT (el flujo trae un
marcador `localhost`, sin credenciales). El comentario del flujo explica
la persistencia: con `contextStorage` tipo `file` en `settings.js` las
muestras sobreviven a reinicios; si no, al rearrancar recupera el valor
retenido.

## Tiempos de referencia

En `docs/tiempos-medidos.md` hay una medición real de un recorrido
completo: 47:00 de Albolote a Armilla, con los segundos por tramo.
Sirve para comparar con lo que vaya aprendiendo el flujo.

## Licencia

MIT. Datos de mapa © OpenStreetMap contributors; teselas Esri.
