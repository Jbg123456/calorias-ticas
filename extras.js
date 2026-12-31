// Mejoras tomadas de las mejores apps (ideas propias, diseño y código del Centro):
// Comida: peso y tendencia, gasto estimado que se ajusta solo, racha de días anotados, lo que más comés, vasos de agua.
// Fuerza/Músculo: reloj de descanso, calculadora de discos, gráfico de progreso, constancia del mes con meta.
(() => {
const $x = id => document.getElementById(id);
const escX = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fTxt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const hoyX = () => fTxt(new Date());
const masDias = (t, k) => { const [a,m,d] = t.split("-").map(Number); const x = new Date(a, m-1, d); x.setDate(x.getDate()+k); return fTxt(x); };
const entre = (a, b) => { const p = t => { const [y,m,d] = t.split("-").map(Number); return new Date(y, m-1, d); }; return Math.round((p(b) - p(a)) / 864e5); };
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || "null") || def; } catch (e) { return def; } };
const n0 = v => Math.round(v).toLocaleString("es-CR");
const n1 = v => (Math.round(v * 10) / 10).toLocaleString("es-CR");
let ex = leer("caloriasTicasExtras", {}); ex.pesos = ex.pesos || {}; ex.agua = ex.agua || {};
const guardarEx = () => localStorage.setItem("caloriasTicasExtras", JSON.stringify(ex));

function linea(puntos, alto, etiqueta) { // puntos: [{x:0..1, y:valor, dot:bool}]
  if (puntos.length < 2) return "";
  const ys = puntos.map(p => p.y), mn = Math.min(...ys), mx = Math.max(...ys), r = (mx - mn) || 1;
  const X = p => 8 + p.x * 284, Y = v => alto - 8 - (v - mn) / r * (alto - 24);
  const trazo = puntos.filter(p => !p.dot).map((p, i) => (i ? "L" : "M") + X(p).toFixed(1) + " " + Y(p.y).toFixed(1)).join(" ");
  const dots = puntos.filter(p => p.dot).map(p => `<circle cx="${X(p).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="2.5" fill="#a8a8a8"/>`).join("");
  return `<svg viewBox="0 0 300 ${alto}" width="100%" height="${alto}" role="img" aria-label="${escX(etiqueta)}">
    <text x="8" y="12" fill="#a8a8a8" font-size="10">${n1(mx)}</text><text x="8" y="${alto - 1}" fill="#a8a8a8" font-size="10">${n1(mn)}</text>
    ${dots}<path d="${trazo}" fill="none" stroke="#CAA356" stroke-width="2.5" stroke-linecap="round"/></svg>`;
}

// ================= COMIDA =================
const vComida = $x("vista-comida");
if (vComida) {
  const sec = document.createElement("section");
  sec.id = "ex-progreso";
  const ancla = $x("plan-caja");
  vComida.insertBefore(sec, ancla ? ancla.nextSibling : vComida.firstChild);
  const secR = document.createElement("div"); secR.id = "ex-recientes";
  const buscar = $x("buscar");
  if (buscar) buscar.parentNode.insertBefore(secR, buscar);

  function tendencia() { // promedio móvil exponencial de 10 % por día (como en "The Hacker's Diet")
    const dias = Object.keys(ex.pesos).sort();
    if (!dias.length) return [];
    const out = []; let t = ex.pesos[dias[0]], d = dias[0];
    const fin = hoyX();
    while (d <= fin) {
      if (ex.pesos[d]) t = t + 0.1 * (ex.pesos[d] - t);
      out.push({ d, t, real: ex.pesos[d] || null });
      d = masDias(d, 1);
    }
    return out;
  }
  function gastoEstimado(tr) { // necesita 14 días o más con peso y comida anotada
    if (tr.length < 15) return null;
    const ult = tr.slice(-28), ini = ult[0], fin = ult[ult.length - 1];
    const dias = entre(ini.d, fin.d); if (dias < 14) return null;
    const cal = ult.map(x => (diario.dias[x.d] || []).reduce((a, y) => a + y.k, 0)).filter(k => k > 0);
    if (cal.length < Math.max(10, dias * 0.6)) return null;
    const prom = cal.reduce((a, b) => a + b, 0) / cal.length;
    return { gasto: prom - (fin.t - ini.t) * 7700 / dias, prom, cambio: (fin.t - ini.t) / dias * 7, dias };
  }
  function racha() {
    let r = 0, d = hoyX();
    if (!(diario.dias[d] || []).length) d = masDias(d, -1);
    while ((diario.dias[d] || []).length) { r++; d = masDias(d, -1); }
    return r;
  }
  function pintarProgreso() {
    const h = hoyX(), tr = tendencia(), g = gastoEstimado(tr), r = racha();
    const pesoKg = (estado.datos && +estado.datos.peso) || 0;
    const metaVasos = pesoKg ? Math.round(pesoKg * 35 / 250) : 8;
    const vasos = ex.agua[h] || 0;
    const ult = tr.length ? tr[tr.length - 1] : null;
    const graf = tr.length >= 2 ? linea(tr.slice(-60).map((p, i, a) => ({ x: i / (a.length - 1), y: p.t })).concat(
      tr.slice(-60).map((p, i, a) => p.real ? { x: i / (a.length - 1), y: p.real, dot: true } : null).filter(Boolean)), 110, "Tendencia de tu peso") : "";
    const meta = (estado.metas && estado.metas.cal) || estado.metaCal;
    let txtGasto = `<p class="nota">Pesate varios días por semana, a la misma hora. Con 2 semanas de peso y comidas anotadas, la app calcula cuánto gastás de verdad.</p>`;
    if (g) {
      const dif = meta ? Math.round(g.gasto - meta) : null;
      txtGasto = `<p style="margin:8px 0 0">Tu gasto real estimado: <b>${n0(Math.round(g.gasto / 10) * 10)} cal al día</b>.</p>
        <p class="nota">Sale de lo que anotaste (${n0(g.prom)} cal en promedio) y de cómo se movió tu tendencia (${g.cambio >= 0 ? "+" : ""}${n1(g.cambio)} kg por semana) en ${g.dias} días. Es un cálculo aproximado (1 kg ≈ 7.700 cal) y se afina con más días.${dif !== null ? ` Tu meta de ${n0(meta)} cal está ${Math.abs(dif) < 50 ? "pareja con tu gasto" : dif > 0 ? n0(dif) + " cal por debajo de tu gasto" : n0(-dif) + " cal por encima de tu gasto"}.` : ""}</p>`;
    }
    sec.innerHTML = `<h2>📈 Mi progreso</h2>
      <div class="cifras">
        <div class="cifra"><b>${r}</b>${r === 1 ? "día seguido" : "días seguidos"} anotando</div>
        <div class="cifra"><b>${ult ? n1(ult.t) : "—"}</b>kg tendencia</div>
        <div class="cifra"><b>${vasos}/${metaVasos}</b>vasos de agua</div>
      </div>
      <div class="fila" style="margin-top:10px">
        <div><label for="ex-peso">Mi peso de hoy (kg)</label><input id="ex-peso" type="number" inputmode="decimal" min="25" max="300" step="0.1" value="${ex.pesos[h] || ""}"></div>
        <div style="display:flex;gap:6px;align-items:flex-end"><button class="btn-oro" id="ex-peso-ok" style="margin:0">Guardar</button></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="btn-oro" id="ex-agua-mas" style="margin:0;background:var(--gris2);color:var(--oro)">+1 vaso de agua</button><button class="btn-oro" id="ex-agua-menos" style="margin:0;width:auto;background:transparent;color:var(--suave);border:1px solid var(--gris2)">−1</button></div>
      ${graf ? `<div style="margin-top:10px">${graf}</div><p class="nota" style="margin-top:2px">La línea dorada es tu tendencia: no le hagás caso a un día, mirá hacia dónde va la línea.</p>` : ""}
      ${txtGasto}`;
    $x("ex-peso-ok").onclick = () => { const v = +$x("ex-peso").value; if (!(v >= 25 && v <= 300)) return; ex.pesos[h] = Math.round(v * 10) / 10; guardarEx(); pintarProgreso(); };
    $x("ex-agua-mas").onclick = () => { ex.agua[h] = (ex.agua[h] || 0) + 1; guardarEx(); pintarProgreso(); };
    $x("ex-agua-menos").onclick = () => { ex.agua[h] = Math.max(0, (ex.agua[h] || 0) - 1); guardarEx(); pintarProgreso(); };
  }
  function pintarRecientes() {
    const desde = masDias(hoyX(), -30), cuenta = {};
    Object.keys(diario.dias).filter(d => d >= desde).forEach(d => diario.dias[d].forEach(x => { cuenta[x.n] = (cuenta[x.n] || 0) + 1; }));
    const top = Object.entries(cuenta).filter(([nm]) => POR_NOMBRE[nm]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (!top.length) { secR.innerHTML = ""; return; }
    secR.innerHTML = `<div class="categoria">⚡ Lo que más comés</div>`;
    top.forEach(([nm]) => {
      const c = POR_NOMBRE[nm], d = document.createElement("div"); d.className = "comida";
      d.innerHTML = `<div>${escX(c[0])}<small>${escX(c[1])} · ${c[2]} cal</small></div>`;
      const b = document.createElement("button"); b.textContent = "+ Agregar"; b.onclick = () => panelCantidad(c, d);
      d.appendChild(b); secR.appendChild(d);
    });
  }
  pintarProgreso(); pintarRecientes();
  // Se repinta cuando cambia el diario
  if (typeof pintarDia === "function") document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#lista-dia, .panel-cant, #copiar-ayer, .btn-listo")) setTimeout(() => { pintarProgreso(); pintarRecientes(); }, 60); });
}

// ================= RELOJ DE DESCANSO =================
let finDescanso = 0, tic = null, durDescanso = +(localStorage.getItem("ticasDescanso") || 120);
const reloj = document.createElement("div");
reloj.id = "ex-reloj";
reloj.style.cssText = "position:fixed;right:12px;bottom:14px;z-index:20;display:none;background:#1a1a1a;border:1px solid #CAA356;border-radius:14px;padding:10px 12px;box-shadow:0 4px 18px #000;text-align:center;min-width:150px";
document.body.appendChild(reloj);
const botonReloj = document.createElement("button");
botonReloj.textContent = "⏱"; botonReloj.setAttribute("aria-label", "Reloj de descanso");
botonReloj.style.cssText = "position:fixed;right:12px;bottom:14px;z-index:19;display:none;background:#CAA356;color:#0d0d0d;border-radius:50%;width:52px;height:52px;font-size:1.4rem;padding:0;box-shadow:0 4px 14px #000";
document.body.appendChild(botonReloj);
function pintarReloj() {
  const falta = Math.max(0, Math.round((finDescanso - Date.now()) / 1000));
  const mm = Math.floor(falta / 60), ss = String(falta % 60).padStart(2, "0");
  reloj.innerHTML = `<div style="font-size:.8rem;color:#a8a8a8">Descanso</div><div style="font-size:2rem;font-weight:800;color:#CAA356">${mm}:${ss}</div>
    <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin-top:4px">${[60, 90, 120, 180].map(s => `<button data-s="${s}" style="padding:5px 7px;font-size:.75rem;background:${s === durDescanso ? "#CAA356" : "#2a2a2a"};color:${s === durDescanso ? "#0d0d0d" : "#CAA356"}">${s / 60 >= 1 && s % 60 === 0 ? s / 60 + " min" : "1:30"}</button>`).join("")}
    <button data-x="1" style="padding:5px 7px;font-size:.75rem;background:transparent;color:#a8a8a8;border:1px solid #2a2a2a">✕</button></div>`;
  reloj.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { durDescanso = +b.dataset.s; localStorage.setItem("ticasDescanso", durDescanso); empezar(); });
  reloj.querySelector("[data-x]").onclick = parar;
}
function aviso() {
  try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
  try { const ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination); g.gain.value = 0.15; o.start(); o.stop(ac.currentTime + 0.4); } catch (e) {}
}
function empezar() {
  finDescanso = Date.now() + durDescanso * 1000; reloj.style.display = "block"; botonReloj.style.display = "none"; pintarReloj();
  clearInterval(tic); tic = setInterval(() => { if (Date.now() >= finDescanso) { clearInterval(tic); aviso(); reloj.firstElementChild.textContent = "¡A la siguiente serie!"; } else pintarReloj(); }, 500);
}
function parar() { clearInterval(tic); reloj.style.display = "none"; mostrarBoton(); }
function mostrarBoton() {
  const v = localStorage.getItem("caloriasTicasVista");
  const enEntreno = ["fuerza", "musculacion"].some(k => { const d = $x("vista-" + k); return d && !d.hidden; });
  botonReloj.style.display = enEntreno && reloj.style.display === "none" ? "block" : "none";
}
botonReloj.onclick = empezar;
document.addEventListener("click", e => {
  const id = e.target && e.target.id;
  if (id === "fz-guardar") setTimeout(empezar, 50);
  if (e.target.closest && e.target.closest("#vistas")) setTimeout(() => { mostrarBoton(); pintarConstancia(); }, 60);
  if (["fz-guardar", "wd-guardar", "mu-guardar-hoy"].includes(id)) setTimeout(() => { pintarConstancia(); pintarGrafFuerza(); pintarGrafMusc(); }, 80);
});
document.addEventListener("change", e => { // en Músculo: al poner las repeticiones de una serie arranca el descanso
  const t = e.target; if (t && t.dataset && t.dataset.k === "r" && +t.value > 0 && $x("mu-hoy") && $x("mu-hoy").contains(t)) empezar();
});

// ================= CALCULADORA DE DISCOS =================
const DISCOS = [25, 20, 15, 10, 5, 2.5, 1.25];
function discos(total, barra) {
  let lado = (total - barra) / 2; if (lado < 0) return null;
  const out = []; DISCOS.forEach(d => { while (lado >= d - 1e-9) { out.push(d); lado -= d; } });
  return { out, sobra: Math.round(lado * 2 * 100) / 100 };
}
function cajaDiscos(id) {
  return `<details style="margin-top:12px"><summary class="fz-pr" style="cursor:pointer">🏋️ ¿Qué discos pongo?</summary>
    <div class="fila"><div><label for="${id}-kg">Peso total (kg)</label><input id="${id}-kg" type="number" inputmode="decimal" min="0" max="500" step="0.5" placeholder="80"></div>
    <div><label for="${id}-barra">Barra</label><select id="${id}-barra"><option value="20">20 kg (hombre)</option><option value="15">15 kg (mujer)</option><option value="10">10 kg (técnica)</option></select></div></div>
    <p id="${id}-res" style="margin:8px 0 0"></p></details>`;
}
function ligarDiscos(id) {
  const calc = () => {
    const t = +$x(id + "-kg").value, b = +$x(id + "-barra").value, r = discos(t, b);
    $x(id + "-res").innerHTML = !t ? "" : !r ? "Ese peso es menos que la barra." :
      `De cada lado: <b>${r.out.length ? r.out.map(d => n1(d)).join(" + ") : "nada, solo la barra"}</b>${r.sobra ? `<br><span class="nota">Sobran ${n1(r.sobra)} kg que no se pueden poner con estos discos.</span>` : ""}`;
  };
  $x(id + "-kg").oninput = calc; $x(id + "-barra").onchange = calc;
}

// ================= CONSTANCIA DEL MES (meta de días) =================
const META_MES = () => +(localStorage.getItem("ticasMetaMes") || 12);
function diasEntrenoPorMes() {
  const fz = leer("caloriasTicasFuerza", {}), mu = leer("caloriasTicasMusc", {});
  const fechas = new Set([].concat((fz.series || []).map(s => s.f), (fz.wods || []).map(w => w.f), (mu.sesiones || []).map(s => s.f)).filter(Boolean));
  const meses = {}; fechas.forEach(f => { const m = f.slice(0, 7); meses[m] = (meses[m] || 0) + 1; });
  return meses;
}
let cajaCons = null;
function pintarConstancia() {
  const vF = $x("vista-fuerza"); if (!vF) return;
  if (!cajaCons) { cajaCons = document.createElement("section"); cajaCons.id = "ex-constancia"; vF.insertBefore(cajaCons, vF.children[1] || null); }
  const meses = diasEntrenoPorMes(), m = hoyX().slice(0, 7), hechos = meses[m] || 0, meta = META_MES();
  let seguidos = 0, d = new Date(); d.setDate(1);
  if (hechos < meta) d.setMonth(d.getMonth() - 1);
  while ((meses[fTxt(d).slice(0, 7)] || 0) >= meta) { seguidos++; d.setMonth(d.getMonth() - 1); }
  const pct = Math.min(100, hechos / meta * 100);
  cajaCons.innerHTML = `<h2>🔥 Mi constancia de este mes</h2>
    <p style="margin:0">${hechos >= meta ? `<b class="fz-pr">🎉 ¡Cumpliste tu meta del mes!</b> ` : ""}Entrenaste <b>${hechos} de ${meta}</b> días este mes.</p>
    <div class="barra" style="margin-top:8px"><div style="width:${pct}%"></div></div>
    <p class="nota">${seguidos ? `Llevás <b>${seguidos} ${seguidos === 1 ? "mes" : "meses"} seguidos</b> cumpliendo la meta. ` : ""}Cuenta los días que anotaste levantamientos, WODs o rutinas de músculo.</p>
    <label for="ex-meta-mes" class="nota" style="display:block">Mi meta de días por mes</label>
    <select id="ex-meta-mes">${[8, 10, 12, 16, 20].map(v => `<option${v === meta ? " selected" : ""}>${v}</option>`).join("")}</select>`;
  $x("ex-meta-mes").onchange = () => { localStorage.setItem("ticasMetaMes", $x("ex-meta-mes").value); pintarConstancia(); };
}

// ================= GRÁFICOS DE PROGRESO =================
const epley = (kg, r) => r === 1 ? kg : kg * (1 + r / 30);
const NOMBRES_FZ = { sentadilla: "Sentadilla (back squat)", banca: "Press de banca", muerto: "Peso muerto", sumo: "Peso muerto sumo", pushpress: "Push press", powerclean: "Power clean", cleanjerk: "Clean and jerk" };
let cajaGF = null, cajaGM = null;
function serieGrafico(pares, titulo) { // pares: [[fecha, valor]] ordenados
  if (pares.length < 2) return `<p class="nota">Cuando anotés este ejercicio en 2 días distintos, aquí vas a ver tu línea de progreso.</p>`;
  const f0 = pares[0][0], fN = pares[pares.length - 1][0], total = Math.max(1, entre(f0, fN));
  const primero = pares[0][1], ultimo = pares[pares.length - 1][1], cambio = (ultimo - primero) / primero * 100;
  return linea(pares.map(([f, v]) => ({ x: entre(f0, f) / total, y: v })), 120, titulo) +
    `<p class="nota" style="margin-top:2px">De ${n1(primero)} a ${n1(ultimo)} kg (${cambio >= 0 ? "+" : ""}${n1(cambio)} %) entre ${f0} y ${fN}.</p>`;
}
function pintarGrafFuerza() {
  const vF = $x("vista-fuerza"); if (!vF) return;
  if (!cajaGF) {
    cajaGF = document.createElement("section"); cajaGF.id = "ex-graf-fz";
    const rec = $x("fz-records"); const secRec = rec ? rec.closest("section") : null;
    vF.insertBefore(cajaGF, secRec ? secRec.nextSibling : null);
    cajaGF.innerHTML = `<h2>📊 Mi progreso en fuerza</h2><select id="ex-gf-ej">${Object.entries(NOMBRES_FZ).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select><div id="ex-gf"></div>${cajaDiscos("ex-dfz")}`;
    $x("ex-gf-ej").onchange = pintarGrafFuerza; ligarDiscos("ex-dfz");
  }
  const fz = leer("caloriasTicasFuerza", {}), e = $x("ex-gf-ej").value, olimpico = e === "powerclean" || e === "cleanjerk", mejor = {};
  (fz.series || []).filter(s => s.e === e && s.reps >= 1 && s.reps <= 10).forEach(s => { const v = olimpico ? s.kg : epley(s.kg, s.reps); mejor[s.f] = Math.max(mejor[s.f] || 0, v); });
  $x("ex-gf").innerHTML = serieGrafico(Object.entries(mejor).sort((a, b) => a[0] < b[0] ? -1 : 1), "Progreso de " + NOMBRES_FZ[e]);
}
function pintarGrafMusc() {
  const vM = $x("vista-musculacion"); if (!vM) return;
  const mu = leer("caloriasTicasMusc", {}), ses = mu.sesiones || [];
  const nombres = [...new Set(ses.flatMap(s => s.ej.map(e => e.n)))];
  if (!cajaGM) {
    cajaGM = document.createElement("section"); cajaGM.id = "ex-graf-mu";
    const hist = $x("mu-hist"); const secH = hist ? hist.closest("section") : null;
    vM.insertBefore(cajaGM, secH);
  }
  const sel = $x("ex-gm-ej") ? $x("ex-gm-ej").value : nombres[0];
  cajaGM.innerHTML = `<h2>📊 Mi progreso por ejercicio</h2>${nombres.length ? `<select id="ex-gm-ej">${nombres.map(nm => `<option${nm === sel ? " selected" : ""}>${escX(nm)}</option>`).join("")}</select><div id="ex-gm"></div>` : `<p class="nota">Cuando guardés entrenamientos, aquí vas a ver cómo sube cada ejercicio.</p>`}${cajaDiscos("ex-dmu")}`;
  ligarDiscos("ex-dmu");
  if (!nombres.length) return;
  $x("ex-gm-ej").onchange = pintarGrafMusc;
  const nm = $x("ex-gm-ej").value, mejor = {};
  ses.forEach(s => s.ej.filter(e => e.n === nm).forEach(e => e.sets.forEach(x => { if (x.kg > 0 && x.r >= 1 && x.r <= 15) mejor[s.f] = Math.max(mejor[s.f] || 0, epley(x.kg, x.r)); })));
  $x("ex-gm").innerHTML = serieGrafico(Object.entries(mejor).sort((a, b) => a[0] < b[0] ? -1 : 1), "Progreso de " + nm) + `<p class="nota">Es tu máximo estimado de cada día (fórmula de Epley), para que veás si vas subiendo.</p>`;
}

pintarConstancia(); pintarGrafFuerza(); pintarGrafMusc(); mostrarBoton();
})();
