// Segunda ronda de mejoras (ideas de las mejores apps, hechas con diseño y código propios del Centro):
// Comida: comidas propias y lector de código de barras (datos abiertos de Open Food Facts), meta de calorías que se ajusta cada semana.
// Fuerza: porcentajes de tu récord, calentamiento, WODs de referencia, comparación con la vez anterior y medallas.
(() => {
const $m = id => document.getElementById(id);
const leerM = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || "null") || def; } catch (e) { return def; } };
const n1m = x => (Math.round(x * 10) / 10).toLocaleString("es-CR");
const escM = t => String(t).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const red25 = x => Math.round(x / 2.5) * 2.5;

// ================= COMIDAS PROPIAS + CÓDIGO DE BARRAS =================
const CLAVE_PROPIAS = "caloriasTicasPropias";
let propias = leerM(CLAVE_PROPIAS, []);
function meterPropia(p) { // p: {n, kcal (por 100 g), pr, ca, gr}
  if (POR_NOMBRE[p.n]) return;
  const c = [p.n, "100 g", Math.round(p.kcal), "Mis comidas"];
  COMIDAS.push(c); POR_NOMBRE[p.n] = c;
  MACROS[p.n] = {k: p.kcal, p: p.pr || 0, c: p.ca || 0, g: p.gr || 0};
}
propias.forEach(meterPropia);
if (typeof pintarComidas === "function" && propias.length) pintarComidas();

function cajaPropia() {
  const buscar = $m("buscar"); if (!buscar || $m("mp-caja")) return;
  const d = document.createElement("details"); d.id = "mp-caja"; d.style.margin = "10px 0";
  d.innerHTML = `<summary class="fz-pr" style="cursor:pointer">➕ Agregar una comida que no está (o escanear el código de barras)</summary>
    <p class="nota">Si es un producto empacado, escaneá el código de barras y la app busca sus datos. Revisalos con la etiqueta antes de guardar.</p>
    <button class="btn-oro" id="mp-escanear" type="button">📷 Escanear código de barras</button>
    <div id="mp-camara" hidden style="margin-top:8px"><video id="mp-video" playsinline muted style="width:100%;border-radius:10px;background:#000"></video>
      <button type="button" id="mp-cerrar" style="margin-top:6px">Cerrar cámara</button></div>
    <div class="fila" style="margin-top:8px"><div><label for="mp-codigo">O escribí el número del código</label><input id="mp-codigo" inputmode="numeric" maxlength="14" placeholder="7441001234567"></div>
      <div style="display:flex;align-items:flex-end"><button type="button" id="mp-buscar-cod" style="margin:0">Buscar</button></div></div>
    <p class="nota" id="mp-msg"></p>
    <label for="mp-nombre">Nombre de la comida</label><input id="mp-nombre" maxlength="50" placeholder="Ej: Yogur de la marca que compro">
    <p class="nota" style="margin:6px 0 2px">Datos por cada 100 g (vienen en la etiqueta):</p>
    <div class="fila"><div><label for="mp-kcal">Calorías</label><input id="mp-kcal" type="number" inputmode="decimal" min="0" max="900"></div>
      <div><label for="mp-p">Proteína (g)</label><input id="mp-p" type="number" inputmode="decimal" min="0" max="100" step="0.1"></div></div>
    <div class="fila"><div><label for="mp-c">Carbohidratos (g)</label><input id="mp-c" type="number" inputmode="decimal" min="0" max="100" step="0.1"></div>
      <div><label for="mp-g">Grasa (g)</label><input id="mp-g" type="number" inputmode="decimal" min="0" max="100" step="0.1"></div></div>
    <button class="btn-oro" id="mp-guardar" type="button">Guardar en mis comidas</button>
    <p class="nota">Los datos del código de barras vienen de Open Food Facts, una base de datos abierta y gratis.</p>`;
  const zona = buscar.previousElementSibling && buscar.previousElementSibling.id === "ex-recientes" ? buscar.previousElementSibling : buscar;
  zona.before(d);
  $m("mp-guardar").onclick = guardarPropia;
  $m("mp-buscar-cod").onclick = () => buscarCodigo($m("mp-codigo").value);
  $m("mp-escanear").onclick = abrirCamara;
  $m("mp-cerrar").onclick = cerrarCamara;
}
function guardarPropia() {
  const n = $m("mp-nombre").value.trim().replace(/[<>]/g, "").slice(0, 50), kcal = +$m("mp-kcal").value;
  if (!n) { $m("mp-msg").textContent = "Poné el nombre de la comida."; return; }
  if (!(kcal > 0)) { $m("mp-msg").textContent = "Poné las calorías por 100 g."; return; }
  if (POR_NOMBRE[n]) { $m("mp-msg").textContent = "Ya hay una comida con ese nombre. Usá otro nombre."; return; }
  const p = {n, kcal, pr: +$m("mp-p").value || 0, ca: +$m("mp-c").value || 0, gr: +$m("mp-g").value || 0};
  propias.push(p); localStorage.setItem(CLAVE_PROPIAS, JSON.stringify(propias)); meterPropia(p);
  ["mp-nombre", "mp-kcal", "mp-p", "mp-c", "mp-g", "mp-codigo"].forEach(id => $m(id).value = "");
  $m("buscar").value = n; pintarComidas();
  $m("mp-msg").textContent = "✅ Guardada. Ya aparece abajo: tocá \"+ Agregar\" y poné cuántos gramos comiste.";
}
async function buscarCodigo(cod) {
  cod = String(cod || "").replace(/\D/g, "");
  if (cod.length < 8) { $m("mp-msg").textContent = "El código tiene que tener al menos 8 números."; return; }
  $m("mp-msg").textContent = "Buscando " + cod + "...";
  try {
    const r = await fetch("https://world.openfoodfacts.org/api/v2/product/" + cod + ".json?fields=product_name,product_name_es,brands,nutriments");
    const d = await r.json(), pr = d && d.product;
    if (!pr || d.status !== 1) { $m("mp-msg").textContent = "No encontré ese producto. Poné los datos de la etiqueta a mano."; return; }
    const nu = pr.nutriments || {};
    const kcal = nu["energy-kcal_100g"] || (nu["energy_100g"] ? nu["energy_100g"] / 4.184 : 0);
    const nom = [pr.product_name_es || pr.product_name, pr.brands ? "(" + String(pr.brands).split(",")[0].trim() + ")" : ""].filter(Boolean).join(" ");
    $m("mp-nombre").value = nom.slice(0, 50);
    $m("mp-kcal").value = kcal ? Math.round(kcal) : "";
    $m("mp-p").value = nu.proteins_100g != null ? Math.round(nu.proteins_100g * 10) / 10 : "";
    $m("mp-c").value = nu.carbohydrates_100g != null ? Math.round(nu.carbohydrates_100g * 10) / 10 : "";
    $m("mp-g").value = nu.fat_100g != null ? Math.round(nu.fat_100g * 10) / 10 : "";
    $m("mp-msg").textContent = kcal ? "Lo encontré. Revisá que los datos sean iguales a la etiqueta y tocá Guardar." : "Encontré el nombre pero no las calorías. Ponelas de la etiqueta.";
  } catch (e) { $m("mp-msg").textContent = "No hay internet. Poné los datos de la etiqueta a mano."; }
}
let flujo = null, mirando = null;
async function abrirCamara() {
  if (!("BarcodeDetector" in window)) { $m("mp-msg").textContent = "Tu celular no lee códigos desde aquí. Escribí el número que está debajo de las barras."; $m("mp-codigo").focus(); return; }
  try {
    const det = new BarcodeDetector({formats: ["ean_13", "ean_8", "upc_a", "upc_e"]});
    flujo = await navigator.mediaDevices.getUserMedia({video: {facingMode: "environment"}});
    const v = $m("mp-video"); v.srcObject = flujo; await v.play(); $m("mp-camara").hidden = false;
    $m("mp-msg").textContent = "Poné el código de barras frente a la cámara.";
    mirando = setInterval(async () => {
      try { const c = await det.detect(v); if (c.length) { const cod = c[0].rawValue; cerrarCamara(); $m("mp-codigo").value = cod; buscarCodigo(cod); } } catch (e) {}
    }, 400);
  } catch (e) { $m("mp-msg").textContent = "No pude abrir la cámara. Escribí el número que está debajo de las barras."; }
}
function cerrarCamara() {
  clearInterval(mirando); mirando = null;
  if (flujo) flujo.getTracks().forEach(t => t.stop()); flujo = null;
  if ($m("mp-camara")) $m("mp-camara").hidden = true;
}

// ================= META QUE SE AJUSTA CADA SEMANA =================
// Usa el gasto real que calcula "Mi progreso" y el objetivo de la persona.
// Ritmos: bajar ~0,5 % del peso por semana; subir ~0,25 % por semana (Helms y col. 2014; Iraki y col. 2019).
function metaSemanal() {
  const caja = $m("ex-progreso") || (document.querySelector("#vista-comida h2") && [...document.querySelectorAll("#vista-comida h2")].find(h => /Mi progreso/.test(h.textContent))?.parentElement);
  if (!caja || caja.querySelector("#ms-caja")) return;
  const txt = caja.textContent.match(/gasto real estimado:\s*([\d .]+)\s*cal/);
  if (!txt) return;
  const gasto = +txt[1].replace(/\D/g, ""), datos = estado.datos || {}, peso = +datos.peso || 0, obj = +datos.meta;
  if (!gasto || !peso || isNaN(obj)) return;
  const ritmo = obj < 0 ? -0.005 : obj > 0 ? 0.0025 : 0;
  const minimo = datos.sexo === "m" ? 1200 : 1500;
  const sug = Math.max(minimo, Math.round((gasto + ritmo * peso * 7700 / 7) / 10) * 10);
  const tienePlan = !!localStorage.getItem("caloriasTicasPlan");
  const actual = (estado.metas && estado.metas.cal) || estado.metaCal || 0;
  const d = document.createElement("div"); d.id = "ms-caja"; d.style.marginTop = "8px";
  d.innerHTML = `<p style="margin:0">🎯 Meta sugerida para esta semana: <b>${sug.toLocaleString("es-CR")} cal</b> ${obj < 0 ? "(para bajar unos " + n1m(peso * 0.005) + " kg por semana)" : obj > 0 ? "(para subir unos " + n1m(peso * 0.0025) + " kg por semana)" : "(para mantenerte)"}.</p>` +
    (tienePlan ? `<p class="nota">Tenés un plan de Juan. Si esta meta es muy distinta, contale en tu próxima cita.</p>`
      : Math.abs(sug - actual) >= 50 ? `<button class="btn-oro" id="ms-usar" type="button">Usar esta meta</button>` : `<p class="nota">Tu meta actual ya está pareja con esto.</p>`);
  caja.appendChild(d);
  const b = $m("ms-usar");
  if (b) b.onclick = () => {
    const prot = (estado.metas && estado.metas.p) || Math.round(peso * (obj < 0 ? 2 : 1.6));
    estado.metaCal = sug; estado.metas = metasDelCalculo(sug, prot); estado.metasPropias = true;
    guardar(); pintarDia(); b.replaceWith(Object.assign(document.createElement("p"), {className: "nota", textContent: "✅ Listo, tu diario ya usa esta meta."}));
  };
}

// ================= PORCENTAJES Y CALENTAMIENTO =================
const NOMB = {sentadilla: "Sentadilla", banca: "Press de banca", muerto: "Peso muerto", sumo: "Peso muerto sumo", pushpress: "Push press", powerclean: "Power clean", cleanjerk: "Clean and jerk"};
function recordDe(e) {
  const fz = leerM("caloriasTicasFuerza", {}), oli = e === "powerclean" || e === "cleanjerk";
  let m = 0; (fz.series || []).filter(s => s.e === e && s.reps >= 1 && s.reps <= 10).forEach(s => { m = Math.max(m, oli || s.reps === 1 ? s.kg : s.kg * (1 + s.reps / 30)); });
  return m;
}
function cajaPorcentajes() {
  const vF = $m("vista-fuerza"); if (!vF || $m("pc-caja")) return;
  const ancla = $m("ex-graf-fz") || ($m("fz-records") && $m("fz-records").closest("section"));
  const s = document.createElement("section"); s.id = "pc-caja";
  s.innerHTML = `<h2>📐 Porcentajes y calentamiento</h2>
    <p class="nota" style="margin-top:0">Para cuando el WOD o la rutina diga "al 70 %". Sale de tu récord anotado.</p>
    <div class="fila"><div><label for="pc-ej">Ejercicio</label><select id="pc-ej">${Object.entries(NOMB).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></div>
      <div><label for="pc-max">Mi máximo (kg)</label><input id="pc-max" type="number" inputmode="decimal" min="1" max="500" step="0.5"></div></div>
    <div id="pc-tabla"></div>
    <details style="margin-top:10px"><summary class="fz-pr" style="cursor:pointer">🔥 ¿Cómo caliento?</summary>
      <label for="pc-trabajo">Peso con el que vas a trabajar (kg)</label><input id="pc-trabajo" type="number" inputmode="decimal" min="1" max="500" step="0.5" placeholder="80">
      <div id="pc-cal"></div></details>`;
  ancla ? ancla.after(s) : vF.appendChild(s);
  const poner = () => { const r = recordDe($m("pc-ej").value); $m("pc-max").value = r ? red25(r) : ""; tabla(); };
  $m("pc-ej").onchange = poner; $m("pc-max").oninput = tabla; $m("pc-trabajo").oninput = calentar; poner();
}
function tabla() {
  const m = +$m("pc-max").value;
  if (!m) { $m("pc-tabla").innerHTML = `<p class="nota">Anotá este ejercicio arriba o escribí tu máximo.</p>`; return; }
  $m("pc-tabla").innerHTML = `<div class="cifras" style="grid-template-columns:repeat(4,1fr);margin-top:8px">${[50, 60, 65, 70, 75, 80, 85, 90].map(p => `<div class="cifra"><b>${n1m(red25(m * p / 100))}</b>${p} %</div>`).join("")}</div>
    <p class="nota">Redondeado a 2,5 kg para que lo puedas armar con discos.</p>`;
}
function calentar() {
  const t = +$m("pc-trabajo").value;
  if (!(t > 20)) { $m("pc-cal").innerHTML = ""; return; }
  const pasos = [["Barra sola", 20, 10], ["40 %", red25(t * 0.4), 5], ["60 %", red25(t * 0.6), 3], ["80 %", red25(t * 0.8), 2], ["90 %", red25(t * 0.9), 1]]
    .filter((x, i, a) => i === 0 || (x[1] > 20 && x[1] > a[i - 1][1]));
  $m("pc-cal").innerHTML = `<ol style="margin:8px 0 0;padding-left:20px">${pasos.map(x => `<li>${x[0]}: <b>${n1m(x[1])} kg</b> × ${x[2]}</li>`).join("")}<li>Después: tus series de <b>${n1m(t)} kg</b>.</li></ol>
    <p class="nota">Descansá poco entre las de calentamiento (30 a 60 segundos) y más antes de tus series fuertes.</p>`;
}

// ================= WODS DE REFERENCIA =================
// Entrenamientos clásicos que se repiten para medir el progreso. Pesos estándar hombre / mujer.
const REFERENCIA = [
  ["Fran", "fortime", 10, "21-15-9 de thrusters (43/29 kg) y dominadas."],
  ["Grace", "fortime", 10, "30 clean and jerks por tiempo (61/43 kg)."],
  ["Isabel", "fortime", 10, "30 snatches por tiempo (61/43 kg)."],
  ["Diane", "fortime", 15, "21-15-9 de peso muerto (102/70 kg) y flexiones de pino contra la pared."],
  ["Helen", "fortime", 20, "3 rondas: correr 400 m, 21 swings de kettlebell (24/16 kg) y 12 dominadas."],
  ["Cindy", "amrap", 20, "AMRAP 20 min: 5 dominadas, 10 flexiones de pecho y 15 sentadillas."],
  ["Murph", "fortime", 60, "Correr 1,6 km, 100 dominadas, 200 flexiones, 300 sentadillas y correr 1,6 km (con chaleco de 9/6 kg si podés)."]
];
function cajaReferencia() {
  const nom = $m("wd-nombre"); if (!nom || $m("rf-caja")) return;
  const d = document.createElement("div"); d.id = "rf-caja"; d.style.margin = "6px 0";
  d.innerHTML = `<label for="rf-sel">O elegí un WOD de referencia</label><select id="rf-sel"><option value="">— Ninguno —</option>${REFERENCIA.map((r, i) => `<option value="${i}">${r[0]}</option>`).join("")}</select><p class="nota" id="rf-desc"></p>`;
  nom.after(d);
  $m("rf-sel").onchange = () => {
    const r = REFERENCIA[$m("rf-sel").value];
    if (!r) { $m("rf-desc").textContent = ""; return; }
    nom.value = r[0];
    const f = $m("wd-formato"); if (f) { f.value = r[1]; f.dispatchEvent(new Event("change")); }
    const mi = $m("wd-min-total"); if (mi) mi.value = r[2];
    $m("rf-desc").innerHTML = escM(r[3]) + " " + mejorTexto(r[0]);
  };
}
// Mejor marca y última vez de un WOD por su nombre
function valorWod(w) {
  if (w.formato === "fortime") return w.termino ? -(w.seg || 0) : -100000 + (w.reps || 0); // terminar siempre gana
  if (w.formato === "amrap" || w.formato === "circuito") return (w.rondas || 0) * 1000 + (w.reps || 0);
  if (w.formato === "emom") return w.minutos || 0;
  if (w.formato === "carga") return w.kg || 0;
  return w.reps || 0;
}
function textoMarca(w) {
  if (w.formato === "fortime") return w.termino ? `${Math.floor((w.seg || 0) / 60)}:${String((w.seg || 0) % 60).padStart(2, "0")}` : `${w.reps || 0} reps (sin terminar)`;
  if (w.formato === "amrap" || w.formato === "circuito") return `${w.rondas || 0} rondas${w.reps ? " + " + w.reps : ""}`;
  if (w.formato === "emom") return `${w.minutos || 0} minutos`;
  if (w.formato === "carga") return `${n1m(w.kg || 0)} kg`;
  return `${w.reps || 0} reps`;
}
function mejorTexto(nombre, sinUltimo) {
  const fz = leerM("caloriasTicasFuerza", {}), lista = (fz.wods || []).filter(w => (w.nombre || "").trim().toLowerCase() === nombre.trim().toLowerCase());
  if (!lista.length) return "Todavía no lo has hecho: este va a ser tu punto de partida.";
  const mejor = lista.slice().sort((a, b) => valorWod(b) - valorWod(a))[0], ult = lista.slice().sort((a, b) => b.id - a.id)[sinUltimo ? 1 : 0];
  return `Tu mejor marca: <b>${textoMarca(mejor)}</b>${mejor.rx ? " RX" : ""}${ult ? `. La última vez (${ult.f}): ${textoMarca(ult)}.` : "."}`;
}
// Al guardar un WOD, decir si mejoró
function vigilarGuardado() {
  const b = $m("wd-guardar"); if (!b || b.dataset.mv) return; b.dataset.mv = "1";
  b.addEventListener("click", () => setTimeout(() => {
    const fz = leerM("caloriasTicasFuerza", {}), w = (fz.wods || []).slice().sort((a, c) => c.id - a.id)[0];
    if (!w || Date.now() - w.id > 5000) return;
    const antes = (fz.wods || []).filter(x => x.id !== w.id && (x.nombre || "").trim().toLowerCase() === (w.nombre || "").trim().toLowerCase() && x.formato === w.formato);
    if (!antes.length) return;
    const mejorAntes = antes.slice().sort((a, c) => valorWod(c) - valorWod(a))[0];
    const msj = valorWod(w) > valorWod(mejorAntes) ? `🏆 ¡Marca nueva en ${escM(w.nombre)}! Antes: ${textoMarca(mejorAntes)}.` : `Tu mejor marca en ${escM(w.nombre)} sigue en ${textoMarca(mejorAntes)}. ¡A buscarla la próxima!`;
    const p = document.createElement("p"); p.className = "fz-pr"; p.innerHTML = msj; p.style.margin = "8px 0";
    const viejo = $m("rf-aviso"); if (viejo) viejo.remove(); p.id = "rf-aviso"; b.after(p);
  }, 300));
}

// ================= MEDALLAS =================
function medallas() {
  const fz = leerM("caloriasTicasFuerza", {}), mu = leerM("caloriasTicasMusc", {}), dias = diario.dias || {};
  const fechas = new Set([].concat((fz.series || []).map(s => s.f), (fz.wods || []).map(w => w.f), (mu.sesiones || []).map(s => s.f)).filter(Boolean));
  const peso = +(fz.perfil && fz.perfil.peso) || +(estado.datos && estado.datos.peso) || 0;
  const rec = e => recordDe(e);
  const diasComida = Object.keys(dias).filter(k => (dias[k] || []).length).length;
  const lista = [
    ["🥇", "Primer entreno anotado", fechas.size >= 1],
    ["🔟", "10 días entrenados", fechas.size >= 10],
    ["💯", "50 días entrenados", fechas.size >= 50],
    ["🏅", "100 días entrenados", fechas.size >= 100],
    ["📝", "7 días anotando comida", diasComida >= 7],
    ["📗", "30 días anotando comida", diasComida >= 30],
    ["🔥", "Primer WOD anotado", (fz.wods || []).length >= 1],
    ["⚡", "25 WODs", (fz.wods || []).length >= 25],
    ["🦵", "Sentadilla con tu peso", peso && rec("sentadilla") >= peso],
    ["🦵", "Sentadilla con 1,5 veces tu peso", peso && rec("sentadilla") >= peso * 1.5],
    ["💪", "Banca con tu peso", peso && rec("banca") >= peso],
    ["🏋️", "Peso muerto con 2 veces tu peso", peso && rec("muerto") >= peso * 2]
  ];
  return lista;
}
function cajaMedallas() {
  const vF = $m("vista-fuerza"); if (!vF) return;
  let s = $m("md-caja");
  if (!s) { s = document.createElement("section"); s.id = "md-caja"; const c = $m("ex-constancia"); c ? c.after(s) : vF.appendChild(s); }
  const l = medallas(), ganadas = l.filter(x => x[2]).length;
  s.innerHTML = `<h2>🎖️ Mis medallas (${ganadas} de ${l.length})</h2>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${l.map(x => `<div style="text-align:center;padding:8px 4px;border:1px solid ${x[2] ? "var(--oro)" : "#333"};border-radius:10px;opacity:${x[2] ? 1 : .4}"><div style="font-size:1.5rem">${x[0]}</div><small>${x[1]}</small></div>`).join("")}</div>
    <p class="nota">Las apagadas son las que te faltan. Se prenden solas cuando las lográs.</p>`;
}

// ================= ARRANQUE =================
function todo() {
  try { cajaPropia(); } catch (e) {}
  try { metaSemanal(); } catch (e) {}
  try { cajaPorcentajes(); } catch (e) {}
  try { cajaReferencia(); vigilarGuardado(); } catch (e) {}
  try { cajaMedallas(); } catch (e) {}
}
todo();
document.addEventListener("click", e => { if (e.target.closest("#vistas button, #fz-guardar, #wd-guardar, #ex-peso-ok")) setTimeout(() => { todo(); if ($m("md-caja")) cajaMedallas(); }, 400); });
})();
