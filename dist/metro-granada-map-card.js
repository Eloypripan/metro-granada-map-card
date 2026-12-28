/* Metro de Granada - tarjeta Lovelace con trenes estimados en el mapa.
   Datos: sensor.metro_sentido_albolote / sensor.metro_sentido_armilla
   (atributos por estacion = minutos del proximo tren en ese sentido).
   Si existe sensor.metro_aprendido, mezcla sus segundos por tramo y
   parada (aprendidos de llegadas/salidas reales) con los de distancia,
   con peso segun el conteo de muestras de cada tramo/parada.
   Coordenadas de estaciones y geometria de linea: OpenStreetMap
   (relacion 6776360, nodos station network="Metro de Granada"), 2026-12-24.
   Posiciones estimadas, no GPS.
   Respaldo GTFS: si de dia dejan de llegar datos en vivo (Fecha
   vieja o todo «-»), los trenes se pintan segun el horario GTFS
   de /local/metro-gtfs.json (con respaldo en el repo de GitHub);
   de noche o fuera de servicio GTFS manda a cocheras, y al volver
   los datos en vivo la tarjeta vuelve sola a ellos. */
const LEAFLET_CSS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
const LEAFLET_JS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
let leafletPromise = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = LEAFLET_JS;
      s.onload = () => resolve(window.L);
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return leafletPromise;
}

// [clave atributo, nombre, lat, lon] en orden Albolote -> Armilla (OSM)
const STATIONS = [
  ["albolote", "Albolote", 37.2281139, -3.6533794],
  ["juncaril", "Juncaril", 37.2224044, -3.6457297],
  ["vicuna", "Vicuña", 37.2142763, -3.6371355],
  ["anfiteatro", "Anfiteatro", 37.2110126, -3.6341608],
  ["maracena", "Maracena", 37.2071349, -3.6303937],
  ["cerrillo_de_maracena", "Cerrillo Maracena", 37.2015207, -3.6244134],
  ["jaen", "Jaén", 37.2041202, -3.6172491],
  ["estacion_de_autobuses", "Estación Autobuses", 37.1999862, -3.6132216],
  ["argentinita", "Argentinita", 37.1958566, -3.615492],
  ["luis_amador", "Luis Amador", 37.1920068, -3.6150375],
  ["villarejo", "Villarejo", 37.1887808, -3.6146889],
  ["caleta", "Caleta", 37.186409, -3.6090293],
  ["estacion_de_ferrocarril", "Estación Ferrocarril", 37.183249, -3.60832],
  ["universidad", "Universidad", 37.1808537, -3.6085801],
  ["mendez_nunez", "Méndez Núñez", 37.1765925, -3.6097845],
  ["recogidas", "Recogidas", 37.1701453, -3.6058663],
  ["alcazar_genil", "Alcázar Genil", 37.1644942, -3.6024393],
  ["hipica", "Hípica", 37.160728, -3.5965429],
  ["andres_segovia", "Andrés Segovia", 37.1581693, -3.5954377],
  ["palacio_de_deportes", "Palacio Deportes", 37.1541985, -3.5928031],
  ["nuevo_los_carmenes", "Nuevo Los Cármenes", 37.1511441, -3.5961628],
  ["dilar", "Dílar", 37.1492186, -3.6009345],
  ["parque_tecnologico", "Parque Tecnológico", 37.1490139, -3.6068967],
  ["sierra_nevada", "Sierra Nevada", 37.1439913, -3.6140432],
  ["fernando_de_los_rios", "Fernando de los Ríos", 37.1475035, -3.6208496],
  ["armilla", "Armilla", 37.1437237, -3.627145],
];
// Geometria simplificada de la via (OSM relacion 6776360)
const LINE = [[37.2281139,-3.6533794],[37.226734,-3.650301],[37.225575,-3.648705],[37.2224044,-3.6457297],[37.222052,-3.645467],[37.218741,-3.643085],[37.216325,-3.640084],[37.215002,-3.637704],[37.2142763,-3.6371355],[37.212187,-3.635743],[37.2110126,-3.6341608],[37.210269,-3.633112],[37.207843,-3.63122],[37.2071349,-3.6303937],[37.206479,-3.629661],[37.204874,-3.627494],[37.204058,-3.625924],[37.2015207,-3.6244134],[37.201073,-3.624101],[37.20098,-3.623683],[37.201098,-3.623334],[37.204487,-3.618162],[37.204547,-3.617825],[37.204385,-3.617526],[37.2041202,-3.6172491],[37.1999862,-3.6132216],[37.199673,-3.612934],[37.199408,-3.612832],[37.19916,-3.612936],[37.197369,-3.615247],[37.196868,-3.615534],[37.1958566,-3.615492],[37.195504,-3.615489],[37.194786,-3.615177],[37.1920068,-3.6150375],[37.191046,-3.615009],[37.190385,-3.614674],[37.1887808,-3.6146889],[37.188458,-3.614727],[37.188144,-3.614466],[37.18688,-3.610079],[37.186409,-3.6090293],[37.186242,-3.60873],[37.186064,-3.608594],[37.184739,-3.608904],[37.183589,-3.60824],[37.183249,-3.60832],[37.181249,-3.608985],[37.181059,-3.608879],[37.1808537,-3.6085801],[37.180306,-3.607882],[37.18,-3.607783],[37.179785,-3.607895],[37.177893,-3.610127],[37.177584,-3.61031],[37.177298,-3.610272],[37.1765925,-3.6097845],[37.1701453,-3.6058663],[37.1644942,-3.6024393],[37.161634,-3.600749],[37.161308,-3.600378],[37.161157,-3.599948],[37.160728,-3.5965429],[37.160568,-3.595393],[37.160443,-3.595151],[37.159137,-3.595395],[37.1581693,-3.5954377],[37.157641,-3.59543],[37.1541985,-3.5928031],[37.153679,-3.592419],[37.153334,-3.592431],[37.15314,-3.592606],[37.1511441,-3.5961628],[37.150826,-3.596763],[37.149477,-3.598179],[37.149273,-3.598535],[37.1492186,-3.6009345],[37.149246,-3.60461],[37.149531,-3.606292],[37.149475,-3.606682],[37.149273,-3.606841],[37.1490139,-3.6068967],[37.148045,-3.607251],[37.14701,-3.608213],[37.145936,-3.608887],[37.145291,-3.610793],[37.143756,-3.612954],[37.143824,-3.613651],[37.1439913,-3.6140432],[37.145427,-3.616796],[37.148192,-3.618794],[37.148363,-3.61916],[37.1475035,-3.6208496],[37.147232,-3.621387],[37.146145,-3.623151],[37.144095,-3.625109],[37.1437237,-3.627145]];

const SPEED_KMH = 20.3; // 15,9 km / 47 min, paradas incluidas
function haversineKm(a, b) {
  const R = 6371, dLat = (b[2] - a[2]) * Math.PI / 180, dLon = (b[3] - a[3]) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[2] * Math.PI / 180) * Math.cos(b[2] * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
// Tiempo acumulado (min) desde Albolote hasta cada estacion
const CUM = [0];
for (let i = 1; i < STATIONS.length; i++) {
  CUM.push(CUM[i - 1] + Math.max(0.7, haversineKm(STATIONS[i - 1], STATIONS[i]) / SPEED_KMH * 60));
}
const TOTAL_MIN = CUM[CUM.length - 1];
const BASE_SEG_SEC = CUM.slice(1).map((v, i) => (v - CUM[i]) * 60);
const BASE_DWELL_SEC = 30;
// Colores por destino: azul oscuro Armilla, rojo Albolote y rojo
// clarito los que terminan en Cerrillo de Maracena / van a cocheras.
const COLOR_ARMILLA = "#1565c0";
const COLOR_ALBOLOTE = "#c00b31";
const COLOR_CERRILLO = "#ef9a9a";

// Mezcla un valor aprendido con el de distancia: poco conteo, poco peso
// (conteo/(conteo+8), tope 0,85 para no perder nunca el ancla geografica).
function blendLearned(base, learned, count) {
  const v = typeof learned === "number" ? learned : parseFloat(learned);
  const n = typeof count === "number" ? count : parseFloat(count);
  if (!isFinite(v) || v <= 0 || !isFinite(n) || n <= 0) return base;
  const w = Math.min(0.85, n / (n + 8));
  return base * (1 - w) + v * w;
}
// Modelo de tiempos por sentido desde los atributos de
// sensor.metro_aprendido: tramos_<sentido>[i] = segundos de llegada a
// llegada entre la estacion i y la i+1 (indice en orden Albolote ->
// Armilla en ambos sentidos), paradas_<sentido>[i] = segundos en 0 en
// la estacion i, con sus conteos_<...> paralelos. Sin sensor o sin
// muestras, todo queda como el modelo por distancia de siempre.
function learnedVal(attrs, key, i) {
  const v = attrs && attrs[key] && attrs[key][i];
  const n = parseFloat(v);
  return isFinite(n) && n > 0 ? n : null;
}
function learnedCount(attrs, key, i) {
  const n = parseFloat(attrs && attrs[key] && attrs[key][i]);
  return isFinite(n) && n > 0 ? n : 0;
}
// Estimacion jerarquica: primero se agrupan ambos sentidos (un tramo
// tarda parecido ida y vuelta; con n=4-9 por sentido la asimetria es
// ruido y los valores vienen cuantizados a ~120 s por el refresco de
// la fuente). El sentido propio solo manda cuando su conteo crece
// (shrinkage n/(n+25), tope 0,6). Si un sentido no tiene muestras
// (p. ej. terminal Albolote->Juncaril), hereda el del contrario.
function pooledLearned(attrs, kind, i, dir) {
  const other = dir === "armilla" ? "albolote" : "armilla";
  const vDir = learnedVal(attrs, kind + "_" + dir, i);
  const nDir = vDir === null ? 0 : learnedCount(attrs, "conteos_" + kind + "_" + dir, i);
  const vOth = learnedVal(attrs, kind + "_" + other, i);
  const nOth = vOth === null ? 0 : learnedCount(attrs, "conteos_" + kind + "_" + other, i);
  const nTot = nDir + nOth;
  if (!nTot) return null;
  const pooled = ((vDir || 0) * nDir + (vOth || 0) * nOth) / nTot;
  return { pooled, nTot, vDir, nDir };
}
function hierarchical(base, attrs, kind, i, dir, transform) {
  const info = pooledLearned(attrs, kind, i, dir);
  if (!info) return base;
  const f = transform || ((x) => x);
  let v = blendLearned(base, f(info.pooled), info.nTot);
  if (info.vDir !== null && info.nDir > 0) {
    const w = Math.min(0.6, info.nDir / (info.nDir + 25));
    v = v * (1 - w) + f(info.vDir) * w;
  }
  return v;
}
// Tiempo en 0 (42-102 s) -> parada efectiva: compresion suave para
// conservar el orden entre estaciones sin paradas imposibles.
function effectiveDwell(sec) {
  return 15 + 30 * (1 - Math.exp(-Math.max(0, sec - 15) / 60));
}
// Suelo de parada de cada estacion: el minimo medido en ella entre
// ambos sentidos aprendidos (si falta un sentido, el otro; sin
// datos, la base). La parada efectiva nunca baja de ese minimo,
// aunque la compresion de arriba diera menos.
function minMeasuredDwell(attrs, i) {
  const vals = ["armilla", "albolote"]
    .map((dir) => learnedVal(attrs, "paradas_" + dir, i))
    .filter((v) => v !== null);
  return vals.length ? Math.min(...vals) : BASE_DWELL_SEC;
}
function buildTimingModel(attrs) {
  const models = {};
  for (const dir of ["armilla", "albolote"]) {
    const segSec = BASE_SEG_SEC.map((base, i) => Math.max(35, Math.min(300,
      Math.max(base * 0.55, Math.min(base * 2.2,
        hierarchical(base, attrs, "tramos", i, dir))))));
    // El tiempo en 0 no es la parada real (incluye redondeo y refresco
    // de la fuente: salian 42-102 s imposibles), asi que se comprime
    // a 15-45 s... pero nunca por debajo del minimo medido en esa
    // estacion entre ambos sentidos (minMeasuredDwell): si el minimo
    // medido es 75 s, la parada efectiva es al menos 75 s.
    const dwellSec = STATIONS.map((_, i) => Math.max(minMeasuredDwell(attrs, i),
      Math.max(15, Math.min(45,
        hierarchical(BASE_DWELL_SEC, attrs, "paradas", i, dir, effectiveDwell)))));
    const cum = [0];
    for (const sec of segSec) cum.push(cum[cum.length - 1] + sec / 60);
    const travelCum = [0], travelDwellSec = [];
    if (dir === "armilla") {
      for (let i = 0; i < segSec.length; i++) {
        travelDwellSec.push(dwellSec[i]);
        travelCum.push(cum[i + 1]);
      }
    } else {
      for (let i = segSec.length - 1; i >= 0; i--) {
        travelDwellSec.push(dwellSec[i + 1]);
        travelCum.push(travelCum[travelCum.length - 1] + segSec[i] / 60);
      }
    }
    models[dir] = { segSec, dwellSec, cum, total: cum[cum.length - 1], travelCum, travelDwellSec };
  }
  return models;
}
let timingModel = buildTimingModel(null);
function modelFor(dir) { return timingModel[dir]; }

// Indice de estacion fraccionario de una coordenada temporal s.
function stationIndexAt(s, model) {
  s = Math.max(0, Math.min(model.total, s));
  let i = 1;
  while (i < model.cum.length - 1 && model.cum[i] < s) i++;
  const seg = Math.max(0.01, model.cum[i] - model.cum[i - 1]);
  return (i - 1) + Math.max(0, Math.min(1, (s - model.cum[i - 1]) / seg));
}
// Tramo protegido Cerrillo de Maracena (5) - Armilla (25):
// orden de Eloy (2026-12-28), primero entre Cerrillo y Fernando
// de los Rios y ampliada el mismo dia a Armilla y todo el tramo
// hasta Cerrillo: ahi dentro no puede desaparecer ningun metro
// pintado, en ambos sentidos. Un tren ahi no se borra por falta
// de objetivo, hueco «-», fusion ni generacion sin confirmar:
// sigue como fantasma (sin caducidad de los 4 min) hasta
// reaparecer en los minutos o salir del tramo; en Armilla solo
// sale por giro en terminal, cocheras o fin de servicio.
const CENTRAL_STRETCH_MIN_IDX = 5; // Cerrillo de Maracena
const CENTRAL_STRETCH_MAX_IDX = 25; // Armilla (terminal incluida)
function inCentralStretch(u, model, marginMin) {
  if (!isFinite(u) || !model) return false;
  const margin = marginMin || 0;
  return u >= model.cum[CENTRAL_STRETCH_MIN_IDX] - margin &&
    u <= model.cum[CENTRAL_STRETCH_MAX_IDX] + margin;
}
function trainInCentralStretch(tr, model, marginMin) {
  if (!tr) return false;
  return inCentralStretch(
    tr.u !== undefined ? tr.u : tr.shown, model, marginMin);
}
// Distancia minima en el mismo sentido: ceros simultaneos en
// estaciones cercanas amontonaban dos trenes pegados (con frecuencia
// de ~7 min no puede haber dos a menos de 2 estaciones). Se fusionan
// ponderando por fiabilidad.
const MIN_TRAIN_STATIONS = 1.8;
function mergeClosePositions(positions, model, maxTimeGap) {
  const sorted = positions.slice().sort((a, b) => a.s - b.s);
  const out = [];
  for (const p of sorted) {
    const last = out[out.length - 1];
    // Con maxTimeGap, ademas de cerca en estaciones tienen que
    // estar cerca en minutos: entre Albolote y Juncaril el tramo
    // es largo y un azul recien salido (u~1,2) quedaba a menos
    // de 1,8 estaciones del siguiente tren ya por Vicuna
    // (u~5,6), asi que la fusion se lo tragaba y desaparecia.
    // Nunca fusionar el que aun viene llegando a una terminal
    // (giro en fase arriving, p. ej. entre Juncaril y Albolote)
    // con el que ya sale de ella: son dos metros cruzandose en
    // el tramo y la fusion hacia desaparecer uno. Tampoco un
    // tren del primer tramo Albolote-Juncaril con el siguiente
    // si les separa mas de 1,2 min de recorrido.
    const arrivingTurn = (x) => !!(x && x.tr && x.tr.turnaround &&
      x.tr.turnaroundPhase === "arriving");
    // En el tramo protegido Cerrillo-Armilla la fusion tampoco
    // puede tragarse un metro pintado: dos trenes ya establecidos
    // ahi dentro no se fusionan aunque queden cerca (ceros
    // simultaneos, hueco «-» que junta al fantasma con el
    // siguiente). Solo se fusiona un recien nacido contra el
    // establecido, que es su duplicado, y se conserva el
    // establecido (su marcador y su reloj), sin duplicar.
    const established = (x) => !!(x && x.tr && !x.tr._isNew);
    const centralPair = !!last &&
      inCentralStretch(last.s, model) && inCentralStretch(p.s, model);
    const protectedPair = !!last && (arrivingTurn(p) !== arrivingTurn(last) ||
      (Math.min(p.s, last.s) <= model.cum[1] && p.s - last.s > 1.2) ||
      (centralPair && established(last) && established(p)));
    if (last && !protectedPair &&
        stationIndexAt(p.s, model) - stationIndexAt(last.s, model) < MIN_TRAIN_STATIONS &&
        (maxTimeGap === undefined || p.s - last.s < maxTimeGap)) {
      const w = last.w + p.w;
      last.s = (last.s * last.w + p.s * p.w) / w;
      const endsCerrillo = (last.tr && last.tr.toCerrillo) || (p.tr && p.tr.toCerrillo);
      if (centralPair && established(last) && !established(p)) {
        // Duplicado recien nacido: manda el tren ya pintado.
      } else if (centralPair && established(p) && !established(last)) {
        last.tr = p.tr;
      } else if (p.w > last.w && p.tr) last.tr = p.tr;
      if (last.tr && endsCerrillo) last.tr.toCerrillo = true;
      last.w = w;
    } else out.push({ s: p.s, w: p.w, tr: p.tr });
  }
  return out;
}
// Hueco de datos («-» en varias estaciones, p. ej. Jaen-Caleta): un
// tren que desaparece dentro del hueco no se ha esfumado, sigue
// avanzando como fantasma hasta 4 min o hasta reaparecer en los datos.
const GHOST_MAX_MS = 4 * 60000;
function nearDataGap(u, direction, minutes, model) {
  if (!minutes) return false;
  const idx = stationIndexAt(u, model);
  const lo = Math.max(0, Math.floor(idx) - 1);
  const hi = Math.min(STATIONS.length - 1, Math.ceil(idx) + 1);
  for (let i = lo; i <= hi; i++) if (minutes[i] === null) return true;
  return false;
}
function ghostEligible(train, direction, minutes, model, now) {
  const u = train.u !== undefined ? train.u : train.shown;
  const remaining = direction === "armilla" ? model.total - u : u;
  // Tramo protegido Cerrillo-Armilla (terminal incluida): nunca
  // desaparece por falta de objetivo o hueco «-», ni siquiera
  // pasados los 4 min de fantasma, tampoco entre Fernando y
  // Armilla ni parado en Armilla. Sigue avanzando como fantasma
  // hasta reaparecer en los minutos, girar en Armilla o salir
  // del tramo por Cerrillo (margen de 0,5 min tras ese extremo
  // para que no se esfume justo al cruzarlo entre refrescos);
  // fuera ya mandan las reglas de siempre.
  if (inCentralStretch(u, model, 0.5)) return true;
  if (train.ghostSince && now - train.ghostSince > GHOST_MAX_MS) return false;
  // En el tramo Albolote-Juncaril ningun tren desaparece por un
  // refresco sin su objetivo (hueco «-», implicacion unica
  // descartada, salto de minutos): sigue como fantasma hasta
  // reaparecer, llegar a Albolote o salir del tramo.
  if (u <= model.cum[1] + 0.5) return true;
  if (remaining < 0.5) return false; // llego a terminal: desaparece de verdad
  return nearDataGap(u, direction, minutes, model);
}

// Reconstruye trenes: cada estacion con minutos m implica un tren en la
// coordenada temporal CUM[i]-m (sentido Armilla) o CUM[i]+m (sentido
// Albolote, el tren viene desde indices mayores). Se agrupan implicaciones
// cercanas (mismo tren visto desde varias estaciones).
function reconstruct(minutes, direction, model) {
  model = model || modelFor(direction);
  const implied = [];
  minutes.forEach((m, i) => {
    if (m === null || m === undefined || !isFinite(m) || m < 0 || m > 30) return;
    const s = direction === "armilla" ? model.cum[i] - m : model.cum[i] + m;
    if (s < -1 || s > model.total + 1) return;
    implied.push({ s, w: 1 / (1 + m) }); // minutos bajos = mas fiable
  });
  implied.sort((a, b) => a.s - b.s);
  const clusters = [];
  for (const p of implied) {
    const last = clusters[clusters.length - 1];
    if (last && p.s - last.maxS <= 1.2) {
      last.items.push(p); last.maxS = p.s;
    } else clusters.push({ items: [p], maxS: p.s });
  }
  const positions = clusters
    .map((c) => {
      const wsum = c.items.reduce((a, p) => a + p.w, 0);
      return { s: c.items.reduce((a, p) => a + p.s * p.w, 0) / wsum,
               w: wsum, n: c.items.length,
               maxW: Math.max(...c.items.map((p) => p.w)) };
    })
    // Una implicacion unica con minutos >=2 se descarta como
    // ruido... salvo junto a una terminal: entre Juncaril y
    // Albolote el que llega solo lo anuncia Albolote (Juncaril
    // ya cuenta el siguiente), y al poner 2 su objetivo se
    // caia, el tren se convertia en giro anticipado y luego
    // nacia un duplicado al poner 1. Igual el que sale: solo
    // lo anuncia Juncaril hasta pasar Vicuna.
    .filter((p) => p.n >= 2 || p.maxW >= 0.5 ||
      (p.s >= -1.1 && p.s <= model.cum[1] + 1) ||
      (p.s >= model.total - 3.5 && p.s <= model.total + 0.75))
    // Salida de Albolote: Juncaril 3 / Vicuna 6 implican s algo
    // negativo y el objetivo se descartaba entero; se ancla a
    // la terminal (ahi esta el metro esperando/saliendo).
    .filter((p) => p.s >= -1.1 && p.s <= model.total + 0.75)
    .map((p) => ({ s: Math.max(0, Math.min(model.total, p.s)), w: p.w }))
    .filter((p) => p.s >= 0 && p.s <= model.total);
  // Tope temporal algo mayor que el tramo mas largo (ceros
  // simultaneos en estaciones vecinas = mismo tren), pero sin
  // tragarse un tren recien salido de Albolote fusionandolo con
  // el siguiente ya por Vicuna (menos de 1,8 estaciones, pero
  // mas de 4 min de recorrido entre ambos).
  return mergeClosePositions(positions, model, 3.6).map((p) => p.s);
}
// Geometria de la via: longitud de arco acumulada (km) de la polilinea
// LINE y proyeccion de cada estacion sobre ella. Asi posAt sigue la
// via pintada en vez de cortar recto entre estaciones (en las curvas
// el tren se salia de la linea).
function distKm(p, q) { // p, q = [lat, lon]
  const dLat = (q[0] - p[0]) * Math.PI / 180, dLon = (q[1] - p[1]) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 +
    Math.cos(p[0] * Math.PI / 180) * Math.cos(q[0] * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

const COS_LAT = Math.cos(37.18 * Math.PI / 180); // escala lon -> lat aprox.
// Curvas suaves: spline Catmull-Rom centripeto sobre LINE. Interpola
// todos los puntos de control (las 26 estaciones incluidas, distancia
// 0) y no se desvia mas de ~11 m de la via original. La linea pintada
// y posAt usan esta polilinea densa.
function smoothLine(points) {
  const xy = points.map((q) => [q[1] * COS_LAT, q[0]]);
  const P = (i) => xy[Math.max(0, Math.min(xy.length - 1, i))];
  const out = [points[0]];
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const d = (a, b) => Math.max(1e-9, Math.hypot(a[0] - b[0], a[1] - b[1]));
    const t0 = 0, t1 = t0 + Math.sqrt(d(p0, p1));
    const t2 = t1 + Math.sqrt(d(p1, p2)), t3 = t2 + Math.sqrt(d(p2, p3));
    const segM = distKm(points[i], points[i + 1]) * 1000;
    const n = Math.max(3, Math.min(32, Math.round(segM / 12)));
    for (let k = 1; k <= n; k++) {
      if (k === n) { out.push(points[i + 1]); continue; }
      const t = t1 + (t2 - t1) * k / n;
      const mix = (a, b, ta, tb) => a.map((v, j) =>
        (tb - t) / (tb - ta) * v + (t - ta) / (tb - ta) * b[j]);
      const a1 = mix(p0, p1, t0, t1), a2 = mix(p1, p2, t1, t2);
      const a3 = mix(p2, p3, t2, t3);
      const b1 = mix(a1, a2, t0, t2), b2 = mix(a2, a3, t1, t3);
      const c = mix(b1, b2, t1, t2);
      out.push([c[1], c[0] / COS_LAT]);
    }
  }
  return out;
}
const SMOOTH_LINE = smoothLine(LINE);
// Ramal a cocheras/talleres (Cerrillo de Maracena es la ultima parada
// nocturna segun Eloy): geometria OSM verificada 2026-12-24, vias
// light_rail service=siding 473298294/806326893 desde el desvio al
// norte de Cerrillo (37.2023041,-3.6248459) hasta 37.2049342,-3.6262403,
// enlace cubierto 806326892 y playa de vias service=yard
// 486482457/1387815785 hacia el norte (37.206-37.208, -3.6257).
// La linea discontinua empieza en el desvio, donde se junta con la
// principal, no en la estacion: hasta ahi el tren va por la principal.
const DEPOT_JUNCTION = [37.2023041, -3.6248459];
const DEPOT_LINE = [
  DEPOT_JUNCTION,[37.2030819,-3.6251068],
  [37.2033685,-3.6252537],[37.2036552,-3.625424],[37.2038963,-3.6255623],
  [37.2040809,-3.6256681],[37.2045065,-3.6259216],[37.2047937,-3.6260886],
  [37.2049342,-3.6262403],[37.2051319,-3.6264517],[37.2054061,-3.6266664],
  [37.2059788,-3.6265481],[37.2066015,-3.6256745],
  [37.2069371,-3.6257038],[37.2073216,-3.6256961],[37.207657,-3.6257883],
];
const DEPOT_SMOOTH = smoothLine(DEPOT_LINE);
// Prolongacion sur Armilla -> Las Gabias (4,6 km, superficie, 7
// paradas): geometria OSM verificada 2026-12-24 de las vias en
// construccion railway=construction 1021753426 (Armilla-La Gloria),
// 1537504101 (La Gloria-Vial del Machuchon) y 1537508821 (calle
// Estacion de Tranvias), simplificada a <=6 m. OSM aun no tiene las
// paradas nuevas como nodos, asi que cada estacion se situa sobre la
// via en su emplazamiento oficial: San Cayetano en el cruce con su
// calle (A-338), La Paz frente al Parque de la Paz (Santa Lucia),
// Churriana de la Vega a la altura de Toril (San Ramon), Arabuleila
// tras Lope de Vega, La Gloria en el intercambiador tras el cruce
// GR-3304/GR-3303, Los Chopos en el Vial del Machuchon y Las Gabias
// al final, en la calle Estacion de Tranvias. Sin trenes por ahora:
// no entra en STATIONS ni en la reconstruccion.
const SOUTH_EXTENSION_STATIONS = [
  ["San Cayetano", 37.142785, -3.6320741],
  ["La Paz", 37.1429734, -3.6385603],
  ["Churriana de la Vega", 37.1450147, -3.6424747],
  ["Arabuleila", 37.146647, -3.6500746],
  ["La Gloria", 37.1480467, -3.6558405],
  ["Los Chopos", 37.1412034, -3.6633741],
  ["Las Gabias", 37.1376219, -3.6657395],
];
const SOUTH_EXTENSION_LINE = [[37.1437237,-3.627145],[37.142785,-3.6320741],[37.1421321,-3.6354584],[37.1429734,-3.6385603],[37.1431634,-3.639643],[37.1448009,-3.6419347],[37.1450147,-3.6424747],[37.1458589,-3.6459438],[37.1464986,-3.6477011],[37.146647,-3.6500746],[37.1468319,-3.6521765],[37.1480467,-3.6558405],[37.1483329,-3.6570541],[37.1481014,-3.6573156],[37.1467074,-3.6572674],[37.1463585,-3.657468],[37.1460164,-3.6578624],[37.1438597,-3.6582609],[37.142941,-3.6589052],[37.141144,-3.6596756],[37.1407891,-3.6599602],[37.1406092,-3.6603569],[37.1406178,-3.6605822],[37.1412034,-3.6633741],[37.1415354,-3.6649511],[37.1413775,-3.665595],[37.1406754,-3.6659867],[37.1401786,-3.6660793],[37.1376219,-3.6657395],[37.1370813,-3.6656677]];
const SOUTH_EXTENSION_SMOOTH = smoothLine(SOUTH_EXTENSION_LINE);
const DEPOT_ARC = [0];
for (let j = 1; j < DEPOT_SMOOTH.length; j++) {
  DEPOT_ARC.push(DEPOT_ARC[j - 1] + distKm(DEPOT_SMOOTH[j - 1], DEPOT_SMOOTH[j]));
}
function depotPointAt(f) { // f 0..1 desvio -> cocheras, sobre el ramal
  const target = Math.max(0, Math.min(1, f)) * DEPOT_ARC[DEPOT_ARC.length - 1];
  let lo = 0, hi = DEPOT_ARC.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1;
    if (DEPOT_ARC[mid] <= target) lo = mid; else hi = mid; }
  const seg = DEPOT_ARC[lo + 1] - DEPOT_ARC[lo];
  const t = seg > 0 ? (target - DEPOT_ARC[lo]) / seg : 0;
  const a = DEPOT_SMOOTH[lo], b = DEPOT_SMOOTH[lo + 1];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
// Playa de vias de cocheras: varias vias discontinuas paralelas
// (vias service=yard OSM 486482451-457/460-465 en esa zona; se
// separan un poco entre si para que los circulitos aparcados uno al
// lado del otro no se solapen en el mapa). Orientadas paralelas a
// la autovia junto a las cocheras (GR-30 en OSM, la antigua A-44):
// junto a la playa discurre hacia el noreste; las vias se giran a
// ese rumbo (22 iniciales + 2 + 2 grados en sentido horario, a
// peticion de Eloy: quedan a 26 grados desde el norte).
const DEPOT_YARD_TRACKS = 6;
// Centro desplazado ~30 m al sur y ~31 m al este (hacia la GR-30)
// respecto a la posicion anterior, a peticion de Eloy; despues el
// conjunto se alejo de la autovia una separacion (18 m en
// perpendicular): la via mas cercana a la autovia pasa al otro lado,
// junto a la mas lejana, y las 6 quedan una separacion mas lejos.
const DEPOT_YARD_CENTER = [37.2072706, -3.6256782];
const DEPOT_YARD_BEARING = 32 * Math.PI / 180; // rumbo autovia, desde el norte
const DEPOT_YARD_LENGTH_M = 140;
function depotYardPoint(alongM, acrossM) {
  // alongM: a lo largo de la via (positivo hacia el noreste);
  // acrossM: perpendicular, positivo hacia el sureste.
  const northM = alongM * Math.cos(DEPOT_YARD_BEARING)
    - acrossM * Math.sin(DEPOT_YARD_BEARING);
  const eastM = alongM * Math.sin(DEPOT_YARD_BEARING)
    + acrossM * Math.cos(DEPOT_YARD_BEARING);
  return [
    DEPOT_YARD_CENTER[0] + northM / 111320,
    DEPOT_YARD_CENTER[1] + eastM / (111320 * COS_LAT),
  ];
}
function depotYardTrack(track) {
  const offM = (track - (DEPOT_YARD_TRACKS - 1) / 2) * 18; // ~18 m
  return [-0.5, -0.17, 0.17, 0.5].map((f) =>
    depotYardPoint(f * DEPOT_YARD_LENGTH_M, offM));
}
const DEPOT_YARD_LINES = Array.from({ length: DEPOT_YARD_TRACKS },
  (_, t) => depotYardTrack(t));
// Plaza: se colocan de arriba a abajo y de izquierda a derecha.
// Fila = slot / 6 (fila 0 arriba, en el extremo noreste; cada fila
// siguiente esta mas abajo, hacia el suroeste) y via = slot % 6
// (via 0 a la izquierda/noroeste, via 5 a la derecha/sureste, junto
// a la autovia). Sin solapar (~28 m entre filas de la misma via).
const DEPOT_SLOT_ALONG_M = [126, 102, 74, 46, 18];
function depotSlotPos(slot) {
  const track = ((slot % DEPOT_YARD_TRACKS) + DEPOT_YARD_TRACKS) % DEPOT_YARD_TRACKS;
  const row = Math.floor(slot / DEPOT_YARD_TRACKS);
  const line = DEPOT_YARD_LINES[track];
  const alongM = DEPOT_SLOT_ALONG_M[Math.min(row, DEPOT_SLOT_ALONG_M.length - 1)];
  const targetKm = alongM / 1000;
  let acc = 0;
  for (let j = 1; j < line.length; j++) {
    const seg = distKm(line[j - 1], line[j]);
    if (acc + seg >= targetKm || j === line.length - 1) {
      const f = seg > 0 ? Math.max(0, Math.min(1, (targetKm - acc) / seg)) : 0;
      const a = line[j - 1], b = line[j];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    acc += seg;
  }
  return line[line.length - 1];
}
// Punto/etiqueta de Cocheras: sobre la via discontinua central de la
// playa (con 6 vias, la tercera), a mitad de su recorrido.
function depotCenterPos() {
  const line = DEPOT_YARD_LINES[Math.floor((DEPOT_YARD_TRACKS - 1) / 2)];
  const totalKm = line.reduce((sum, p, j) =>
    j ? sum + distKm(line[j - 1], p) : sum, 0);
  let acc = 0;
  for (let j = 1; j < line.length; j++) {
    const seg = distKm(line[j - 1], line[j]);
    if (acc + seg >= totalKm / 2 || j === line.length - 1) {
      const f = seg > 0 ? Math.max(0, Math.min(1, (totalKm / 2 - acc) / seg)) : 0;
      const a = line[j - 1], b = line[j];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    acc += seg;
  }
  return line[line.length - 1];
}
// --- Modo nocturno ---
// Sin servicio = minutos «-»/nulos en los dos sentidos. De noche la
// gracia es corta; de dia se espera mas para no mandar a cocheras por
// un corte breve de datos (los fantasmas aguantan 4 min).
const CERRILLO_IDX = 5;
const DEPOT_BRANCH_MIN = 3; // ~1 km de ramal a ritmo de maniobra
// Coordenada temporal (u) del desvio a cocheras sobre la linea
// principal: entre Maracena y Cerrillo, al norte de esta. El tren
// nocturno recorre la principal hasta el desvio y ahi entra al ramal.
function depotJunctionU(cum) {
  const a0 = STATION_ARC[CERRILLO_IDX - 1], a1 = STATION_ARC[CERRILLO_IDX];
  let best = null;
  for (let j = 0; j < SMOOTH_LINE.length - 1; j++) {
    if (LINE_ARC[j + 1] < a0 || LINE_ARC[j] > a1) continue;
    const a = SMOOTH_LINE[j], b = SMOOTH_LINE[j + 1];
    const ax = a[1] * COS_LAT, ay = a[0], bx = b[1] * COS_LAT, by = b[0];
    const px = DEPOT_JUNCTION[1] * COS_LAT, py = DEPOT_JUNCTION[0];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    const d2 = (px - (ax + dx * t)) ** 2 + (py - (ay + dy * t)) ** 2;
    const arc = LINE_ARC[j] + t * (LINE_ARC[j + 1] - LINE_ARC[j]);
    if (!best || d2 < best.d2) best = { d2, arc };
  }
  const f = best ? Math.max(0, Math.min(1, (best.arc - a0) / Math.max(0.001, a1 - a0))) : 1;
  return cum[CERRILLO_IDX - 1] + f * (cum[CERRILLO_IDX] - cum[CERRILLO_IDX - 1]);
}
// Cantidad maxima de metros (flota total: circulando + aparcados)
// aprendida por la tarjeta y persistente entre recargas en el
// localStorage del navegador donde se ve el panel. No puede ir en
// el sensor aprendido: ese lo publica Node-RED y la tarjeta solo lo
// lee, no puede escribir en el. No se siembra ningun metro en
// cocheras: el maximo aprendido por defecto son 9 metros y solo
// sube si de verdad se observan mas circulando o entrando. Clave v2
// para no heredar el 18 sembrado de la version anterior.
const DEPOT_FLEET_STORAGE_KEY = "metro-granada-max-fleet-v2";
const DEFAULT_LEARNED_MAX_FLEET = 9;
let learnedMaxFleet = null;
function depotFleetStorage(storage) {
  if (storage) return storage;
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch (e) { return null; }
}
function loadLearnedMaxFleet(storage) {
  const store = depotFleetStorage(storage);
  let value = NaN;
  try { value = store ? parseInt(store.getItem(DEPOT_FLEET_STORAGE_KEY), 10) : NaN; }
  catch (e) { value = NaN; }
  learnedMaxFleet = Math.max(DEFAULT_LEARNED_MAX_FLEET,
    isFinite(value) ? value : 0);
  return learnedMaxFleet;
}
function getLearnedMaxFleet() {
  return learnedMaxFleet === null ? loadLearnedMaxFleet() : learnedMaxFleet;
}
function learnMaxFleet(total, storage) {
  const n = Math.max(0, Math.floor(total || 0));
  if (n <= getLearnedMaxFleet()) return learnedMaxFleet;
  learnedMaxFleet = n;
  const store = depotFleetStorage(storage);
  try { if (store) store.setItem(DEPOT_FLEET_STORAGE_KEY, String(n)); }
  catch (e) { /* sin persistencia: vale para esta sesion */ }
  return learnedMaxFleet;
}
// Plazas compactas de arriba a abajo y de izquierda a derecha: los
// que estan en cocheras (aparcados o entrando) ocupan siempre las
// plazas 0..n-1, sin huecos.
function compactDepotSlots(depot) {
  (depot || [])
    .filter((tr) => tr.phase === "parked" || tr.phase === "toDepot")
    .sort((a, b) => (a.slot || 0) - (b.slot || 0))
    .forEach((tr, i) => { tr.slot = i; });
  return depot;
}
// Al cargar no hay ningun metro en cocheras. Los aparcados salen
// despues de la cuenta: maximo aprendido menos circulando (los que
// entran de verdad cuentan en cocheras al llegar), colocados de
// arriba a abajo y de izquierda a derecha.
const INITIAL_PARKED_DEPOT_SLOTS = [];
const INITIAL_PARKED_DEPOT_TRAINS = INITIAL_PARKED_DEPOT_SLOTS.length;
function initialParkedDepotTrains(count) {
  const n = Math.max(0, Math.floor(count === undefined ? 0 : count));
  const junctionU = depotJunctionU(modelFor("armilla").cum);
  return Array.from({ length: n }, (_, slot) => ({
    id: `initial-depot-${slot}`,
    u: junctionU, branch: 1, phase: "parked", slot,
    marker: null, toCerrillo: true, color: COLOR_CERRILLO,
    initialParked: true,
  }));
}
// Reposicion y aprendizaje de la cantidad maxima de metros.
// No se siembra ninguno en cocheras: aparcados = maximo aprendido
// (9 por defecto) menos circulando menos esperando en terminales
// (un metro parado en Albolote/Armilla esperando salir no esta en
// cocheras). Los que entran de verdad a
// cocheras cuentan ya en cocheras, asi que no se duplican con
// aparcados anadidos por la cuenta. El maximo solo sube con metros
// observados circulando o entrando (nunca por los anadidos por la
// cuenta) y tiene que sostenerse unos segundos para no aprender un
// duplicado momentaneo de la reconstruccion. Si circulan mas que
// el maximo aprendido, se aprende ese numero nuevo y no queda
// ninguno aparcado por la cuenta.
// Al subir los circulando por encima del pico, los aparcados que
// sobran salen animados con el despertar (uno por tren nuevo), no
// desaparecen de golpe; solo se retiran sin animar los anadidos que
// sobren sin salida animada que los cubra (p. ej. tras un hueco de
// datos en el que el conteo bajo un momento).
const DEPOT_FLEET_CONFIRM_MS = 15000;
let addedDepotTrainSeq = 0;
function ensureParkedDepotTrains(depot, serviceCount, wakeState, now,
    terminalWaitingCount) {
  const added = [];
  added.removed = [];
  if (wakeState && wakeState.baselinePending) return added;
  // Flota ocupada fuera de cocheras: circulando + esperando en
  // terminales. Solo el resto hasta el maximo aprendido aparca.
  const count = Math.max(0, Math.floor(serviceCount || 0)) +
    Math.max(0, Math.floor(terminalWaitingCount || 0));
  const at = now || Date.now();
  compactDepotSlots(depot);
  // Aprender el maximo solo de circulando + entrando/aparcados
  // reales. El que sale animado ya cuenta en servicio: no duplica.
  const realInDepot = depot.filter((tr) =>
    (tr.phase === "parked" || tr.phase === "toDepot") &&
    !tr.addedParked && !tr.initialParked).length;
  const observed = count + realInDepot;
  if (observed > getLearnedMaxFleet()) {
    if (wakeState) {
      if (!wakeState.candidateFleetSince ||
          observed < wakeState.candidateFleet) {
        wakeState.candidateFleet = observed;
        wakeState.candidateFleetSince = at;
      }
      if (at - wakeState.candidateFleetSince >= DEPOT_FLEET_CONFIRM_MS) {
        learnMaxFleet(Math.min(observed, wakeState.candidateFleet));
        wakeState.fleetSize = getLearnedMaxFleet();
        wakeState.candidateFleet = 0; wakeState.candidateFleetSince = 0;
      }
    } else {
      learnMaxFleet(observed);
    }
  } else if (wakeState) {
    wakeState.candidateFleet = 0; wakeState.candidateFleetSince = 0;
  }
  const fleet = Math.max(getLearnedMaxFleet(),
    (wakeState && wakeState.fleetSize) || 0);
  const desiredInDepot = Math.max(0, fleet - count);
  let inDepot = depot.filter((tr) =>
    tr.phase === "parked" || tr.phase === "toDepot").length;
  // Sobran aparcados para la cuenta: los que cubre una salida
  // animada (creditos o trenes nuevos sobre el pico) salen con el
  // despertar; el resto de anadidos se retira sin animar, empezando
  // por las plazas mas altas (ultimas filas de abajo).
  const expectedExits = wakeState && wakeState.armed &&
    isDepotWakeTime(at)
    ? (wakeState.credits || 0) + Math.max(0, count - (wakeState.peak || 0))
    : 0;
  let excess = inDepot - desiredInDepot - expectedExits;
  if (excess > 0) {
    const removable = depot
      .filter((tr) => tr.phase === "parked" &&
        (tr.initialParked || tr.addedParked))
      .sort((a, b) => (b.slot || 0) - (a.slot || 0))
      .slice(0, excess);
    for (const tr of removable) {
      const i = depot.indexOf(tr);
      if (i >= 0) depot.splice(i, 1);
      added.removed.push(tr);
    }
    if (removable.length && wakeState) wakeState.lastRemoved = added.removed;
    compactDepotSlots(depot);
    inDepot = depot.filter((tr) =>
      tr.phase === "parked" || tr.phase === "toDepot").length;
  }
  // Faltan aparcados para la cuenta (maximo aprendido - circulando,
  // descontando los que ya estan o van entrando): se anaden en las
  // plazas siguientes de arriba a abajo y de izquierda a derecha.
  const missing = Math.max(0, desiredInDepot - inDepot);
  for (let i = 0; i < missing; i++) {
    const slot = nextDepotSlot(depot);
    const tr = {
      id: `added-depot-${slot}-${++addedDepotTrainSeq}`,
      u: depotJunctionU(modelFor("armilla").cum), branch: 1,
      phase: "parked", slot, marker: null, toCerrillo: true,
      color: COLOR_CERRILLO, addedParked: true,
    };
    depot.push(tr); added.push(tr);
  }
  if (added.length) compactDepotSlots(depot);
  return added;
}
// ---- Conteo estabilizado (histeresis) ------------------------------
// La reconstruccion oscila (10 -> 12 -> 11 en minutos) por huecos
// «-» y duplicados momentaneos, y la cuenta de cocheras saltaba
// detras. Reglas acordadas:
// - Un tren nuevo no cuenta para el total ni para cocheras hasta
//   confirmarse en 2 refrescos de datos (se pinta desde el primero).
// - Un tren confirmado que desaparece sigue contando como fantasma
//   unos minutos (ghostEligible, hasta GHOST_MAX_MS) y, si ni eso,
//   la bajada del total tiene que sostenerse 2 refrescos antes de
//   darlo por ido: no se retira/aparca nada por un solo refresco.
// - El total suavizado solo se mueve si el cambio se sostiene, y
//   como mucho de uno en uno: un salto de +-2 en un minuto no se
//   cree de golpe, se reparte en refrescos sucesivos si persiste.
// - El horario GTFS es la referencia de cuantos deberia haber: si
//   un salto de +-2 se aleja del numero esperado GTFS mas que el
//   total actual, se exige un refresco mas de confirmacion.
// Al abrir la tarjeta (o volver de GTFS/cocheras) el primer conteo
// es la base y cuenta entero, sin esperar confirmacion.
const COUNT_CONFIRM_REFRESHES = 2;
const COUNT_GTFS_JUMP_REFRESHES = 3;
function createCountStabilizer() {
  return { stable: null, candidate: null, candidateRefreshes: 0,
    candidateSince: 0, lastRefreshKey: null };
}
// rawConfirmed: trenes confirmados ocupando flota fuera de cocheras
// (circulando confirmados + fantasmas confirmados + esperando en
// terminal). expectedGtfs: numero segun horario, o null sin GTFS.
// refreshKey: identidad del refresco de datos (Fecha de la fuente);
// llamadas repetidas con el mismo refresco no confirman nada.
function updateCountStabilizer(state, rawConfirmed, now, expectedGtfs,
    refreshKey) {
  if (!state) return Math.max(0, Math.floor(rawConfirmed || 0));
  const raw = Math.max(0, Math.floor(rawConfirmed || 0));
  const at = now || Date.now();
  if (state.stable === null || state.stable === undefined) {
    state.stable = raw;
    state.candidate = null; state.candidateRefreshes = 0;
    state.lastRefreshKey = refreshKey;
    return state.stable;
  }
  if (refreshKey !== null && refreshKey !== undefined &&
      refreshKey === state.lastRefreshKey) return state.stable;
  state.lastRefreshKey = refreshKey;
  if (raw === state.stable) {
    state.candidate = null; state.candidateRefreshes = 0;
    return state.stable;
  }
  if (state.candidate === raw) state.candidateRefreshes++;
  else {
    state.candidate = raw; state.candidateRefreshes = 1;
    state.candidateSince = at;
  }
  const jump = raw - state.stable;
  let required = COUNT_CONFIRM_REFRESHES;
  if (Math.abs(jump) >= 2 && expectedGtfs !== null &&
      expectedGtfs !== undefined && isFinite(expectedGtfs) &&
      Math.abs(raw - expectedGtfs) >= 2 &&
      Math.abs(raw - expectedGtfs) >
        Math.abs(state.stable - expectedGtfs)) {
    required = COUNT_GTFS_JUMP_REFRESHES;
  }
  if (state.candidateRefreshes >= required) {
    // De uno en uno: si el salto era de 2 y persiste, el siguiente
    // refresco confirmado da el segundo paso.
    state.stable += Math.max(-1, Math.min(1, jump));
    if (state.stable === raw) {
      state.candidate = null; state.candidateRefreshes = 0;
    } else {
      state.candidateRefreshes = required - 1;
      state.candidateSince = at;
    }
  }
  return state.stable;
}
// Tren confirmado para contar: visto en 2 refrescos, o esperando en
// terminal (inferido de los minutos de la terminal, no un duplicado
// de la reconstruccion), o fantasma de uno ya confirmado.
function trainCountsForFleet(tr) {
  if (!tr || tr._sentToDepot) return false;
  if (isTerminalWaitingTrain(tr)) return true;
  return (tr._seenRefreshes || 0) >= COUNT_CONFIRM_REFRESHES;
}
// ---- Aprendizaje de generaciones -----------------------------------
// A veces la tarjeta genera un metro que sobra: visto el 2026-12-26
// uno generado en Albolote que avanzo hasta Vicuna sin que los
// minutos reales lo confirmaran (la salida ya la servia otro). Cada
// generacion (tren nacido sin confirmacion, fantasma, esperando en
// terminal inferido) se registra por contexto estacion+sentido+tipo
// en localStorage: acierto si luego los minutos reales lo confirman
// (objetivo emparejado cerca de donde va pintado, salida reclamada),
// fallo si desaparece sin confirmarse, duplica a otro o avanza
// varios tramos sin confirmacion. Y en el otro sentido, falta si un
// tren real aparece sin haberlo generado antes (salida de terminal
// sin esperando, retenido que luego se confirma, reaparicion tras
// hueco sin fantasma): las faltas bajan la confirmacion exigida y
// adelantan la generacion en terminal. Con fallos en un contexto se exige
// mas confirmacion antes de generar ahi (el nacido se retiene sin
// pintar hasta verse en otro refresco; el esperando de terminal con
// margen justo se difiere), pero el esperando necesario de verdad
// (al que viene no le da tiempo a llegar y girar, con margen claro)
// se genera siempre. Y un generado sin confirmar no pasa de la
// siguiente estacion: si llega ahi sin objetivo que lo confirme, se
// retira y cuenta como fallo, en vez de seguir avanzando de mas.
const GENERATION_LEARNING_STORAGE_KEY =
  "metro-granada-generation-learning-v1";
let generationLearning = null;
let generationSeq = 0;
function loadGenerationLearning(storage) {
  if (!storage && generationLearning) return generationLearning;
  const store = depotFleetStorage(storage);
  let value = null;
  try {
    value = store
      ? JSON.parse(store.getItem(GENERATION_LEARNING_STORAGE_KEY)) : null;
  } catch (e) { value = null; }
  const all = value && typeof value === "object" ? value : {};
  if (!storage) generationLearning = all;
  return all;
}
function generationStationIdx(s, model) {
  const idx = Math.round(stationIndexAt(s, model));
  return Math.max(0, Math.min(STATIONS.length - 1, idx));
}
function generationContextKey(kind, dir, stationIdx) {
  const station = STATIONS[stationIdx] && STATIONS[stationIdx][0];
  return `${kind}:${dir}:${station || stationIdx}`;
}
function generationStats(kind, dir, stationIdx, storage) {
  const entry = loadGenerationLearning(storage)[
    generationContextKey(kind, dir, stationIdx)];
  return {
    ok: entry && isFinite(entry.ok) ? entry.ok : 0,
    fail: entry && isFinite(entry.fail) ? entry.fail : 0,
    miss: entry && isFinite(entry.miss) ? entry.miss : 0,
  };
}
function recordGenerationOutcome(kind, dir, stationIdx, ok, storage) {
  const all = loadGenerationLearning(storage);
  const key = generationContextKey(kind, dir, stationIdx);
  const entry = all[key] && typeof all[key] === "object"
    ? all[key] : { ok: 0, fail: 0 };
  // Olvido suave: con mucha historia se parte por la mitad para que
  // lo aprendido se adapte si la fuente mejora o empeora.
  if ((entry.ok || 0) + (entry.fail || 0) + (entry.miss || 0) >= 40) {
    entry.ok = Math.floor((entry.ok || 0) / 2);
    entry.fail = Math.floor((entry.fail || 0) / 2);
    entry.miss = Math.floor((entry.miss || 0) / 2);
  }
  if (ok === "miss") entry.miss = (entry.miss || 0) + 1;
  else if (ok) entry.ok = (entry.ok || 0) + 1;
  else entry.fail = (entry.fail || 0) + 1;
  entry.last = Date.now();
  all[key] = entry;
  if (!storage) generationLearning = all;
  const store = depotFleetStorage(storage);
  try {
    if (store) {
      store.setItem(GENERATION_LEARNING_STORAGE_KEY, JSON.stringify(all));
    }
  } catch (e) { /* sin persistencia: vale para esta sesion */ }
  return entry;
}
// Falta de generacion: un tren real aparecio sin haberlo generado
// antes (salida de terminal sin esperando, retenido que luego se
// confirma, reaparicion tras hueco sin fantasma). Aprende en el
// sentido contrario al fallo: generar antes en ese contexto.
function recordGenerationMiss(kind, dir, stationIdx, storage) {
  return recordGenerationOutcome(kind, dir, stationIdx, "miss", storage);
}
// Refrescos de datos que un contexto exige antes de generar/pintar:
// 1 = como siempre; 2-3 = el contexto ha fallado y hay que verlo
// confirmado en mas refrescos. Probabilidad de fallo a posteriori
// con prior neutro: un solo fallo sin aciertos ya exige 2, tres
// fallos sin aciertos exigen 3, y los aciertos lo vuelven a bajar.
function generationConfirmRefreshes(kind, dir, stationIdx, storage) {
  const { ok, fail, miss } = generationStats(kind, dir, stationIdx, storage);
  if (!fail) return 1;
  // Las faltas pesan en contra de exigir mas: si faltar a generar
  // es lo que mas pasa en el contexto, se genera a la primera.
  if (miss > fail) return 1;
  const failRate = (fail + 1) / (ok + fail + miss + 2);
  if (fail >= 3 && failRate >= 0.75) return 3;
  if (failRate >= 0.5) return 2;
  return 1;
}
// Minutos que se adelanta la generacion del esperando de terminal
// (generarlo con la siguiente estacion marcando adelanto+1 en vez
// de adelanto) cuando en esa terminal faltar a generar pesa mas
// que generar de mas.
function terminalGenerationEarlyMin(terminal, storage) {
  const { fail, miss } = generationStats("terminal",
    oppositeDir(terminal), terminalIdx(terminal), storage);
  return miss >= 2 && miss > fail ? 1 : 0;
}
// Margen (min) llegada+giro-salida que se exige a un esperando
// separado de terminal segun lo aprendido en esa terminal: sin
// fallos basta que no le de tiempo (>0); con fallos, el margen
// tiene que ser claro o la generacion se difiere a una cuenta
// atras mas avanzada. El necesario con margen claro nunca se bloquea.
function terminalGenerationMarginMin(terminal, storage) {
  const required = generationConfirmRefreshes(
    "terminal", oppositeDir(terminal), terminalIdx(terminal), storage);
  return required >= 3 ? 1.0 : required >= 2 ? 0.5 : 0;
}
function makeGenerationEvent(kind, dir, stationIdx, now) {
  return { id: ++generationSeq, kind, dir, stationIdx,
    createdAt: now || Date.now(), resolved: false, refreshes: 1 };
}
function tagGeneration(tr, kind, dir, stationIdx, now) {
  if (!tr) return null;
  tr._genEvents = tr._genEvents || [];
  const existing = tr._genEvents.find((e) => !e.resolved &&
    e.kind === kind && e.dir === dir && e.stationIdx === stationIdx);
  if (existing) return existing;
  const event = makeGenerationEvent(kind, dir, stationIdx, now);
  tr._genEvents.push(event);
  return event;
}
// Resuelve generaciones pendientes de un tren. ok=true/false registra
// acierto/fallo; ok=null las descarta sin registrar (p. ej. cambio a
// modo GTFS o fin de servicio: no es culpa de la generacion).
function resolveGenerationEvents(tr, kinds, ok, storage) {
  if (!tr || !tr._genEvents) return 0;
  let resolved = 0;
  for (const event of tr._genEvents) {
    if (event.resolved) continue;
    if (kinds && !kinds.includes(event.kind)) continue;
    event.resolved = true;
    resolved++;
    if (ok !== null && ok !== undefined) {
      recordGenerationOutcome(event.kind, event.dir,
        event.stationIdx, ok, storage);
      // Confirmado real pero aparecio sin haberlo generado antes:
      // falta en el contexto donde habia que generarlo.
      if (ok && event.miss) {
        recordGenerationMiss(event.miss.kind, event.miss.dir,
          event.miss.stationIdx, storage);
      }
    }
  }
  return resolved;
}
function pendingGenerationEvents(tr) {
  return (tr && tr._genEvents || []).filter((e) => !e.resolved);
}
// ¿Los minutos reales confirman a este generado? El objetivo
// emparejado tiene que estar cerca de donde va pintado: si el
// objetivo queda muy por detras, es el del tren siguiente y este
// generado va de mas por delante robandoselo.
function generationTargetConfirms(tr, dir, targetS) {
  if (targetS === null || targetS === undefined || !isFinite(targetS)) {
    return false;
  }
  const sign = dir === "armilla" ? 1 : -1;
  const u = tr.u !== undefined ? tr.u : tr.shown;
  const ahead = sign * (targetS - u);
  return ahead >= -1.25 && ahead <= 1.75;
}
// Un generado sin confirmar no avanza varios tramos: pasado el
// tramo siguiente a su estacion de generacion (p. ej. generado en
// Albolote y ya pasado Juncaril camino de Vicuna) sin objetivo que
// lo confirme, sobra y se retira. Con objetivo cercano se confirma.
function generationAdvanceVerdict(tr, dir, model, targetS) {
  const pending = pendingGenerationEvents(tr);
  if (!pending.length) return "confirmed";
  if (generationTargetConfirms(tr, dir, targetS)) return "confirm";
  const sign = dir === "armilla" ? 1 : -1;
  const u = tr.u !== undefined ? tr.u : tr.shown;
  // En el tramo protegido Cerrillo-Armilla ningun metro pintado
  // se retira por no confirmarse, tampoco el generado en Armilla
  // o entre Fernando y Armilla: sigue hasta reaparecer, girar en
  // terminal o salir del tramo, aunque su generacion siga
  // pendiente de aprender.
  if (inCentralStretch(u, model, 0.5)) return "unconfirmed";
  for (const event of pending) {
    const originS = model.cum[event.stationIdx];
    const nextIdx = dir === "armilla"
      ? Math.min(STATIONS.length - 1, event.stationIdx + 1)
      : Math.max(0, event.stationIdx - 1);
    const segmentMin = Math.abs(model.cum[nextIdx] - originS);
    const traveled = sign * (u - originS);
    // Sin objetivo confirmante y ya pasado el siguiente tramo, o
    // con varios refrescos sin confirmar alejandose: de mas.
    if (traveled > segmentMin + 0.35 &&
        (targetS !== null && targetS !== undefined ||
         traveled > segmentMin + 1.5 ||
         (event.refreshes || 1) >= 3)) {
      return "kill";
    }
  }
  return "unconfirmed";
}
// Puerta de confirmacion de un nacido: en contexto fiable pinta a
// la primera; en contexto con fallos se retiene (pendingList) sin
// pintar hasta verse en los refrescos exigidos, reconocido por
// posicion esperada aunque ya implique la siguiente estacion.
function generationGateStep(pendingList, dir, s, stationIdx, now,
    isNewDataRefresh, storage) {
  const sign = dir === "armilla" ? 1 : -1;
  const candidate = pendingList.find((p) =>
    Math.abs(p.s + sign * (now - p.lastSeen) / 60000 - s) <= 1.5);
  const required = generationConfirmRefreshes("born", dir,
    candidate ? candidate.stationIdx : stationIdx, storage);
  if (required <= 1 && !candidate) {
    return { action: "paint", seen: 1, required, candidate: null };
  }
  const seen = candidate
    ? candidate.seen + (isNewDataRefresh ? 1 : 0) : 1;
  if (candidate && seen >= required) {
    pendingList.splice(pendingList.indexOf(candidate), 1);
    return { action: "confirm", seen, required, candidate };
  }
  if (candidate) {
    candidate.s = s; candidate.seen = seen; candidate.lastSeen = now;
  } else {
    pendingList.push({ s, seen, lastSeen: now, stationIdx,
      events: null });
  }
  return { action: "hold", seen, required,
    candidate: candidate || pendingList[pendingList.length - 1] };
}
function isNoService(minAlbolote, minArmilla) {
  const none = (m) => !m || m.every((v) => v === null || v === undefined);
  return none(minAlbolote) && none(minArmilla);
}
function nightGraceMs(date) {
  const h = date.getHours();
  return (h >= 23 || h < 6) ? 30000 : 180000;
}

// ---- Respaldo GTFS -------------------------------------------------
// Si de dia no hay actualizaciones en vivo (la Fecha de la fuente
// pasa de 3 min o todo viene a «-» por fallo de la API), los trenes
// se pintan segun el horario GTFS en vez de quedarse fantasmas o
// irse a cocheras a los 3 min como si fuera fin de servicio. El
// JSON se carga de /local/metro-gtfs.json y, si no esta, de la URL
// raw del repo. Formato: patterns [direccion, [[offsetSec, stopId],
// ...]] (direccion 0 = hacia Armilla, 1 = hacia Albolote; stopId
// 1 = Albolote ... 26 = Armilla en orden de linea), services
// {id: [[startSec, patternIdx], ...]} con startSec desde medianoche
// del dia de servicio (puede pasar de 86400: viajes tras medianoche),
// alias {id: idCanonico}, calendar {id: [lun..dom]} y exceptions
// {YYYYMMDD: [ids]} que sustituyen al calendario de ese dia.
// De noche o fuera de servicio segun el GTFS manda cocheras; al
// volver datos en vivo se vuelve solo a ellos.
const GTFS_LOCAL_URL = "/local/metro-gtfs.json";
const GTFS_RAW_URL =
  "https://raw.githubusercontent.com/Eloypripan/metro-granada-map-card/main/dist/metro-gtfs.json";
const GTFS_STALE_MS = 3 * 60000;
const GTFS_DWELL_SEC = 30;
const GTFS_NEXT_SERVICE_MAX_SEC = 45 * 60;
let gtfsData = null;
let gtfsPromise = null;
let gtfsLoadFailedAt = 0;
function validGtfsData(d) {
  return !!(d && Array.isArray(d.patterns) && d.patterns.length &&
    d.services && typeof d.services === "object");
}
function loadGtfsData(urls, fetchImpl) {
  if (gtfsData) return Promise.resolve(gtfsData);
  if (gtfsPromise) return gtfsPromise;
  // Sin reintentar en bucle si /local y el repo fallan: se espera
  // unos minutos antes de volver a pedirlo.
  if (Date.now() - gtfsLoadFailedAt < 5 * 60000) {
    return Promise.resolve(null);
  }
  const doFetch = fetchImpl ||
    (typeof fetch !== "undefined" ? fetch : null);
  if (!doFetch) return Promise.resolve(null);
  const list = (urls && urls.length ? urls : [GTFS_LOCAL_URL, GTFS_RAW_URL])
    .filter(Boolean);
  gtfsPromise = (async () => {
    for (const url of list) {
      try {
        const res = await doFetch(url);
        if (!res || (res.ok === false)) continue;
        const data = await res.json();
        if (validGtfsData(data)) {
          gtfsData = data;
          return data;
        }
      } catch (e) { /* probar la siguiente URL */ }
    }
    gtfsLoadFailedAt = Date.now();
    return null;
  })().then((data) => { gtfsPromise = null; return data; });
  return gtfsPromise;
}
// ¿Han dejado de llegar datos en vivo? Todo «-» en ambos sentidos,
// o la Fecha mas reciente de los dos sensores pasa de 3 min. Sin
// Fecha legible pero con minutos se sigue en vivo: no hay con que
// declarar la fuente caducada.
function liveDataStale(minsNow, fechas, now) {
  if (isNoService(minsNow && minsNow.albolote, minsNow && minsNow.armilla)) {
    return true;
  }
  const ages = ["albolote", "armilla"]
    .map((dir) => {
      const t = fechas && fechas[dir] ? Date.parse(fechas[dir]) : NaN;
      return isFinite(t) ? now - t : null;
    })
    .filter((v) => v !== null);
  return ages.length > 0 && Math.min(...ages) > GTFS_STALE_MS;
}
function gtfsDateKey(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}
function gtfsServiceIds(data, date) {
  if (!validGtfsData(data)) return [];
  const exceptions = data.exceptions || {};
  let ids = exceptions[gtfsDateKey(date)];
  if (!ids) {
    // calendar semanal lunes..domingo.
    const weekday = (date.getDay() + 6) % 7;
    ids = Object.keys(data.calendar || {})
      .filter((id) => (data.calendar[id] || [])[weekday]);
  }
  const alias = data.alias || {};
  return [...new Set((ids || []).map((id) => alias[id] || id))]
    .filter((id) => Array.isArray(data.services[id]));
}
// Posicion de un viaje GTFS a los elapsedSec de su salida: offset de
// cada parada = llegada; parada de 30 s en las intermedias y al
// llegar a destino, y marcha interpolada entre paradas. La salida
// de origen es a su hora (startSec), sin sumar parada. Devuelve la
// coordenada s (min desde Albolote, como el resto de la tarjeta).
function gtfsTripPosition(pattern, elapsedSec, model) {
  const stops = pattern && pattern[1];
  if (!stops || !stops.length || !isFinite(elapsedSec)) return null;
  const last = stops[stops.length - 1];
  if (elapsedSec < 0 || elapsedSec > last[0] + GTFS_DWELL_SEC) return null;
  const cumAt = (stopId) => model.cum[
    Math.max(0, Math.min(STATIONS.length - 1, stopId - 1))];
  for (let i = 0; i < stops.length; i++) {
    const [off, stopId] = stops[i];
    const next = stops[i + 1];
    if (!next) {
      return { s: cumAt(stopId), stopIdx: stopId - 1, dwelling: true };
    }
    if (elapsedSec < next[0]) {
      const segSec = next[0] - off;
      const dwellSec = i === 0 ? 0
        : Math.min(GTFS_DWELL_SEC, Math.max(0, segSec - 5));
      if (elapsedSec < off + dwellSec) {
        return { s: cumAt(stopId), stopIdx: stopId - 1, dwelling: true };
      }
      const frac = (elapsedSec - off - dwellSec) /
        Math.max(1, segSec - dwellSec);
      return {
        s: cumAt(stopId) + (cumAt(next[1]) - cumAt(stopId)) *
          Math.max(0, Math.min(1, frac)),
        stopIdx: stopId - 1, dwelling: false,
      };
    }
  }
  return { s: cumAt(last[1]), stopIdx: last[1] - 1, dwelling: true };
}
// Trenes GTFS en un instante: se miran el dia de servicio de hoy y
// el de ayer, porque los viajes de madrugada llevan startSec > 24 h
// en el servicio del dia anterior. nextInSec = segundos hasta la
// proxima salida programada (para saber si aun es horario de
// servicio aunque ahora mismo no circule ninguno).
function gtfsTrainsAt(data, nowMs, models) {
  const trains = [];
  let nextInSec = null;
  if (!validGtfsData(data)) return { trains, nextInSec };
  const now = new Date(nowMs || Date.now());
  for (const daysAgo of [1, 0]) {
    const serviceDate = new Date(now.getFullYear(), now.getMonth(),
      now.getDate() - daysAgo);
    const secOfServiceDay = (now - serviceDate) / 1000;
    for (const serviceId of gtfsServiceIds(data, serviceDate)) {
      const trips = data.services[serviceId] || [];
      trips.forEach(([startSec, patternIdx], tripIdx) => {
        if (startSec > secOfServiceDay) {
          const wait = startSec - secOfServiceDay;
          if (nextInSec === null || wait < nextInSec) nextInSec = wait;
          return;
        }
        const pattern = data.patterns[patternIdx];
        if (!pattern) return;
        const dir = pattern[0] === 0 ? "armilla" : "albolote";
        const model = (models && models[dir]) || modelFor(dir);
        const pos = gtfsTripPosition(pattern,
          secOfServiceDay - startSec, model);
        if (!pos) return;
        const stops = pattern[1];
        trains.push({
          id: `gtfs:${gtfsDateKey(serviceDate)}:${serviceId}:` +
            `${tripIdx}:${startSec}:${patternIdx}`,
          dir, s: pos.s, stopIdx: pos.stopIdx, dwelling: pos.dwelling,
          // Terminador de Cerrillo segun horario: sentido Albolote
          // cuyo destino es la parada 6.
          toCerrillo: dir === "albolote" &&
            stops[stops.length - 1][1] === CERRILLO_IDX + 1,
        });
      });
    }
  }
  return { trains, nextInSec };
}
// Dentro de horario de servicio GTFS: circulando alguno o con la
// proxima salida cerca (antes del primer tren no se manda a
// cocheras como si fuera noche cerrada). Fuera, cocheras.
function gtfsInServiceWindow(result) {
  return !!(result && (result.trains.length > 0 ||
    (result.nextInSec !== null && result.nextInSec !== undefined &&
     result.nextInSec <= GTFS_NEXT_SERVICE_MAX_SEC)));
}
// Despertar de cocheras: cada tren nuevo confirmado en servicio
// libera la salida animada de UN aparcado. Se usa el maximo de
// trenes en servicio (no cada aparicion suelta) para que un hueco
// de datos y su recuperacion no saquen dos veces el mismo tren, y
// el nuevo maximo tiene que sostenerse unos segundos para no
// reaccionar a un duplicado momentaneo de la reconstruccion. Las
// salidas arrancan de una en una, separadas por
// DEPOT_WAKE_EXIT_INTERVAL_MS.
//
// Si la tarjeta se abre/recarga ya con trenes en marcha
// (baselinePending), esos trenes ya no estan en cocheras: no hay
// ninguno sembrado que retirar, el pico queda fijado en los que
// circulan y los aparcados salen de la cuenta (maximo aprendido
// menos circulando). La salida animada queda solo para trenes
// nuevos que aparezcan despues con la tarjeta abierta.
const DEPOT_WAKE_CONFIRM_MS = 15000;
const DEPOT_WAKE_EXIT_INTERVAL_MS = 60000;
// Las salidas animadas de cocheras solo son al principio del dia,
// cuando empieza el servicio. Durante el resto del dia un tren
// nuevo en servicio simplemente deja de contar como aparcado, sin
// animar una salida de cocheras detras de el.
function isDepotWakeTime(now) {
  const d = now instanceof Date ? now : new Date(now || Date.now());
  const h = d.getHours();
  return h >= 5 && h < 10;
}
function createDepotWakeState(armed, baselinePending) {
  return { armed: !!armed, baselinePending: !!baselinePending,
    baselineDone: false, baselineRemoved: 0, fleetSize: 0,
    peak: 0, credits: 0, lastExitAt: 0,
    candidatePeak: 0, candidateSince: 0,
    candidateFleet: 0, candidateFleetSince: 0, lastRemoved: [] };
}
function applyDepotWakeBaseline(state, depot, serviceCount) {
  // Vale a cualquier hora: al abrir con trenes en marcha esos ya no
  // estan en cocheras. El despertar animado solo se arma por la
  // manana o al volver el servicio tras el modo nocturno.
  if (!state || !state.baselinePending) return [];
  const count = Math.max(0, Math.floor(serviceCount || 0));
  if (!count) return []; // aun sin trenes: la base espera al servicio
  state.baselinePending = false;
  state.baselineDone = true;
  state.peak = Math.max(state.peak, count);
  state.credits = 0;
  state.candidatePeak = 0; state.candidateSince = 0;
  // Por si hubiera aparcados iniciales (ya no se siembran): retirar
  // sin animar los de las plazas mas altas (ultimas filas de abajo);
  // los que quedan siguen de arriba a abajo e izquierda a derecha.
  const removable = (depot || [])
    .filter((tr) => tr.phase === "parked" && tr.initialParked)
    .sort((a, b) => (b.slot || 0) - (a.slot || 0))
    .slice(0, count);
  for (const tr of removable) {
    const i = depot.indexOf(tr);
    if (i >= 0) depot.splice(i, 1);
  }
  state.baselineRemoved = removable.length;
  compactDepotSlots(depot);
  // Flota total: la maxima aprendida. Si circulan mas que eso,
  // ensureParkedDepotTrains lo confirma y aprende el maximo nuevo.
  state.fleetSize = getLearnedMaxFleet();
  return removable;
}
function startNextDepotExit(depot) {
  const parked = (depot || []).filter((tr) => tr.phase === "parked")
    .sort((a, b) => (b.slot || 0) - (a.slot || 0));
  if (!parked.length) return null;
  // Sale el ultimo colocado (plaza mas alta, fila de abajo): los que
  // quedan siguen compactos de arriba a abajo, sin huecos.
  const tr = parked[0];
  tr.phase = "exit"; tr.wait = 0; tr.branch = 1;
  tr.wakeExit = true;
  return tr;
}
function updateDepotWake(state, serviceCount, depot, now) {
  if (!state || !state.armed) return null;
  const count = Math.max(0, Math.floor(serviceCount || 0));
  if (!isDepotWakeTime(now)) {
    // Fuera del principio del dia no hay salidas animadas: se
    // desarma y el pico sigue a los que circulan para que no
    // quede credito guardado.
    state.armed = false; state.credits = 0;
    state.candidatePeak = 0; state.candidateSince = 0;
    state.peak = Math.max(state.peak || 0, count);
    return null;
  }
  if (count > state.peak) {
    if (!state.candidateSince) state.candidateSince = now;
    state.candidatePeak = Math.max(state.candidatePeak, count);
    if (now - state.candidateSince >= DEPOT_WAKE_CONFIRM_MS) {
      const confirmed = Math.min(count, state.candidatePeak);
      if (confirmed > state.peak) {
        const available = (depot || []).filter((tr) =>
          tr.phase === "parked" || tr.phase === "toDepot").length;
        state.credits = Math.min(state.credits + confirmed - state.peak,
          available);
        state.peak = confirmed;
      }
      if (state.peak >= state.candidatePeak) {
        state.candidatePeak = 0; state.candidateSince = 0;
      } else state.candidateSince = now;
    }
  } else {
    state.candidatePeak = 0; state.candidateSince = 0;
  }
  if (!state.credits) return null;
  if (!(depot || []).some((tr) => tr.phase === "parked" ||
      tr.phase === "toDepot")) {
    state.credits = 0; // sin aparcados, el credito no se guarda
    return null;
  }
  if (now - state.lastExitAt < DEPOT_WAKE_EXIT_INTERVAL_MS) return null;
  const tr = startNextDepotExit(depot);
  if (!tr) return null; // aun entrando: el credito espera a que aparque
  state.credits--; state.lastExitAt = now;
  compactDepotSlots(depot);
  return tr;
}
// Avanza un tren de cocheras dtMin minutos. Fases: toDepot (por la
// linea principal hasta el desvio y luego ramal), parked, exit (sale
// por el ramal), exitMain (del desvio a Cerrillo por la principal,
// donde ya lo recoge el tren real en servicio), done.
function depotStep(tr, dtMin, junctionU, cerrilloU) {
  if (tr.phase === "toDepot") {
    // Terminador transferido antes de llegar (desaparecieron sus
    // minutos): aun tiene que parar en Cerrillo antes del desvio.
    if (!tr.stoppedDone && tr.stopU !== undefined &&
        Math.abs(tr.u - tr.stopU) <= 0.01) {
      tr.dwellRemainingMin = Math.max(0,
        (tr.dwellRemainingMin === undefined
          ? (tr.stopDwellMin || BASE_DWELL_SEC / 60)
          : tr.dwellRemainingMin) - dtMin);
      if (tr.dwellRemainingMin <= 0) tr.stoppedDone = true;
      return tr;
    }
    if (Math.abs(tr.u - junctionU) > 0.01) {
      const dir = Math.sign(junctionU - tr.u);
      let step = Math.min(Math.abs(junctionU - tr.u), dtMin);
      if (!tr.stoppedDone && tr.stopU !== undefined &&
          dir * (tr.stopU - tr.u) > 0) {
        step = Math.min(step, Math.abs(tr.stopU - tr.u));
      }
      tr.u += dir * step;
    } else {
      tr.branch = Math.min(1, (tr.branch || 0) + dtMin / DEPOT_BRANCH_MIN);
      if (tr.branch >= 1) tr.phase = "parked";
    }
  } else if (tr.phase === "exit") {
    if (tr.wait > 0) tr.wait -= dtMin;
    else {
      tr.branch = Math.max(0, (tr.branch || 0) - dtMin / DEPOT_BRANCH_MIN);
      if (tr.branch <= 0) {
        tr.branch = 0;
        if (isFinite(cerrilloU)) { tr.phase = "exitMain"; tr.u = junctionU; }
        else tr.phase = "done";
      }
    }
  } else if (tr.phase === "exitMain") {
    tr.u = Math.min(cerrilloU, (tr.u === undefined ? junctionU : tr.u) + dtMin);
    if (tr.u >= cerrilloU) tr.phase = "done";
  }
  return tr;
}
function depotTrainPos(tr) {
  if (tr.phase === "exitMain" ||
      (tr.phase === "toDepot" && (tr.branch || 0) <= 0)) {
    return posAt(tr.u, "armilla");
  }
  const p = depotPointAt(tr.branch || 0);
  if ((tr.branch || 0) > 0.9) { // ultimos metros: a su plaza en la playa
    const q = depotSlotPos(tr.slot || 0);
    const f = Math.min(1, ((tr.branch || 0) - 0.9) / 0.1);
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  }
  return p;
}
const LINE_ARC = [0];
for (let j = 1; j < SMOOTH_LINE.length; j++) {
  LINE_ARC.push(LINE_ARC[j - 1] + distKm(SMOOTH_LINE[j - 1], SMOOTH_LINE[j]));
}
function projectOnLine(lat, lon, fromSeg) {
  let best = null;
  for (let j = Math.max(0, fromSeg); j < SMOOTH_LINE.length - 1; j++) {
    const a = SMOOTH_LINE[j], b = SMOOTH_LINE[j + 1];
    const ax = a[1] * COS_LAT, ay = a[0], bx = b[1] * COS_LAT, by = b[0];
    const px = lon * COS_LAT, py = lat;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    const qx = ax + dx * t, qy = ay + dy * t;
    const d2 = (px - qx) ** 2 + (py - qy) ** 2;
    if (!best || d2 < best.d2) {
      best = { d2, seg: j, arc: LINE_ARC[j] + t * (LINE_ARC[j + 1] - LINE_ARC[j]) };
    }
  }
  return best;
}
// Arco (km sobre LINE) de cada estacion, en orden y monotono: cada
// estacion se busca desde el segmento de la anterior para no enganchar
// un tramo paralelo o el ramal inicial.
const STATION_ARC = [];
{
  let fromSeg = 0, prevArc = 0;
  for (const [, , lat, lon] of STATIONS) {
    const p = projectOnLine(lat, lon, fromSeg);
    const arc = Math.max(prevArc, p.arc);
    STATION_ARC.push(arc);
    fromSeg = p.seg;
    prevArc = arc;
  }
}
function pointAtArc(arc) {
  arc = Math.max(0, Math.min(LINE_ARC[LINE_ARC.length - 1], arc));
  let lo = 0, hi = LINE_ARC.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (LINE_ARC[mid] <= arc) lo = mid; else hi = mid;
  }
  const segLen = LINE_ARC[lo + 1] - LINE_ARC[lo];
  const t = segLen > 0 ? (arc - LINE_ARC[lo]) / segLen : 0;
  const a = SMOOTH_LINE[lo], b = SMOOTH_LINE[lo + 1];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
// Coordenada temporal s (min desde Albolote) -> [lat, lon] sobre la via:
// el tiempo CUM entre estaciones se reparte segun la longitud de arco
// de la polilinea entre sus proyecciones.
function posAt(s, direction, model) {
  model = model || modelFor(direction || "armilla");
  s = Math.max(0, Math.min(model.total, s));
  let i = 1;
  while (i < model.cum.length - 1 && model.cum[i] < s) i++;
  const f = (s - model.cum[i - 1]) / Math.max(0.01, model.cum[i] - model.cum[i - 1]);
  const arc = STATION_ARC[i - 1] + f * (STATION_ARC[i] - STATION_ARC[i - 1]);
  return pointAtArc(arc);
}
function parseMinutes(attrs) {
  return STATIONS.map(([key]) => {
    const v = attrs ? attrs[key] : null;
    const n = typeof v === "number" ? v : parseFloat(v);
    return isFinite(n) ? n : null;
  });
}

// Reloj del tren (u, min de recorrido) -> posicion pintada. El tiempo
// de tramo es de llegada a llegada, asi que primero va la parada en la
// estacion de salida (aprendida por estacion/sentido si hay sensor, si
// no ~18 s) y luego la marcha a velocidad constante hasta la siguiente.
const DWELL_MIN = BASE_DWELL_SEC / 60;
function displayS(u, direction, model, skipFirstDwell) {
  model = model || modelFor(direction);
  const v = direction === "armilla" ? u : model.total - u; // min de marcha
  const vc = Math.max(0, Math.min(model.total, v));
  let k = 1;
  while (k < model.travelCum.length - 1 && model.travelCum[k] < vc) k++;
  const segMin = model.travelCum[k] - model.travelCum[k - 1];
  // Sin tope porcentual: recortaria la parada por debajo del minimo
  // medido en estaciones con tramo corto (p. ej. Luis Amador, 75 s
  // medidos en un tramo de 85 s). Solo se dejan 5 s de marcha para
  // que el tren no salte de estacion a estacion sin moverse; si el
  // minimo medido cupiera en el tramo, se pinta entero.
  // skipFirstDwell: saliendo de una terminal, la parada ya se hizo
  // esperando en ella; no se suma otra vez o el metro sale tarde.
  const dwellSec = skipFirstDwell && k === 1 ? 0
    : Math.min(model.travelDwellSec[k - 1],
        Math.max(0, segMin * 60 - 5));
  const fracSec = (vc - model.travelCum[k - 1]) * 60;
  let shownV;
  if (fracSec <= dwellSec) shownV = model.travelCum[k - 1]; // en la estacion
  else shownV = model.travelCum[k - 1] +
    segMin * ((fracSec - dwellSec) / Math.max(1, segMin * 60 - dwellSec));
  return direction === "armilla" ? shownV : model.total - shownV;
}

// La estimacion tendia a ir adelantada (trenes saliendo de la estacion
// antes de que pusiera 0 min): objetivo con un pequeno retraso de
// seguridad y tope duro en la propia siguiente estacion mientras sus
// minutos en ese sentido sean >0. Si llega antes de tiempo se queda
// parado en el punto de la parada, no delante de ella; la retencion
// (heldIdx) impide que salga hasta que ponga 0 o actue la salvaguarda.
// Solo se mira la siguiente estacion del tren: los minutos >0 de
// estaciones ya pasadas son del tren que viene detras.
const SAFETY_DELAY_SEC = 25;
const SAFETY_DELAY_MIN = SAFETY_DELAY_SEC / 60;
function nextStationInfo(u, direction, model) {
  model = model || modelFor(direction);
  const v = direction === "armilla" ? u : model.total - u; // min de marcha
  let k = 1;
  while (k < model.travelCum.length - 1 && model.travelCum[k] <= v) k++;
  return {
    stationIdx: direction === "armilla" ? k : STATIONS.length - 1 - k,
    capU: direction === "armilla"
      ? model.travelCum[k]
      : model.total - model.travelCum[k],
  };
}
function capBeforeNextStation(u, direction, minutes, model) {
  if (!minutes) return u;
  const info = nextStationInfo(u, direction, model);
  const m = minutes[info.stationIdx];
  if (m === null || m === undefined || !isFinite(m) || m <= 0) return u;
  const sign = direction === "armilla" ? 1 : -1;
  return sign * (u - info.capU) > 0 ? info.capU : u;
}

// Carril unico entre Fernando de los Rios y Armilla (teoria de
// Eloy): no puede haber dos metros en sentidos opuestos dentro de
// ese tramo a la vez. Normalmente el que va a Armilla espera en
// Fernando de los Rios a que el que va a Albolote salga del tramo
// (llegue a Fernando); solo si el de Armilla ya estaba dentro
// antes de que salga el de Albolote, este ultimo espera en Armilla
// a que el tramo quede libre. Las estaciones de los extremos no
// ocupan el tramo: parado en Fernando o en Armilla no bloquea.
const FERNANDO_IDX = STATIONS.length - 2;
const SINGLE_TRACK_EPS_MIN = 0.02;
function singleTrackBounds(model) {
  model = model || modelFor("armilla");
  return { fernandoU: model.cum[FERNANDO_IDX], armillaU: model.total };
}
function inSingleTrack(u, model) {
  if (!isFinite(u)) return false;
  const { fernandoU, armillaU } = singleTrackBounds(model);
  return u > fernandoU + SINGLE_TRACK_EPS_MIN &&
    u < armillaU - SINGLE_TRACK_EPS_MIN;
}
// Sentido real de marcha de un tren pintado: el que aun viene
// llegando a su terminal (giro en fase arriving) va en el sentido
// de llegada aunque ya este en la lista del sentido contrario; el
// parado esperando en la terminal no ocupa ningun tramo.
function effectiveDir(tr, listDir) {
  if (!tr) return listDir;
  if (tr.turnaround && tr.turnaroundPhase === "arriving") {
    return tr.turnaroundFrom;
  }
  return listDir;
}
function singleTrackOccupied(trainsByDir, dir, model) {
  if (!trainsByDir) return false;
  return ["albolote", "armilla"].some((listDir) =>
    (trainsByDir[listDir] || []).some((tr) =>
      !tr._sentToDepot && effectiveDir(tr, listDir) === dir &&
      !(tr.turnaround && tr.turnaroundPhase === "dwell") &&
      inSingleTrack(tr.u !== undefined ? tr.u : tr.shown, model)));
}
// Tope del carril unico para el sentido Armilla: si el sentido
// Albolote ocupa el tramo, el de Armilla se queda en Fernando de
// los Rios (aunque la reconstruccion lo hubiera metido ya en el
// tramo: manda la teoria, espera en Fernando).
function capArmillaSingleTrack(u, trainsByDir, model) {
  model = model || modelFor("armilla");
  const { fernandoU } = singleTrackBounds(model);
  if (u <= fernandoU + SINGLE_TRACK_EPS_MIN) return u;
  return singleTrackOccupied(trainsByDir, "albolote", model)
    ? fernandoU : u;
}
// Y al reves solo al entrar: si el de Armilla ya estaba dentro del
// tramo, el que sale de Armilla hacia Albolote espera en la
// terminal. El que ya va dentro del tramo hacia Albolote no se
// devuelve: tiene prioridad y el de Armilla espera en Fernando.
function capAlboloteSingleTrackEntry(u, prevU, trainsByDir, model) {
  model = model || modelFor("albolote");
  const { armillaU } = singleTrackBounds(model);
  const entering = prevU >= armillaU - SINGLE_TRACK_EPS_MIN &&
    u < armillaU - SINGLE_TRACK_EPS_MIN;
  if (!entering) return u;
  return singleTrackOccupied(trainsByDir, "armilla", model)
    ? armillaU : u;
}

// Trenes sentido Albolote que terminan en Cerrillo de Maracena (de
// ahi a cocheras): hay minutos en Cerrillo pero «-» en Maracena, la
// siguiente estacion. Si ademas todo lo de mas alla (Maracena ->
// Albolote) esta a «-», el servicio esta truncado en Cerrillo y
// todos los trenes que se acercan terminan ahi. Si aun queda un tren
// anterior mas alla (minutos en Vicuna y siguientes, pero ya no en
// Maracena), solo es de Cerrillo el tren que implican los minutos de
// Cerrillo. Devuelve un booleano por posicion reconstruida.
function cerrilloFlags(minutes, targets, model) {
  model = model || modelFor("albolote");
  const flags = targets.map(() => false);
  if (!minutes) return flags;
  const mCerrillo = minutes[CERRILLO_IDX];
  if (mCerrillo === null || mCerrillo === undefined || !isFinite(mCerrillo)) return flags;
  const beyond = minutes.slice(0, CERRILLO_IDX); // Albolote..Maracena
  if (beyond[CERRILLO_IDX - 1] !== null && beyond[CERRILLO_IDX - 1] !== undefined) {
    return flags; // aun hay proximo tren en Maracena: sigue a Albolote
  }
  const cerrilloU = model.cum[CERRILLO_IDX];
  // Acercandose a Cerrillo (o ya entre Cerrillo y el desvio).
  const approaching = (s) => s >= cerrilloU - 0.35;
  if (beyond.every((m) => m === null || m === undefined)) {
    return targets.map((s) => approaching(s));
  }
  const implied = cerrilloU + mCerrillo; // posicion del tren de Cerrillo
  let best = -1, bestDist = 1.6;
  targets.forEach((s, i) => {
    if (!approaching(s)) return;
    const d = Math.abs(s - implied);
    if (d < bestDist) { bestDist = d; best = i; }
  });
  if (best >= 0) flags[best] = true;
  return flags;
}

// Transicion individual a cocheras: un terminador de Cerrillo no espera
// a que acabe todo el servicio. Pasa a la animacion de cocheras al
// llegar a Cerrillo (con Maracena ya sin proximo tren) o si sus minutos
// desaparecen estando cerca, antes de que el hueco lo convierta en
// fantasma hacia Albolote.
function cerrilloTransferDue(tr, minutes, model, unmatched) {
  if (!tr || !tr.toCerrillo || !minutes) return false;
  model = model || modelFor("albolote");
  const u = tr.u !== undefined ? tr.u : tr.shown;
  if (!isFinite(u)) return false;
  const cerrilloU = model.cum[CERRILLO_IDX];
  const beyondNull = minutes[CERRILLO_IDX - 1] === null ||
    minutes[CERRILLO_IDX - 1] === undefined;
  if (!beyondNull) return false; // sigue habiendo servicio a Albolote
  if (u <= depotJunctionU(model.cum) + 0.01) return true;
  if (u <= cerrilloU + 0.02) return true; // ya llego a Cerrillo
  return !!unmatched && u - cerrilloU <= 1.25 &&
    (minutes[CERRILLO_IDX] === null || minutes[CERRILLO_IDX] === undefined);
}
function nextDepotSlot(depot) {
  const used = new Set((depot || [])
    .filter((tr) => tr.phase !== "done" && isFinite(tr.slot))
    .map((tr) => tr.slot));
  let slot = 0;
  while (used.has(slot)) slot++;
  return slot;
}
function makeDepotTrain(tr, slot, model) {
  model = model || modelFor("albolote");
  const cerrilloU = model.cum[CERRILLO_IDX];
  const u = tr.u !== undefined ? tr.u : tr.shown;
  return {
    u, branch: 0, phase: "toDepot", slot,
    marker: tr.marker || null, toCerrillo: true, color: COLOR_CERRILLO,
    _colorShown: tr._colorShown, _tooltipShown: tr._tooltipShown,
    stopU: cerrilloU,
    stopDwellMin: (model.dwellSec[CERRILLO_IDX] || BASE_DWELL_SEC) / 60,
    // Si ya hizo la parada en servicio, o ya paso Cerrillo, no repetirla.
    stoppedDone: !!tr.cerrilloDwellDone || u < cerrilloU - 0.02,
  };
}

// Giro en terminal (Armilla/Albolote): al llegar a su destino el
// metro no desaparece, se convierte en el metro en direccion
// contraria (mismo marcador, color del nuevo destino) y queda
// parado en la terminal antes de salir. La parada de giro por
// defecto es el doble que en el resto de paradas (parada de
// llegada + parada de salida segun el modelo, aprendido si el
// sensor trae paradas de terminal: 30+30=60 s sin sensor), pero
// es una estimacion: la tarjeta aprende el tiempo real de vuelta
// observando cuanto pasa desde que llega a la terminal hasta que
// el tren reconstruido en sentido contrario sale de ella, y lo
// guarda por terminal en localStorage para las siguientes vueltas.
const TERMINAL_CLAIM_MIN = 3.5; // min de recorrido desde la terminal
const TERMINAL_CONVERT_MIN = 2.6; // desaparece a <= esto de la terminal
const TURNAROUND_MAX_WAIT_MS = 20 * 60000;
const TURNAROUND_STORAGE_KEY = "metro-granada-turnaround-v1";
function oppositeDir(dir) { return dir === "armilla" ? "albolote" : "armilla"; }
function terminalS(dir, model) {
  model = model || modelFor(dir);
  return dir === "armilla" ? model.total : 0;
}
function terminalIdx(dir) { return dir === "armilla" ? STATIONS.length - 1 : 0; }
function remainingToTerminal(u, dir, model) {
  model = model || modelFor(dir);
  return dir === "armilla" ? model.total - u : u;
}
function loadTurnaroundLearned(storage) {
  const store = depotFleetStorage(storage);
  try {
    const v = store ? JSON.parse(store.getItem(TURNAROUND_STORAGE_KEY)) : null;
    return v && typeof v === "object" ? v : {};
  } catch (e) { return {}; }
}
function recordTurnaroundObserved(fromDir, sec, storage) {
  const v = Math.max(20, Math.min(420, sec));
  if (!isFinite(v)) return null;
  const all = loadTurnaroundLearned(storage);
  const prev = all[fromDir];
  const next = prev && isFinite(prev.sec)
    ? { sec: prev.sec * 0.65 + v * 0.35, n: (prev.n || 1) + 1 }
    : { sec: v, n: 1 };
  all[fromDir] = next;
  const store = depotFleetStorage(storage);
  try { if (store) store.setItem(TURNAROUND_STORAGE_KEY, JSON.stringify(all)); }
  catch (e) { /* sin persistencia: vale para esta sesion */ }
  return next;
}
// Parada de giro estimada/aprendida en ms para un tren que llega
// en sentido fromDir a su terminal y sale en sentido contrario.
function turnaroundDwellMs(fromDir, storage) {
  const idx = terminalIdx(fromDir);
  const inModel = modelFor(fromDir), outModel = modelFor(oppositeDir(fromDir));
  // Doble que una parada normal como minimo. La parada de terminal
  // ya lleva el suelo del minimo medido en ella, y ese tiempo en 0
  // ya incluye la espera del giro: sumarla en ambos sentidos la
  // contaria dos veces (144-160 s) y retendria la salida.
  const estimateSec = Math.max(BASE_DWELL_SEC * 2,
    inModel.dwellSec[idx] || BASE_DWELL_SEC,
    outModel.dwellSec[idx] || BASE_DWELL_SEC);
  const learned = loadTurnaroundLearned(storage)[fromDir];
  if (learned && isFinite(learned.sec) && learned.sec > 0) {
    const sec = learned.n >= 2 ? learned.sec
      : (learned.sec + estimateSec) / 2; // una muestra: mezcla
    return Math.max(30000, Math.min(300000, sec * 1000));
  }
  return estimateSec * 1000;
}
function makeTurnaroundTrain(tr, fromDir, now, storage) {
  const model = modelFor(fromDir);
  const u = tr.u !== undefined ? tr.u : tr.shown;
  const atTerminal = remainingToTerminal(u, fromDir, model) <= 0.02;
  return {
    ...tr,
    s: terminalS(fromDir, model), t: now,
    u, shown: tr.shown !== undefined ? tr.shown : u,
    marker: tr.marker || null,
    toCerrillo: false, ghostSince: undefined, _sentToDepot: false,
    turnaround: true,
    turnaroundFrom: fromDir,
    turnaroundPhase: atTerminal ? "dwell" : "arriving",
    // La parada de giro (y su parpadeo azul/rojo de 30 s) empieza
    // cuando se convierte en esperando, no cuando el reloj lo
    // retuvo en la estacion: si terminalArrivedAt era de hace mas
    // de 30 s (retenido ante Armilla con los minutos ya contando
    // el siguiente), el parpadeo nacia caducado y la salida podia
    // dispararse en el mismo frame, como si se volatilizara al
    // llegar. La llegada real se guarda aparte para aprender el
    // tiempo de vuelta.
    turnaroundSince: atTerminal ? now : undefined,
    turnaroundArrivedAt: tr.turnaroundArrivedAt ||
      tr.terminalArrivedAt || (atTerminal ? now : undefined),
    turnaroundDwellMs: tr.turnaround && tr.turnaroundDwellMs
      ? tr.turnaroundDwellMs : turnaroundDwellMs(fromDir, storage),
    turnaroundClaimed: false,
    turnaroundCreatedAt: tr.turnaroundCreatedAt || now,
    createdAt: tr.createdAt || now,
  };
}
// Al darse la vuelta en Armilla o Albolote el marcador parpadea
// suave entre azul y rojo unos 30 s (la animacion CSS alterna los
// dos colores) y despues queda fijo con el color del nuevo
// sentido. Solo durante la parada de giro: el que aun viene
// llegando conserva su color, y el esperando inferido descubierto
// ya en la terminal con la parada cumplida (turnaroundSince en el
// pasado) no parpadea, porque su vuelta ya paso.
const TURNAROUND_BLINK_MS = 30000;
function turnaroundBlinkActive(tr, now) {
  return !!tr && !!tr.turnaround && tr.turnaroundPhase === "dwell" &&
    tr.turnaroundSince !== undefined && tr.turnaroundSince !== null &&
    isFinite(tr.turnaroundSince) &&
    now - tr.turnaroundSince >= 0 &&
    now - tr.turnaroundSince < TURNAROUND_BLINK_MS;
}
function turnaroundReady(tr, now) {
  return !!tr && tr.turnaround && tr.turnaroundPhase === "dwell" &&
    tr.turnaroundSince !== undefined &&
    now - tr.turnaroundSince >= (tr.turnaroundDwellMs || 60000);
}
// El tren reconstruido en sentido contrario que sale de la
// terminal es este mismo metro girado: lo reclama (aunque aun
// este llegando o en su parada de giro, queda retenido en la
// terminal hasta cumplirla) en vez de crear un duplicado.
function canClaimTurnaround(tr, targetS, dir, model) {
  if (!tr || !tr.turnaround || tr.turnaroundPhase === "departed") return false;
  if (oppositeDir(tr.turnaroundFrom) !== dir) return false;
  // El que aun viene llegando (p. ej. entre Juncaril y Albolote)
  // no reclama el tren que ya sale de la terminal: es otro metro
  // cruzandose con el, y reclamarselo hacia desaparecer al que
  // salia. Solo reclama ya parado en la terminal (dwell) o a
  // punto de llegar.
  if (tr.turnaroundPhase === "arriving") {
    const u = tr.u !== undefined ? tr.u : tr.shown;
    if (remainingToTerminal(u, tr.turnaroundFrom, model) > 0.35) return false;
  }
  // Esperando inferido con salida anunciada aun lejana (p. ej. en
  // 9 min): el tren que ya va saliendo cerca de la terminal es el
  // anterior, no este. Solo reclama cuando su salida se acerca.
  if (tr.terminalWaitingInferred &&
      tr.terminalWaitingDepartureMin !== null &&
      tr.terminalWaitingDepartureMin !== undefined &&
      tr.terminalWaitingDepartureMin > TERMINAL_CLAIM_MIN) return false;
  model = model || modelFor(dir);
  return Math.abs(targetS - terminalS(tr.turnaroundFrom, model)) <=
    TERMINAL_CLAIM_MIN;
}
// Metro parado esperando en una terminal, inferido de los minutos
// aunque la tarjeta se abra ya con el ahi (sin haber visto su
// llegada). Patron asimetrico en la terminal, visto en vivo el
// 2026-12-25 10:03: Albolote llegada 0 sin salida anunciada y
// Armilla salida en 9 min sin llegada anunciada. En ambos casos hay
// un metro en la terminal esperando salir: ni circulando ni en
// cocheras. En ambas terminales solo se genera ese metro si al que
// viene de camino no le da tiempo a llegar y girar para formar la
// salida (llegada + giro minimo > salida); si le da tiempo, ese
// mismo gira y no se crea otro. La generacion del esperando
// separado se anticipa en cuenta atras continua (ver
// terminalWaitingInfo) y la salida se dispara en segundos
// aprendidos, no en minutos enteros.
// Adelanto de salida de una terminal, aprendido de los tiempos de
// tramo: el metro parado debe empezar a andar cuando falten los
// segundos del primer tramo (~120 s Albolote-Juncaril) para pasar
// por la siguiente estacion (Juncaril sentido Armilla / Fernando
// sentido Albolote), interpolando la cuenta atras con la edad de
// la Fecha entre refrescos. La version en minutos enteros queda
// para rearme/servida y llamadas sin hora.
function terminalNextIdx(terminal) {
  const idx = terminalIdx(terminal);
  return terminal === "armilla" ? idx - 1 : idx + 1;
}
function terminalDepartureLeadMin(terminal, model) {
  const outDir = oppositeDir(terminal);
  model = model || modelFor(outDir);
  const segIdx = terminal === "armilla" ? model.segSec.length - 1 : 0;
  const segSec = model.segSec[segIdx];
  if (!isFinite(segSec) || segSec <= 0) return 3;
  return Math.max(1, Math.min(6, Math.ceil(segSec / 60)));
}
// Adelanto en segundos reales aprendidos del primer tramo (hoy
// ~120 s Albolote-Juncaril): el esperando debe empezar a andar
// cuando falten esos segundos para que el metro pase por la
// siguiente estacion, no cuando un refresco marque un minuto
// entero concreto. Con el adelanto solo en minutos enteros
// (ceil(120/60)=3... o 2 segun el redondeo) la salida dependia de
// que el refresco pillara el 3 o el 2: si la cuenta saltaba de
// 3' a 1' entre refrescos, Eloy veia Juncaril en 1' y el metro
// aun parado en Albolote, y luego salia tarde corriendo.
function terminalDepartureLeadSec(terminal, model) {
  const outDir = oppositeDir(terminal);
  model = model || modelFor(outDir);
  const segIdx = terminal === "armilla" ? model.segSec.length - 1 : 0;
  const segSec = model.segSec[segIdx];
  if (!isFinite(segSec) || segSec <= 0) return 180;
  return Math.max(45, Math.min(360, segSec));
}
// Edad en segundos de los minutos de un sentido, desde la Fecha
// de la fuente (timing.fechasMs[dir]) hasta timing.now. Sin Fecha
// legible se guarda la hora de recepcion del refresco, asi que la
// cuenta atras continua avanza igual entre refrescos.
function minutesAgeSec(timing, dir) {
  if (!timing || !isFinite(timing.now)) return 0;
  const t0 = timing.fechasMs && timing.fechasMs[dir];
  if (!isFinite(t0)) return 0;
  return Math.max(0, (timing.now - t0) / 1000);
}
// Cuenta atras continua estimada hasta que el metro pase por la
// siguiente estacion sentido salida: minutos enteros de la fuente
// menos la edad de su Fecha. Juncaril 3' con Fecha de hace 55 s
// son ~125 s reales, y un segundo despues ya toca salir aunque no
// haya refresco nuevo que marque 2'. Null si no hay dato.
function continuousNextStationRemainingSec(minsNow, terminal, timing) {
  const outDir = oppositeDir(terminal);
  const next = minsNow && minsNow[outDir] &&
    minsNow[outDir][terminalNextIdx(terminal)];
  if (next === null || next === undefined || !isFinite(next)) return null;
  return next * 60 - minutesAgeSec(timing, outDir);
}
// ¿Toca que el esperando en la terminal empiece a andar ya? Solo
// el primero de la cola (slot 0) y solo una vez por salida: tras
// salir uno, el segundo queda desarmado hasta que la siguiente
// estacion vuelva a marcar mas que el adelanto (la cuenta del
// siguiente metro), o saldria detras del primero con la misma
// cuenta atras.
function terminalDepartureDue(tr, minsNow, model, timing) {
  if (!isTerminalWaitingTrain(tr)) return false;
  if ((tr.terminalWaitingSlot || 0) !== 0) return false;
  if (tr.terminalDepartureArmed === false) return false;
  const terminal = tr.turnaroundFrom;
  const outDir = oppositeDir(terminal);
  const next = minsNow && minsNow[outDir] &&
    minsNow[outDir][terminalNextIdx(terminal)];
  if (next === null || next === undefined || !isFinite(next)) return false;
  // Con hora actual, manda la cuenta atras continua: salir cuando
  // falten los segundos aprendidos del tramo (~120 s) para pasar
  // por Juncaril/Fernando, interpolando con la edad de la Fecha
  // entre refrescos. Sin hora (llamadas viejas/pruebas), el
  // criterio de minutos enteros de siempre.
  if (timing && isFinite(timing.now)) {
    const remainingSec =
      continuousNextStationRemainingSec(minsNow, terminal, timing);
    return remainingSec !== null &&
      remainingSec <= terminalDepartureLeadSec(terminal, model);
  }
  return next <= terminalDepartureLeadMin(terminal, model);
}
// Al empezar a andar desde la terminal, la parada ya se ha hecho
// esperando en ella: displayS no debe sumarla otra vez en el primer
// tramo (con su suelo medido, el metro salia mas de un minuto
// tarde). Se marca skipTerminalDwell y lo pintado se mueve desde
// la terminal al ritmo del tramo, sin salto ni carrera hasta la
// siguiente estacion.
function beginTerminalDeparture(tr, now, model) {
  const outDir = oppositeDir(tr.turnaroundFrom);
  model = model || modelFor(outDir);
  const sign = outDir === "armilla" ? 1 : -1;
  tr.turnaroundPhase = "departed";
  tr.u = terminalS(tr.turnaroundFrom, model);
  tr.shown = tr.u;
  tr.skipTerminalDwell = true;
  // Objetivo anclado para que el reloj no tire hacia atras: en
  // _animate el objetivo es s + sign*(transcurrido - seguridad).
  tr.s = tr.u + sign * SAFETY_DELAY_MIN;
  tr.t = now;
  tr.terminalDepartedAt = now;
  delete tr.terminalArrivedAt;
  return tr;
}
// Minutos hasta la salida de una terminal. La fuente a veces no
// anuncia la salida en la propia terminal («-» en Armilla/Albolote
// sentido salida) y solo se ve en la siguiente estacion: la salida
// es cuando esa estacion marque el adelanto aprendido, asi que si
// Juncaril pone 4 y el adelanto es 3, sale dentro de ~1 min, y al
// poner 3 sale ahora. Simetrico en Armilla con Fernando de los
// Rios sentido Albolote. Devuelve null si no hay dato util.
function terminalDepartureMin(minsNow, terminal, timing) {
  if (!minsNow) return null;
  const idx = terminalIdx(terminal);
  const outDir = oppositeDir(terminal);
  const departure = minsNow[outDir] && minsNow[outDir][idx];
  if (departure !== null && departure !== undefined &&
      isFinite(departure)) {
    // Tambien continua: minutos anunciados menos edad de la Fecha.
    if (timing && isFinite(timing.now)) {
      return Math.max(0,
        (departure * 60 - minutesAgeSec(timing, outDir)) / 60);
    }
    return departure;
  }
  const next = minsNow[outDir] &&
    minsNow[outDir][terminalNextIdx(terminal)];
  if (next === null || next === undefined || !isFinite(next)) return null;
  if (timing && isFinite(timing.now)) {
    const remainingSec =
      continuousNextStationRemainingSec(minsNow, terminal, timing);
    return Math.max(0,
      (remainingSec - terminalDepartureLeadSec(terminal)) / 60);
  }
  return Math.max(0, next - terminalDepartureLeadMin(terminal));
}
// Minutos hasta la llegada a una terminal. Si la fuente no la
// anuncia en la propia terminal («-» en Armilla sentido Armilla o
// en Albolote sentido Albolote), se deduce de la estacion anterior:
// si pone 2 min en Fernando de los Rios sentido Armilla y el tramo
// Fernando-Armilla tarda ~2, el que viene llega a Armilla dentro de
// ~4 min; simetrico en Albolote con Juncaril sentido Albolote. Sin
// dato en ninguna de las dos, null: no se sabe si viene alguien.
function terminalArrivalMin(minsNow, terminal, timing) {
  if (!minsNow) return null;
  const idx = terminalIdx(terminal);
  const ageMin = timing && isFinite(timing.now)
    ? minutesAgeSec(timing, terminal) / 60 : 0;
  const arrival = minsNow[terminal] && minsNow[terminal][idx];
  if (arrival !== null && arrival !== undefined &&
      isFinite(arrival)) return Math.max(0, arrival - ageMin);
  const prevIdx = terminal === "armilla" ? idx - 1 : idx + 1;
  const prev = minsNow[terminal] && minsNow[terminal][prevIdx];
  if (prev === null || prev === undefined || !isFinite(prev)) return null;
  const model = modelFor(terminal);
  const segmentMin = Math.abs(model.cum[idx] - model.cum[prevIdx]);
  return Math.max(0, prev - ageMin) + segmentMin;
}
// Una salida por cuenta atras: en cuanto un metro sale de una
// terminal (o ya va por el primer tramo con la siguiente estacion
// marcando el adelanto o menos), esa cuenta atras queda servida.
// Mientras la siguiente estacion no vuelva a marcar mas que el
// adelanto (la cuenta del siguiente metro), no se genera otro
// esperando separado para la misma salida ni sale un segundo
// detras del primero. Sin esto, tras salir uno el siguiente
// refresco volvia a generar un esperando con la misma cuenta
// (Juncaril 3, 2, 1...) que intentaba salir detras: trenes de
// sobra en la terminal.
function terminalCountdownServed(served, terminal, minsNow, timing) {
  if (!served || !served[terminal] || !minsNow) return false;
  const outDir = oppositeDir(terminal);
  const next = minsNow[outDir] &&
    minsNow[outDir][terminalNextIdx(terminal)];
  if (next === null || next === undefined || !isFinite(next)) return false;
  // En continuo: la cuenta sigue servida mientras falten como
  // mucho leadSec+75 s para la siguiente estacion. Con tramo de
  // 120 s exactos el adelanto entero es 2 y la salida se dispara
  // aun marcando Juncaril 3' (Fecha envejecida): mirar solo
  // next <= 2 dejaba salir un segundo detras con la misma cuenta.
  if (timing && isFinite(timing.now)) {
    const remainingSec =
      continuousNextStationRemainingSec(minsNow, terminal, timing);
    return remainingSec !== null &&
      remainingSec <= terminalDepartureLeadSec(terminal) + 75;
  }
  return next <= terminalDepartureLeadMin(terminal);
}
function updateTerminalDepartureServed(served, minsNow, trainsByDir, timing) {
  served = served || {};
  for (const terminal of ["albolote", "armilla"]) {
    const outDir = oppositeDir(terminal);
    const next = minsNow && minsNow[outDir] &&
      minsNow[outDir][terminalNextIdx(terminal)];
    if (next === null || next === undefined || !isFinite(next)) continue;
    const remainingSec = timing && isFinite(timing.now)
      ? continuousNextStationRemainingSec(minsNow, terminal, timing)
      : null;
    const newCountdown = remainingSec !== null
      ? remainingSec > terminalDepartureLeadSec(terminal) + 75
      : next > terminalDepartureLeadMin(terminal);
    if (newCountdown) {
      // Cuenta nueva: se rearma la salida de esta terminal.
      served[terminal] = false;
      continue;
    }
    // Ya hay un metro saliendo/salido por el primer tramo con
    // esta cuenta atras: es la salida de esta cuenta, servida.
    const model = modelFor(outDir);
    const termS = terminalS(terminal, model);
    const segMin = Math.abs(model.cum[terminalNextIdx(terminal)] - termS);
    const alreadyOut = ((trainsByDir && trainsByDir[outDir]) || [])
      .some((tr) => !tr._sentToDepot &&
        !(tr.turnaround && tr.turnaroundPhase !== "departed") &&
        Math.abs((tr.u !== undefined ? tr.u : tr.shown) - termS) <=
          segMin + 0.35);
    if (alreadyOut) served[terminal] = true;
  }
  return served;
}
function terminalWaitingInfo(minsNow, served, storage, timing) {
  const out = [];
  if (!minsNow) return out;
  for (const terminal of ["albolote", "armilla"]) {
    const idx = terminalIdx(terminal);
    const arrivalDir = terminal; // sentido hacia esa terminal
    const outDir = oppositeDir(terminal);
    // La llegada se deduce tambien de la estacion anterior
    // (Fernando sentido Armilla / Juncaril sentido Albolote) si en
    // la terminal pone «-».
    const arrival = terminalArrivalMin(minsNow, terminal, timing);
    const departure = terminalDepartureMin(minsNow, terminal, timing);
    const hasArrival = arrival !== null && arrival !== undefined &&
      isFinite(arrival);
    const hasDeparture = departure !== null && departure !== undefined &&
      isFinite(departure);
    // Salida anunciada antes de que el que viene llegue: el que
    // sale ya estaba esperando en la terminal y el que viene sera
    // otro metro mas en ella. Pasa en las dos terminales: el
    // parado empieza a andar cuando la siguiente estacion marca
    // el adelanto aprendido del primer tramo (hoy 3 min en ambas:
    // Juncaril sentido Armilla / Fernando sentido Albolote).
    // En ambas terminales no basta con que la salida sea despues
    // de la llegada: al que viene le tiene que dar tiempo a llegar
    // Y girar. Solo se genera un metro esperando separado si
    // llegada + giro minimo pasa de la salida deducida; si le da
    // tiempo, ese mismo gira y forma la salida, sin crear otro. Y
    // al reves: salida despues de la llegada pero antes de
    // llegada+giro tambien es de un metro que ya esperaba.
    // En ambas terminales esa generacion se hace cuando la
    // siguiente estacion sentido salida marca el adelanto
    // aprendido (hoy 3: Juncaril sentido Armilla en Albolote y
    // Fernando sentido Albolote en Armilla), no antes: por encima
    // del adelanto aun no se genera el separado, y al marcarlo se
    // genera y empieza a andar en el mismo refresco. Si la salida
    // viene anunciada en la propia terminal, el momento
    // equivalente es que falte ~1 min.
    const turnaroundMin = turnaroundDwellMs(terminal) / 60000;
    const leadMin = terminalDepartureLeadMin(terminal);
    const leadSec = terminalDepartureLeadSec(terminal);
    const remainingSec = timing && isFinite(timing.now)
      ? continuousNextStationRemainingSec(minsNow, terminal, timing)
      : null;
    const nextOut = minsNow[outDir] &&
      minsNow[outDir][terminalNextIdx(terminal)];
    const terminalOut = minsNow[outDir] && minsNow[outDir][idx];
    // Si en esta terminal se ha aprendido que falta generar (salidas
    // reales sin esperando generado), el separado se genera un
    // minuto antes: con la siguiente estacion en adelanto+1.
    const earlyMin = terminalGenerationEarlyMin(terminal, storage);
    // Generacion anticipada en cuenta atras continua: el separado
    // se genera ~75 s antes del momento de salir (cuando falten
    // leadSec+75 s para pasar por Juncaril/Fernando), para que ya
    // este pintado esperando y salga a su hora en _animate aunque
    // el siguiente refresco salte de 3' a 1'. Antes se generaba al
    // marcar el minuto entero del adelanto y, si ese refresco no
    // llegaba o el margen aprendido lo diferia al siguiente
    // minuto, nacia ya tarde.
    const generationDue =
      (terminalOut !== null && terminalOut !== undefined &&
        isFinite(terminalOut)
        ? departure <= 1.25 + earlyMin
        : remainingSec !== null
          ? remainingSec <= leadSec + 75 + earlyMin * 60
          : nextOut !== null && nextOut !== undefined &&
            isFinite(nextOut) && nextOut <= leadMin + earlyMin);
    // Al llegar el momento de salir la departure deducida es 0,
    // pero el separado aun tiene que generarse para salir: no
    // exigir departure > 0,25 en ese caso o se perderia.
    const departureFuture = departure > 0.25 ||
      (!(terminalOut !== null && terminalOut !== undefined &&
          isFinite(terminalOut)) &&
        (remainingSec !== null
          ? remainingSec <= leadSec + 75
          : nextOut !== null && nextOut !== undefined &&
            isFinite(nextOut) && nextOut <= leadMin));
    // Margen con el que al que viene no le da tiempo a llegar y
    // girar. Si en esta terminal ya se genero un esperando que
    // sobraba (aprendido: p. ej. Albolote, 2026-12-26, avanzo hasta
    // Vicuna sin confirmarse), un margen justo no basta al marcar
    // el adelanto: se difiere a que la cuenta atras avance un
    // minuto mas (evidencia mas fuerte) o el margen sea claro. El
    // necesario con margen claro se genera siempre, sin esperar.
    const marginMin = hasArrival && hasDeparture
      ? arrival + turnaroundMin - departure : null;
    const learnedMargin = terminalGenerationMarginMin(terminal, storage);
    const marginOk = marginMin !== null &&
      (marginMin > Math.max(0.01, learnedMargin) ||
       learnedMargin === 0 ||
       // Diferido por fallos aprendidos: se libera cerca del
       // momento de salir en cuenta atras continua (leadSec+15 s),
       // no al siguiente minuto entero, que podia llegar ya en 1'
       // y generar el esperando tarde.
       (remainingSec !== null
         ? remainingSec <= leadSec + 15
         : nextOut !== null && nextOut !== undefined &&
           isFinite(nextOut) && nextOut <= leadMin - 1) ||
       (terminalOut !== null && terminalOut !== undefined &&
        isFinite(terminalOut)));
    const separateArriving = hasArrival && hasDeparture &&
      departureFuture && arrival > 0 &&
      marginMin > 0.01 && marginOk &&
      generationDue &&
      // Si ya salio un metro para esta cuenta atras, el separado
      // sobra: no generar otro esperando para la misma salida.
      !terminalCountdownServed(served, terminal, minsNow, timing);
    if ((hasArrival && arrival <= 0 &&
          (!hasDeparture || departure > 0.25)) ||
        (hasDeparture && departure > 0.25 && !hasArrival) ||
        separateArriving) {
      out.push({ terminal, arrivalDir, outDir,
        arrivalMin: hasArrival ? arrival : null,
        departureMin: hasDeparture ? departure : null,
        turnaroundMin, marginMin, nextOutMin: nextOut, leadMin,
        leadSec, remainingSec,
        // Necesario de verdad: separado con margen claro, o patron
        // asimetrico de terminal (llegada 0 sin salida / salida sin
        // llegada). Ese se genera siempre, haya fallos aprendidos.
        necessary: !separateArriving || marginMin > 0.75,
        separateArriving: !!separateArriving });
    }
  }
  return out;
}
// Cuantos metros pueden estar parados esperando en cada terminal:
// 2 en ambas (en Armilla por el carril unico de Fernando y en
// Albolote igual, el segundo espera detras del primero). Los que
// esperan no cuentan como aparcados en cocheras
// (countTerminalWaiting los cuenta todos).
function terminalWaitingCapacity(terminal) {
  return 2;
}
function terminalWaitingAt(trainsByDir, terminal) {
  const outDir = oppositeDir(terminal);
  return ((trainsByDir && trainsByDir[outDir]) || [])
    .filter((tr) => isTerminalWaitingTrain(tr) &&
      tr.turnaroundFrom === terminal);
}
// Orden de espera en cada terminal (el que lleva mas tiempo
// esperando sale primero) y hueco visual: el segundo se pinta un
// poco detras del primero (hacia Fernando en Armilla, hacia
// Juncaril en Albolote), para que
// se vean los dos y no uno tapando al otro.
const TERMINAL_WAITING_OFFSET_MIN = 0.18;
function assignTerminalWaitingSlots(trainsByDir) {
  for (const terminal of ["albolote", "armilla"]) {
    terminalWaitingAt(trainsByDir, terminal)
      .slice()
      .sort((a, b) => (a.turnaroundSince || a.turnaroundCreatedAt || 0) -
        (b.turnaroundSince || b.turnaroundCreatedAt || 0))
      .forEach((tr, i) => { tr.terminalWaitingSlot = i; });
  }
}
function terminalWaitingShownS(tr, model) {
  const termS = terminalS(tr.turnaroundFrom, model);
  const slot = tr.terminalWaitingSlot || 0;
  if (!slot) return termS;
  const sign = tr.turnaroundFrom === "armilla" ? -1 : 1;
  return termS + sign * slot * TERMINAL_WAITING_OFFSET_MIN;
}
// Esperando en terminal = girado ya parado en ella (fase dwell),
// aun sin salir. El que aun viene llegando (arriving) circula, y
// el que ya salio (departed) tambien.
function isTerminalWaitingTrain(tr) {
  return !!tr && !!tr.turnaround && tr.turnaroundPhase === "dwell";
}
function countTerminalWaiting(trainsByDir) {
  return ["albolote", "armilla"].reduce((n, dir) => n +
    ((trainsByDir && trainsByDir[dir]) || [])
      .filter(isTerminalWaitingTrain).length, 0);
}
// Tren en espera en la terminal, listo para pintarse parado en ella
// con el color del sentido de salida. Reutiliza el giro en
// terminal: al anunciarse/entrar su salida, el tren reconstruido
// en sentido contrario lo reclama (canClaimTurnaround) y se
// convierte en el tren en servicio, sin duplicar. Si ya habia un
// tren llegando a esa terminal, es ese mismo: se convierte en vez
// de crear otro.
function makeTerminalWaitingTrain(existing, info, now, storage) {
  const model = modelFor(info.outDir);
  const termS = terminalS(info.terminal, model);
  // El que aun viene llegando (p. ej. entre Juncaril y Albolote)
  // no se teletransporta a la terminal: sigue llegando con su
  // color y al llegar gira y espera/sale. Solo se pinta parado
  // en la terminal cuando de verdad ha llegado a ella.
  if (existing) {
    const eu = existing.u !== undefined ? existing.u : existing.shown;
    if (remainingToTerminal(eu, info.arrivalDir,
        modelFor(info.arrivalDir)) > 0.02) {
      return {
        ...makeTurnaroundTrain(existing, info.arrivalDir, now, storage),
        terminalWaitingInferred: true,
        terminalWaitingDepartureMin: info.departureMin,
      };
    }
  }
  const base = existing
    ? makeTurnaroundTrain(existing, info.arrivalDir, now, storage)
    : {
        s: termS, t: now, u: termS, shown: termS, marker: null,
        toCerrillo: false, createdAt: now,
        turnaround: true, turnaroundFrom: info.arrivalDir,
        turnaroundPhase: "dwell", turnaroundSince: now,
        turnaroundDwellMs: turnaroundDwellMs(info.arrivalDir, storage),
        turnaroundClaimed: false, turnaroundCreatedAt: now,
      };
  return {
    ...base,
    s: termS, t: now, u: termS, shown: termS,
    turnaround: true, turnaroundFrom: info.arrivalDir,
    turnaroundPhase: "dwell",
    // Salida anunciada ya (<=1 min): lleva esperando, su parada de
    // giro esta cumplida y no hay que retenerlo otro minuto.
    turnaroundSince: base.turnaroundSince !== undefined
      ? base.turnaroundSince
      : (!existing && info.departureMin !== null &&
         info.departureMin !== undefined && info.departureMin <= 1
        // Solo el inferido descubierto ya esperando trae la parada
        // cumplida; un tren real que acaba de llegar gira ahora y
        // parpadea sus 30 s, no sale en el mismo frame.
        ? now - (base.turnaroundDwellMs || 60000) : now),
    terminalWaitingInferred: true,
    terminalWaitingDepartureMin: info.departureMin,
    color: info.outDir === "armilla" ? COLOR_ARMILLA : COLOR_ALBOLOTE,
  };
}

const HTMLElementBase = typeof HTMLElement !== "undefined" ? HTMLElement : class {};
class MetroGranadaMapCard extends HTMLElementBase {
  setConfig(config) {
    this._config = Object.assign({
      entity_albolote: "sensor.metro_sentido_albolote",
      entity_armilla: "sensor.metro_sentido_armilla",
      entity_aprendido: "sensor.metro_aprendido",
      gtfs_url: GTFS_LOCAL_URL, gtfs_fallback_url: GTFS_RAW_URL,
      height: "520px", zoom: 12,
    }, config || {});
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._trains = { albolote: [], armilla: [] }; // {s, shown, marker}
    // No se siembra ningun metro en cocheras al cargar: los
    // aparcados salen de la cuenta (maximo aprendido, 9 por
    // defecto, menos circulando) al primer dato con servicio.
    if (!this._initialDepotSeeded) {
      loadLearnedMaxFleet();
      this._depot = initialParkedDepotTrains();
      this._depotMode = false; this._noServiceSince = null;
      this._initialDepotSeeded = true;
      // Al primer dato con servicio, a cualquier hora, el pico
      // queda en los que ya circulan (base pendiente): esos ya no
      // estan en cocheras. El despertar animado solo vale al
      // principio del dia (isDepotWakeTime); si se abre antes del
      // servicio y este tarda, el modo nocturno sustituye este
      // estado y el despertar de la manana sera animado entero.
      this._depotWake = createDepotWakeState(true, true);
      this._depotWake.fleetSize = getLearnedMaxFleet();
      this._lastServiceCount = 0;
    }
    this._cerrilloTransferredAt = [];
    if (this._gtfsMode === undefined) {
      this._gtfsMode = false;
      this._lastGtfsRefresh = 0;
    }
    // Generaciones retenidas sin pintar hasta confirmarse en otro
    // refresco, en contextos con fallos aprendidos.
    if (!this._pendingGenerations) {
      this._pendingGenerations = { albolote: [], armilla: [] };
    }
    // Conteo estabilizado con histeresis (total/cocheras).
    if (!this._countStabilizer) {
      this._countStabilizer = createCountStabilizer();
      this._stableServiceCount = null;
      this._dataRefreshKey = null;
      this._isNewDataRefresh = true;
    }
    // Salida ya servida por terminal en la cuenta atras actual.
    if (!this._terminalDepartureServed) {
      this._terminalDepartureServed = { albolote: false, armilla: false };
    }
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    this._updateData();
  }
  getCardSize() { return 8; }
  _trainIcon(color, size = 26, blink = false) {
    const px = Math.round(size);
    return this._L.divIcon({ className: "", iconSize: [px, px],
      iconAnchor: [px / 2, px / 2],
      html: `<div class="train${blink ? " train-turning" : ""}" style="background:${color};width:${px}px;height:${px}px;font-size:${Math.max(6, Math.round(px * 15 / 26))}px;border-width:${px < 16 ? 1 : 2}px">🚇</div>` });
  }
  // Los aparcados en cocheras escalan con el zoom: tamano normal (26)
  // al acercar (zoom >= 15) y mas pequeno al alejar, con minimo
  // de 8 px, para que no se agranden ni se solapen en la playa.
  _parkedIconSize() {
    const zoom = this._map ? this._map.getZoom() : 15;
    return Math.max(8, Math.min(26, 26 * Math.pow(2, (zoom - 15) * 0.6)));
  }
  // Repinta el marcador solo si cambia el color (p. ej. un tren pasa
  // a ser de Cerrillo) o el tamano, y deja su tooltip al dia.
  _paintTrain(tr, color, tooltip, size = 26, blink = false) {
    if (!tr.marker) return;
    // Si se pinta, tiene que estar en el mapa: al girar en
    // terminal el tren cambia de lista de sentido conservando su
    // marcador, y la limpieza de marcadores de la lista antigua
    // lo borraba del mapa sin que nadie lo volviera a anadir
    // (setLatLng/setIcon sobre una capa fuera del mapa no la
    // repone): el metro llegaba a Armilla y se volatilizaba
    // aunque el objeto seguia esperando y parpadeando.
    if (this._map && !this._map.hasLayer(tr.marker)) {
      tr.marker.addTo(this._map);
    }
    const px = Math.round(size);
    if (tr._colorShown !== color || tr._sizeShown !== px ||
        !!tr._blinkShown !== !!blink) {
      tr.marker.setIcon(this._trainIcon(color, px, blink));
      tr._colorShown = color;
      tr._sizeShown = px;
      tr._blinkShown = !!blink;
    }
    if (tr._tooltipShown !== tooltip) {
      tr.marker.bindTooltip(tooltip);
      tr._tooltipShown = tooltip;
    }
  }
  connectedCallback() {
    if (this._map) {
      requestAnimationFrame(() => this._fitWhenVisible());
      if (!this._raf) this._animate();
    }
  }
  disconnectedCallback() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
    if (this._resizeObs) this._resizeObs.disconnect();
    if (this._intersectObs) this._intersectObs.disconnect();
  }
  // Si la tarjeta nace oculta (otra pestana), Leaflet calcula zoom con
  // tamano 0 y se queda en mapamundi. Al tener tamano real, recalcular
  // y encuadrar la linea (solo hasta el primer encuadre valido, para no
  // pisar el zoom/paneo del usuario al cambiar de pestana despues).
  _fitWhenVisible() {
    if (!this._map || this._fitted) return;
    const el = this.shadowRoot.getElementById("map");
    if (!el || el.clientWidth < 50 || el.clientHeight < 50) return;
    this._map.invalidateSize();
    this._map.fitBounds(this._bounds);
    this._fitted = true;
  }

  async _render() {
    const root = this.shadowRoot;
    root.innerHTML = `
      <style>
        :host{display:block}
        ha-card{overflow:hidden}
        #map{height:${this._config.height};width:100%;z-index:0}
        .legend{display:flex;gap:16px;padding:8px 12px;font-size:13px;flex-wrap:wrap}
        .dot{display:inline-block;width:12px;height:12px;border-radius:50%;vertical-align:-1px;margin-right:5px;border:2px solid #fff;box-shadow:0 0 0 1px #888}
        .train{width:26px;height:26px;border-radius:50%;border:2px solid #fff;color:#fff;
          display:flex;align-items:center;justify-content:center;font-size:15px;
          box-shadow:0 1px 5px rgba(0,0,0,.5)}
        /* Giro en terminal: parpadeo suave azul<->rojo unos 30 s */
        @keyframes metro-turn{from{background:${COLOR_ARMILLA}}to{background:${COLOR_ALBOLOTE}}}
        .train-turning{animation:metro-turn .55s ease-in-out infinite alternate}
        .stlabel{background:rgba(255,255,255,.85);border:none;box-shadow:none;font-size:11px;padding:1px 4px}
        .stminutes{background:rgba(255,255,255,.88);border:1px solid rgba(0,0,0,.18);
          border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.25);font-size:11px;
          font-weight:600;line-height:1.25;padding:2px 5px;white-space:nowrap;
          pointer-events:none}
        .stminutes span{display:block}
      </style>
      <ha-card>
        <div id="map"></div>
        <div class="legend">
          <span><span class="dot" style="background:${COLOR_ARMILLA}"></span>→ Armilla</span>
          <span><span class="dot" style="background:${COLOR_ALBOLOTE}"></span>→ Albolote</span>
          <span><span class="dot" style="background:${COLOR_CERRILLO}"></span>→ Cerrillo Maracena</span>
          <span><span style="display:inline-block;width:22px;border-top:3px dashed #c00b31;vertical-align:middle;margin-right:5px"></span>Cocheras</span>
          <span><span style="display:inline-block;width:22px;border-top:3px dashed #c00b31;vertical-align:middle;margin-right:5px"></span>Prolongación sur</span>
          <span id="info">Posiciones estimadas desde los minutos por estación</span>
        </div>
      </ha-card>`;
    const L = await loadLeaflet();
    if (!root.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet"; link.href = LEAFLET_CSS;
      root.appendChild(link);
    }
    this._L = L;
    const map = L.map(root.getElementById("map"), { scrollWheelZoom: false });
    this._map = map;
    // Al cambiar el zoom se reescalan los aparcados en cocheras y
    // aparecen/desaparecen los minutos junto a cada estacion.
    map.on("zoomend", () => {
      for (const tr of this._depot || []) {
        if (tr.phase === "parked" && tr.marker) {
          this._paintTrain(tr, COLOR_CERRILLO, "En cocheras",
            this._parkedIconSize());
        }
      }
      this._updateStationMinuteLabels();
    });
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
      attribution: "Tiles &copy; Esri &mdash; Source: Esri, OpenStreetMap contributors", maxZoom: 18,
    }).addTo(map);
    L.polyline(SMOOTH_LINE, { color: "#c00b31", weight: 4, opacity: 0.85 }).addTo(map);
    // Ramal a cocheras en discontinuo; su punto va en la via central
    L.polyline(DEPOT_SMOOTH, { color: "#c00b31", weight: 3, opacity: 0.8,
      dashArray: "6 8" }).addTo(map);
    // Vias paralelas de la playa de cocheras, tambien discontinuas
    for (const yardLine of DEPOT_YARD_LINES) {
      L.polyline(yardLine, { color: "#c00b31", weight: 2, opacity: 0.65,
        dashArray: "5 7" }).addTo(map);
    }
    L.circleMarker(depotCenterPos(), { radius: 6, color: "#c00b31", weight: 2,
      fillColor: "#fff", fillOpacity: 1 }).addTo(map)
      .bindTooltip("Cocheras", { direction: "top", className: "stlabel" });
    // Prolongacion sur en discontinuo, con sus estaciones (sin trenes)
    L.polyline(SOUTH_EXTENSION_SMOOTH, { color: "#c00b31", weight: 3,
      opacity: 0.8, dashArray: "6 8" }).addTo(map);
    for (const [name, lat, lon] of SOUTH_EXTENSION_STATIONS) {
      L.circleMarker([lat, lon], {
        radius: 5, color: "#c00b31", weight: 2, fillColor: "#fff", fillOpacity: 1,
      }).addTo(map)
        .bindTooltip(name, { permanent: false, direction: "top", className: "stlabel" })
        .bindPopup(`<b>${name}</b><br>Prolongación sur`);
    }
    this._stationMarkers = STATIONS.map(([key, name, lat, lon]) => {
      const m = L.circleMarker([lat, lon], {
        radius: 5, color: "#c00b31", weight: 2, fillColor: "#fff", fillOpacity: 1,
      }).addTo(map);
      m.bindTooltip(name, { permanent: false, direction: "top", className: "stlabel" });
      m.bindPopup(name);
      return m;
    });
    // Etiquetas de minutos: solo se muestran con mucho zoom (ver
    // _updateStationMinuteLabels), para no tapar el mapa al alejar.
    this._stationMinuteMarkers = STATIONS.map(([, , lat, lon]) =>
      L.marker([lat, lon], {
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: "", iconSize: [62, 32],
          iconAnchor: [-10, 16], html: "" }),
      }));
    // Si se vuelve a renderizar, los trenes de cocheras son los mismos;
    // solo hay que recrear sus marcadores en el mapa nuevo.
    for (const tr of this._depot || []) {
      tr.marker = null; tr._colorShown = undefined; tr._sizeShown = undefined; tr._tooltipShown = undefined;
    }
    this._bounds = L.latLngBounds(
      STATIONS.map((s) => [s[2], s[3]])
        .concat(SOUTH_EXTENSION_STATIONS.map((s) => [s[1], s[2]]))).pad(0.05);
    this._fitted = false;
    map.fitBounds(this._bounds);
    this._fitWhenVisible();
    // Reintentos tras el primer render y al hacerse visible/redimensionar
    requestAnimationFrame(() => this._fitWhenVisible());
    setTimeout(() => this._fitWhenVisible(), 200);
    setTimeout(() => this._fitWhenVisible(), 1000);
    if (typeof ResizeObserver !== "undefined") {
      this._resizeObs = new ResizeObserver(() => this._fitWhenVisible());
      this._resizeObs.observe(root.getElementById("map"));
    }
    if (typeof IntersectionObserver !== "undefined") {
      this._intersectObs = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) this._fitWhenVisible();
      });
      this._intersectObs.observe(this);
    }
    this._updateData();
    this._animate();
    // Precargar el GTFS para tenerlo listo si la API deja de
    // actualizar de dia; si ya hay datos caducados, al llegar el
    // JSON se repinta en modo horario.
    this._ensureGtfsLoaded();
  }

  // Con zoom >= 15 salen los minutos de ambos sentidos junto a cada
  // estacion (rojo hacia Albolote, azul hacia Armilla); al alejar
  // desaparecen para no tapar la linea ni los trenes.
  _updateStationMinuteLabels() {
    if (!this._map || !this._L || !this._stationMinuteMarkers) return;
    const show = this._map.getZoom() >= 15;
    const fmt = (m) => m === null || m === undefined ? "—" : m + "′";
    this._stationMinuteMarkers.forEach((marker, i) => {
      if (!show) {
        if (this._map.hasLayer(marker)) this._map.removeLayer(marker);
        return;
      }
      const a = this._alboloteMinutes && this._alboloteMinutes[i];
      const b = this._armillaMinutes && this._armillaMinutes[i];
      const html = `<div class="stminutes">` +
        `<span style="color:${COLOR_ALBOLOTE}">→ Alb ${fmt(a)}</span>` +
        `<span style="color:${COLOR_ARMILLA}">→ Arm ${fmt(b)}</span></div>`;
      if (marker._minutesHtml !== html) {
        marker.setIcon(this._L.divIcon({ className: "",
          iconSize: [62, 32], iconAnchor: [-10, 16], html }));
        marker._minutesHtml = html;
      }
      if (!this._map.hasLayer(marker)) marker.addTo(this._map);
    });
  }


  _ensureGtfsLoaded() {
    if (gtfsData || this._gtfsLoading) return;
    this._gtfsLoading = true;
    loadGtfsData([this._config && this._config.gtfs_url,
                  this._config && this._config.gtfs_fallback_url])
      .then((data) => {
        this._gtfsLoading = false;
        if (data && this._hass && this._map) this._updateData();
      });
  }
  // Salir del modo GTFS: fuera marcadores de horario y trenes a
  // cero para que la reconstruccion en vivo (o cocheras) parta
  // limpia, sin emparejar con trenes de horario.
  _exitGtfsMode() {
    if (!this._gtfsMode) return;
    this._gtfsMode = false;
    for (const dir of ["albolote", "armilla"]) {
      for (const tr of this._trains[dir]) {
        if (tr.marker && this._map) this._map.removeLayer(tr.marker);
        tr.marker = null;
      }
    }
    this._trains = { albolote: [], armilla: [] };
    this._markers = {};
    // Al volver a vivo el primer conteo es la base, sin histeresis
    // contra el numero del horario.
    this._countStabilizer = createCountStabilizer();
    this._stableServiceCount = null;
  }
  // Pintar los trenes segun horario GTFS en este instante. Se
  // llama al entrar en modo GTFS y desde _animate unas veces por
  // segundo; los marcadores se conservan por id de viaje. Si el
  // horario dice que ya no hay servicio, manda a cocheras.
  _refreshGtfs(now, result) {
    if (!gtfsData || !this._map) return false;
    const res = result || gtfsTrainsAt(gtfsData, now);
    if (!gtfsInServiceWindow(res)) {
      this._exitGtfsMode();
      if (!this._depotMode) this._enterDepot();
      return false;
    }
    if (this._depotMode) this._exitDepot();
    if (!this._gtfsMode) {
      // Cambio a horario GTFS: las generaciones en vivo pendientes
      // se descartan sin registrar, no son fallos suyos.
      for (const dir of ["albolote", "armilla"]) {
        for (const tr of this._trains[dir]) {
          resolveGenerationEvents(tr, null, null);
        }
      }
      this._pendingGenerations = { albolote: [], armilla: [] };
    }
    this._gtfsMode = true;
    this._noServiceSince = null;
    this._lastGtfsRefresh = now;
    const oldById = new Map();
    for (const dir of ["albolote", "armilla"]) {
      for (const tr of this._trains[dir]) {
        if (tr.id) oldById.set(tr.id, tr);
      }
    }
    const lists = { albolote: [], armilla: [] };
    const alive = new Set();
    for (const gt of res.trains) {
      const tr = oldById.get(gt.id) || {
        id: gt.id, marker: null, createdAt: now,
      };
      tr.gtfs = true;
      tr.dir = gt.dir;
      tr.s = gt.s; tr.u = gt.s; tr.shown = gt.s; tr.t = now;
      tr.toCerrillo = !!gt.toCerrillo;
      tr.dwelling = gt.dwelling;
      delete tr.turnaround; delete tr.turnaroundPhase;
      delete tr.ghostSince; delete tr._sentToDepot;
      lists[gt.dir].push(tr);
      const color = tr.toCerrillo ? COLOR_CERRILLO
        : gt.dir === "armilla" ? COLOR_ARMILLA : COLOR_ALBOLOTE;
      const tooltip = (tr.toCerrillo ? "→ Cerrillo Maracena"
        : gt.dir === "armilla" ? "→ Armilla" : "→ Albolote") +
        " · horario GTFS";
      // Parada final GTFS en Armilla/Albolote (30 s): parpadea
      // azul<->rojo como el giro en vivo.
      const gtfsBlink = !!gt.dwelling && !tr.toCerrillo &&
        (gt.stopIdx === 0 || gt.stopIdx === STATIONS.length - 1);
      if (!tr.marker) {
        tr.marker = this._L.marker(posAt(tr.shown, gt.dir), {
          icon: this._trainIcon(color, 26, gtfsBlink), zIndexOffset: 1000,
        }).addTo(this._map);
        tr._colorShown = color;
        tr._blinkShown = gtfsBlink;
      } else tr.marker.setLatLng(posAt(tr.shown, gt.dir));
      this._paintTrain(tr, color, tooltip, 26, gtfsBlink);
      alive.add(tr.marker);
    }
    for (const dir of ["albolote", "armilla"]) {
      for (const tr of this._trains[dir]) {
        if (tr.marker && !alive.has(tr.marker)) {
          this._map.removeLayer(tr.marker);
          tr.marker = null;
        }
      }
    }
    this._trains = lists;
    this._markers = {
      albolote: new Set(lists.albolote.map((tr) => tr.marker)),
      armilla: new Set(lists.armilla.map((tr) => tr.marker)),
    };
    // Cuenta de cocheras igual que en vivo: aparcados = maximo
    // aprendido - circulando segun horario.
    const n = res.trains.length;
    this._lastCirculatingCount = n;
    this._lastTerminalWaitingCount = 0;
    this._lastServiceCount = n;
    if (this._depotWake && this._depotWake.baselinePending && n > 0) {
      const removed = applyDepotWakeBaseline(this._depotWake,
        this._depot, n);
      for (const tr of removed) {
        if (tr.marker && this._map) this._map.removeLayer(tr.marker);
        tr.marker = null;
      }
    }
    updateDepotWake(this._depotWake, n, this._depot, now);
    const ensured = ensureParkedDepotTrains(this._depot, n,
      this._depotWake, now, 0);
    for (const tr of ensured.removed || []) {
      if (tr.marker && this._map) this._map.removeLayer(tr.marker);
      tr.marker = null;
    }
    // Sin minutos en vivo que ensenar: etiquetas y popups a «—».
    this._alboloteMinutes = STATIONS.map(() => null);
    this._armillaMinutes = STATIONS.map(() => null);
    if (this._stationMarkers) {
      STATIONS.forEach(([, name], i) => {
        this._stationMarkers[i].setPopupContent(
          `<b>${name}</b><br>Sin datos en vivo · horario GTFS`);
      });
    }
    this._updateStationMinuteLabels();
    const info = this.shadowRoot.getElementById("info");
    if (info) {
      info.textContent =
        `${n} trenes · sin datos en vivo · horario GTFS` +
        (this._depot.length ? ` · ${this._depot.length} en cocheras` : "");
    }
    return true;
  }

  _updateData() {
    if (!this._hass || !this._map) return;
    const now = Date.now();
    // Tiempos aprendidos (si el sensor existe): reconstruir el modelo
    // solo cuando cambian sus atributos.
    const learned = this._hass.states[this._config.entity_aprendido];
    const learnedSig = learned ? JSON.stringify(learned.attributes || {}) : "";
    if (learnedSig !== this._learnedSig) {
      this._learnedSig = learnedSig;
      timingModel = buildTimingModel(learned && learned.attributes);
      const counts = learned && learned.attributes
        ? [].concat(learned.attributes.conteos_tramos_armilla || [],
                    learned.attributes.conteos_tramos_albolote || []) : [];
      this._learnedSamples = counts.reduce((a, n) => a + (isFinite(n) ? n : 0), 0);
    }
    const minsNow = {};
    for (const dir of ["albolote", "armilla"]) {
      const st0 = this._hass.states[this._config["entity_" + dir]];
      minsNow[dir] = parseMinutes(st0 && st0.attributes);
    }
    // Respaldo GTFS: sin actualizaciones en vivo, de dia se pinta
    // segun horario y de noche/fuera de servicio GTFS manda a
    // cocheras. Al volver datos frescos se sale del modo GTFS y
    // sigue la reconstruccion normal de abajo.
    const fechas = {};
    for (const dir of ["albolote", "armilla"]) {
      const stF = this._hass.states[this._config["entity_" + dir]];
      fechas[dir] = stF && (stF.attributes.Fecha || stF.state);
    }
    // Identidad del refresco de datos: la Fecha de la fuente (o los
    // minutos si no hay Fecha). hass llama a _updateData por
    // cualquier cambio de estado; sin refresco nuevo no se confirma
    // ningun tren ni se mueve el conteo estabilizado.
    const refreshKey = (fechas.albolote || fechas.armilla)
      ? `${fechas.albolote || ""}|${fechas.armilla || ""}`
      : JSON.stringify([minsNow.albolote, minsNow.armilla]);
    this._isNewDataRefresh = refreshKey !== this._dataRefreshKey;
    this._dataRefreshKey = refreshKey;
    // Fecha de la fuente por sentido en ms, para la cuenta atras
    // continua de salida de terminal entre refrescos. Sin Fecha
    // legible, la hora de recepcion del refresco nuevo (y se
    // conserva en las llamadas repetidas de hass del mismo dato).
    const fechasMs = {};
    for (const dir of ["albolote", "armilla"]) {
      const parsed = fechas[dir] ? Date.parse(fechas[dir]) : NaN;
      fechasMs[dir] = isFinite(parsed) ? parsed
        : this._isNewDataRefresh || !this._minutesFechaMs
          ? now : this._minutesFechaMs[dir];
    }
    this._minutesFechaMs = fechasMs;
    const timing = { fechasMs, now };
    if (liveDataStale(minsNow, fechas, now)) {
      if (gtfsData) {
        const res = gtfsTrainsAt(gtfsData, now);
        if (gtfsInServiceWindow(res)) {
          // _animate ya refresca el horario unas veces por segundo;
          // no recalcular en cada actualizacion de hass.
          if (!this._gtfsMode || now - (this._lastGtfsRefresh || 0) >= 250) {
            this._refreshGtfs(now, res);
          }
          return;
        }
        // GTFS dice que no hay servicio: cocheras, sin esperar la
        // gracia de fin de servicio de los datos en vivo.
        this._exitGtfsMode();
        this._alboloteMinutes = STATIONS.map(() => null);
        this._armillaMinutes = STATIONS.map(() => null);
        if (!this._depotMode) this._enterDepot();
        const infoNight = this.shadowRoot.getElementById("info");
        if (infoNight) {
          infoNight.textContent =
            `Sin servicio · ${this._depot.length} trenes en cocheras`;
        }
        return;
      }
      // Aun sin GTFS cargado: pedirlo y seguir con el camino de
      // siempre (fantasmas y gracia) hasta que llegue.
      this._ensureGtfsLoaded();
    } else if (this._gtfsMode) {
      this._exitGtfsMode();
    }
    // Rearmar al subir la cuenta por encima del adelanto y
    // detectar la salida ya servida (metro por el primer tramo).
    this._terminalDepartureServed = updateTerminalDepartureServed(
      this._terminalDepartureServed, minsNow, this._trains, timing);
    if (isNoService(minsNow.albolote, minsNow.armilla)) {
      if (!this._noServiceSince) this._noServiceSince = now;
    } else {
      this._noServiceSince = null;
      if (this._depotMode) this._exitDepot();
    }
    // Generaciones pendientes al empezar el refresco: si al acabar
    // ya no estan en ningun tren (desaparecio sin confirmarse,
    // duplico a otro y se fusiono/suprimio), cuentan como fallo en
    // su contexto. Las confirmadas se resuelven al emparejar.
    const genSnapshot = this._isNewDataRefresh && !this._depotMode
      ? ["albolote", "armilla"].flatMap((dir) =>
          this._trains[dir].flatMap((tr) => pendingGenerationEvents(tr)))
      : [];
    // Giro en terminal: el que ya llego a Armilla/Albolote pasa a
    // ser del sentido contrario (mismo marcador) y espera su
    // parada de giro en la terminal; el tren reconstruido que
    // salga de ahi lo reclamara en el emparejamiento, sin duplicar.
    // En Armilla gira y espera ahi aunque los minutos de salida
    // se hayan perdido (todo «-» sentido Albolote) o no haya
    // salido el 0 de llegada: sin esto quedaba en sentido Armilla
    // pegado a la terminal y podia esfumarse entre Fernando y
    // Armilla al perderse su objetivo; convertido, el esperando
    // en Armilla no caduca (ver waiting) y solo sale por su
    // salida, a cocheras o por fin de servicio.
    if (!this._depotMode) {
      for (const dir of ["albolote", "armilla"]) {
        const opp = oppositeDir(dir);
        if (dir !== "armilla" &&
            minsNow[opp].every((m) => m === null)) continue;
        const modelT = modelFor(dir);
        const staying = [];
        for (const o of this._trains[dir]) {
          const ou = o.u !== undefined ? o.u : o.shown;
          if ((!o.turnaround || o.turnaroundPhase === "departed") &&
              !o.toCerrillo && !o._sentToDepot &&
              remainingToTerminal(ou, dir, modelT) <= 0.02) {
            this._trains[opp].push(makeTurnaroundTrain(o, dir, now));
          } else staying.push(o);
        }
        this._trains[dir] = staying;
      }
    }
    for (const dir of this._depotMode ? [] : ["albolote", "armilla"]) {
      const st = this._hass.states[this._config["entity_" + dir]];
      const minutes = parseMinutes(st && st.attributes);
      const fecha = st && (st.attributes.Fecha || st.state);
      const t0 = fecha ? Date.parse(fecha) : NaN;
      const ageMin = isFinite(t0) ? Math.max(0, (now - t0) / 60000) : 0;
      this["_" + dir + "Minutes"] = minutes;
      const model0 = modelFor(dir);
      if (minutes.every((m) => m === null)) {
        // Sin datos en todo el sentido: fantasmas avanzando max 4 min,
        // salvo terminadores de Cerrillo, que ya van a cocheras.
        const sign0 = dir === "armilla" ? 1 : -1;
        if (dir === "albolote") {
          for (const o of this._trains[dir]) {
            if (cerrilloTransferDue(o, minutes, model0, true)) {
              this._sendTrainToDepot(o, now);
            }
          }
        }
        this._trains[dir] = this._trains[dir]
          .filter((o) => !o._sentToDepot &&
            ((o.turnaround && o.turnaroundPhase !== "departed" &&
              // En Armilla no desaparece ninguno: el esperando en
              // esa terminal no caduca a los 20 min, solo sale por
              // giro/salida, cocheras o fin de servicio.
              (o.turnaroundFrom === "armilla" ||
               o.turnaroundPhase === "arriving" ||
               now - (o.turnaroundCreatedAt || now) < TURNAROUND_MAX_WAIT_MS)) ||
             ghostEligible(o, dir, minutes, model0, now)))
          .map((o) => o.turnaround && o.turnaroundPhase !== "departed" ? o
            : ({ ...o, s: o.s + sign0 * (now - o.t) / 60000, t: now,
                 turnaround: undefined, turnaroundPhase: undefined,
                 ghostSince: o.ghostSince || now }));
        continue;
      }
      // Avanzar la estimacion desde la Fecha de la fuente hasta ahora
      const model = modelFor(dir);
      const rawTargets = reconstruct(minutes, dir, model);
      // Solo sentido Albolote puede terminar en Cerrillo de Maracena.
      const toCerrillo = dir === "albolote"
        ? cerrilloFlags(minutes, rawTargets, model) : rawTargets.map(() => false);
      // Con la Fecha vieja el objetivo junto a Albolote se salia
      // del rango y se descartaba (tren desaparecido entre
      // Juncaril y Albolote): se ancla al extremo en vez de
      // borrarlo; el emparejamiento/supresion de duplicados
      // junto a la terminal decide si es el mismo metro.
      const targets = rawTargets
        .map((s, i) => ({ s: Math.max(0, Math.min(model.total,
                            dir === "armilla" ? s + ageMin : s - ageMin)),
                          toCerrillo: toCerrillo[i] }));
      // Emparejar con trenes ya pintados para no saltar; se conserva su
      // reloj propio (u) para que un salto de datos no lo clave ni lo
      // haga retroceder: la correccion se reparte en _animate.
      const old = this._trains[dir];
      const used = new Set();
      const sign = dir === "armilla" ? 1 : -1;
      const cerrilloU = model.cum[CERRILLO_IDX];
      const matched = targets.map(({ s, toCerrillo: endsCerrillo }) => {
        let best = null, bd = 3, bestActiveTurn = false;
        for (const o of old) {
          if (used.has(o) || o._sentToDepot) continue;
          const ou = o.u !== undefined ? o.u : o.shown;
          // Girado que ya salio de la terminal: es un tren normal
          // mas. Si se le sigue tratando como giro, canClaim lo
          // rechaza siempre, no se empareja con su objetivo y
          // desaparece en el siguiente refresco (p. ej. entre
          // Albolote y Juncaril, si ademas hay un segundo
          // esperando en Albolote el tren nuevo que lo sustituia
          // se suprime como duplicado junto a la terminal).
          const oActiveTurn = !!o.turnaround &&
            o.turnaroundPhase !== "departed";
          // Un terminador ya en Cerrillo no se reempareja con el tren
          // siguiente que viene detras: el viejo va a cocheras y el
          // nuevo nace como tren distinto.
          if (dir === "albolote" && o.toCerrillo &&
              ou <= cerrilloU + 0.75 && s > ou + 0.75) continue;
          // Girado en terminal: solo reclama el tren que sale de
          // esa terminal, no cualquier tren del sentido contrario.
          if (oActiveTurn && !canClaimTurnaround(o, s, dir, model)) continue;
          // Casi en su terminal no se reempareja con el tren
          // siguiente que viene detras: el viejo gira en terminal
          // y el nuevo nace como tren distinto.
          if (!oActiveTurn &&
              remainingToTerminal(ou, dir, model) < 1.0 &&
              sign * (s - ou) < -0.75) continue;
          const d = Math.abs(ou - s);
          // En el ultimo tramo hacia su terminal el objetivo puede
          // quedar a mas de 3 min del tren pintado: entre Fernando
          // y Armilla el tramo aprendido ya pasa de 3 min y, si el
          // que va a Armilla espera en Fernando por el carril unico,
          // su objetivo en Armilla quedaba fuera del limite, el
          // tren se descartaba y nacia un duplicado en la estacion
          // que luego retrocedia a Fernando. En la aproximacion a
          // terminal (objetivo por delante, no el tren siguiente
          // que viene detras) el limite cubre el tramo entero.
          const approachSegMin = Math.abs(
            model.cum[terminalIdx(dir)] -
            model.cum[terminalNextIdx(dir)]);
          const inTerminalApproach = !oActiveTurn &&
            remainingToTerminal(ou, dir, model) <= approachSegMin + 0.35 &&
            sign * (s - ou) >= -0.35;
          // Fantasma del tramo protegido Cerrillo-Armilla que
          // reaparece tras un hueco «-» largo (retenido en paradas
          // o con los minutos saltando): su objetivo puede quedar
          // a mas de 3 min del tren pintado y, con el limite de
          // siempre, nacia un duplicado mientras el fantasma
          // seguia pintado. En el tramo protegido el limite sube a
          // 4,5 min para que lo reclame el mismo tren, sin
          // duplicar; la frecuencia normal (~7 min) deja el tren
          // siguiente fuera de ese alcance.
          const centralRematch = !oActiveTurn &&
            inCentralStretch(ou, model, 0.5) &&
            inCentralStretch(s, model, 0.5);
          const limit = oActiveTurn ? TERMINAL_CLAIM_MIN + 0.1
            : inTerminalApproach ? approachSegMin + 1.25
            : centralRematch ? 4.5 : 3;
          // Prioridad del girado solo junto a la terminal: si el
          // objetivo ya va por el tramo Albolote-Juncaril y hay
          // un tren normal cerca de el, es ese tren, no el
          // segundo esperando en Albolote reclamandoselo y
          // dejando al saliente como fantasma duplicado.
          const targetNearTerminal =
            Math.abs(s - terminalS(oppositeDir(dir), model)) <= 1.0;
          if (best && bestActiveTurn && !oActiveTurn &&
              targetNearTerminal) continue;
          // Con 2 esperando en la terminal, el que lleva mas tiempo
          // esperando reclama la primera salida; el otro se queda.
          const earlierWaiting = oActiveTurn && best && bestActiveTurn &&
            (o.turnaroundSince || o.turnaroundCreatedAt || 0) <
            (best.turnaroundSince || best.turnaroundCreatedAt || 0);
          if (d < limit && (best === null || d < bd ||
              (oActiveTurn && !bestActiveTurn && targetNearTerminal) ||
              (earlierWaiting && d <= bd + 0.01))) {
            bd = d; best = o; bestActiveTurn = oActiveTurn;
          }
        }
        if (best) used.add(best);
        // Aprender el tiempo real de vuelta: si el girado ya salio
        // de la terminal (el objetivo se alejo de ella), la vuelta
        // duro desde su llegada hasta esa salida estimada.
        if (best && best.turnaround && !best.turnaroundObserved &&
            best.turnaroundSince !== undefined) {
          const distOut = Math.abs(s - terminalS(best.turnaroundFrom, model));
          if (distOut >= 0.75) {
            const departAt = now - distOut * 60000;
            const arrivedAt = best.turnaroundArrivedAt ||
              best.turnaroundSince;
            if (departAt > arrivedAt) {
              recordTurnaroundObserved(best.turnaroundFrom,
                (departAt - arrivedAt) / 1000);
              best.turnaroundObserved = true;
            }
          }
        }
        // Tren nuevo: nace ya con el retraso de seguridad y sin pasar
        // de la siguiente estacion si aun pone minutos >0.
        let u0 = best && best.u !== undefined ? best.u : s - sign * SAFETY_DELAY_MIN;
        // Nacido junto a su terminal de salida con la siguiente
        // estacion ya en el adelanto aprendido (p. ej. abrir la
        // tarjeta con Juncaril en 3): ya esta saliendo, no hay
        // que sumarle otra vez la parada de terminal al pintar.
        const originTerminal = oppositeDir(dir);
        const nextOutMin = minutes[terminalNextIdx(originTerminal)];
        const bornRemainingSec = continuousNextStationRemainingSec(
          minsNow, originTerminal, timing);
        const bornDeparting = !bestActiveTurn &&
          Math.abs(s - terminalS(originTerminal, model)) <= 0.02 &&
          nextOutMin !== null && nextOutMin !== undefined &&
          isFinite(nextOutMin) &&
          (bornRemainingSec !== null
            ? bornRemainingSec <=
                terminalDepartureLeadSec(originTerminal, model) + 15
            : nextOutMin <= terminalDepartureLeadMin(originTerminal, model));
        if (bornDeparting) u0 = terminalS(originTerminal, model);
        // Saliente de Armilla que nace ya dentro del tramo
        // Fernando-Armilla (abrir la tarjeta con Fernando sentido
        // Albolote en 2 o 1) mientras un metro viene hacia Armilla
        // por ese mismo tramo: no nace cruzandose con el ni lo
        // convierte en sentido Albolote a mitad de tramo. Nace
        // parado en Armilla y el tope de entrada al carril unico
        // lo retiene ahi hasta que el que viene llegue a la
        // estacion y gire; solo entonces sale.
        const bornHeldAtArmilla = !best && dir === "albolote" &&
          inSingleTrack(u0, model) &&
          (this._trains.armilla.some((o) => !o._sentToDepot &&
             !(o.turnaround && o.turnaroundPhase === "dwell") &&
             inSingleTrack(o.u !== undefined ? o.u : o.shown, model)) ||
           old.some((o) => o.turnaround &&
             o.turnaroundPhase === "arriving" &&
             o.turnaroundFrom === "armilla" &&
             inSingleTrack(o.u !== undefined ? o.u : o.shown, model)));
        if (bornHeldAtArmilla) u0 = terminalS("armilla", model);
        const cappedU0 = Math.max(0, Math.min(model.total,
          capBeforeNextStation(u0, dir, minutes, model)));
        // Nacido ya en/pasada la siguiente estacion con minutos >0:
        // nace retenido en la propia parada hasta que ponga 0.
        const bornHeld = cappedU0 !== u0 && !(best && best.heldIdx !== undefined)
          ? nextStationInfo(u0, dir, model) : null;
        // Recien salido de la terminal y aun en el primer tramo:
        // ritmo normal, sin correr para recuperar. Si se adopta
        // el objetivo reconstruido (p. ej. Juncaril ya en 1', que
        // implica el metro a mitad de tramo), _animate lo
        // teletransporta hasta el limite de retraso y lo acelera
        // a 1,9x: salia tarde y corria mucho. Se ancla el
        // objetivo a su posicion pintada para que avance a 1x
        // hasta la siguiente estacion.
        const firstSegMin = Math.abs(
          model.cum[terminalNextIdx(originTerminal)] -
          terminalS(originTerminal, model));
        const paceOnly = !!(best && best.skipTerminalDwell &&
          Math.abs(cappedU0 - terminalS(originTerminal, model)) <
            firstSegMin);
        return {
          s: paceOnly ? cappedU0 + sign * SAFETY_DELAY_MIN : s,
          t: now,
          // La marca de terminador se conserva hasta Cerrillo aunque
          // un refresco deje de implicarla.
          toCerrillo: endsCerrillo || !!(best && best.toCerrillo &&
            dir === "albolote" && u0 > cerrilloU - 1),
          u: cappedU0,
          shown: best ? best.shown : s,
          marker: best ? best.marker : null,
          _isNew: !best,
          _bornDeparting: bornDeparting,
          // Generacion a aprender: nacido sin confirmacion en esta
          // estacion/sentido; si venia de un tren ya pintado, se
          // conservan sus generaciones pendientes (nacido, fantasma
          // o esperando de terminal) hasta confirmarse o fallar.
          _genEvents: best ? best._genEvents
            : [makeGenerationEvent("born", dir,
                generationStationIdx(s, model), now)],
          // Confirmacion para el conteo: nuevo = 1 refresco, aun no
          // cuenta; emparejado otra vez = confirmado.
          _seenRefreshes: best
            ? (best._seenRefreshes || 1) +
              (this._isNewDataRefresh ? 1 : 0)
            : 1,
          cerrilloArrivedAt: best ? best.cerrilloArrivedAt : undefined,
          cerrilloDwellDone: best ? best.cerrilloDwellDone : undefined,
          createdAt: best ? (best.createdAt || now) : now,
          terminalArrivedAt: best ? best.terminalArrivedAt : undefined,
          terminalDepartedAt: best ? best.terminalDepartedAt : undefined,
          // Ya salio de la terminal: pierde las marcas de giro y
          // sigue como tren normal (si no, desapareceria en el
          // siguiente refresco al no poder reclamar nada).
          turnaround: bestActiveTurn ? best.turnaround : undefined,
          turnaroundFrom: bestActiveTurn ? best.turnaroundFrom : undefined,
          turnaroundPhase: bestActiveTurn ? best.turnaroundPhase : undefined,
          turnaroundSince: bestActiveTurn ? best.turnaroundSince : undefined,
          turnaroundArrivedAt: bestActiveTurn
            ? best.turnaroundArrivedAt : undefined,
          turnaroundDwellMs: bestActiveTurn ? best.turnaroundDwellMs : undefined,
          turnaroundClaimed: bestActiveTurn ? true : undefined,
          turnaroundObserved: bestActiveTurn ? best.turnaroundObserved : undefined,
          turnaroundCreatedAt: bestActiveTurn ? best.turnaroundCreatedAt : undefined,
          terminalWaitingInferred: bestActiveTurn
            ? best.terminalWaitingInferred : undefined,
          terminalWaitingDepartureMin: bestActiveTurn
            ? best.terminalWaitingDepartureMin : undefined,
          terminalWaitingSlot: bestActiveTurn
            ? best.terminalWaitingSlot : undefined,
          terminalDepartureArmed: bestActiveTurn
            ? best.terminalDepartureArmed : undefined,
          skipTerminalDwell: bornDeparting || bornHeldAtArmilla ||
            !!(best && best.skipTerminalDwell) || undefined,
          _colorShown: best ? best._colorShown : undefined,
          _blinkShown: best ? best._blinkShown : undefined,
          _tooltipShown: best ? best._tooltipShown : undefined,
          // La retencion ante la siguiente estacion sobrevive al
          // refresco: si se perdia, heldSince se reiniciaba en
          // cada dato y la salvaguarda de 90 s / minutos que
          // vuelven a subir nunca liberaba al tren clavado
          // antes de Juncaril/Albolote.
          heldIdx: best && best.heldIdx !== undefined ? best.heldIdx
            : bornHeld ? bornHeld.stationIdx : undefined,
          heldSince: best && best.heldIdx !== undefined ? best.heldSince
            : bornHeld ? now : undefined,
          heldMinMinutes: best && best.heldIdx !== undefined
            ? best.heldMinMinutes
            : bornHeld ? minutes[bornHeld.stationIdx] : undefined,
          heldStationU: best && best.heldIdx !== undefined
            ? best.heldStationU
            : bornHeld ? cappedU0 : undefined,
          exemptIdx: best ? best.exemptIdx : undefined,
        };
      }).filter((tr) => {
        // Si el terminador ya salio a cocheras pero la fuente aun lo
        // pinta en Cerrillo unos refrescos, no crear su duplicado.
        if (tr._isNew && tr.toCerrillo && tr.s <= cerrilloU + 0.9 &&
            this._cerrilloTransferredAt.some((t) => now - t < 180000)) {
          resolveGenerationEvents(tr, null, false); // duplicado: fallo
          return false;
        }
        // Si ese metro ya giro en la terminal y espera/sale en
        // sentido contrario, no crear su duplicado llegando. En
        // ambas terminales pueden esperar 2: si solo hay uno
        // esperando, el que viene llegando es el segundo y no se
        // suprime.
        const waitingOpposite = this._trains[oppositeDir(dir)]
          .filter((o) => o.turnaround &&
            o.turnaroundFrom === dir &&
            o.turnaroundPhase !== "departed").length;
        if (tr._isNew &&
            ((remainingToTerminal(tr.s, dir, model) <= 0.35 &&
              waitingOpposite >= 1) ||
             (remainingToTerminal(tr.s, dir, model) <= 0.9 &&
              waitingOpposite >= terminalWaitingCapacity(dir)))) {
          resolveGenerationEvents(tr, null, false); // duplicado: fallo
          return false;
        }
        return true;
      });
      // Aprendizaje de generaciones en este sentido:
      // - Emparejado otra vez con objetivo cercano: confirmado con
      //   minutos reales, acierto. Emparejado pero con el objetivo
      //   muy por detras y ya pasado el siguiente tramo: generado
      //   de mas robando el objetivo del siguiente (el de Albolote
      //   que llego a Vicuna), se retira y cuenta como fallo; el
      //   tren de detras sigue como fantasma y recupera su objetivo.
      // - Nacido en un contexto con fallos aprendidos: se retiene
      //   sin pintar hasta verse confirmado en los refrescos que
      //   exija el contexto; si en el siguiente refresco ya no
      //   esta, era de mas y cuenta como fallo sin haber salido.
      if (!this._pendingGenerations) {
        this._pendingGenerations = { albolote: [], armilla: [] };
      }
      const pendingList = this._pendingGenerations[dir];
      for (let i = matched.length - 1; i >= 0; i--) {
        const tr = matched[i];
        if (!tr._isNew) {
          if (this._isNewDataRefresh &&
              pendingGenerationEvents(tr).length) {
            for (const e of pendingGenerationEvents(tr)) e.refreshes++;
            const verdict = generationAdvanceVerdict(tr, dir, model, tr.s);
            if (verdict === "confirm") {
              resolveGenerationEvents(tr, null, true);
            } else if (verdict === "kill") {
              resolveGenerationEvents(tr, null, false);
              matched.splice(i, 1);
            }
          }
          continue;
        }
        const event = pendingGenerationEvents(tr)
          .find((e) => e.kind === "born");
        if (!event) continue;
        // ¿Falto generar antes? Salida de terminal que nace sin
        // esperando generado que la sirviera, o tren que aparece
        // tras un hueco «-» sin fantasma que lo trajera: si luego
        // se confirma con minutos reales, era real y habia que
        // haberlo generado antes en ese contexto (falta). Si sobra
        // y se retira, no cuenta falta. Al abrir la tarjeta no:
        // aun no habia ocasion de generarlo.
        if ((this._lastServiceCount || 0) > 0) {
          if (tr._bornDeparting) {
            event.miss = { kind: "terminal", dir,
              stationIdx: terminalIdx(oppositeDir(dir)) };
          } else if (nearDataGap(tr.s, dir, minutes, model)) {
            event.miss = { kind: "ghost", dir,
              stationIdx: event.stationIdx };
          }
        }
        const gate = generationGateStep(pendingList, dir, tr.s,
          event.stationIdx, now, this._isNewDataRefresh);
        if (gate.action === "paint") continue;
        if (gate.action === "confirm") {
          // Confirmado en otro refresco con minutos reales: sale
          // ya confirmado y cuenta como acierto del contexto. Pero
          // estuvo retenido sin pintar: tambien fue una falta,
          // habia que generarlo antes; eso baja la exigencia.
          tr._genEvents = gate.candidate.events;
          tr._seenRefreshes = Math.max(tr._seenRefreshes || 1, gate.seen);
          recordGenerationMiss("born", dir, gate.candidate.stationIdx);
          resolveGenerationEvents(tr, null, true);
          continue;
        }
        gate.candidate.events = tr._genEvents;
        matched.splice(i, 1); // retenido sin pintar hasta confirmarse
      }
      // Retenidos que ya no aparecen en este refresco: sobraban.
      if (this._isNewDataRefresh) {
        for (let i = pendingList.length - 1; i >= 0; i--) {
          const p = pendingList[i];
          if (p.lastSeen < now) {
            resolveGenerationEvents({ _genEvents: p.events }, null, false);
            pendingList.splice(i, 1);
          }
        }
      }
      // Terminadores no emparejados cerca de Cerrillo: a cocheras por
      // el discontinuo, aunque el resto de la linea siga en servicio.
      if (dir === "albolote") {
        for (const o of old) {
          if (!used.has(o) && cerrilloTransferDue(o, minutes, model, true)) {
            this._sendTrainToDepot(o, now);
          }
        }
      }
      // Trenes no emparejados dentro de un hueco «-»: fantasma que
      // sigue avanzando hasta 4 min en vez de tragarselo el hueco.
      const ghosts = old
        .filter((o) => {
          if (used.has(o) || o._sentToDepot ||
              (o.turnaround && o.turnaroundPhase !== "departed") ||
              !ghostEligible(o, dir, minutes, model, now)) return false;
          // Generado sin confirmar que ya paso el siguiente tramo
          // sin objetivo: no se perpetua como fantasma (asi llego
          // el de Albolote a Vicuna), desaparece y cuenta fallo.
          if (pendingGenerationEvents(o).length &&
              generationAdvanceVerdict(o, dir, model, null) === "kill") {
            return false;
          }
          // En contexto con fallos, un nacido aun sin confirmar no
          // se convierte en fantasma: eso perpetuaria el de mas.
          const bornEvent = pendingGenerationEvents(o)
            .find((e) => e.kind === "born");
          // ...salvo en el tramo protegido Cerrillo-Armilla,
          // donde un metro ya pintado no desaparece: pasa a
          // fantasma igual que los demas hasta reaparecer, girar
          // en Armilla o salir del tramo.
          if (bornEvent && !trainInCentralStretch(o, model, 0.5) &&
              (o._seenRefreshes || 0) <
              generationConfirmRefreshes("born", dir,
                bornEvent.stationIdx)) return false;
          return true;
        })
        .map((o) => {
          const ghost = { ...o, _ghostOf: o, _isNew: false,
            s: o.s + sign * (now - o.t) / 60000, t: now,
            ghostSince: o.ghostSince || now,
            _genEvents: o._genEvents ? o._genEvents.slice() : [] };
          // Generacion fantasma a aprender: acierto si reaparece en
          // los minutos, fallo si se esfuma sin reaparecer.
          if (!o.ghostSince) {
            tagGeneration(ghost, "ghost", dir,
              generationStationIdx(ghost.u !== undefined
                ? ghost.u : ghost.shown, model), now);
          }
          return ghost;
        });
      // Girado en terminal aun sin tren saliente que reclamar:
      // se queda parado en la terminal esperando su salida. El
      // que aun viene llegando no caduca: entre Juncaril y
      // Albolote no desaparece aunque lleve mucho en giro. Y el
      // esperando en Armilla tampoco caduca a los 20 min (orden
      // de Eloy 2026-12-28: en Armilla no desaparece ninguno):
      // solo sale cuando su salida lo reclama, a cocheras o por
      // fin de servicio.
      const waiting = old.filter((o) => !used.has(o) && o.turnaround &&
        o.turnaroundPhase !== "departed" && !o._sentToDepot &&
        (o.turnaroundFrom === "armilla" ||
         o.turnaroundPhase === "arriving" ||
         now - (o.turnaroundCreatedAt || now) < TURNAROUND_MAX_WAIT_MS));
      // Desaparece cerca de su destino (los minutos ya cuentan el
      // tren siguiente): gira en terminal en vez de esfumarse. Si
      // el saliente ya nacio como duplicado en el otro sentido
      // hace poco y aun esta junto a la terminal, se funde con el.
      const oppDir = oppositeDir(dir);
      // En Armilla gira aunque el sentido Albolote venga todo a
      // «-» (como en la conversion de ya llegado de arriba): si
      // no, quedaba fantasma en sentido Armilla y al llegar a la
      // terminal dependia de otro refresco para convertirse.
      if (dir === "armilla" ||
          !minsNow[oppDir].every((m) => m === null)) {
        for (const o of old) {
          const ou0 = o.u !== undefined ? o.u : o.shown;
          if (used.has(o) || o._sentToDepot ||
              (o.turnaround && o.turnaroundPhase !== "departed") ||
              // Terminador de Cerrillo solo se excluye cerca de
              // Cerrillo; si ya va entre Juncaril y Albolote gira
              // en la terminal como los demas, no desaparece.
              (o.toCerrillo && ou0 > cerrilloU - 1) ||
              ghosts.some((g) => g._ghostOf === o)) {
            continue;
          }
          const ou = ou0;
          // El umbral cubre el ultimo tramo entero: entre Fernando
          // y Armilla son mas de 3 min aprendidos, y con el umbral
          // fijo de 2,6 el que esperaba en Fernando o venia por el
          // tramo se esfumaba sin llegar a la estacion si sus
          // minutos desaparecian. Convertido a giro en fase
          // arriving sigue llegando con su color, espera en
          // Fernando si el carril unico esta ocupado y solo gira
          // ya parado en Armilla.
          const convertSegMin = Math.abs(
            model.cum[terminalIdx(dir)] -
            model.cum[terminalNextIdx(dir)]);
          if (remainingToTerminal(ou, dir, model) >
              Math.max(TERMINAL_CONVERT_MIN, convertSegMin + 0.35)) continue;
          const turned = makeTurnaroundTrain(o, dir, now);
          // Pero si ya hay otro esperando en esa terminal (en
          // ambas pueden ser 2), el saliente junto a ella es el
          // primero y este que llega es el segundo: no fundirlos.
          // Si ya esperan los 2, este seria un tercero: se funde
          // con el saliente duplicado como antes.
          const alreadyWaiting = terminalWaitingAt(this._trains, dir).length;
          // Solo es duplicado fundible si ambos estan pegados a
          // la terminal: el saliente ya entre Albolote y
          // Juncaril es otro metro cruzandose con el que llega,
          // y fundirlo lo hacia desaparecer del tramo.
          const dupIdx = (alreadyWaiting > 0 &&
              alreadyWaiting < terminalWaitingCapacity(dir)) ||
              remainingToTerminal(ou, dir, model) > 0.5
            ? -1
            : this._trains[oppDir].findIndex((x) =>
              !x.turnaround && !x._sentToDepot &&
              Math.abs((x.u !== undefined ? x.u : x.shown) -
                terminalS(dir, model)) <= 0.5 &&
              now - (x.createdAt || now) < 180000);
          if (dupIdx >= 0) {
            const dup = this._trains[oppDir][dupIdx];
            this._trains[oppDir].splice(dupIdx, 1);
            if (dup.marker && dup.marker !== turned.marker && this._map) {
              this._map.removeLayer(dup.marker);
            }
            turned.s = dup.s; turned.t = dup.t;
            turned.turnaroundClaimed = true;
            turned.toCerrillo = !!dup.toCerrillo;
          }
          this._trains[oppDir].push(turned);
        }
      }
      // Y distancia minima tambien entre reales y fantasmas. El
      // parado esperando en terminal no se fusiona con el tren
      // anterior que aun va cerca de ella (son dos metros), pero
      // manda sobre un duplicado recien nacido junto a la terminal.
      const all = matched.concat(ghosts, waiting);
      const waitingDwell = all.filter(isTerminalWaitingTrain);
      const rest = all.filter((tr) => !isTerminalWaitingTrain(tr));
      const merged = mergeClosePositions(
        rest.map((tr) => ({ s: tr.u,
          w: tr.turnaround && tr.turnaroundPhase !== "departed"
            ? 2 : tr.ghostSince ? 0.4 : 1, tr })), model, 2.5)
        .map((p) => p.tr || rest[0])
        // Duplicado recien nacido pegado a la terminal donde ya
        // espera uno: se suprime. Pero no en todo el tramo
        // Albolote-Juncaril (1,8 estaciones llegaba hasta
        // Vicuna): el saliente ya en el tramo es otro metro.
        .filter((tr) => !(tr._isNew && waitingDwell.some((w) =>
          Math.abs(tr.u - w.u) < 0.75)));
      this._trains[dir] = merged.concat(waitingDwell);
    }
    if (this._depotMode) {
      this._alboloteMinutes = minsNow.albolote;
      this._armillaMinutes = minsNow.armilla;
      this._lastServiceCount = 0;
      this._lastCirculatingCount = 0;
      this._lastTerminalWaitingCount = 0;
    } else {
      // Metros parados esperando en terminal inferidos de los
      // minutos (llegada 0 sin salida anunciada, o salida anunciada
      // sin llegada): se pintan parados en Albolote/Armilla con el
      // color del sentido de salida, no como aparcados en cocheras.
      // Si ya habia un tren llegando a esa terminal es ese mismo;
      // si ya esperaba girado, se queda el que hay.
      for (const dir of ["albolote", "armilla"]) {
        for (const tr of this._trains[dir]) {
          if (tr.terminalWaitingInferred && isTerminalWaitingTrain(tr)) {
            // Salida efectiva: la de la terminal o, si pone «-»,
            // la deducida de Fernando/Juncaril (al poner 2 en la
            // siguiente estacion la salida es ahora: 0).
            tr.terminalWaitingDepartureMin =
              terminalDepartureMin(minsNow, tr.turnaroundFrom, timing);
          }
        }
      }
      const occupiedBeforeWaiting = ["albolote", "armilla"].reduce(
        (n, dir) => n + this._trains[dir]
          .filter((tr) => !tr.ghostSince).length, 0);
      // Tras emparejar: si el saliente ya nacio/va por el primer
      // tramo con esta cuenta, queda servida y no se genera otro.
      this._terminalDepartureServed = updateTerminalDepartureServed(
        this._terminalDepartureServed, minsNow, this._trains, timing);
      for (const terminal of ["albolote", "armilla"]) {
        if (!terminalCountdownServed(
            this._terminalDepartureServed, terminal, minsNow, timing)) continue;
        for (const tr of terminalWaitingAt(this._trains, terminal)) {
          tr.terminalDepartureArmed = false;
        }
      }
      let discoveredWaiting = 0;
      for (const info of terminalWaitingInfo(
          minsNow, this._terminalDepartureServed, undefined, timing)) {
        const outList = this._trains[info.outDir];
        const inList = this._trains[info.arrivalDir];
        const existingIdx = outList.findIndex((tr) => tr.turnaround &&
          tr.turnaroundFrom === info.arrivalDir &&
          tr.turnaroundPhase !== "departed" && !tr._sentToDepot);
        // Si la salida es de un metro distinto del que viene
        // llegando (separateArriving) y el girado que hay aun
        // viene llegando, el esperando es otro: seran 2 en la
        // terminal cuando el que viene llegue y gire.
        const existingIsArrivingOnly = existingIdx >= 0 &&
          info.separateArriving &&
          outList[existingIdx].turnaroundPhase === "arriving" &&
          terminalWaitingAt(this._trains, info.terminal).length <
            terminalWaitingCapacity(info.terminal);
        if (existingIdx >= 0 && !existingIsArrivingOnly) {
          const existing = outList[existingIdx];
          existing.terminalWaitingDepartureMin = info.departureMin;
          if (!isTerminalWaitingTrain(existing)) {
            outList[existingIdx] =
              makeTerminalWaitingTrain(existing, info, now);
          }
          continue;
        }
        const modelIn = modelFor(info.arrivalDir);
        // Con salida de otro metro, el que viene llegando no es el
        // esperando: se queda circulando y al llegar sera el
        // segundo en la terminal.
        const incomingIdx = info.separateArriving ? -1
          : inList.findIndex((tr) => !tr.turnaround &&
            !tr.toCerrillo && !tr._sentToDepot &&
            remainingToTerminal(tr.u !== undefined ? tr.u : tr.shown,
              info.arrivalDir, modelIn) <= 1.0);
        const incoming = incomingIdx >= 0
          ? inList.splice(incomingIdx, 1)[0] : null;
        // El objetivo anclado a la terminal (Juncaril 3 sentido
        // Armilla) ya nacio como tren junto a ella en este mismo
        // refresco: es este esperando, no otro metro. Se
        // convierte en vez de crear un duplicado que luego
        // quedaba como fantasma entre Albolote y Juncaril.
        const bornIdx = !incoming ? outList.findIndex((tr) =>
          !tr.turnaround && !tr._sentToDepot && tr._isNew &&
          Math.abs((tr.u !== undefined ? tr.u : tr.shown) -
            terminalS(info.terminal, modelFor(info.outDir))) <= 0.75) : -1;
        if (bornIdx >= 0) {
          outList[bornIdx] =
            makeTerminalWaitingTrain(outList[bornIdx], info, now);
          // Generacion de terminal a aprender (el caso Albolote que
          // sobro y avanzo a Vicuna): acierto si su salida se
          // confirma con minutos, fallo si sobra/duplica.
          const bornEvent = tagGeneration(outList[bornIdx], "terminal",
            info.outDir, terminalIdx(info.terminal), now);
          if (info.separateArriving &&
              (info.remainingSec !== null &&
               info.remainingSec !== undefined
                ? info.remainingSec < info.leadSec - 30
                : info.nextOutMin !== null &&
                  info.nextOutMin !== undefined &&
                  info.nextOutMin <= info.leadMin - 1)) {
            // Generado ya con la cuenta pasada: habia que generarlo
            // antes; si se confirma, cuenta falta.
            bornEvent.miss = { kind: "terminal", dir: info.outDir,
              stationIdx: terminalIdx(info.terminal) };
          }
          continue;
        }
        const generatedWaiting =
          makeTerminalWaitingTrain(incoming, info, now);
        if (!incoming || info.separateArriving) {
          const waitingEvent = tagGeneration(generatedWaiting,
            "terminal", info.outDir, terminalIdx(info.terminal), now);
          if (info.separateArriving &&
              (info.remainingSec !== null &&
               info.remainingSec !== undefined
                ? info.remainingSec < info.leadSec - 30
                : info.nextOutMin !== null &&
                  info.nextOutMin !== undefined &&
                  info.nextOutMin <= info.leadMin - 1)) {
            waitingEvent.miss = { kind: "terminal", dir: info.outDir,
              stationIdx: terminalIdx(info.terminal) };
          }
        }
        outList.push(generatedWaiting);
        if (!incoming) {
          // Descubierto ya esperando: estaba contado como aparcado
          // en cocheras. Se transfiere de cuenta sin animar una
          // salida de cocheras y sin despertar otro metro.
          discoveredWaiting++;
          const parkedIdx = this._depot
            .map((tr, i) => ({ tr, i }))
            .filter(({ tr }) => tr.phase === "parked" &&
              (tr.addedParked || tr.initialParked))
            .sort((a, b) => (b.tr.slot || 0) - (a.tr.slot || 0))[0];
          if (parkedIdx) {
            this._depot.splice(parkedIdx.i, 1);
            if (parkedIdx.tr.marker && this._map) {
              this._map.removeLayer(parkedIdx.tr.marker);
            }
            parkedIdx.tr.marker = null;
            compactDepotSlots(this._depot);
          }
        }
      }
      if (discoveredWaiting && this._depotWake &&
          !this._depotWake.baselinePending) {
        this._depotWake.peak = Math.max(this._depotWake.peak || 0,
          occupiedBeforeWaiting + discoveredWaiting);
        if ((this._depotWake.candidatePeak || 0) <=
            this._depotWake.peak) {
          this._depotWake.candidatePeak = 0;
          this._depotWake.candidateSince = 0;
        }
      }
      // Circulando (sin fantasmas y sin los parados esperando en
      // terminal) y esperando en terminales van por separado:
      // aparcados = maximo aprendido - circulando - esperando. El
      // despertar de cocheras mira la suma, para que al salir el de
      // la terminal no despierte ademas uno de cocheras.
      assignTerminalWaitingSlots(this._trains);
      // Auditoria de generaciones: la pendiente al empezar el
      // refresco que ya no esta en ningun tren desaparecio sin
      // confirmarse o duplico a otro: fallo en su contexto.
      if (genSnapshot.length) {
        const surviving = new Set(["albolote", "armilla"].flatMap((dir) =>
          this._trains[dir].flatMap((tr) =>
            (tr._genEvents || []).map((e) => e.id))));
        for (const event of genSnapshot) {
          if (!event.resolved && !surviving.has(event.id)) {
            resolveGenerationEvents({ _genEvents: [event] }, null, false);
          }
        }
      }
      // Conteo confirmado + histeresis: un tren nuevo (1 refresco)
      // se pinta pero aun no cuenta para total/cocheras; un
      // confirmado que desaparece sigue contando como fantasma
      // unos minutos; y el total suavizado solo se mueve de uno
      // en uno si el cambio se sostiene 2 refrescos (3 si un
      // salto de +-2 se aleja del numero esperado segun GTFS).
      // Al abrir (estabilizador sin base) todo lo pintado cuenta.
      if (!this._countStabilizer) {
        this._countStabilizer = createCountStabilizer();
      }
      if (this._countStabilizer.stable === null) {
        for (const dir of ["albolote", "armilla"]) {
          for (const tr of this._trains[dir]) {
            tr._seenRefreshes = Math.max(tr._seenRefreshes || 0,
              COUNT_CONFIRM_REFRESHES);
          }
        }
      }
      const waitingRaw = countTerminalWaiting(this._trains);
      const confirmedOccupied = ["albolote", "armilla"].reduce(
        (n, dir) => n + this._trains[dir]
          .filter((tr) => trainCountsForFleet(tr)).length, 0);
      let expectedGtfs = null;
      if (gtfsData) {
        // Referencia GTFS cacheada por minuto: cuantos deberia
        // haber segun horario a esta hora.
        const minuteKey = Math.floor(now / 60000);
        if (this._gtfsExpectedMinute !== minuteKey) {
          this._gtfsExpectedMinute = minuteKey;
          this._gtfsExpectedCount =
            gtfsTrainsAt(gtfsData, now).trains.length;
        }
        expectedGtfs = this._gtfsExpectedCount;
      }
      const stableTotal = updateCountStabilizer(
        this._countStabilizer, confirmedOccupied, now, expectedGtfs,
        this._dataRefreshKey);
      this._stableServiceCount = stableTotal;
      this._lastTerminalWaitingCount = Math.min(waitingRaw, stableTotal);
      this._lastCirculatingCount = Math.max(0,
        stableTotal - this._lastTerminalWaitingCount);
      this._lastServiceCount = stableTotal;
      // Primer dato con servicio tras abrir: los que ya circulan o
      // esperan en terminal no estan en cocheras.
      if (this._depotWake && this._depotWake.baselinePending &&
          this._lastServiceCount > 0) {
        const removed = applyDepotWakeBaseline(this._depotWake,
          this._depot, this._lastServiceCount);
        for (const tr of removed) {
          if (tr.marker && this._map) this._map.removeLayer(tr.marker);
          tr.marker = null;
        }
      }
      updateDepotWake(this._depotWake, this._lastServiceCount,
        this._depot, now);
      const ensured = ensureParkedDepotTrains(this._depot,
        this._lastCirculatingCount, this._depotWake, now,
        this._lastTerminalWaitingCount);
      for (const tr of ensured.removed || []) {
        if (tr.marker && this._map) this._map.removeLayer(tr.marker);
        tr.marker = null;
      }
    }
    // Popups de estacion con minutos en ambos sentidos
    STATIONS.forEach(([key, name], i) => {
      const a = this._alboloteMinutes && this._alboloteMinutes[i];
      const b = this._armillaMinutes && this._armillaMinutes[i];
      const fmt = (m) => m === null || m === undefined ? "—" : (m === 0 ? "ahora" : m + " min");
      this._stationMarkers[i].setPopupContent(
        `<b>${name}</b><br>→ Albolote: ${fmt(a)}<br>→ Armilla: ${fmt(b)}`);
    });
    this._updateStationMinuteLabels();
    const info = this.shadowRoot.getElementById("info");
    if (info) {
      // Pie con el conteo estabilizado, no con el crudo que oscila.
      const n = !this._depotMode && this._stableServiceCount !== null &&
          this._stableServiceCount !== undefined
        ? this._stableServiceCount
        : this._trains.albolote.length + this._trains.armilla.length;
      info.textContent = this._depotMode
        ? `Sin servicio · ${this._depot.length} trenes en cocheras`
        : n
        ? `${n} trenes estimados · posiciones desde los minutos por estación` +
          (this._depot.length ? ` · ${this._depot.length} en cocheras` : "") +
          (this._learnedSamples ? ` · tiempos aprendidos de ${this._learnedSamples} tramos` : "")
        : this._depot.length
        ? `${this._depot.length} en cocheras`
        : "Sin datos de metro ahora mismo";
    }
  }

  // Un terminador de Cerrillo pasa a cocheras en cuanto llega, aunque
  // queden trenes en servicio: mismo marcador, plaza libre y misma
  // animacion por el ramal discontinuo que en modo nocturno total.
  _sendTrainToDepot(tr, now) {
    if (!tr || tr._sentToDepot) return null;
    // Llego a Cerrillo/cocheras: el tren existia, generacion
    // confirmada (no un fallo por desaparecer de la linea).
    resolveGenerationEvents(tr, null, true);
    if (tr.marker && this._depot.some((d) => d.marker === tr.marker)) {
      tr._sentToDepot = true;
      return null;
    }
    tr._sentToDepot = true;
    const depotTrain = makeDepotTrain(tr, nextDepotSlot(this._depot),
      modelFor("albolote"));
    this._depot.push(depotTrain);
    this._cerrilloTransferredAt.push(now || Date.now());
    this._cerrilloTransferredAt = this._cerrilloTransferredAt
      .filter((t) => (now || Date.now()) - t < 180000);
    // Que la limpieza de marcadores de servicio no borre el transferido.
    if (this._markers) {
      for (const dir of ["albolote", "armilla"]) {
        if (this._markers[dir] && tr.marker) this._markers[dir].delete(tr.marker);
      }
    }
    return depotTrain;
  }
  _enterDepot() {
    this._depotMode = true;
    this._depotWake = createDepotWakeState(false);
    this._lastServiceCount = 0;
    const junctionU = depotJunctionU(modelFor("armilla").cum);
    // Conservar los que ya entraron individualmente a cocheras y sus
    // plazas; solo se transfieren los que aun estan en servicio.
    const incoming = [];
    for (const dir of ["albolote", "armilla"]) {
      for (const tr of this._trains[dir]) {
        if (tr._sentToDepot) continue;
        // Fin de servicio: no es fallo de la generacion.
        resolveGenerationEvents(tr, null, null);
        incoming.push(makeDepotTrain(
          { ...tr, cerrilloDwellDone: true }, 0, modelFor(dir)));
      }
    }
    incoming.sort((a, b) => Math.abs(a.u - junctionU) - Math.abs(b.u - junctionU));
    // Los que entran ya cuentan en cocheras: se retiran tantos
    // aparcados anadidos por la cuenta como entren, los de las
    // plazas mas altas, para no duplicarlos. Si entran mas que el
    // maximo aprendido, esa es la cantidad maxima nueva y se aprende.
    const duplicates = this._depot
      .filter((tr) => tr.phase === "parked" &&
        (tr.initialParked || tr.addedParked))
      .sort((a, b) => (b.slot || 0) - (a.slot || 0))
      .slice(0, incoming.length);
    for (const tr of duplicates) {
      const i = this._depot.indexOf(tr);
      if (i >= 0) this._depot.splice(i, 1);
      if (tr.marker && this._map) this._map.removeLayer(tr.marker);
      tr.marker = null;
    }
    for (const tr of incoming) {
      tr.slot = nextDepotSlot(this._depot);
      this._depot.push(tr);
    }
    compactDepotSlots(this._depot);
    learnMaxFleet(this._depot.filter((tr) =>
      tr.phase === "parked" || tr.phase === "toDepot").length);
    this._depotWake.fleetSize = getLearnedMaxFleet();
    // De noche circulando = 0: aparcados = maximo aprendido. Se
    // completa con anadidos por la cuenta, de arriba a abajo.
    ensureParkedDepotTrains(this._depot, 0, this._depotWake, Date.now());
    this._trains = { albolote: [], armilla: [] };
    this._markers = {}; // marcadores transferidos: no borrarlos
  }
  _exitDepot() {
    // Vuelve el servicio: no salen todos de golpe. Solo al
    // principio del dia se arma el despertar y cada tren nuevo
    // confirmado en servicio saca un aparcado (updateDepotWake);
    // si el servicio vuelve a otra hora (p. ej. tras un hueco de
    // datos de dia), no hay salidas animadas de cocheras.
    this._depotMode = false;
    this._depotWake = createDepotWakeState(isDepotWakeTime(Date.now()));
    this._depotWake.fleetSize = getLearnedMaxFleet();
    this._lastServiceCount = 0;
    // Vuelve el servicio: el primer conteo es la base (los trenes
    // que salen de cocheras no esperan confirmacion de conteo).
    this._countStabilizer = createCountStabilizer();
    this._stableServiceCount = null;
  }
  _animateDepot(dtMin, now) {
    if (!this._depotMode) {
      updateDepotWake(this._depotWake, this._lastServiceCount || 0,
        this._depot, now || Date.now());
    }
    if (!this._depot.length) return;
    const model = modelFor("armilla");
    const junctionU = depotJunctionU(model.cum);
    const cerrilloU = model.cum[CERRILLO_IDX];
    for (const tr of this._depot) {
      depotStep(tr, dtMin, junctionU, cerrilloU);
      if (tr.phase === "done") {
        if (tr.marker) this._map.removeLayer(tr.marker);
        continue;
      }
      const pos = depotTrainPos(tr);
      const size = tr.phase === "parked" ? this._parkedIconSize() : 26;
      if (!tr.marker) {
        tr.marker = this._L.marker(pos, {
          icon: this._trainIcon(COLOR_CERRILLO, size),
          zIndexOffset: 1000,
        }).addTo(this._map);
        tr._colorShown = COLOR_CERRILLO;
        tr._sizeShown = Math.round(size);
      } else tr.marker.setLatLng(pos);
      this._paintTrain(tr, COLOR_CERRILLO,
        tr.phase === "parked" ? "En cocheras"
        : tr.phase === "exit" || tr.phase === "exitMain"
        ? "Saliendo de cocheras" : "→ Cocheras", size);
    }
    this._depot = this._depot.filter((tr) => tr.phase !== "done");
  }

  _animate() {
    let last = Date.now();
    const step = () => {
      this._raf = requestAnimationFrame(step);
      if (!this._map) return;
      const now = Date.now();
      const dtMin = Math.min(now - last, 1000) / 60000; // dt real, con tope
      last = now;
      // Fin de servicio sostenido: los trenes se van a cocheras
      if (!this._depotMode && this._noServiceSince &&
          now - this._noServiceSince > nightGraceMs(new Date(now))) {
        this._enterDepot();
      }
      // Modo GTFS: posiciones desde el horario, refrescadas unas
      // veces por segundo; cocheras sigue animandose igual. Si el
      // horario acaba, _refreshGtfs manda a cocheras y sale del modo.
      if (this._gtfsMode) {
        if (now - (this._lastGtfsRefresh || 0) >= 250) {
          this._refreshGtfs(now);
        }
        this._animateDepot(dtMin, now);
        return;
      }
      this._animateDepot(dtMin, now);
      assignTerminalWaitingSlots(this._trains);
      // Generacion del esperando separado sin esperar refresco:
      // si la cuenta atras continua entra en la ventana de salida
      // (leadSec+75 s) y aun no hay esperando en esa terminal ni
      // la cuenta esta servida, se reevalua con los minutos que
      // hay y la Fecha envejeciendo (maximo cada 5 s por
      // terminal). Sin esto, si hass no llama a _updateData entre
      // el 3' y el 1', el separado nacia ya tarde.
      if (!this._depotMode && this._hass &&
          this._alboloteMinutes && this._armillaMinutes) {
        const minsStored = { albolote: this._alboloteMinutes,
                             armilla: this._armillaMinutes };
        const timingNow = { fechasMs: this._minutesFechaMs, now };
        for (const terminal of ["albolote", "armilla"]) {
          const remainingSec = continuousNextStationRemainingSec(
            minsStored, terminal, timingNow);
          if (remainingSec === null ||
              remainingSec > terminalDepartureLeadSec(terminal) + 75 ||
              remainingSec < terminalDepartureLeadSec(terminal) - 60) {
            continue;
          }
          if (terminalWaitingAt(this._trains, terminal).length ||
              terminalCountdownServed(
                this._terminalDepartureServed, terminal, minsStored, timingNow)) {
            continue;
          }
          this._terminalGenCheckAt = this._terminalGenCheckAt || {};
          if (now - (this._terminalGenCheckAt[terminal] || 0) < 5000) {
            continue;
          }
          this._terminalGenCheckAt[terminal] = now;
          this._updateData();
          break;
        }
      }
      // Marcadores vivos en AMBOS sentidos: al girar en terminal
      // (o al convertirse un llegando en esperando) el tren pasa
      // de una lista a la otra con el mismo marcador, y limpiar
      // por sentido borraba ese marcador al procesar la lista
      // antigua. La limpieza se hace una sola vez al final,
      // contra el conjunto global.
      const aliveAll = new Set();
      // Copia: this._markers[dir] se sustituye al final de cada
      // sentido y mutaria el conjunto viejo si fuera el mismo.
      const oldMarkers = {
        albolote: new Set((this._markers || {}).albolote || []),
        armilla: new Set((this._markers || {}).armilla || []),
      };
      for (const dir of ["albolote", "armilla"]) {
        const sign = dir === "armilla" ? 1 : -1;
        const dirColor = dir === "armilla" ? COLOR_ARMILLA : COLOR_ALBOLOTE;
        const alive = new Set();
        for (const tr of this._trains[dir]) {
          // Giro en terminal: termina de llegar con su color de
          // llegada, espera parado la parada de giro ya con el
          // color del sentido contrario y solo sale cuando la
          // cumple y el tren saliente reconstruido lo ha reclamado.
          if (tr.turnaround && tr.turnaroundPhase !== "departed") {
            const modelT = modelFor(dir);
            const termS = terminalS(tr.turnaroundFrom, modelT);
            let holdColor = dirColor;
            let holdTooltip = dir === "armilla" ? "→ Armilla" : "→ Albolote";
            if (tr.turnaroundPhase === "arriving") {
              const fromSign = tr.turnaroundFrom === "armilla" ? 1 : -1;
              tr.u = Math.max(0, Math.min(modelT.total,
                tr.u + fromSign * dtMin));
              // Carril unico Fernando-Armilla: el que viene a
              // Armilla espera en Fernando a que el sentido
              // Albolote salga del tramo.
              if (tr.turnaroundFrom === "armilla") {
                tr.u = capArmillaSingleTrack(tr.u, this._trains, modelT);
              }
              if (remainingToTerminal(tr.u, tr.turnaroundFrom, modelT) <= 0.02) {
                tr.u = termS;
                tr.turnaroundPhase = "dwell";
                // Parada de giro y parpadeo desde que llega de
                // verdad a la terminal, no desde una retencion
                // anterior en la estacion.
                tr.turnaroundSince = now;
                if (!tr.turnaroundArrivedAt) {
                  tr.turnaroundArrivedAt = tr.terminalArrivedAt || now;
                }
              }
              tr.shown = tr.turnaroundPhase === "dwell"
                ? terminalWaitingShownS(tr, modelT)
                : displayS(tr.u, tr.turnaroundFrom, modelT);
              if (tr.turnaroundPhase === "arriving") {
                holdColor = tr.turnaroundFrom === "armilla"
                  ? COLOR_ARMILLA : COLOR_ALBOLOTE;
                holdTooltip = tr.turnaroundFrom === "armilla"
                  ? "→ Armilla" : "→ Albolote";
              }
            } else {
              tr.u = termS;
              // El segundo esperando en Armilla se pinta un poco
              // detras del primero para que se vean los dos.
              tr.shown = terminalWaitingShownS(tr, modelT);
            }
            // Salir de Armilla hacia Albolote tambien respeta el
            // carril unico: si un metro viene ya dentro del tramo
            // hacia Armilla, este espera en la terminal.
            const segmentBlocked = tr.turnaroundFrom === "armilla" &&
              singleTrackOccupied(this._trains, "armilla", modelT);
            // Otro metro ya va por el primer tramo en este sentido:
            // esa salida ya la sirve el, este esperando no sale
            // detras con la misma cuenta atras (el generado de mas
            // en Albolote que avanzo hasta Vicuna). Se queda como
            // siguiente esperando y saldra con la cuenta siguiente.
            const firstSegMin = Math.abs(
              modelT.cum[terminalNextIdx(tr.turnaroundFrom)] - termS);
            const firstSegmentOccupied = this._trains[dir].some((o) =>
              o !== tr && !o._sentToDepot &&
              // El que aun viene llegando a la terminal no ocupa la
              // salida; el que ya salio (departed o normal) si.
              !(o.turnaround && o.turnaroundPhase !== "departed") &&
              Math.abs((o.u !== undefined ? o.u : o.shown) - termS) <=
                firstSegMin + 0.35);
            // Empieza a andar cuando faltan los segundos
            // aprendidos del primer tramo (~120 s) para pasar por
            // la siguiente estacion, en cuenta atras continua con
            // la edad de la Fecha, aunque el tren reconstruido aun
            // no lo haya reclamado en un refresco: con minutos
            // enteros, si la cuenta saltaba de 3' a 1' entre
            // refrescos, seguia parado en Albolote con Juncaril en
            // 1' y luego salia tarde corriendo. Esa salida manda sobre la
            // parada de giro estimada, que no puede retenerlo mas
            // alla de su hora. Al salir, el segundo esperando
            // queda desarmado hasta que la cuenta de la siguiente
            // estacion vuelva a superar el adelanto.
            const minsNow = { albolote: this._alboloteMinutes,
                              armilla: this._armillaMinutes };
            const nextOutMin = minsNow[dir] &&
              minsNow[dir][terminalNextIdx(tr.turnaroundFrom)];
            // Rearme solo con cuenta nueva de verdad en continuo
            // (faltan mas de leadSec+75 s): con tramo de 120 s la
            // salida se dispara marcando aun 3' y rearmar por
            // next > adelanto entero (2) desarmaba la servida y
            // dejaba salir al segundo detras con la misma cuenta.
            const remainingOutSec = continuousNextStationRemainingSec(
              minsNow, tr.turnaroundFrom,
              { fechasMs: this._minutesFechaMs, now });
            if (nextOutMin !== null && nextOutMin !== undefined &&
                isFinite(nextOutMin) &&
                remainingOutSec !== null &&
                remainingOutSec >
                  terminalDepartureLeadSec(tr.turnaroundFrom, modelT) + 75) {
              delete tr.terminalDepartureArmed;
              if (this._terminalDepartureServed) {
                this._terminalDepartureServed[tr.turnaroundFrom] = false;
              }
            }
            // Cuenta atras continua con la Fecha envejeciendo en
            // cada frame: sale cuando falten los segundos
            // aprendidos del tramo (~120 s) para Juncaril/Fernando,
            // sin esperar a que un refresco marque 2' o 1'.
            const departureDue = terminalDepartureDue(tr, minsNow, modelT,
              { fechasMs: this._minutesFechaMs, now });
            // Cuenta atras ya servida por el metro que salio: este
            // no intenta salir detras, ni siquiera reclamado por
            // el objetivo reconstruido de esa misma salida.
            const countdownServed = terminalCountdownServed(
              this._terminalDepartureServed, tr.turnaroundFrom, minsNow,
              { fechasMs: this._minutesFechaMs, now });
            // El que acaba de llegar se queda un minimo visible
            // parado en la estacion girando antes de salir: sin
            // esto, al pasar a dwell con Fernando ya en 3 o menos
            // salia en el mismo frame en que llegaba y parecia
            // convertirse en sentido Albolote sin haber llegado
            // a Armilla. El esperando inferido descubierto ya en
            // la terminal trae turnaroundSince en el pasado, asi
            // que su salida a Fernando 3 no se retrasa.
            const dwellVisible = tr.turnaroundPhase !== "dwell" ||
              !tr.turnaroundSince ||
              now - tr.turnaroundSince >= 20000;
            if (!(tr.turnaroundPhase === "dwell" && !segmentBlocked &&
                  !firstSegmentOccupied &&
                  !countdownServed && dwellVisible &&
                  ((tr.turnaroundClaimed && turnaroundReady(tr, now)) ||
                   departureDue))) {
              const holdBlink = turnaroundBlinkActive(tr, now);
              if (!tr.marker) {
                tr.marker = this._L.marker(posAt(tr.shown, dir), {
                  icon: this._trainIcon(holdColor, 26, holdBlink),
                  zIndexOffset: 1000,
                }).addTo(this._map);
                tr._colorShown = holdColor;
                tr._blinkShown = holdBlink;
              } else tr.marker.setLatLng(posAt(tr.shown, dir));
              this._paintTrain(tr, holdColor, holdTooltip, 26, holdBlink);
              alive.add(tr.marker);
              continue;
            }
            // Sale: sin sumar otra vez la parada de terminal al
            // pintar, para que se mueva desde ya; el siguiente
            // dato lo empareja como tren normal del sentido
            // contrario. El segundo esperando no sale con la
            // misma cuenta atras.
            beginTerminalDeparture(tr, now, modelT);
            this._terminalDepartureServed =
              this._terminalDepartureServed || {};
            this._terminalDepartureServed[tr.turnaroundFrom] = true;
            for (const other of this._trains[dir]) {
              if (other !== tr && isTerminalWaitingTrain(other) &&
                  other.turnaroundFrom === tr.turnaroundFrom) {
                other.terminalDepartureArmed = false;
              }
            }
          }
          // Terminador de Cerrillo: al llegar hace su parada y luego
          // sigue por la principal hasta el desvio y por el ramal
          // discontinuo a cocheras, aunque queden trenes en servicio.
          if (dir === "albolote" && tr.toCerrillo) {
            const model = modelFor(dir);
            const cerrilloU = model.cum[CERRILLO_IDX];
            const minutes = this._alboloteMinutes;
            if (cerrilloTransferDue(tr, minutes, model, false)) {
              if (tr.u <= depotJunctionU(model.cum) + 0.01) {
                this._sendTrainToDepot(tr, now);
                continue;
              }
              tr.u = cerrilloU;
              tr.shown = cerrilloU;
              if (!tr.cerrilloArrivedAt) tr.cerrilloArrivedAt = now;
              const dwellMs = (model.dwellSec[CERRILLO_IDX] ||
                BASE_DWELL_SEC) * 1000;
              if (now - tr.cerrilloArrivedAt >= dwellMs) {
                tr.cerrilloDwellDone = true;
                this._sendTrainToDepot(tr, now);
                continue;
              }
              if (!tr.marker) {
                tr.marker = this._L.marker(posAt(tr.shown, dir), {
                  icon: this._trainIcon(COLOR_CERRILLO),
                  zIndexOffset: 1000,
                }).addTo(this._map);
                tr._colorShown = COLOR_CERRILLO;
              } else tr.marker.setLatLng(posAt(tr.shown, dir));
              this._paintTrain(tr, COLOR_CERRILLO, "→ Cerrillo Maracena");
              alive.add(tr.marker);
              continue;
            }
            if (tr.cerrilloArrivedAt) delete tr.cerrilloArrivedAt;
          }
          // Cada tren lleva su reloj u avanzando siempre hacia adelante;
          // el error contra el objetivo solo acelera/frena (0,45x-1,9x),
          // nunca para ni retrocede por un salto de datos. El objetivo
          // lleva el retraso de seguridad para no ir adelantado.
          const target = tr.s + sign * ((now - tr.t) / 60000 - SAFETY_DELAY_MIN);
          const preClampU = tr.u;
          let err = sign * (target - tr.u); // >0: va retrasado
          const MAX_LAG = 0.75; // min: limite de retraso/adelanto
          // Recien salido de terminal (primer tramo, skipTerminalDwell):
          // ritmo normal del tramo, sin teletransportarse ni correr
          // a 1,9x para recuperar si la salida fue tarde o el
          // objetivo reconstruido va por delante.
          const paceOnly = !!tr.skipTerminalDwell;
          if (err > MAX_LAG && !paceOnly) {
            tr.u = target - sign * MAX_LAG; err = MAX_LAG;
          }
          if (err < -MAX_LAG) { tr.u = target + sign * MAX_LAG; err = -MAX_LAG; }
          let rate = 1 + Math.max(-0.55, Math.min(0.9, err * 0.6));
          if (paceOnly) rate = Math.min(rate, 1);
          const prevU = tr.u;
          tr.u = Math.max(0, Math.min(modelFor(dir).total, tr.u + sign * dtMin * rate));
          // Tope: si llega a la siguiente estacion antes de que ponga
          // 0, se queda parado en la propia parada (en su punto), no
          // delante, y no sale hasta que ponga 0. La retencion se
          // guarda en heldIdx/heldStationU porque al estar justo en
          // la estacion la "siguiente" ya seria la posterior. Si el
          // tope retiene al tren, se reancla el objetivo a su posicion
          // para que al ponerse a 0 arranque suave desde ahi y no
          // salte por el tiempo retenido.
          // Salvaguarda: si el 0 se pierde entre refrescos de la fuente
          // (los minutos saltan hacia arriba, ya cuentan el siguiente
          // tren) o la retencion pasa de 90 s, se libera esa estacion
          // para no dejar el tren clavado hasta el tren de detras.
          const minutes = this["_" + dir + "Minutes"];
          // La siguiente estacion se mira desde donde venia el tren:
          // si en este frame ya la ha cruzado, sigue siendo esa la
          // que manda (con el tope justo en su punto, mirar desde
          // tr.u daria ya la estacion posterior y se escaparia).
          const info = nextStationInfo(
            sign > 0 ? Math.min(preClampU, prevU)
              : Math.max(preClampU, prevU), dir);
          if (tr.exemptIdx !== undefined && tr.exemptIdx !== info.stationIdx) {
            delete tr.exemptIdx;
          }
          let capped = tr.u;
          if (tr.heldIdx !== undefined && tr.heldStationU !== undefined) {
            const mHeld = minutes && minutes[tr.heldIdx];
            if (isFinite(mHeld)) {
              tr.heldMinMinutes = Math.min(
                tr.heldMinMinutes === undefined ? mHeld : tr.heldMinMinutes,
                mHeld);
            }
            const released = (isFinite(mHeld) && mHeld <= 0) ||
              (isFinite(mHeld) && mHeld > tr.heldMinMinutes + 1) ||
              now - tr.heldSince > 90000;
            if (released) {
              delete tr.heldIdx;
              delete tr.heldSince;
              delete tr.heldMinMinutes;
              delete tr.heldStationU;
            } else {
              capped = tr.heldStationU; // parado en la parada
            }
          }
          if (capped === tr.u && tr.heldIdx === undefined) {
            const mNext = minutes && minutes[info.stationIdx];
            if (tr.exemptIdx !== info.stationIdx && isFinite(mNext) &&
                mNext > 0 && sign * (tr.u - info.capU) > 0) {
              capped = info.capU; // llega antes: parado en la parada
            }
            if (capped !== tr.u) {
              tr.heldIdx = info.stationIdx;
              tr.heldSince = now;
              tr.heldMinMinutes = minutes && minutes[info.stationIdx];
              tr.heldStationU = capped;
            }
          }
          if (capped !== tr.u) {
            tr.u = capped;
            tr.s = tr.u - sign * ((now - tr.t) / 60000 - SAFETY_DELAY_MIN);
          }
          // Carril unico Fernando-Armilla: nunca dos sentidos
          // opuestos dentro del tramo. El de Armilla espera en
          // Fernando a que el de Albolote salga del tramo; el que
          // sale de Armilla solo espera si el de Armilla ya estaba
          // dentro. Al retenerse se reancla el objetivo, como con
          // el tope de estacion, para arrancar suave al liberarse.
          const singleCapped = dir === "armilla"
            ? capArmillaSingleTrack(tr.u, this._trains)
            : capAlboloteSingleTrackEntry(tr.u, prevU, this._trains);
          if (singleCapped !== tr.u) {
            tr.u = singleCapped;
            tr.s = tr.u - sign * ((now - tr.t) / 60000 - SAFETY_DELAY_MIN);
            tr.singleTrackHeld = true;
          } else if (tr.singleTrackHeld) {
            delete tr.singleTrackHeld;
          }
          // Generado sin confirmar que ya paso el siguiente tramo
          // sin que ningun refresco lo confirmara: sobra, se retira
          // antes de seguir avanzando (generado en Albolote, no
          // llega a Vicuna) y cuenta como fallo en su contexto.
          if (pendingGenerationEvents(tr).length &&
              generationAdvanceVerdict(tr, dir, modelFor(dir), null) ===
                "kill") {
            resolveGenerationEvents(tr, null, false);
            tr._genKilled = true;
            continue;
          }
          if (remainingToTerminal(tr.u, dir) <= 0.02) {
            if (!tr.terminalArrivedAt) tr.terminalArrivedAt = now;
          } else if (remainingToTerminal(tr.u, dir) > 0.1) {
            delete tr.terminalArrivedAt;
          }
          if (tr.skipTerminalDwell &&
              Math.abs(tr.u - terminalS(oppositeDir(dir))) >=
                Math.abs(modelFor(dir).cum[terminalNextIdx(oppositeDir(dir))] -
                  terminalS(oppositeDir(dir)))) {
            delete tr.skipTerminalDwell; // ya paso la siguiente estacion
          }
          tr.shown = displayS(tr.u, dir, undefined, tr.skipTerminalDwell);
          const color = tr.toCerrillo ? COLOR_CERRILLO : dirColor;
          const tooltip = tr.toCerrillo ? "→ Cerrillo Maracena"
            : dir === "armilla" ? "→ Armilla" : "→ Albolote";
          if (!tr.marker) {
            tr.marker = this._L.marker(posAt(tr.shown, dir), {
              icon: this._trainIcon(color),
              zIndexOffset: 1000,
            }).addTo(this._map);
            tr._colorShown = color;
          } else tr.marker.setLatLng(posAt(tr.shown, dir));
          this._paintTrain(tr, color, tooltip);
          alive.add(tr.marker);
        }
        this._trains[dir] = this._trains[dir]
          .filter((tr) => !tr._sentToDepot && !tr._genKilled);
        for (const m of alive) aliveAll.add(m);
        this._markers = this._markers || {};
        this._markers[dir] = alive;
      }
      // Retirar marcadores de trenes que ya no estan en ningun
      // sentido (los transferidos a cocheras ya se quitaron de
      // _markers en _sendTrainToDepot, asi que no se borran aqui).
      for (const dir of ["albolote", "armilla"]) {
        for (const m of oldMarkers[dir] || []) {
          if (!aliveAll.has(m) &&
              !(this._depot || []).some((tr) => tr.marker === m)) {
            this._map.removeLayer(m);
          }
        }
      }
    };
    step();
  }
}
if (typeof customElements !== "undefined" && !customElements.get("metro-granada-map-card")) {
  customElements.define("metro-granada-map-card", MetroGranadaMapCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "metro-granada-map-card", name: "Metro de Granada",
    description: "Trenes del Metro de Granada estimados en el mapa desde los minutos por estación",
  });
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { STATIONS, LINE, SMOOTH_LINE, LINE_ARC, STATION_ARC, CUM, TOTAL_MIN, BASE_SEG_SEC,
    BASE_DWELL_SEC, SAFETY_DELAY_SEC, blendLearned, buildTimingModel, reconstruct,
    posAt, displayS, parseMinutes, capBeforeNextStation, nextStationInfo,
    stationIndexAt, mergeClosePositions, effectiveDwell, minMeasuredDwell, nearDataGap, ghostEligible, GHOST_MAX_MS,
    CENTRAL_STRETCH_MIN_IDX, CENTRAL_STRETCH_MAX_IDX,
    inCentralStretch, trainInCentralStretch,
    DEPOT_LINE, DEPOT_SMOOTH, DEPOT_JUNCTION, DEPOT_YARD_LINES, DEPOT_YARD_TRACKS, depotJunctionU, depotPointAt, depotSlotPos, depotCenterPos, depotTrainPos, depotStep,
    SOUTH_EXTENSION_LINE, SOUTH_EXTENSION_SMOOTH, SOUTH_EXTENSION_STATIONS,
    isNoService, nightGraceMs, CERRILLO_IDX,
    GTFS_LOCAL_URL, GTFS_RAW_URL, GTFS_STALE_MS, GTFS_DWELL_SEC,
    GTFS_NEXT_SERVICE_MAX_SEC, validGtfsData, loadGtfsData,
    liveDataStale, gtfsDateKey, gtfsServiceIds, gtfsTripPosition,
    gtfsTrainsAt, gtfsInServiceWindow, INITIAL_PARKED_DEPOT_TRAINS, INITIAL_PARKED_DEPOT_SLOTS,
    initialParkedDepotTrains, ensureParkedDepotTrains, createDepotWakeState, updateDepotWake,
    DEPOT_SLOT_ALONG_M, DEPOT_FLEET_STORAGE_KEY, DEFAULT_LEARNED_MAX_FLEET,
    loadLearnedMaxFleet, getLearnedMaxFleet, learnMaxFleet, compactDepotSlots,
    applyDepotWakeBaseline,
    startNextDepotExit, DEPOT_WAKE_CONFIRM_MS, DEPOT_WAKE_EXIT_INTERVAL_MS,
    isDepotWakeTime,
    COUNT_CONFIRM_REFRESHES, COUNT_GTFS_JUMP_REFRESHES,
    createCountStabilizer, updateCountStabilizer, trainCountsForFleet,
    GENERATION_LEARNING_STORAGE_KEY, loadGenerationLearning,
    generationStationIdx, generationContextKey, generationStats,
    recordGenerationOutcome, recordGenerationMiss,
    generationConfirmRefreshes, generationGateStep,
    terminalGenerationMarginMin, terminalGenerationEarlyMin,
    makeGenerationEvent, tagGeneration,
    resolveGenerationEvents, pendingGenerationEvents,
    generationTargetConfirms, generationAdvanceVerdict,
    COLOR_ARMILLA, COLOR_ALBOLOTE, COLOR_CERRILLO, cerrilloFlags,
    cerrilloTransferDue, nextDepotSlot, makeDepotTrain,
    oppositeDir, terminalS, terminalIdx, remainingToTerminal,
    turnaroundDwellMs, makeTurnaroundTrain, turnaroundReady,
    TURNAROUND_BLINK_MS, turnaroundBlinkActive,
    canClaimTurnaround, loadTurnaroundLearned,
    terminalWaitingInfo, terminalDepartureMin, terminalArrivalMin,
    terminalNextIdx, terminalDepartureLeadMin, terminalDepartureLeadSec,
    minutesAgeSec, continuousNextStationRemainingSec,
    terminalDepartureDue,
    terminalCountdownServed, updateTerminalDepartureServed,
    beginTerminalDeparture,
    isTerminalWaitingTrain, countTerminalWaiting,
    makeTerminalWaitingTrain, terminalWaitingCapacity,
    terminalWaitingAt, assignTerminalWaitingSlots,
    terminalWaitingShownS, TERMINAL_WAITING_OFFSET_MIN,
    FERNANDO_IDX, singleTrackBounds, inSingleTrack, effectiveDir,
    singleTrackOccupied, capArmillaSingleTrack,
    capAlboloteSingleTrackEntry,
    recordTurnaroundObserved, TERMINAL_CLAIM_MIN,
    TERMINAL_CONVERT_MIN, TURNAROUND_STORAGE_KEY };
}
