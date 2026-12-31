// Fuerza del Centro: levantamientos, récords, WOD del día y rankings del Centro Integral de Juan Brenes.
// Todo se guarda en el celular. Lo del grupo (ranking y WOD del día) se enciende cuando RANKING.url tenga la dirección del programa de Google.
(() => {
const RANKING = {
  url: ""        // dirección del programa de Google (Apps Script) del Centro
};
const ACTIVO = () => !!RANKING.url;

// [clave, nombre, tipo] tipo "f" = fuerza (se estima el máximo), "o" = olímpico (cuenta el peso levantado)
const EJERCICIOS = [
  ["sentadilla", "Sentadilla (back squat)", "f"],
  ["banca", "Press de banca (bench press)", "f"],
  ["muerto", "Peso muerto", "f"],
  ["sumo", "Peso muerto sumo", "f"],
  ["pushpress", "Push press", "f"],
  ["powerclean", "Power clean", "o"],
  ["cleanjerk", "Clean and jerk", "o"]
];
const NOMBRE_EJ = Object.fromEntries(EJERCICIOS.map(e => [e[0], e[1]]));
const TIPO_EJ = Object.fromEntries(EJERCICIOS.map(e => [e[0], e[2]]));
const LEVS = EJERCICIOS.map(e => e[0]);

const FORMATOS = {
  fortime: "Por tiempo (For Time / Rounds for Time)",
  amrap: "AMRAP (rondas en el tiempo)",
  emom: "EMOM (cada minuto)",
  tabata: "Tabata",
  circuito: "Circuito (rondas completadas)",
  carga: "Carga máxima"
};

const $f = id => document.getElementById(id);
let fz = JSON.parse(localStorage.getItem("caloriasTicasFuerza") || "{}");
fz.perfil = fz.perfil || {};
fz.series = fz.series || [];
fz.wods = fz.wods || [];
const guardarFz = () => localStorage.setItem("caloriasTicasFuerza", JSON.stringify(fz));
const r1 = x => Math.round(x * 10) / 10;
const num = x => (Math.round(x * 10) / 10).toLocaleString("es-CR");
const escapar = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

// Máximo estimado (1RM): promedio de Epley y Brzycki; con RPE suma las reps que quedaban (10 - RPE).
// En los olímpicos (power clean, clean and jerk) cuenta el peso levantado, sin cálculo.
function maximo(e, kg, reps, rpe) {
  if (TIPO_EJ[e] === "o") return kg;
  const r = reps + (rpe ? Math.max(0, 10 - rpe) : 0);
  if (r <= 1) return kg;
  if (r > 10) return null;
  return r1((kg * (1 + r / 30) + kg * 36 / (37 - r)) / 2);
}

// Puntos de fuerza: fórmula oficial IPF GL (2020), total de sentadilla + banca + peso muerto, sin equipo.
function puntos(total, peso, sexo) {
  if (!total || !peso) return 0;
  const [A, B, C] = sexo === "m" ? [610.32796, 1045.59282, 0.03048] : [1199.72839, 1025.18162, 0.00921];
  return r1(total * 100 / (A - B * Math.exp(-C * peso)));
}

const pesoActual = () => +fz.perfil.peso || (estado.datos && +estado.datos.peso) || 0;
const sexoActual = () => fz.perfil.sexo || (estado.datos && estado.datos.sexo) || "h";

function mejores(desde, hasta) {
  const b = {};
  fz.series.forEach(s => {
    if (!NOMBRE_EJ[s.e] || (desde && s.f < desde) || (hasta && s.f >= hasta)) return;
    const m = maximo(s.e, s.kg, s.reps, s.rpe);
    if (m && (!b[s.e] || m > b[s.e].m)) b[s.e] = {m, f:s.f};
  });
  return b;
}
const muertoDe = x => Math.max(x.muerto || 0, x.sumo || 0);
const totalDe = x => x.sentadilla && x.banca && muertoDe(x) ? r1(x.sentadilla + x.banca + muertoDe(x)) : 0;
function diasEntrenados() {
  const desde = sumarDias(hoy, -27);
  return new Set(fz.series.filter(s => s.f >= desde).map(s => s.f).concat(fz.wods.filter(w => w.f >= desde).map(w => w.f))).size;
}
function progresoMes() {
  const corte = sumarDias(hoy, -29);
  const plano = b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.m]));
  const antes = plano(mejores(null, corte)), ahora = plano(mejores());
  let base = 0, hoyv = 0;
  [["sentadilla"], ["banca"], ["muerto", "sumo"]].forEach(g => {
    const a = Math.max(...g.map(k => antes[k] || 0)), h = Math.max(...g.map(k => ahora[k] || 0));
    if (a && h) { base += a; hoyv += h; }
  });
  return base ? r1((hoyv - base) / base * 100) : null;
}
function misDatos() {
  const b = mejores(), peso = pesoActual(), sexo = sexoActual();
  const x = {apodo: fz.perfil.apodo || "Vos", sexo, peso, yo: true, dias: diasEntrenados(), progreso: progresoMes()};
  LEVS.forEach(k => x[k] = b[k] ? b[k].m : 0);
  x.total = totalDe(x); x.puntos = puntos(x.total, peso, sexo);
  return x;
}
function fechaLinda(t) {
  if (t === hoy) return "Hoy";
  if (t === sumarDias(hoy, -1)) return "Ayer";
  const [a, m, d] = t.split("-"); return `${+d}/${+m}/${a}`;
}
async function llamar(datos) {
  const r = await fetch(RANKING.url, {method: "POST", body: JSON.stringify(datos)});
  return r.json();
}
async function conCodigo(datos, clave, pregunta) {
  let codigo = fz.perfil[clave] || (prompt(pregunta) || "").trim();
  if (!codigo) return null;
  let d = await llamar(Object.assign({codigo}, datos));
  if (d.error === "codigo") {
    codigo = (prompt("Ese código no es. " + pregunta) || "").trim();
    if (!codigo) return null;
    d = await llamar(Object.assign({codigo}, datos));
  }
  if (d.ok) { fz.perfil[clave] = codigo; guardarFz(); }
  return d;
}

// ---------- Perfil ----------
function pintarPerfil() {
  $f("fz-apodo").value = fz.perfil.apodo || "";
  $f("fz-sexo").value = sexoActual();
  $f("fz-peso").value = pesoActual() || "";
}
$f("fz-guardar-perfil").onclick = () => {
  const apodo = $f("fz-apodo").value.trim().slice(0, 20), peso = +$f("fz-peso").value;
  if (!apodo) { alert("Poné tu nombre o apodo para el ranking."); return; }
  if (!(peso >= 30 && peso <= 250)) { alert("Poné tu peso en kilos (entre 30 y 250)."); return; }
  fz.perfil = Object.assign(fz.perfil, {apodo, sexo:$f("fz-sexo").value, peso});
  guardarFz(); pintarTodo();
  $f("fz-ok-perfil").textContent = "Listo, guardado.";
  setTimeout(() => $f("fz-ok-perfil").textContent = "", 2500);
};

// ---------- Anotar serie ----------
$f("fz-fecha").value = hoy; $f("fz-fecha").max = hoy;
$f("fz-ej").innerHTML = EJERCICIOS.map(([k, t]) => `<option value="${k}">${t}</option>`).join("");
const avisoOlimpico = () => { $f("fz-nota-ej").textContent = TIPO_EJ[$f("fz-ej").value] === "o"
  ? "En los olímpicos cuenta el peso que levantaste, sin cálculo. Anotá tu mejor levantamiento bien hecho." : ""; };
$f("fz-ej").onchange = avisoOlimpico; avisoOlimpico();
$f("fz-guardar").onclick = () => {
  const kg = +$f("fz-kg").value, reps = Math.round(+$f("fz-reps").value), rpe = +$f("fz-rpe").value || 0;
  const e = $f("fz-ej").value, f = $f("fz-fecha").value || hoy;
  if (!(kg > 0 && kg <= 500)) { alert("Poné los kilos que levantaste (barra + discos)."); return; }
  if (!(reps >= 1 && reps <= 30)) { alert("Poné cuántas repeticiones hiciste (de 1 a 30)."); return; }
  const antes = mejores()[e], m = maximo(e, kg, reps, rpe);
  fz.series.push({id: Date.now(), f: f > hoy ? hoy : f, e, kg, reps, rpe});
  guardarFz();
  const msj = $f("fz-resultado"), que = TIPO_EJ[e] === "o" ? "Tu mejor levantamiento" : "Tu máximo estimado";
  if (!m) msj.innerHTML = `Serie guardada. Con más de 10 repeticiones el cálculo del máximo no es exacto, así que esta no cuenta para tu récord.`;
  else if (!antes || m > antes.m) msj.innerHTML = `<b class="fz-pr">🏆 ¡Récord nuevo en ${NOMBRE_EJ[e]}!</b><br>${que} es <b>${num(m)} kg</b>${antes ? ` (antes ${num(antes.m)} kg)` : ""}.`;
  else msj.innerHTML = `Serie guardada (${num(m)} kg). Tu récord sigue en <b>${num(antes.m)} kg</b>.`;
  msj.style.display = "block";
  $f("fz-kg").value = ""; $f("fz-reps").value = "";
  pintarTodo();
};
function pintarSeries() {
  const ult = fz.series.filter(s => NOMBRE_EJ[s.e]).sort((a, b) => b.f.localeCompare(a.f) || b.id - a.id).slice(0, 10);
  $f("fz-series").innerHTML = ult.length ? ult.map(s => {
    const m = maximo(s.e, s.kg, s.reps, s.rpe);
    return `<div class="comida"><div>${NOMBRE_EJ[s.e]} · ${num(s.kg)} kg × ${s.reps}${s.rpe ? ` · RPE ${s.rpe}` : ""}<small>${fechaLinda(s.f)}${m && TIPO_EJ[s.e] === "f" ? ` · máximo estimado ${num(m)} kg` : ""}</small></div><button data-borrar="${s.id}">Quitar</button></div>`;
  }).join("") : `<p class="nota">Todavía no has anotado series.</p>`;
  $f("fz-series").querySelectorAll("[data-borrar]").forEach(b => b.onclick = () => {
    if (!confirm("¿Quitar esta serie?")) return;
    fz.series = fz.series.filter(s => s.id !== +b.dataset.borrar); guardarFz(); pintarTodo();
  });
}

// ---------- Mis récords ----------
function pintarRecords() {
  const b = mejores(), yo = misDatos(), peso = yo.peso;
  $f("fz-records").innerHTML = EJERCICIOS.map(([k, t]) => {
    const x = b[k];
    return `<div class="fz-rec"><span>${t}</span><b>${x ? num(x.m) + " kg" : "—"}</b><small>${x ? (peso ? num(x.m / peso) + " × tu peso · " : "") + fechaLinda(x.f) : "Sin anotar"}</small></div>`;
  }).join("");
  $f("fz-resumen").innerHTML = `
    <div class="cifra"><b>${yo.total ? num(yo.total) : "—"}</b><span>total kg (sentadilla + banca + muerto)</span></div>
    <div class="cifra"><b>${yo.puntos ? num(yo.puntos) : "—"}</b><span>puntos de fuerza</span></div>
    <div class="cifra"><b>${yo.dias}</b><span>${yo.dias === 1 ? "día entrenado" : "días entrenados"} en 4 semanas</span></div>`;
  const p = yo.progreso;
  $f("fz-progreso").innerHTML = p === null
    ? "Anotá tus básicos este mes y el que viene, y aquí vas a ver cuánto subiste."
    : p > 0 ? `En el último mes subiste <b class="fz-pr">${num(p)}%</b> en tus básicos. ¡Eso es constancia!`
    : `Este mes vas igual (${num(p)}%). Lo importante es seguir viniendo: la fuerza sube por semanas, no por días.`;
  if (!peso) $f("fz-progreso").innerHTML += `<br><span class="nota">Poné tu peso arriba para ver tus kilos por kilo de peso y tus puntos.</span>`;
}

// ---------- Ranking de fuerza ----------
let cual = "total", filtro = "todos", modo = "rel", filas = null, cargando = false;
const ej = (apodo, sexo, peso, sentadilla, banca, muerto, extra) => Object.assign({apodo, sexo, peso, sentadilla, banca, muerto}, extra);
const EJEMPLO = [
  ej("Ejemplo A", "h", 82, 140, 100, 170, {pushpress:75, powerclean:85, cleanjerk:80, dias:12, progreso:4.1}),
  ej("Ejemplo B", "m", 60, 85, 45, 0, {sumo:110, pushpress:40, powerclean:50, cleanjerk:45, dias:15, progreso:6.3}),
  ej("Ejemplo C", "h", 95, 160, 115, 190, {pushpress:85, powerclean:90, dias:7, progreso:1.2}),
  ej("Ejemplo D", "m", 68, 70, 40, 90, {pushpress:35, powerclean:40, cleanjerk:38, dias:10, progreso:9.5})
].map(x => Object.assign(x, {total: totalDe(x), puntos: puntos(totalDe(x), x.peso, x.sexo)}));

$f("fz-cual").innerHTML = `<option value="total">🏆 Total (sentadilla + banca + muerto)</option>` +
  EJERCICIOS.map(([k, t]) => `<option value="${k}">${t}</option>`).join("") +
  `<option value="dias">🔥 Constancia (días que vino)</option><option value="progreso">📈 Más mejoró este mes</option>`;
function valor(x) {
  if (cual === "total") return x.total ? (modo === "rel" ? x.puntos : x.total) : 0;
  if (cual === "dias") return x.dias || 0;
  if (cual === "progreso") return x.progreso == null ? 0 : x.progreso;
  const kg = x[cual] || 0;
  return modo === "rel" ? (x.peso ? kg / x.peso : 0) : kg;
}
function textoValor(x) {
  const v = valor(x);
  if (cual === "total") return modo === "rel" ? `${num(v)} pts` : `${num(v)} kg`;
  if (cual === "dias") return `${v} ${v === 1 ? "día" : "días"}`;
  if (cual === "progreso") return `${v > 0 ? "+" : ""}${num(v)}%`;
  return modo === "rel" ? `${v.toLocaleString("es-CR", {maximumFractionDigits:2, minimumFractionDigits:2})} × peso` : `${num(v)} kg`;
}
const medalla = i => ["🥇","🥈","🥉"][i] || `${i + 1}.`;
function filaHTML(x, i, ok, texto) {
  return `<div class="fz-fila${x.yo ? " yo" : ""}"><span class="pos">${ok ? medalla(i) : "—"}</span><span class="nom">${escapar(x.apodo)}${x.yo ? " (vos)" : ""}<small>${x.sexo === "m" ? "Mujer" : "Hombre"}${x.peso ? " · " + num(x.peso) + " kg" : ""}</small></span><b>${ok ? texto : "sin dato"}</b></div>`;
}
function pintarRanking() {
  $f("fz-cual").value = cual;
  document.querySelectorAll("#fz-filtro button").forEach(b => b.classList.toggle("activa", b.dataset.f === filtro));
  document.querySelectorAll("#fz-modo button").forEach(b => b.classList.toggle("activa", b.dataset.m === modo));
  $f("fz-modo").style.display = (cual === "dias" || cual === "progreso") ? "none" : "";
  const yo = misDatos();
  let lista, aviso = "";
  if (ACTIVO()) {
    if (!filas) { cargarRanking(); lista = []; aviso = "Cargando el ranking del Centro..."; }
    else {
      lista = filas.slice();
      const mio = fz.perfil.apodo && lista.find(x => x.apodo.toLowerCase() === fz.perfil.apodo.toLowerCase());
      if (mio) mio.yo = true; else if (fz.perfil.apodo) lista.push(yo);
    }
  } else {
    lista = EJEMPLO.slice(); lista.push(yo);
    aviso = `Así se va a ver el ranking del Centro. Los nombres "Ejemplo" son de muestra; los reales aparecen cuando Juan lo encienda.`;
  }
  lista = lista.filter(x => filtro === "todos" || x.sexo === filtro).filter(x => valor(x) > 0 || x.yo)
    .sort((a, b) => valor(b) - valor(a));
  $f("fz-aviso").textContent = aviso;
  $f("fz-aviso").style.display = aviso ? "block" : "none";
  $f("fz-tabla").innerHTML = lista.length ? lista.map((x, i) => filaHTML(x, i, valor(x) > 0, textoValor(x))).join("")
    : `<p class="nota">Todavía no hay nadie en esta lista.</p>`;
  const exp = {
    total: modo === "rel" ? "Puntos de fuerza: suma tus 3 básicos y los ajusta a tu peso y a si sos hombre o mujer, para que compitamos parejo." : "Kilos totales: sentadilla + press de banca + tu mejor peso muerto (normal o sumo).",
    dias: "Días que entrenaste y anotaste en las últimas 4 semanas. Aquí gana el que más viene, no el que más levanta.",
    progreso: "Cuánto subiste tus básicos en el último mes, comparado con vos mismo/a. Aquí cualquiera puede ganar."
  };
  $f("fz-explica").textContent = exp[cual] || (modo === "rel"
    ? "Kilos por cada kilo de tu peso: 1,5 quiere decir que levantás una vez y media lo que pesás."
    : "Kilos de tu mejor marca.");
}
async function cargarRanking() {
  if (cargando) return; cargando = true;
  try {
    const d = await (await fetch(RANKING.url + "?accion=ranking")).json();
    filas = (d.filas || []).map(x => {
      const y = {apodo: String(x.apodo || "").slice(0, 20), sexo: x.sexo === "m" ? "m" : "h", peso: +x.peso || 0,
        dias: +x.dias || 0, progreso: x.progreso === "" || x.progreso == null ? null : +x.progreso};
      LEVS.forEach(k => y[k] = +x[k] || 0);
      y.total = totalDe(y); y.puntos = puntos(y.total, y.peso, y.sexo);
      return y;
    }).filter(x => x.apodo);
  } catch (e) { filas = []; }
  cargando = false; pintarRanking();
}
$f("fz-subir").onclick = async () => {
  if (!ACTIVO()) { alert("El ranking del Centro todavía no está encendido. Tus récords quedan guardados en tu celular y los subís cuando Juan lo active."); return; }
  const yo = misDatos();
  if (!fz.perfil.apodo || !yo.peso) { alert("Primero llená tu apodo y tu peso en la parte 1."); return; }
  if (!LEVS.some(k => yo[k])) { alert("Anotá por lo menos una serie."); return; }
  try {
    const datos = {accion: "fuerza", apodo: yo.apodo, sexo: yo.sexo, peso: yo.peso, dias: yo.dias, progreso: yo.progreso};
    LEVS.forEach(k => datos[k] = yo[k]);
    const d = await conCodigo(datos, "codigo", "Escribí tu código personal del Centro (te lo da Juan):");
    if (!d) return;
    if (d.ok) { alert("¡Listo! Tus récords ya están en el ranking del Centro."); filas = null; pintarRanking(); }
    else alert(d.error === "codigo" ? "Ese código no es o no está activo. Pedíselo a Juan." : "No se pudo subir. Probá otra vez en un rato.");
  } catch (e) { alert("No se pudo subir. Revisá tu internet y probá otra vez."); }
};
$f("fz-cual").onchange = () => { cual = $f("fz-cual").value; pintarRanking(); };
document.querySelectorAll("#fz-filtro button").forEach(b => b.onclick = () => { filtro = b.dataset.f; pintarRanking(); });
document.querySelectorAll("#fz-modo button").forEach(b => b.onclick = () => { modo = b.dataset.m; pintarRanking(); });

// ---------- WOD del día ----------
let wodHoy = null, wodResultados = null, wodCargado = false;
const opcionesFormato = Object.entries(FORMATOS).map(([k, t]) => `<option value="${k}">${t}</option>`).join("");
$f("wd-formato").innerHTML = opcionesFormato;
$f("cw-formato").innerHTML = opcionesFormato;

function puntaje(formato, r) {
  const rx = r.rx ? 1 : 0;
  if (formato === "fortime") return [rx, r.termino ? 1 : 0, r.termino ? -(r.seg || 0) : (r.reps || 0)];
  if (formato === "amrap" || formato === "circuito") return [rx, 0, (r.rondas || 0) * 1000 + (r.reps || 0)];
  if (formato === "emom") return [rx, 0, r.minutos || 0];
  if (formato === "carga") return [rx, 0, r.kg || 0];
  return [rx, 0, r.reps || 0];
}
const comparar = f => (a, b) => { const x = puntaje(f, a), y = puntaje(f, b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
function textoWod(formato, r, min) {
  const rx = r.rx ? "RX" : "Escalado";
  if (formato === "fortime") return (r.termino ? mmss(r.seg) : `Time cap${min ? " " + min + " min" : ""} + ${r.reps || 0} reps`) + ` · ${rx}`;
  if (formato === "amrap" || formato === "circuito") return `${r.rondas || 0} rondas + ${r.reps || 0} · ${rx}`;
  if (formato === "emom") return `${r.minutos || 0}${min ? " de " + min : ""} min · ${rx}`;
  if (formato === "carga") return `${num(r.kg || 0)} kg · ${rx}`;
  return `${r.reps || 0} reps · ${rx}`;
}
function camposWod() {
  const f = wodHoy ? wodHoy.formato : $f("wd-formato").value;
  const ver = (id, si) => $f(id).style.display = si ? "" : "none";
  ver("wd-c-tiempo", f === "fortime");
  ver("wd-c-rondas", f === "amrap" || f === "circuito");
  ver("wd-c-reps", f !== "emom" && f !== "carga");
  ver("wd-c-min", f === "emom");
  ver("wd-c-kg", f === "carga");
  ver("wd-c-propio", !wodHoy);
  $f("wd-l-reps").textContent = f === "fortime" ? "Si no terminaste: repeticiones que hiciste" : f === "tabata" ? "Repeticiones totales" : "Repeticiones extra";
}
$f("wd-formato").onchange = camposWod;
$f("wd-termino").onchange = () => { $f("wd-tiempo-filas").style.opacity = $f("wd-termino").checked ? 1 : .35; };

async function cargarWod() {
  if (!ACTIVO()) { wodCargado = true; pintarWod(); return; }
  try {
    const d = await (await fetch(RANKING.url + "?accion=wod&fecha=" + hoy)).json();
    wodHoy = d.wod || null; wodResultados = d.resultados || [];
  } catch (e) { wodHoy = null; wodResultados = []; }
  wodCargado = true; pintarWod();
}
function pintarWod() {
  const caja = $f("wd-hoy");
  if (!wodCargado) caja.innerHTML = `<p class="nota">Buscando el WOD de hoy...</p>`;
  else if (wodHoy) caja.innerHTML = `<div class="fz-wod"><b>${escapar(wodHoy.nombre || "WOD del día")}</b><span>${FORMATOS[wodHoy.formato] || ""}${wodHoy.min ? " · " + wodHoy.min + " min" : ""}</span><p>${escapar(wodHoy.descripcion || "").replace(/\n/g, "<br>")}</p></div>`;
  else caja.innerHTML = `<p class="nota">${ACTIVO() ? "Hoy Juan no ha publicado WOD. Podés anotar uno por tu cuenta." : "El WOD del día aparece aquí cuando Juan lo publique. Mientras tanto podés anotar tus WODs por tu cuenta."}</p>`;
  camposWod();
  const rk = $f("wd-ranking");
  if (wodHoy && wodResultados) {
    const f = wodHoy.formato, lista = wodResultados.slice().sort(comparar(f));
    rk.innerHTML = `<h2 style="font-size:1rem;margin:14px 0 4px">🏆 Ranking del WOD de hoy</h2>` + (lista.length
      ? lista.map((x, i) => filaHTML(Object.assign({yo: !!fz.perfil.apodo && String(x.apodo).toLowerCase() === fz.perfil.apodo.toLowerCase()}, x), i, true, textoWod(f, x, wodHoy.min))).join("")
      : `<p class="nota">Nadie ha subido su resultado todavía. ¡Sé el primero!</p>`);
  } else rk.innerHTML = "";
  const mios = fz.wods.slice().sort((a, b) => b.f.localeCompare(a.f) || b.id - a.id).slice(0, 8);
  $f("wd-mios").innerHTML = mios.length ? mios.map(w => `<div class="comida"><div>${escapar(w.nombre)}<small>${fechaLinda(w.f)} · ${textoWod(w.formato, w, w.min)}</small></div><button data-wborrar="${w.id}">Quitar</button></div>`).join("")
    : `<p class="nota">Todavía no has anotado WODs.</p>`;
  $f("wd-mios").querySelectorAll("[data-wborrar]").forEach(b => b.onclick = () => {
    if (!confirm("¿Quitar este WOD?")) return;
    fz.wods = fz.wods.filter(w => w.id !== +b.dataset.wborrar); guardarFz(); pintarWod(); pintarRecords();
  });
}
$f("wd-guardar").onclick = async () => {
  const f = wodHoy ? wodHoy.formato : $f("wd-formato").value;
  const nombre = wodHoy ? (wodHoy.nombre || "WOD del día") : ($f("wd-nombre").value.trim().slice(0, 40) || FORMATOS[f]);
  const r = {id: Date.now(), f: hoy, nombre, formato: f, min: wodHoy ? +wodHoy.min || 0 : +$f("wd-min-total").value || 0,
    rx: $f("wd-rx").value === "rx", deHoy: !!wodHoy};
  const n0 = id => Math.max(0, Math.round(+$f(id).value || 0));
  if (f === "fortime") {
    r.termino = $f("wd-termino").checked;
    r.seg = n0("wd-mm") * 60 + n0("wd-ss"); r.reps = n0("wd-reps");
    if (r.termino && !r.seg) { alert("Poné en cuánto tiempo terminaste."); return; }
    if (!r.termino && !r.reps) { alert("Poné cuántas repeticiones hiciste."); return; }
  } else if (f === "amrap" || f === "circuito") { r.rondas = n0("wd-rondas"); r.reps = n0("wd-reps"); if (!r.rondas && !r.reps) { alert("Poné cuántas rondas hiciste."); return; } }
  else if (f === "emom") { r.minutos = n0("wd-minutos"); if (!r.minutos) { alert("Poné cuántos minutos completaste."); return; } }
  else if (f === "carga") { r.kg = +$f("wd-kg").value || 0; if (!r.kg) { alert("Poné los kilos."); return; } }
  else { r.reps = n0("wd-reps"); if (!r.reps) { alert("Poné tus repeticiones totales."); return; } }
  fz.wods.push(r); guardarFz();
  ["wd-mm","wd-ss","wd-reps","wd-rondas","wd-minutos","wd-kg","wd-nombre"].forEach(id => $f(id).value = "");
  let msj = "¡WOD guardado! " + textoWod(f, r, r.min) + ".";
  if (wodHoy && ACTIVO() && fz.perfil.apodo) {
    try {
      const d = await conCodigo({accion: "wodResultado", fecha: hoy, apodo: fz.perfil.apodo, sexo: sexoActual(), peso: pesoActual(),
        rx: r.rx, termino: !!r.termino, seg: r.seg || 0, rondas: r.rondas || 0, reps: r.reps || 0, minutos: r.minutos || 0, kg: r.kg || 0},
        "codigo", "Escribí tu código personal del Centro (te lo da Juan):");
      if (d && d.ok) { msj += " Ya está en el ranking de hoy."; await cargarWod(); }
      else if (d) msj += " No se pudo subir al ranking.";
    } catch (e) { msj += " No se pudo subir al ranking (revisá tu internet)."; }
  } else if (wodHoy && ACTIVO()) msj += " Llená tu apodo en la parte 1 para salir en el ranking.";
  alert(msj); pintarWod(); pintarRecords();
};

// Juan publica el WOD del día
$f("cw-publicar").onclick = async () => {
  if (!ACTIVO()) { alert("Esto funciona cuando el ranking del Centro esté encendido."); return; }
  const wod = {accion: "crearWod", fecha: hoy, nombre: $f("cw-nombre").value.trim().slice(0, 40), formato: $f("cw-formato").value,
    min: Math.max(0, Math.round(+$f("cw-min").value || 0)), descripcion: $f("cw-desc").value.trim().slice(0, 600)};
  if (!wod.nombre || !wod.descripcion) { alert("Poné el nombre y qué lleva el WOD."); return; }
  try {
    const d = await conCodigo(wod, "codigoCoach", "Código de coach:");
    if (!d) return;
    if (d.ok) { alert("Listo, el WOD de hoy ya está publicado."); $f("cw-caja").open = false; await cargarWod(); }
    else alert(d.error === "codigo" ? "Ese código de coach no es." : "No se pudo publicar. Probá otra vez.");
  } catch (e) { alert("No se pudo publicar. Revisá tu internet."); }
};

function pintarTodo() { pintarSeries(); pintarRecords(); pintarRanking(); }

// ---------- Asistencia con QR (Ruta de la Constancia) ----------
// Juan muestra el QR del día en su celular; el cliente lo escanea con la cámara y queda marcada su asistencia en la hoja de Google.
const esCoachLocal = () => localStorage.getItem("ticasCoach") === "1";
const DIR_APP = location.origin + location.pathname.replace(/[^\/]*$/, "");
function cajaAsistencia() {
  const v = $f("vista-fuerza"); if (!v || $f("as-caja")) return;
  const d = document.createElement("section");
  d.className = "tarjeta"; d.id = "as-caja";
  d.innerHTML = '<h2>📍 Asistencia de hoy</h2><p class="nota" id="as-msg"></p><button class="btn-oro" id="as-marcar" hidden>Marcar mi asistencia</button>' +
    (esCoachLocal() ? '<details id="as-coach"><summary>Solo Juan: QR de asistencia de hoy</summary><p class="nota">Ponelo en la pantalla o impreso en la entrada. Cambia solo cada día, así nadie lo usa desde la casa.</p><button class="btn-oro" id="as-qr-btn">Mostrar el QR de hoy</button><div id="as-qr" style="background:#fff;border-radius:10px;margin-top:10px;padding:10px;text-align:center" hidden></div></details>' : "");
  v.insertBefore(d, v.firstChild);
  const token = (location.hash.match(/asistencia=([A-Za-z0-9_-]{6,20})/) || [])[1];
  const msg = $f("as-msg");
  if (token) {
    msg.textContent = ACTIVO() ? "Escaneaste el QR del Centro. Tocá el botón para marcar que viniste hoy." : "La asistencia con QR se enciende pronto. Por ahora Juan la anota como siempre.";
    if (ACTIVO()) { const b = $f("as-marcar"); b.hidden = false; b.onclick = () => marcarAsistencia(token, b); }
  } else if (!esCoachLocal()) { d.hidden = true; }
  else msg.textContent = "Tus clientes marcan su asistencia escaneando este QR con la cámara del celular.";
  const q = $f("as-qr-btn"); if (q) q.onclick = mostrarQr;
}
async function marcarAsistencia(token, b) {
  b.disabled = true; $f("as-msg").textContent = "Marcando...";
  try {
    const d = await conCodigo({accion: "asistencia", token}, "codigo", "Escribí tu código personal del Centro (te lo da Juan):");
    if (!d) { b.disabled = false; $f("as-msg").textContent = "Necesitás tu código para marcar."; return; }
    if (d.ok) { b.hidden = true; $f("as-msg").textContent = (d.ya ? "Ya estabas marcado hoy" : "✅ Listo, " + (d.nombre || "") + ": asistencia marcada") + (d.mes ? ". Llevás " + d.mes + " días este mes en la Ruta de la Constancia." : "."); history.replaceState(null, "", location.pathname + "#fuerza"); }
    else { b.disabled = false; $f("as-msg").textContent = d.error === "token" ? "Ese QR ya no sirve (es de otro día). Escaneá el de hoy en el Centro." : d.error === "codigo" ? "Ese código no es o no está activo. Pedíselo a Juan." : "No se pudo marcar. Probá otra vez en un rato."; }
  } catch (e) { b.disabled = false; $f("as-msg").textContent = "No hay internet. Probá otra vez en un rato."; }
}
function cargarLibQr() {
  return new Promise((ok, mal) => { if (window.qrcode) return ok(); const s = document.createElement("script"); s.src = "qrcode.js?v=28"; s.onload = ok; s.onerror = mal; document.body.appendChild(s); });
}
async function mostrarQr() {
  const caja = $f("as-qr");
  if (!ACTIVO()) { alert("El QR se enciende el domingo, cuando conectemos tu Google."); return; }
  try {
    const d = await conCodigo({accion: "qrHoy"}, "codigoCoach", "Código de coach:");
    if (!d || !d.ok) { alert(d && d.error === "codigo" ? "Ese código de coach no es." : "No se pudo sacar el QR. Probá otra vez."); return; }
    await cargarLibQr();
    const qr = qrcode(0, "M"); qr.addData(DIR_APP + "#asistencia=" + d.token); qr.make();
    caja.innerHTML = qr.createSvgTag({cellSize: 8, margin: 2, scalable: true}) + '<p style="color:#000;margin:6px 0 0;font-weight:700">Asistencia ' + fechaLinda(hoy) + "</p>";
    caja.querySelector("svg").style.width = "100%"; caja.hidden = false;
  } catch (e) { alert("No hay internet. Probá otra vez."); }
}
cajaAsistencia();

// ---------- Cambiar entre Comida y Fuerza ----------
let wodPedido = false;
function mostrarVista(v) {
  if (!$f("vista-" + v)) v = "comida";
  document.querySelectorAll('[id^="vista-"]').forEach(d => d.hidden = d.id !== "vista-" + v);
  document.querySelectorAll("#vistas button").forEach(b => b.classList.toggle("activa", b.dataset.v === v));
  localStorage.setItem("caloriasTicasVista", v);
  if (v === "fuerza") { pintarPerfil(); pintarTodo(); pintarWod(); if (!wodPedido) { wodPedido = true; cargarWod(); } }
}
document.querySelectorAll("#vistas button").forEach(b => b.onclick = () => { mostrarVista(b.dataset.v); window.scrollTo(0, 0); });
const pista = location.hash + location.search;
const pedida = /plan=/i.test(pista) ? "comida" : /rutina=|musculacion/i.test(pista) ? "musculacion" : /fuerza|asistencia=/i.test(pista) ? "fuerza" : (localStorage.getItem("caloriasTicasVista") || "comida");
mostrarVista(pedida);
})();
