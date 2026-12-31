// Plan de nutrición de Juan para cada cliente, ligado al diario de Calorías Ticas.
// Juan lo arma en su celular y lo manda por link (#plan=...). El plan va dentro del link y no pasa por ningún servidor.
// Al guardarlo, las metas del diario (calorías, proteína, carbohidratos y grasa) pasan a ser las del plan.
(() => {
const TIEMPOS_P = ["Desayuno","Merienda de la mañana","Almuerzo","Merienda de la tarde","Cena","Antes de dormir"];
const $p = id => document.getElementById(id);
const escP = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hoyP = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const coach = () => { try { return localStorage.getItem("ticasCoach") === "1"; } catch (e) { return false; } };
const aTxt = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deTxt = t => JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, "+").replace(/_/g, "/")))));
let plan = null, marcas = {};
try { plan = JSON.parse(localStorage.getItem("caloriasTicasPlan") || "null"); marcas = JSON.parse(localStorage.getItem("caloriasTicasPlanMarcas") || "{}"); } catch (e) {}
const guardarMarcas = () => { const dias = Object.keys(marcas).sort(); while (dias.length > 60) delete marcas[dias.shift()]; localStorage.setItem("caloriasTicasPlanMarcas", JSON.stringify(marcas)); };

// Lo que solo Juan ve: publicar WOD y compartir rutinas
if (!coach()) ["cw-caja", "mu-compartir"].forEach(id => { const e = $p(id); if (e) e.style.display = "none"; });

const comida = $p("vista-comida");
if (!comida) return;
const caja = document.createElement("div");
caja.id = "plan-caja";
comida.insertBefore(caja, comida.firstChild);

function limpiar(o) {
  const n = v => Math.max(0, Math.min(9000, Math.round(+v || 0)));
  const out = { cliente: String(o.cliente || "").slice(0, 40), cal: n(o.cal), p: n(o.p), c: n(o.c), g: n(o.g), nota: String(o.nota || "").slice(0, 300), t: {} };
  TIEMPOS_P.forEach(t => { const l = (o.t && o.t[t]) || []; if (l.length) out.t[t] = l.slice(0, 15).map(x => String(x).slice(0, 80)).filter(Boolean); });
  return out;
}

// ---------- El plan del cliente ----------
function pintarPlan() {
  let html = "";
  const llego = location.hash.match(/plan=([A-Za-z0-9_-]+)/);
  if (llego) {
    let p = null; try { p = limpiar(deTxt(llego[1])); } catch (e) {}
    if (p && Object.keys(p.t).length) {
      html += `<section style="border-color:var(--oro)"><h2>📥 Te llegó tu plan de Juan${p.cliente ? ", " + escP(p.cliente) : ""}</h2>
        <p style="margin:0">${p.cal ? p.cal + " calorías al día" : ""}${p.p ? " · " + p.p + " g de proteína" : ""}</p>
        <p class="nota">Al guardarlo, tu diario usa las metas de este plan.</p>
        <button class="btn-oro" id="plan-aceptar">Guardar mi plan</button></section>`;
      setTimeout(() => { const b = $p("plan-aceptar"); if (b) b.onclick = () => aceptar(p); });
    }
  }
  if (plan) {
    const dia = hoyP(), hechas = new Set(marcas[dia] || []);
    let total = 0, hechasN = 0;
    const bloques = TIEMPOS_P.filter(t => plan.t[t]).map(t => {
      const filas = plan.t[t].map((x, i) => {
        const id = t + "|" + i; total++; const ok = hechas.has(id); if (ok) hechasN++;
        return `<label class="fz-check" style="margin:6px 0"><input type="checkbox" data-id="${escP(id)}"${ok ? " checked" : ""}> ${escP(x)}</label>`;
      }).join("");
      return `<div class="categoria">${escP(t)}</div>${filas}`;
    }).join("");
    const metas = [plan.cal && `${plan.cal} cal`, plan.p && `Prot ${plan.p} g`, plan.c && `Carb ${plan.c} g`, plan.g && `Grasa ${plan.g} g`].filter(Boolean).join(" · ");
    html += `<section class="fz-recon"><h2>🥗 Mi plan de Juan${plan.cliente ? " · " + escP(plan.cliente) : ""}</h2>
      ${metas ? `<p style="margin:0"><b>${metas}</b></p>` : ""}
      <p style="margin:8px 0 0">Hoy llevás <b>${hechasN} de ${total}</b> porciones. Marcá cada una cuando te la comás.</p>
      <div class="barra" style="margin-top:8px"><div style="width:${total ? hechasN / total * 100 : 0}%"></div></div>
      ${bloques}
      ${plan.nota ? `<p class="nota">📝 ${escP(plan.nota)}</p>` : ""}
      <p class="nota">Si querés el número exacto, anotá también lo que comés en el diario de abajo. No es obligatorio: con marcar las porciones ya vas bien.</p></section>`;
  }
  if (coach()) html += editorHTML();
  caja.innerHTML = html;
  caja.querySelectorAll("input[data-id]").forEach(c => c.onchange = () => {
    const dia = hoyP(), s = new Set(marcas[dia] || []);
    c.checked ? s.add(c.dataset.id) : s.delete(c.dataset.id);
    marcas[dia] = [...s]; guardarMarcas(); pintarPlan();
  });
  if (coach()) ligarEditor();
}
function aceptar(p) {
  plan = p; localStorage.setItem("caloriasTicasPlan", JSON.stringify(p));
  try {
    const est = JSON.parse(localStorage.getItem("caloriasTicas") || "{}");
    if (p.cal) { est.metaCal = p.cal; est.metas = { cal: p.cal, p: p.p || 0, c: p.c || 0, g: p.g || 0 }; est.metasPropias = true; }
    localStorage.setItem("caloriasTicas", JSON.stringify(est));
  } catch (e) {}
  try { localStorage.setItem("caloriasTicasVista", "comida"); } catch (e) {}
  location.replace(location.pathname);
}

// ---------- Solo Juan: armar el plan y mandarlo ----------
let borr = null;
try { borr = JSON.parse(localStorage.getItem("caloriasTicasPlanBorrador") || "null"); } catch (e) {}
function editorHTML() {
  const b = borr || {};
  const campos = TIEMPOS_P.map((t, i) => `<label for="pe-t${i}">${t} (una porción por línea)</label>
    <textarea id="pe-t${i}" rows="3" maxlength="900" placeholder="${i === 0 ? "1 taza de gallo pinto&#10;2 huevos&#10;1 tajada de queso tierno" : ""}">${escP(((b.t || {})[t] || []).join("\n"))}</textarea>`).join("");
  return `<section><details${borr ? " open" : ""}><summary class="fz-pr" style="cursor:pointer">Solo Juan: armar el plan de un cliente</summary>
    <label for="pe-cli">Nombre del cliente</label><input id="pe-cli" maxlength="40" value="${escP(b.cliente || "")}">
    <div class="fila"><div><label for="pe-cal">Calorías al día</label><input id="pe-cal" type="number" min="0" max="9000" value="${b.cal || ""}"></div>
      <div><label for="pe-p">Proteína (g)</label><input id="pe-p" type="number" min="0" max="500" value="${b.p || ""}"></div></div>
    <div class="fila"><div><label for="pe-c">Carbohidratos (g)</label><input id="pe-c" type="number" min="0" max="1500" value="${b.c || ""}"></div>
      <div><label for="pe-g">Grasa (g)</label><input id="pe-g" type="number" min="0" max="500" value="${b.g || ""}"></div></div>
    ${campos}
    <label for="pe-nota">Nota para el cliente (opcional)</label><textarea id="pe-nota" rows="2" maxlength="300">${escP(b.nota || "")}</textarea>
    <button class="btn-oro" id="pe-mandar">📤 Mandar este plan al cliente</button>
    <p class="nota" id="pe-ok">El plan viaja dentro del link. Solo lo ve quien lo abra.</p></details></section>`;
}
function leerEditor() {
  const o = { cliente: $p("pe-cli").value.trim(), cal: $p("pe-cal").value, p: $p("pe-p").value, c: $p("pe-c").value, g: $p("pe-g").value, nota: $p("pe-nota").value.trim(), t: {} };
  TIEMPOS_P.forEach((t, i) => { const l = $p("pe-t" + i).value.split("\n").map(s => s.trim()).filter(Boolean); if (l.length) o.t[t] = l; });
  return limpiar(o);
}
function ligarEditor() {
  const ids = ["pe-cli","pe-cal","pe-p","pe-c","pe-g","pe-nota"].concat(TIEMPOS_P.map((_, i) => "pe-t" + i));
  ids.forEach(id => { const e = $p(id); if (e) e.oninput = () => { borr = leerEditor(); localStorage.setItem("caloriasTicasPlanBorrador", JSON.stringify(borr)); }; });
  $p("pe-mandar").onclick = async () => {
    const p = leerEditor();
    if (!Object.keys(p.t).length) { $p("pe-ok").textContent = "Poné al menos una porción en algún tiempo de comida."; return; }
    const link = location.origin + location.pathname + "#plan=" + aTxt(p);
    const texto = `${p.cliente ? p.cliente + ", aquí" : "Aquí"} está tu plan de nutrición del Centro Integral. Abrilo y tocá "Guardar mi plan":`;
    try { if (navigator.share) { await navigator.share({ title: "Tu plan de nutrición", text: texto, url: link }); $p("pe-ok").textContent = "Listo, elegí a quién mandárselo."; return; } }
    catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(texto + " " + link); $p("pe-ok").textContent = "Link copiado. Pegalo en el WhatsApp del cliente."; }
    catch (e) { $p("pe-ok").textContent = link; }
  };
}

pintarPlan();
window.addEventListener("hashchange", pintarPlan);
})();
