// Musculación del Centro: rutinas, anotar series (kg, reps, RIR), doble progresión y series por músculo en la semana.
// Todo se guarda en el celular. Juan puede compartir una rutina por link (#rutina=...); el link lleva la rutina adentro y no pasa por ningún servidor.
(() => {
const MUSCULOS = ["Pecho","Espalda","Hombros","Bíceps","Tríceps","Cuádriceps","Femorales","Glúteos","Pantorrillas","Abdomen"];
const PIERNA = new Set(["Cuádriceps","Femorales","Glúteos"]);
const $m = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const n1 = x => (Math.round(x * 10) / 10).toLocaleString("es-CR");
const dia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
let mu = {};
try { mu = JSON.parse(localStorage.getItem("caloriasTicasMusc") || "{}"); } catch (e) { mu = {}; }
mu.rutinas = mu.rutinas || [];
mu.sesiones = mu.sesiones || [];
const guardar = () => localStorage.setItem("caloriasTicasMusc", JSON.stringify(mu));
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- Pantalla ----------
const nav = $m("vistas");
if (nav && !nav.querySelector('[data-v="musculacion"]')) {
  const b = document.createElement("button"); b.dataset.v = "musculacion"; b.textContent = "💪 Músculo";
  nav.appendChild(b); nav.style.gridTemplateColumns = "1fr 1fr 1fr";
}
const opcM = MUSCULOS.map(m => `<option>${m}</option>`).join("");
const vista = document.createElement("div");
vista.id = "vista-musculacion"; vista.hidden = true;
vista.innerHTML = `
  <section class="fz-recon">
    <h2>💪 Musculación</h2>
    <p style="margin:0">Tu rutina, tus series y cuándo subir el peso. Así cada semana vas un poquito más arriba, sin adivinar.</p>
  </section>
  <div id="mu-llego"></div>
  <section>
    <h2>1. Entrená hoy</h2>
    <label for="mu-rut-hoy">¿Qué rutina toca?</label>
    <select id="mu-rut-hoy"></select>
    <div id="mu-hoy"></div>
    <button class="btn-oro" id="mu-guardar-hoy">Guardar entrenamiento</button>
    <p class="nota" id="mu-ok-hoy"></p>
  </section>
  <section>
    <h2>2. Series por músculo (últimos 7 días)</h2>
    <div id="mu-semana"></div>
    <details style="margin-top:10px"><summary class="fz-pr" style="cursor:pointer">¿Por qué importa?</summary>
      <p class="nota">Cuenta las series de los últimos 7 días que hiciste cerca del fallo (te quedaban 4 repeticiones o menos, o no lo anotaste). Los estudios juntados muestran que hacer 10 series o más por semana para un músculo da más crecimiento que hacer menos (Schoenfeld, Ogborn y Krieger, 2017, Journal of Sports Sciences). Entrenar cerca del fallo ayuda a crecer, y llegar siempre al fallo total no hace falta (Refalo y colegas, 2023, Sports Medicine).</p>
      <p class="nota"><b>Cuándo subir el peso (doble progresión):</b> primero subís repeticiones con el mismo peso. Cuando llegás al máximo del rango en todas las series, subís un poco el peso y volvés a empezar desde abajo.</p>
    </details>
  </section>
  <section>
    <h2>3. Mi rutina</h2>
    <label for="mu-rut-edit">Rutina</label>
    <select id="mu-rut-edit"></select>
    <label for="mu-rut-nombre">Nombre de la rutina</label>
    <input id="mu-rut-nombre" maxlength="30" placeholder="Ej: Día A · Pierna">
    <div id="mu-lista"></div>
    <h2 style="margin-top:14px;font-size:1rem">Agregar ejercicio</h2>
    <label for="mu-ej-n">Ejercicio</label><input id="mu-ej-n" maxlength="40" placeholder="Ej: Sentadilla búlgara con mancuernas">
    <div class="fila">
      <div><label for="mu-ej-m">Músculo principal</label><select id="mu-ej-m">${opcM}</select></div>
      <div><label for="mu-ej-s">Series</label><input id="mu-ej-s" type="number" min="1" max="10" value="3"></div>
    </div>
    <div class="fila">
      <div><label for="mu-ej-rmin">Reps mínimo</label><input id="mu-ej-rmin" type="number" min="1" max="50" value="8"></div>
      <div><label for="mu-ej-rmax">Reps máximo</label><input id="mu-ej-rmax" type="number" min="1" max="50" value="12"></div>
    </div>
    <label for="mu-ej-rir">Repeticiones en reserva (RIR) que buscamos</label>
    <select id="mu-ej-rir"><option value="0">0 · Al fallo</option><option value="1">1 · Me queda 1</option><option value="2" selected>2 · Me quedan 2</option><option value="3">3 · Me quedan 3</option></select>
    <button class="btn-oro" id="mu-agregar" style="background:var(--gris2);color:var(--oro)">+ Agregar a la rutina</button>
    <button class="btn-oro" id="mu-guardar-rut">Guardar rutina</button>
    <button class="btn-oro" id="mu-compartir" style="background:var(--gris2);color:var(--oro)">📤 Compartir esta rutina con un cliente</button>
    <button class="btn-oro" id="mu-borrar-rut" style="background:transparent;color:var(--suave);border:1px solid var(--gris2)">Borrar esta rutina</button>
    <p class="nota" id="mu-ok-rut"></p>
  </section>
  <section>
    <h2>4. Mis últimos entrenamientos</h2>
    <div id="mu-hist"></div>
  </section>`;
const fuerzaDiv = $m("vista-fuerza");
(fuerzaDiv ? fuerzaDiv.parentNode : document.querySelector("main")).insertBefore(vista, fuerzaDiv ? fuerzaDiv.nextSibling : null);

// ---------- Rutina en edición ----------
let editId = mu.rutinas[0] ? mu.rutinas[0].id : "";
let borrador = { nombre: "", ej: [] };
function cargarBorrador() {
  const r = mu.rutinas.find(x => x.id === editId);
  borrador = r ? JSON.parse(JSON.stringify(r)) : { nombre: "", ej: [] };
  $m("mu-rut-nombre").value = borrador.nombre || "";
  pintarLista();
}
function pintarSelects() {
  const ops = mu.rutinas.map(r => `<option value="${r.id}">${esc(r.nombre)}</option>`).join("");
  $m("mu-rut-edit").innerHTML = ops + `<option value="">+ Rutina nueva</option>`;
  $m("mu-rut-edit").value = editId;
  const hoySel = $m("mu-rut-hoy").value;
  $m("mu-rut-hoy").innerHTML = ops || `<option value="">Primero armá una rutina abajo</option>`;
  if (mu.rutinas.some(r => r.id === hoySel)) $m("mu-rut-hoy").value = hoySel;
}
function pintarLista() {
  $m("mu-lista").innerHTML = borrador.ej.length ? borrador.ej.map((e, i) => `
    <div class="fz-fila"><span class="pos">${i + 1}.</span><span>${esc(e.n)}<small>${esc(e.m)} · ${e.s} series de ${e.rmin} a ${e.rmax} · RIR ${e.rir}</small></span>
    <button data-q="${i}" style="background:var(--gris2);color:var(--suave);padding:6px 10px">Quitar</button></div>`).join("")
    : `<p class="nota">Todavía no tiene ejercicios.</p>`;
  $m("mu-lista").querySelectorAll("[data-q]").forEach(b => b.onclick = () => { borrador.ej.splice(+b.dataset.q, 1); pintarLista(); });
}
$m("mu-rut-edit").onchange = () => { editId = $m("mu-rut-edit").value; cargarBorrador(); $m("mu-ok-rut").textContent = ""; };
$m("mu-agregar").onclick = () => {
  const n = $m("mu-ej-n").value.trim(), s = +$m("mu-ej-s").value, rmin = +$m("mu-ej-rmin").value, rmax = +$m("mu-ej-rmax").value;
  if (!n) { $m("mu-ok-rut").textContent = "Poné el nombre del ejercicio."; return; }
  if (!(s >= 1 && rmin >= 1 && rmax >= rmin)) { $m("mu-ok-rut").textContent = "Revisá las series y que el máximo de reps no sea menor que el mínimo."; return; }
  borrador.ej.push({ n, m: $m("mu-ej-m").value, s, rmin, rmax, rir: +$m("mu-ej-rir").value });
  $m("mu-ej-n").value = ""; $m("mu-ok-rut").textContent = `Agregado. Acordate de tocar "Guardar rutina".`; pintarLista();
};
$m("mu-guardar-rut").onclick = () => {
  borrador.nombre = $m("mu-rut-nombre").value.trim() || "Mi rutina";
  if (!borrador.ej.length) { $m("mu-ok-rut").textContent = "Agregale al menos un ejercicio."; return; }
  if (!borrador.id) { borrador.id = nuevoId(); mu.rutinas.push(borrador); }
  else mu.rutinas[mu.rutinas.findIndex(r => r.id === borrador.id)] = borrador;
  editId = borrador.id; guardar(); pintarSelects(); cargarBorrador(); $m("mu-rut-hoy").value = editId; pintarHoy();
  $m("mu-ok-rut").textContent = "✅ Rutina guardada.";
};
$m("mu-borrar-rut").onclick = () => {
  if (!borrador.id) { cargarBorrador(); return; }
  if ($m("mu-borrar-rut").dataset.seguro !== "1") { $m("mu-borrar-rut").dataset.seguro = "1"; $m("mu-borrar-rut").textContent = "Tocá otra vez para borrarla"; return; }
  mu.rutinas = mu.rutinas.filter(r => r.id !== borrador.id); guardar();
  $m("mu-borrar-rut").dataset.seguro = ""; $m("mu-borrar-rut").textContent = "Borrar esta rutina";
  editId = mu.rutinas[0] ? mu.rutinas[0].id : ""; pintarSelects(); cargarBorrador(); pintarHoy(); $m("mu-ok-rut").textContent = "Rutina borrada.";
};
const aTexto = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deTexto = t => JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, "+").replace(/_/g, "/")))));
$m("mu-compartir").onclick = async () => {
  const r = mu.rutinas.find(x => x.id === editId);
  if (!r) { $m("mu-ok-rut").textContent = "Primero guardá la rutina."; return; }
  const link = location.origin + location.pathname + "#rutina=" + aTexto({ nombre: r.nombre, ej: r.ej });
  const texto = `Tu rutina "${r.nombre}" del Centro Integral. Abrila aquí y queda guardada en tu app:`;
  try {
    if (navigator.share) { await navigator.share({ title: r.nombre, text: texto, url: link }); $m("mu-ok-rut").textContent = "Listo, elegí a quién mandársela."; return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(texto + " " + link); $m("mu-ok-rut").textContent = "Link copiado. Pegalo en el WhatsApp del cliente."; }
  catch (e) { $m("mu-ok-rut").textContent = link; }
};

// ---------- Rutina que llega por link ----------
function revisarLink() {
  const m = location.hash.match(/rutina=([A-Za-z0-9_-]+)/);
  if (!m) return;
  let r; try { r = deTexto(m[1]); } catch (e) { return; }
  if (!r || !Array.isArray(r.ej) || !r.ej.length) return;
  r.ej = r.ej.slice(0, 30).map(e => ({ n: String(e.n || "").slice(0, 40), m: MUSCULOS.includes(e.m) ? e.m : "Pecho", s: Math.min(10, Math.max(1, +e.s || 3)), rmin: Math.max(1, +e.rmin || 8), rmax: Math.max(+e.rmin || 8, +e.rmax || 12), rir: Math.min(4, Math.max(0, +e.rir || 0)) }));
  r.nombre = String(r.nombre || "Rutina del Centro").slice(0, 30);
  $m("mu-llego").innerHTML = `<section style="border-color:var(--oro)"><h2>📥 Te llegó una rutina: ${esc(r.nombre)}</h2>
    <p style="margin:0">${r.ej.map(e => esc(e.n)).join(", ")}</p>
    <button class="btn-oro" id="mu-aceptar">Guardar esta rutina</button></section>`;
  $m("mu-aceptar").onclick = () => {
    const ya = mu.rutinas.find(x => x.nombre === r.nombre);
    if (ya) { ya.ej = r.ej; editId = ya.id; } else { r.id = nuevoId(); mu.rutinas.push(r); editId = r.id; }
    guardar(); $m("mu-llego").innerHTML = ""; history.replaceState(null, "", location.pathname + "#musculacion");
    pintarSelects(); cargarBorrador(); $m("mu-rut-hoy").value = editId; pintarHoy();
  };
}

// ---------- Doble progresión ----------
function ultimaVez(nombre) {
  for (let i = mu.sesiones.length - 1; i >= 0; i--) {
    const e = mu.sesiones[i].ej.find(x => x.n.toLowerCase() === nombre.toLowerCase());
    if (e && e.sets.length) return { f: mu.sesiones[i].f, sets: e.sets };
  }
  return null;
}
function consejo(e) {
  const u = ultimaVez(e.n);
  if (!u) return { kg: "", txt: `Primera vez: elegí un peso con el que llegués a ${e.rmin}-${e.rmax} repeticiones dejando ${e.rir} en reserva.` };
  const kg = Math.max(...u.sets.map(s => +s.kg || 0));
  const antes = `Última vez: ${u.sets.map(s => `${n1(+s.kg || 0)}×${s.r}`).join(", ")}.`;
  if (u.sets.length >= e.s && u.sets.every(s => +s.r >= e.rmax)) {
    const sube = PIERNA.has(e.m) ? 5 : 2.5;
    return { kg: kg + sube, txt: `${antes} ⬆️ Llegaste al máximo en todas: hoy subí a ${n1(kg + sube)} kg (o el salto más chico que tengás) y empezá desde ${e.rmin} reps.` };
  }
  if (u.sets.some(s => +s.r < e.rmin)) return { kg, txt: `${antes} Quedate en ${n1(kg)} kg (o bajá un poquito) hasta llegar a ${e.rmin} reps en todas las series.` };
  return { kg, txt: `${antes} Mismo peso (${n1(kg)} kg) y buscá 1 repetición más en cada serie.` };
}

// ---------- Entrenar hoy ----------
const opcRir = `<option value="">RIR</option>` + [0,1,2,3,4].map(v => `<option value="${v}">${v === 4 ? "4+" : v}</option>`).join("");
function pintarHoy() {
  const r = mu.rutinas.find(x => x.id === $m("mu-rut-hoy").value);
  if (!r) { $m("mu-hoy").innerHTML = `<p class="nota">Armá tu rutina en la parte 3 (o abrí el link que te mandó Juan).</p>`; return; }
  $m("mu-hoy").innerHTML = r.ej.map((e, i) => {
    const c = consejo(e);
    const filas = Array.from({ length: e.s }, (_, k) => `
      <div style="display:grid;grid-template-columns:2.2em 1fr 1fr 1fr;gap:6px;align-items:center;margin-top:6px">
        <span class="nota" style="margin:0">S${k + 1}</span>
        <input type="number" min="0" max="500" step="0.5" placeholder="kg" value="${c.kg}" data-e="${i}" data-s="${k}" data-k="kg" aria-label="Kilos serie ${k + 1} de ${esc(e.n)}">
        <input type="number" min="0" max="100" placeholder="reps" data-e="${i}" data-s="${k}" data-k="r" aria-label="Repeticiones serie ${k + 1} de ${esc(e.n)}">
        <select data-e="${i}" data-s="${k}" data-k="rir" aria-label="RIR serie ${k + 1} de ${esc(e.n)}">${opcRir}</select>
      </div>`).join("");
    return `<div style="border-top:1px solid var(--gris2);margin-top:12px;padding-top:10px">
      <b style="color:var(--oro)">${i + 1}. ${esc(e.n)}</b> <span class="nota">${esc(e.m)} · ${e.s}×${e.rmin}-${e.rmax} · RIR ${e.rir}</span>
      <p class="nota" style="margin:4px 0 0">${esc(c.txt)}</p>${filas}</div>`;
  }).join("");
}
$m("mu-rut-hoy").onchange = () => { pintarHoy(); $m("mu-ok-hoy").textContent = ""; };
$m("mu-guardar-hoy").onclick = () => {
  const r = mu.rutinas.find(x => x.id === $m("mu-rut-hoy").value);
  if (!r) return;
  const ses = { f: dia(new Date()), rid: r.id, rutina: r.nombre, ej: r.ej.map(e => ({ n: e.n, m: e.m, sets: [] })) };
  const campos = $m("mu-hoy").querySelectorAll("[data-e]");
  const tmp = {};
  campos.forEach(c => { const key = c.dataset.e + "|" + c.dataset.s; (tmp[key] = tmp[key] || {})[c.dataset.k] = c.value; });
  Object.entries(tmp).forEach(([key, v]) => {
    const i = +key.split("|")[0];
    if (+v.r > 0) ses.ej[i].sets.push({ kg: +v.kg || 0, r: +v.r, rir: v.rir === "" || v.rir === undefined ? null : +v.rir });
  });
  ses.ej = ses.ej.filter(e => e.sets.length);
  if (!ses.ej.length) { $m("mu-ok-hoy").textContent = "Poné al menos las repeticiones de una serie."; return; }
  mu.sesiones.push(ses); if (mu.sesiones.length > 400) mu.sesiones = mu.sesiones.slice(-400);
  guardar(); pintarHoy(); pintarSemana(); pintarHist();
  const total = ses.ej.reduce((a, e) => a + e.sets.length, 0);
  $m("mu-ok-hoy").textContent = `✅ Guardado: ${total} series. ¡Buen trabajo! La próxima vez la app te dice si subís el peso.`;
};

// ---------- Semana ----------
function pintarSemana() {
  const desde = new Date(); desde.setDate(desde.getDate() - 6); const d0 = dia(desde);
  const cuenta = Object.fromEntries(MUSCULOS.map(m => [m, 0]));
  mu.sesiones.filter(s => s.f >= d0).forEach(s => s.ej.forEach(e => e.sets.forEach(x => { if (x.rir === null || x.rir <= 4) cuenta[e.m] = (cuenta[e.m] || 0) + 1; })));
  const usados = MUSCULOS.filter(m => cuenta[m] > 0);
  if (!usados.length) { $m("mu-semana").innerHTML = `<p class="nota">Cuando guardés tus entrenamientos, aquí vas a ver cuántas series le diste a cada músculo.</p>`; return; }
  $m("mu-semana").innerHTML = usados.map(m => {
    const v = cuenta[m], pct = Math.min(100, v / 20 * 100);
    return `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><span>${m}</span><b style="color:var(--oro)">${v} series${v >= 10 ? " ✅" : ""}</b></div>
      <div class="barra"><div style="width:${pct}%"></div></div></div>`;
  }).join("") + `<p class="nota">✅ = 10 series o más esta semana.</p>`;
}
function pintarHist() {
  const ult = mu.sesiones.slice(-8).reverse();
  $m("mu-hist").innerHTML = ult.length ? ult.map(s => `<div class="fz-fila"><span class="pos">💪</span><span>${esc(s.rutina || "Entrenamiento")}<small>${s.f} · ${s.ej.map(e => esc(e.n)).join(", ")}</small></span><b>${s.ej.reduce((a, e) => a + e.sets.length, 0)} series</b></div>`).join("")
    : `<p class="nota">Todavía no has guardado entrenamientos.</p>`;
}

pintarSelects(); cargarBorrador(); pintarHoy(); pintarSemana(); pintarHist(); revisarLink();
window.addEventListener("hashchange", revisarLink);
})();
