// Fuerza del Centro: registro de levantamientos, récords y ranking del Centro Integral de Juan Brenes.
// Todo se guarda en el celular. El ranking compartido se enciende cuando RANKING tenga sus datos.
(() => {
const RANKING = {
  form: "",      // dirección del formulario que recibe los récords (formResponse)
  campos: {},    // id de cada pregunta del formulario: apodo, sexo, peso, sentadilla, banca, muerto, dias, progreso, codigo
  hoja: "",      // id de la hoja donde caen las respuestas
  codigo: ""     // código del Centro: solo cuentan los récords que lo traen
};
const RANKING_ACTIVO = () => !!(RANKING.form && RANKING.hoja);

const EJERCICIOS = [
  ["sentadilla", "Sentadilla"],
  ["banca", "Press de banca"],
  ["muerto", "Peso muerto"],
  ["militar", "Press militar"],
  ["hip", "Hip thrust"]
];
const NOMBRE_EJ = Object.fromEntries(EJERCICIOS);
const DEL_RANKING = ["sentadilla", "banca", "muerto"];

const $f = id => document.getElementById(id);
let fz = JSON.parse(localStorage.getItem("caloriasTicasFuerza") || "{}");
fz.perfil = fz.perfil || {};
fz.series = fz.series || [];
const guardarFz = () => localStorage.setItem("caloriasTicasFuerza", JSON.stringify(fz));
const r1 = x => Math.round(x * 10) / 10;
const num = x => (Math.round(x * 10) / 10).toLocaleString("es-CR");

// Máximo estimado (1RM): promedio de Epley y Brzycki. Si dice RPE, suma las reps que le quedaban (10 - RPE).
function maximo(kg, reps, rpe) {
  let r = reps + (rpe ? Math.max(0, 10 - rpe) : 0);
  if (r <= 1) return kg;
  if (r > 10) return null;
  const epley = kg * (1 + r / 30), brzycki = kg * 36 / (37 - r);
  return r1((epley + brzycki) / 2);
}

// Puntos de fuerza: fórmula oficial IPF GL (2020) para el total de los 3 levantamientos, sin equipo.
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
    if (desde && s.f < desde) return;
    if (hasta && s.f >= hasta) return;
    const m = maximo(s.kg, s.reps, s.rpe);
    if (m && (!b[s.e] || m > b[s.e].m)) b[s.e] = {m, f:s.f, kg:s.kg, reps:s.reps};
  });
  return b;
}
const totalDe = b => DEL_RANKING.every(e => b[e]) ? r1(DEL_RANKING.reduce((a, e) => a + b[e].m, 0)) : 0;
function diasEntrenados() {
  const desde = sumarDias(hoy, -27);
  return new Set(fz.series.filter(s => s.f >= desde).map(s => s.f)).size;
}
function progresoMes() {
  const corte = sumarDias(hoy, -29);
  const antes = mejores(null, corte), ahora = mejores();
  let base = 0, hoyv = 0;
  DEL_RANKING.forEach(e => { if (antes[e] && ahora[e]) { base += antes[e].m; hoyv += ahora[e].m; } });
  return base ? r1((hoyv - base) / base * 100) : null;
}
function misDatos() {
  const b = mejores(), peso = pesoActual(), sexo = sexoActual(), total = totalDe(b);
  return {
    apodo: fz.perfil.apodo || "Vos", sexo, peso, yo: true,
    sentadilla: b.sentadilla ? b.sentadilla.m : 0, banca: b.banca ? b.banca.m : 0, muerto: b.muerto ? b.muerto.m : 0,
    total, puntos: puntos(total, peso, sexo), dias: diasEntrenados(), progreso: progresoMes()
  };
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
$f("fz-guardar").onclick = () => {
  const kg = +$f("fz-kg").value, reps = Math.round(+$f("fz-reps").value), rpe = +$f("fz-rpe").value || 0;
  const e = $f("fz-ej").value, f = $f("fz-fecha").value || hoy;
  if (!(kg > 0 && kg <= 500)) { alert("Poné los kilos que levantaste (barra + discos)."); return; }
  if (!(reps >= 1 && reps <= 30)) { alert("Poné cuántas repeticiones hiciste (de 1 a 30)."); return; }
  const antes = mejores()[e];
  const m = maximo(kg, reps, rpe);
  fz.series.push({id: Date.now(), f: f > hoy ? hoy : f, e, kg, reps, rpe});
  guardarFz();
  const msj = $f("fz-resultado");
  if (!m) msj.innerHTML = `Serie guardada. Con más de 10 repeticiones el cálculo del máximo no es exacto, así que esta no cuenta para tu récord.`;
  else if (!antes || m > antes.m) msj.innerHTML = `<b class="fz-pr">🏆 ¡Récord nuevo en ${NOMBRE_EJ[e]}!</b><br>Tu máximo estimado es <b>${num(m)} kg</b>${antes ? ` (antes ${num(antes.m)} kg)` : ""}.`;
  else msj.innerHTML = `Serie guardada. Esta da <b>${num(m)} kg</b> de máximo estimado. Tu récord sigue en <b>${num(antes.m)} kg</b>.`;
  msj.style.display = "block";
  $f("fz-kg").value = ""; $f("fz-reps").value = "";
  pintarTodo();
};

function pintarSeries() {
  const ult = fz.series.slice().sort((a, b) => b.f.localeCompare(a.f) || b.id - a.id).slice(0, 12);
  $f("fz-series").innerHTML = ult.length ? ult.map(s => {
    const m = maximo(s.kg, s.reps, s.rpe);
    return `<div class="comida"><div>${NOMBRE_EJ[s.e]} · ${num(s.kg)} kg × ${s.reps}${s.rpe ? ` · RPE ${s.rpe}` : ""}<small>${fechaLinda(s.f)}${m ? ` · máximo estimado ${num(m)} kg` : ""}</small></div><button data-borrar="${s.id}">Quitar</button></div>`;
  }).join("") : `<p class="nota">Todavía no has anotado series.</p>`;
  $f("fz-series").querySelectorAll("[data-borrar]").forEach(b => b.onclick = () => {
    if (!confirm("¿Quitar esta serie?")) return;
    fz.series = fz.series.filter(s => s.id !== +b.dataset.borrar); guardarFz(); pintarTodo();
  });
}
function fechaLinda(t) {
  if (t === hoy) return "Hoy";
  if (t === sumarDias(hoy, -1)) return "Ayer";
  const [a, m, d] = t.split("-"); return `${+d}/${+m}/${a}`;
}

// ---------- Mis récords ----------
function pintarRecords() {
  const b = mejores(), yo = misDatos(), peso = yo.peso;
  $f("fz-records").innerHTML = EJERCICIOS.map(([k, t]) => {
    const x = b[k];
    return `<div class="fz-rec"><span>${t}</span><b>${x ? num(x.m) + " kg" : "—"}</b><small>${x ? (peso ? num(x.m / peso) + " × tu peso · " : "") + fechaLinda(x.f) : "Sin anotar"}</small></div>`;
  }).join("");
  $f("fz-resumen").innerHTML = `
    <div class="cifra"><b>${yo.total ? num(yo.total) : "—"}</b><span>total kg (3 básicos)</span></div>
    <div class="cifra"><b>${yo.puntos ? num(yo.puntos) : "—"}</b><span>puntos de fuerza</span></div>
    <div class="cifra"><b>${yo.dias}</b><span>${yo.dias === 1 ? "día entrenado" : "días entrenados"} en 4 semanas</span></div>`;
  const p = yo.progreso;
  $f("fz-progreso").innerHTML = p === null
    ? "Anotá tus básicos este mes y el que viene, y aquí vas a ver cuánto subiste."
    : p > 0 ? `En el último mes subiste <b class="fz-pr">${num(p)}%</b> en tus básicos. ¡Eso es constancia!`
    : `Este mes vas igual (${num(p)}%). Lo importante es seguir viniendo: la fuerza sube por semanas, no por días.`;
  if (!peso) $f("fz-progreso").innerHTML += `<br><span class="nota">Poné tu peso arriba para ver tus kilos por kilo de peso y tus puntos.</span>`;
}

// ---------- Ranking ----------
let pestana = "total", filtro = "todos", modo = "rel", filas = null, cargando = false;
const EJEMPLO = [
  {apodo:"Ejemplo A", sexo:"h", peso:82, sentadilla:140, banca:100, muerto:170, dias:12, progreso:4.1},
  {apodo:"Ejemplo B", sexo:"m", peso:60, sentadilla:85, banca:45, muerto:105, dias:15, progreso:6.3},
  {apodo:"Ejemplo C", sexo:"h", peso:95, sentadilla:160, banca:115, muerto:190, dias:7, progreso:1.2},
  {apodo:"Ejemplo D", sexo:"m", peso:68, sentadilla:70, banca:40, muerto:90, dias:10, progreso:9.5}
].map(x => Object.assign(x, {total: x.sentadilla + x.banca + x.muerto, puntos: puntos(x.sentadilla + x.banca + x.muerto, x.peso, x.sexo)}));

function valor(x) {
  if (pestana === "total") return x.total ? (modo === "rel" ? x.puntos : x.total) : 0;
  if (pestana === "dias") return x.dias || 0;
  if (pestana === "progreso") return x.progreso == null ? 0 : x.progreso;
  const kg = x[pestana] || 0;
  return modo === "rel" ? (x.peso ? kg / x.peso : 0) : kg;
}
function textoValor(x) {
  const v = valor(x);
  if (pestana === "total") return modo === "rel" ? `${num(v)} pts` : `${num(v)} kg`;
  if (pestana === "dias") return `${v} ${v === 1 ? "día" : "días"}`;
  if (pestana === "progreso") return `${v > 0 ? "+" : ""}${num(v)}%`;
  return modo === "rel" ? `${v.toLocaleString("es-CR", {maximumFractionDigits:2, minimumFractionDigits:2})} × peso` : `${num(v)} kg`;
}
function pintarRanking() {
  document.querySelectorAll("#fz-pestanas button").forEach(b => b.classList.toggle("activa", b.dataset.p === pestana));
  document.querySelectorAll("#fz-filtro button").forEach(b => b.classList.toggle("activa", b.dataset.f === filtro));
  document.querySelectorAll("#fz-modo button").forEach(b => b.classList.toggle("activa", b.dataset.m === modo));
  $f("fz-modo").style.display = (pestana === "dias" || pestana === "progreso") ? "none" : "";
  const yo = misDatos();
  let lista, aviso = "";
  if (RANKING_ACTIVO()) {
    if (!filas) { cargarRanking(); lista = []; aviso = cargando ? "Cargando el ranking del Centro..." : ""; }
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
  const medalla = i => ["🥇","🥈","🥉"][i] || `${i + 1}.`;
  $f("fz-aviso").textContent = aviso;
  $f("fz-aviso").style.display = aviso ? "block" : "none";
  $f("fz-tabla").innerHTML = lista.length ? lista.map((x, i) =>
    `<div class="fz-fila${x.yo ? " yo" : ""}"><span class="pos">${valor(x) > 0 ? medalla(i) : "—"}</span><span class="nom">${escapar(x.apodo)}${x.yo ? " (vos)" : ""}<small>${x.sexo === "m" ? "Mujer" : "Hombre"}${x.peso ? " · " + num(x.peso) + " kg" : ""}</small></span><b>${valor(x) > 0 ? textoValor(x) : "sin dato"}</b></div>`
  ).join("") : `<p class="nota">Todavía no hay nadie en esta lista.</p>`;
  const exp = {
    total: modo === "rel" ? "Puntos de fuerza: suma tus 3 básicos y los ajusta a tu peso y si sos hombre o mujer, para que compitamos parejo." : "Kilos totales: sentadilla + press de banca + peso muerto.",
    dias: "Días que entrenaste y anotaste en las últimas 4 semanas. Aquí gana el que más viene, no el que más levanta.",
    progreso: "Cuánto subiste tus básicos en el último mes, comparado con vos mismo/a. Aquí cualquiera puede ganar."
  };
  $f("fz-explica").textContent = exp[pestana] || (modo === "rel"
    ? "Kilos por cada kilo de tu peso: 1,5 quiere decir que levantás una vez y media lo que pesás."
    : "Kilos de tu mejor máximo estimado.");
}
const escapar = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function cargarRanking() {
  if (cargando) return; cargando = true;
  try {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${RANKING.hoja}/gviz/tq?tqx=out:json`);
    const t = await r.text();
    const d = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
    const cols = d.table.cols.map(c => sinTildes(c.label || ""));
    const col = nombre => cols.findIndex(c => c.includes(nombre));
    const ix = {apodo:col("apodo"), sexo:col("sexo"), peso:col("peso"), sentadilla:col("sentadilla"), banca:col("banca"),
      muerto:col("muerto"), dias:col("dias"), progreso:col("progreso"), codigo:col("codigo")};
    const celda = (row, k) => ix[k] >= 0 && row.c[ix[k]] ? row.c[ix[k]].v : null;
    const porPersona = {};
    d.table.rows.forEach(row => {
      if (RANKING.codigo && String(celda(row, "codigo") || "").trim().toLowerCase() !== RANKING.codigo.toLowerCase()) return;
      const apodo = String(celda(row, "apodo") || "").trim().slice(0, 20);
      if (!apodo) return;
      const x = {apodo, sexo: String(celda(row, "sexo")).startsWith("M") || celda(row, "sexo") === "m" ? "m" : "h",
        peso: +celda(row, "peso") || 0, sentadilla: +celda(row, "sentadilla") || 0, banca: +celda(row, "banca") || 0,
        muerto: +celda(row, "muerto") || 0, dias: +celda(row, "dias") || 0,
        progreso: celda(row, "progreso") === null || celda(row, "progreso") === "" ? null : +celda(row, "progreso")};
      x.total = x.sentadilla && x.banca && x.muerto ? r1(x.sentadilla + x.banca + x.muerto) : 0;
      x.puntos = puntos(x.total, x.peso, x.sexo);
      porPersona[apodo.toLowerCase()] = x; // la fila más nueva de cada persona manda
    });
    filas = Object.values(porPersona);
  } catch (e) {
    filas = [];
    $f("fz-aviso").textContent = "No se pudo cargar el ranking. Revisá tu internet y volvé a abrir esta parte.";
  }
  cargando = false; pintarRanking();
}

$f("fz-subir").onclick = async () => {
  if (!RANKING_ACTIVO()) { alert("El ranking del Centro todavía no está encendido. Tus récords quedan guardados en tu celular y los subís cuando Juan lo active."); return; }
  const yo = misDatos();
  if (!fz.perfil.apodo || !yo.peso) { alert("Primero llená tu apodo y tu peso en la parte 1."); return; }
  if (!yo.sentadilla && !yo.banca && !yo.muerto) { alert("Anotá por lo menos una serie de sentadilla, banca o peso muerto."); return; }
  let codigo = fz.perfil.codigo;
  if (RANKING.codigo && (codigo || "").toLowerCase() !== RANKING.codigo.toLowerCase()) {
    codigo = (prompt("Escribí el código del Centro (te lo da Juan en clase):") || "").trim();
    if (codigo.toLowerCase() !== RANKING.codigo.toLowerCase()) { alert("Ese código no es. Pedíselo a Juan."); return; }
    fz.perfil.codigo = codigo; guardarFz();
  }
  const datos = new URLSearchParams();
  const c = RANKING.campos;
  const poner = (k, v) => { if (c[k]) datos.append(c[k], v); };
  poner("apodo", yo.apodo); poner("sexo", yo.sexo === "m" ? "Mujer" : "Hombre"); poner("peso", yo.peso);
  poner("sentadilla", yo.sentadilla || ""); poner("banca", yo.banca || ""); poner("muerto", yo.muerto || "");
  poner("dias", yo.dias); poner("progreso", yo.progreso == null ? "" : yo.progreso); poner("codigo", codigo || "");
  try {
    await fetch(RANKING.form, {method: "POST", mode: "no-cors", body: datos});
    alert("¡Listo! Tus récords ya van para el ranking del Centro. Pueden tardar un ratito en salir.");
    filas = null; setTimeout(pintarRanking, 4000);
  } catch (e) { alert("No se pudo subir. Revisá tu internet y probá otra vez."); }
};

document.querySelectorAll("#fz-pestanas button").forEach(b => b.onclick = () => { pestana = b.dataset.p; pintarRanking(); });
document.querySelectorAll("#fz-filtro button").forEach(b => b.onclick = () => { filtro = b.dataset.f; pintarRanking(); });
document.querySelectorAll("#fz-modo button").forEach(b => b.onclick = () => { modo = b.dataset.m; pintarRanking(); });

function pintarTodo() { pintarSeries(); pintarRecords(); pintarRanking(); }

// ---------- Cambiar entre Comida y Fuerza ----------
function mostrarVista(v) {
  $f("vista-comida").hidden = v !== "comida";
  $f("vista-fuerza").hidden = v !== "fuerza";
  document.querySelectorAll("#vistas button").forEach(b => b.classList.toggle("activa", b.dataset.v === v));
  localStorage.setItem("caloriasTicasVista", v);
  if (v === "fuerza") { pintarPerfil(); pintarTodo(); }
}
document.querySelectorAll("#vistas button").forEach(b => b.onclick = () => { mostrarVista(b.dataset.v); window.scrollTo(0, 0); });
const pedida = /fuerza/i.test(location.hash + location.search) ? "fuerza" : (localStorage.getItem("caloriasTicasVista") || "comida");
mostrarVista(pedida);
})();
