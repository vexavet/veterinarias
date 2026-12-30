/* ============ REGISTRAR CONSULTA MÉDICA (ventana rediseñada) ============
   Archivo: js/modules/consulta-modal.js
   Reemplaza a la antigua openConsultaModal() de historia-clinica.js (bórrala de allí).
   - Pestañas: Paciente Registrado / Nuevo Paciente (Alta Rápida)
   - Especie sincronizada con "Especies que atiende" de la configuración de la clínica
   - Veterinario tratante: lista con buscador (veterinarios activos de la clínica)
   - Anamnesis, Diagnóstico y Plan: opcionales y plegables
   - Casillas: vincular cargo al POS / marcar atendida en sala de espera
*/

const CQ_PAD = n => String(n).padStart(2, "0");
const cqNorm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const cqDigits = s => String(s ?? "").replace(/\D/g, "");

/* Estado interno de la ventana abierta */
let cq = { modo: "existente", petId: null, vetNombre: "", sexo: "Macho" };

/* ---------- Datos de apoyo ---------- */
function cqEspecies(){
  const l = state.config?.especies_lista;
  return Array.isArray(l) && l.length ? l : ["Canino", "Felino"];
}

/* Tú primero (aunque seas administrador) + veterinarios activos de la clínica */
function cqVeterinarios(){
  const cid = String(activeClinicaId());
  const todos = state.perfiles || [];
  const yo = todos.find(p => String(p.id) === String(perfil.id)) || perfil;
  const vets = todos.filter(p =>
    p.rol === ROL_VET && p.activo !== false &&
    (!p.clinica_id || String(p.clinica_id) === cid) &&
    String(p.id) !== String(yo.id));
  return [yo, ...vets].map(p => ({
    id: String(p.id), nombre: p.nombre || p.email || "Usuario", yo: String(p.id) === String(perfil.id)
  }));
}

function cqAhoraLocal(){
  const d = new Date();
  return `${d.getFullYear()}-${CQ_PAD(d.getMonth() + 1)}-${CQ_PAD(d.getDate())}T${CQ_PAD(d.getHours())}:${CQ_PAD(d.getMinutes())}`;
}
const cqHoyLocal = () => cqAhoraLocal().slice(0, 10);

/* ---------- Edad / fecha de nacimiento ---------- */
function cqFmtFecha(iso){ const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; }
function cqEdadTexto(iso){
  const n = new Date(), b = new Date(iso + "T00:00:00");
  let meses = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth();
  if (n.getDate() < b.getDate()) meses--;
  if (meses < 1){
    const dias = Math.max(0, Math.floor((n - b) / 86400000));
    return `${dias} día${dias === 1 ? "" : "s"}`;
  }
  if (meses < 12) return `${meses} mes${meses === 1 ? "" : "es"}`;
  const a = Math.floor(meses / 12), r = meses % 12;
  return `${a} año${a === 1 ? "" : "s"}${r ? ` ${r} mes${r === 1 ? "" : "es"}` : ""}`;
}
/* Acepta "2 años", "8 meses", "1 año 3 meses", "3 semanas", "12/04/2024", "2024-04-12" */
function cqParseEdad(texto){
  const t = cqNorm(texto);
  if (!t) return null;
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const iso = d => `${d.getFullYear()}-${CQ_PAD(d.getMonth() + 1)}-${CQ_PAD(d.getDate())}`;
  let fecha = null;

  let m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) fecha = new Date(+m[1], +m[2] - 1, +m[3]);
  if (!fecha){
    m = t.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    if (m) fecha = new Date(+m[3], +m[2] - 1, +m[1]);
  }
  if (fecha){
    if (isNaN(fecha)) return { error: "La fecha de nacimiento no es válida." };
  } else {
    let anios = 0, meses = 0, dias = 0, hallado = false;
    const re = /(\d+(?:[.,]\d+)?)\s*(anos?|a|meses|mes|m|semanas?|sem|dias?|d)\b/g;
    let x;
    while ((x = re.exec(t))){
      hallado = true;
      const n = parseFloat(x[1].replace(",", "."));
      const u = x[2];
      if (u === "a" || /^an/.test(u)) anios += n;          // a, ano, anos
      else if (/^m/.test(u)) meses += n;                    // m, mes, meses
      else if (/^s/.test(u)) dias += n * 7;
      else dias += n;
    }
    if (!hallado) return { error: "Escribe la edad (ej. 2 años, 8 meses) o la fecha (ej. 12/04/2024)." };
    fecha = new Date(hoy);
    const totalMeses = Math.round(anios * 12 + meses);
    fecha.setMonth(fecha.getMonth() - totalMeses);
    fecha.setDate(fecha.getDate() - Math.round(dias));
  }
  if (fecha > hoy) return { error: "La fecha de nacimiento no puede ser futura." };
  if ((hoy - fecha) / 86400000 / 365 > 40) return { error: "La edad indicada es demasiado alta." };
  const r = iso(fecha);
  return { iso: r, label: `≈ ${cqEdadTexto(r)} (nac. ${cqFmtFecha(r)})` };
}

/* ---------- Propietarios y pacientes existentes ---------- */
function cqBuscarPropietario({ nombre, telefono, identificacion }){
  const lista = state.propietarios || [];
  const idn = cqDigits(identificacion), tel = cqDigits(telefono);
  return (idn.length >= 5 && lista.find(p => cqDigits(p.identificacion) === idn))
    || (tel.length >= 8 && lista.find(p => cqDigits(p.telefono).slice(-9) === tel.slice(-9)))
    || lista.find(p => cqNorm(p.nombre) === cqNorm(nombre))
    || null;
}
function cqCitaEnSala(petId){
  if (!petId) return null;
  const hoy = cqHoyLocal();
  return (state.citas || []).find(c =>
    String(c.mascota_id) === String(petId) &&
    (c.fecha_inicio || "").slice(0, 10) === hoy &&
    ["En sala de espera", "En consulta"].includes(c.estado)) || null;
}

/* ---------- HTML ---------- */
function cqPlegable(id, titulo, nombre, placeholder){
  return `
    <div class="cq-fold">
      <div class="cq-fold-head">
        <span>${titulo} <em>(opcional)</em></span>
        <button type="button" class="cq-plus" data-cq-fold="${id}" aria-expanded="false" aria-controls="${id}"
                title="Mostrar u ocultar"></button>
      </div>
      <div class="cq-fold-body" id="${id}" hidden>
        <textarea name="${nombre}" rows="3" placeholder="${placeholder}"></textarea>
      </div>
    </div>`;
}

function cqHTML(){
  const especies = cqEspecies();
  const vets = cqVeterinarios();
  return `
    <p class="cq-sub">Registra la atención clínica para un paciente existente o ingresa uno nuevo en el acto</p>

    <div class="cq-tabs" role="tablist">
      <button type="button" role="tab" class="cq-tab" data-cq-modo="existente" aria-selected="true">
        <strong><i data-lucide="search"></i> Paciente Registrado</strong><small>Buscar mascota registrada en el sistema</small>
      </button>
      <button type="button" role="tab" class="cq-tab" data-cq-modo="nuevo" aria-selected="false">
        <strong><i data-lucide="paw-print"></i> Nuevo Paciente (Alta Rápida)</strong><small>Registrar nueva mascota y propietario en el acto</small>
      </button>
    </div>

    <div class="cq-aviso" id="cq-aviso" hidden>
      <i data-lucide="lightbulb"></i>
      <span><strong>Modo Alta Rápida:</strong> el sistema creará simultáneamente la ficha de la mascota, el propietario y la consulta médica en un solo paso.</span>
    </div>

    <form id="f-cons" novalidate>
      <div class="cq-cols">

        <!-- COLUMNA 1 -->
        <section class="cq-panel">
          <h4 id="cq-t1">1. Paciente</h4>

          <div id="cq-existente">
            <div class="cq-search">
              <label>Buscar paciente *</label>
              <input id="cq-q" autocomplete="off" placeholder="Nombre de la mascota, propietario o microchip…">
              <div class="cq-results" id="cq-results" role="listbox" hidden></div>
            </div>
            <div class="cq-card" id="cq-card" hidden></div>
          </div>

          <div id="cq-nuevo" hidden>
            <div class="cq-g2">
              <div><label>Nombre de la Mascota <b>*</b></label><input id="cq-n-nombre" maxlength="60"></div>
              <div><label>Especie <b>*</b></label>
                <select id="cq-n-especie">${especies.map(e => `<option>${esc(e)}</option>`).join("")}</select></div>
              <div><label>Raza</label><input id="cq-n-raza" maxlength="60"></div>
              <div><label>Sexo</label>
                <div class="cq-seg" role="group">
                  <button type="button" data-cq-sexo="Macho" aria-pressed="true">♂ Macho</button>
                  <button type="button" data-cq-sexo="Hembra" aria-pressed="false">♀ Hembra</button>
                </div></div>
            </div>
            <div class="cq-mt"><label>Edad / F. Nacimiento</label>
              <input id="cq-n-edad" placeholder="Ej. 2 años, 8 meses o 12/04/2024" maxlength="40">
              <div class="cq-help" id="cq-edad-help"></div></div>
            <div class="cq-mt"><label>Nombre del Propietario <b>*</b></label><input id="cq-n-prop" maxlength="100"></div>
            <div class="cq-g2 cq-mt">
              <div><label>Teléfono / WhatsApp <b>*</b></label>${buildPhoneIntlHTML("cq", "")}</div>
              <div><label>Identificación / Cédula</label><input id="cq-n-ident" inputmode="numeric" maxlength="20"></div>
            </div>
            <div class="cq-help" id="cq-prop-help"></div>
            <div class="cq-mt"><label>Alergias / Notas médicas</label>
              <textarea id="cq-n-notas" rows="3" maxlength="500" placeholder="Ej. Alérgico a penicilina, ninguna conocida…"></textarea></div>
          </div>
        </section>

        <!-- COLUMNA 2 -->
        <section class="cq-panel">
          <h4>2. Constantes Vitales y Consulta Médica</h4>
          <div class="cq-g2">
            <div><label>Fecha y Hora <b>*</b></label><input type="datetime-local" id="cq-fecha" value="${cqAhoraLocal()}"></div>
            <div><label>Veterinario Tratante</label>
              <div class="cq-combo" id="cq-vet">
                <button type="button" class="cq-combo-btn" aria-haspopup="listbox" aria-expanded="false">
                  <span id="cq-vet-txt"></span><i class="cq-caret"></i>
                </button>
                <div class="cq-combo-pop" hidden>
                  <input class="cq-combo-q" placeholder="Buscar veterinario…" autocomplete="off" aria-label="Buscar veterinario">
                  <ul role="listbox" id="cq-vet-list">
                    ${vets.map(v => `<li role="option" data-nombre="${esc(v.nombre)}">${esc(v.nombre)}${v.yo ? ` <small>(tú)</small>` : ""}</li>`).join("")}
                  </ul>
                  <div class="cq-combo-vacio" hidden>Sin resultados</div>
                </div>
              </div>
            </div>
          </div>

          <label class="cq-mt">Constantes Vitales</label>
          <div class="cq-g3">
            <div><span class="cq-mini">Peso (kg)</span><input type="number" step="0.01" min="0" id="cq-peso"></div>
            <div><span class="cq-mini">Temp. (°C)</span><input type="number" step="0.1" min="0" id="cq-temp" placeholder="38.5"></div>
            <div><span class="cq-mini">F.C. (lpm)</span><input type="number" min="0" id="cq-fc" placeholder="90"></div>
          </div>

          <div class="cq-mt"><label>Motivo de Consulta <b>*</b></label>
            <input id="cq-motivo" maxlength="200" placeholder="Ej. Control general, decaimiento, vómitos…"></div>

          ${cqPlegable("cq-f-anam", "Anamnesis y Examen Físico", "anamnesis", "Describe la anamnesis y los hallazgos del examen físico…")}
          ${cqPlegable("cq-f-diag", "Diagnóstico Presuntivo / Definitivo", "diagnostico", "Diagnóstico…")}
          ${cqPlegable("cq-f-plan", "Plan Terapéutico / Tratamiento", "tratamiento", "Tratamiento indicado…")}
        </section>
      </div>
    </form>`;
}

function cqPieHTML(){
  const mostrarPOS = typeof vxCfg === "function" && vxCfg().ventas_habilitadas;
  const posDefault = mostrarPOS && vxCfg().formularios_vinculados?.consultas !== false;
  return `
    <div class="cq-foot">
      <div class="cq-checks">
        ${mostrarPOS ? `<label><input type="checkbox" id="cq-pos" ${posDefault ? "checked" : ""}> Vincular cargo de consulta automáticamente al Punto de Venta (POS)</label>` : ""}
        <label id="cq-sala-lbl"><input type="checkbox" id="cq-sala" disabled> Marcar en sala de espera como atendida</label>
      </div>
      <div class="cq-btns">
        <button type="button" class="btn" onclick="closeModal()">Cancelar</button>
        <button type="submit" form="f-cons" class="btn pri" id="cq-guardar"><i data-lucide="save"></i> Guardar Consulta y Ficha</button>
      </div>
    </div>`;
}

/* ---------- Apertura ---------- */
function openConsultaModal(petId = null){
  const pre = petId || (state.route === "historia" ? state.selectedPetId : null);
  const pet = pre ? (state.mascotas || []).find(m => String(m.id) === String(pre)) : null;
  cq = { modo: "existente", petId: pet ? String(pet.id) : null, vetNombre: perfil.nombre, sexo: "Macho" };

  openModal({
    title: "Registrar Consulta Médica",
    size: "xl",
    bodyHTML: cqHTML(),
    footHTML: cqPieHTML()
  });
  $("ds-title").innerHTML = `<span class="cq-title"><i data-lucide="stethoscope"></i> Registrar Consulta Médica</span>`;
  icons();
  initPhoneIntlWidget("cq");
  if (typeof enhanceDateTimePickers === "function") enhanceDateTimePickers($("f-cons"));
  cqEnlazar();
  cqPintarVet();
  cqPintarPaciente();
  if (!(state.mascotas || []).length) cqCambiarModo("nuevo");
}

/* ---------- Comportamiento ---------- */
function cqCambiarModo(modo){
  cq.modo = modo;
  document.querySelectorAll(".cq-tab").forEach(b => b.setAttribute("aria-selected", String(b.dataset.cqModo === modo)));
  $("cq-existente").hidden = modo !== "existente";
  $("cq-nuevo").hidden = modo !== "nuevo";
  $("cq-aviso").hidden = modo !== "nuevo";
  $("cq-t1").textContent = modo === "nuevo" ? "1. Datos de la Mascota Nueva y Tutor" : "1. Paciente";
  cqActualizarSala();
  setTimeout(() => (modo === "nuevo" ? $("cq-n-nombre") : $("cq-q"))?.focus(), 30);
}

function cqPintarVet(){ $("cq-vet-txt").textContent = cq.vetNombre || "Selecciona veterinario"; }

function cqPintarPaciente(){
  const m = (state.mascotas || []).find(x => String(x.id) === String(cq.petId));
  const card = $("cq-card"), q = $("cq-q");
  if (!m){ card.hidden = true; q.parentElement.hidden = false; cqActualizarSala(); return; }
  q.parentElement.hidden = true;
  card.hidden = false;
  card.innerHTML = `
    <div class="cq-card-ava">${esc((m.nombre || "?")[0].toUpperCase())}</div>
    <div class="cq-card-info">
      <strong>${esc(m.nombre)}</strong>
      <span>${esc([m.especie, m.raza].filter(Boolean).join(" · "))}${m.sexo ? ` · ${esc(m.sexo)}` : ""}</span>
      <span>Propietario: ${esc(m.duenio_nombre || "—")}${m.duenio_telefono ? ` · ${esc(m.duenio_telefono)}` : ""}</span>
      ${m.peso_kg ? `<span>Último peso: ${esc(m.peso_kg)} kg</span>` : ""}
      ${m.notas ? `<span class="cq-alerta">⚠ ${esc(m.notas)}</span>` : ""}
    </div>
    <button type="button" class="btn sm" data-cq-cambiar>Cambiar</button>`;
  cqActualizarSala();
}

function cqActualizarSala(){
  const chk = $("cq-sala"), lbl = $("cq-sala-lbl");
  if (!chk) return;
  const cita = cq.modo === "existente" ? cqCitaEnSala(cq.petId) : null;
  chk.disabled = !cita;
  chk.checked = Boolean(cita);
  lbl.title = cita ? `Cita de hoy: ${cita.estado}` : "El paciente no tiene una cita de hoy en sala de espera";
  lbl.classList.toggle("off", !cita);
}

function cqEnlazar(){
  const dlg = $("dlg-saas");

  /* Pestañas y sexo y plegables (delegación) */
  dlg.querySelector(".cq-tabs").onclick = e => {
    const b = e.target.closest("[data-cq-modo]");
    if (b) cqCambiarModo(b.dataset.cqModo);
  };
  dlg.querySelectorAll("[data-cq-sexo]").forEach(b => b.onclick = () => {
    cq.sexo = b.dataset.cqSexo;
    dlg.querySelectorAll("[data-cq-sexo]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  });
  dlg.querySelectorAll("[data-cq-fold]").forEach(b => b.onclick = () => {
    const cuerpo = $(b.dataset.cqFold);
    const abrir = cuerpo.hidden;
    cuerpo.hidden = !abrir;
    b.setAttribute("aria-expanded", String(abrir));
    if (abrir) cuerpo.querySelector("textarea").focus();
  });

  /* Edad / fecha de nacimiento con ayuda en vivo */
  $("cq-n-edad").oninput = () => {
    const r = cqParseEdad($("cq-n-edad").value);
    const h = $("cq-edad-help");
    h.className = "cq-help" + (r?.error ? " err" : "");
    h.textContent = !r ? "" : r.error || r.label;
  };

  /* Aviso de propietario existente */
  const avisoProp = () => {
    const p = cqBuscarPropietario({ nombre: $("cq-n-prop").value, telefono: $("cq-phone-input")?.value, identificacion: $("cq-n-ident").value });
    const h = $("cq-prop-help");
    h.textContent = p && $("cq-n-prop").value.trim() ? `Propietario ya registrado: se usará ${p.nombre}.` : "";
  };
  ["cq-n-prop", "cq-n-ident", "cq-phone-input"].forEach(id => $(id)?.addEventListener("input", avisoProp));

  /* Buscador de paciente registrado */
  const q = $("cq-q"), res = $("cq-results");
  let activo = -1;
  const pintarResultados = () => {
    const t = cqNorm(q.value);
    if (!t){ res.hidden = true; res.innerHTML = ""; return; }
    const hallados = (state.mascotas || []).filter(m =>
      cqNorm([m.nombre, m.duenio_nombre, m.microchip].join(" ")).includes(t)).slice(0, 8);
    activo = hallados.length ? 0 : -1;
    res.innerHTML = hallados.map((m, i) => `
      <button type="button" role="option" class="cq-res ${i === 0 ? "on" : ""}" data-id="${esc(m.id)}">
        <strong>${esc(m.nombre)}</strong>
        <span>${esc([m.especie, m.raza].filter(Boolean).join(" · "))} — ${esc(m.duenio_nombre || "sin propietario")}</span>
      </button>`).join("") || `<div class="cq-sin">Sin resultados. Puedes registrarlo en «Nuevo Paciente».</div>`;
    res.hidden = false;
  };
  const elegir = id => { cq.petId = String(id); res.hidden = true; q.value = ""; cqPintarPaciente(); };
  q.oninput = pintarResultados;
  q.onfocus = pintarResultados;
  q.onkeydown = e => {
    const items = [...res.querySelectorAll(".cq-res")];
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp"){
      e.preventDefault();
      activo = (activo + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items.forEach((b, i) => b.classList.toggle("on", i === activo));
      items[activo].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter"){
      e.preventDefault();
      elegir(items[Math.max(0, activo)].dataset.id);
    } else if (e.key === "Escape" && !res.hidden){
      e.preventDefault(); e.stopPropagation(); res.hidden = true;
    }
  };
  res.onclick = e => { const b = e.target.closest(".cq-res"); if (b) elegir(b.dataset.id); };
  $("cq-card").onclick = e => {
    if (e.target.closest("[data-cq-cambiar]")){ cq.petId = null; cqPintarPaciente(); q.focus(); }
  };

  /* Veterinario: lista con buscador */
  const combo = $("cq-vet"), btn = combo.querySelector(".cq-combo-btn"), pop = combo.querySelector(".cq-combo-pop");
  const qv = combo.querySelector(".cq-combo-q"), ul = $("cq-vet-list"), vacio = combo.querySelector(".cq-combo-vacio");
  let activoV = 0;
  const visibles = () => [...ul.children].filter(li => !li.hidden);
  const marcar = () => visibles().forEach((li, i) => li.classList.toggle("on", i === activoV));
  const abrirV = () => {
    pop.hidden = false; btn.setAttribute("aria-expanded", "true");
    qv.value = ""; [...ul.children].forEach(li => li.hidden = false); vacio.hidden = true;
    activoV = Math.max(0, visibles().findIndex(li => li.dataset.nombre === cq.vetNombre)); marcar();
    qv.focus();                       // foco inmediato: el teclado ya funciona al abrir
  };
  const cerrarV = (foco = false) => { pop.hidden = true; btn.setAttribute("aria-expanded", "false"); if (foco) btn.focus(); };
  const elegirV = li => { cq.vetNombre = li.dataset.nombre; cqPintarVet(); cerrarV(true); };
  btn.onclick = e => { e.stopPropagation(); pop.hidden ? abrirV() : cerrarV(); };
  btn.onkeydown = e => {
    if (e.key === "Escape" && !pop.hidden){ e.preventDefault(); e.stopPropagation(); cerrarV(true); }
    else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && pop.hidden){ e.preventDefault(); abrirV(); }
  };
  qv.oninput = () => {
    const t = cqNorm(qv.value);
    [...ul.children].forEach(li => li.hidden = !cqNorm(li.dataset.nombre).includes(t));
    vacio.hidden = visibles().length > 0; activoV = 0; marcar();
  };
  qv.onkeydown = e => {
    const v = visibles();
    if (e.key === "ArrowDown" || e.key === "ArrowUp"){
      e.preventDefault();
      if (v.length) activoV = (activoV + (e.key === "ArrowDown" ? 1 : -1) + v.length) % v.length;
      marcar(); v[activoV]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter"){
      e.preventDefault(); if (v[activoV]) elegirV(v[activoV]);
    } else if (e.key === "Escape"){
      e.preventDefault(); e.stopPropagation(); cerrarV(true);
    }
  };
  ul.onclick = e => { const li = e.target.closest("li"); if (li) elegirV(li); };
  /* Cierre al pulsar fuera (se vuelve a registrar en cada apertura de la ventana) */
  dlg.onclick = e => {
    if (!pop.hidden && !e.target.closest("#cq-vet")) cerrarV();
    if (!res.hidden && !e.target.closest(".cq-search")) res.hidden = true;
  };

  $("f-cons").onsubmit = e => { e.preventDefault(); cqGuardar(); };
}

/* ---------- Guardado ---------- */
/* Confirmación propia (si confirm.js no está cargado, usa la del navegador) */
const cqAsk = o => typeof vxConfirm === "function" ? vxConfirm(o) : Promise.resolve(confirm(o.message));

async function cqGuardar(){
  const aviso = (m, foco) => { toast(m, true); if (foco) $(foco)?.focus(); return false; };

  const fechaHora = $("cq-fecha").value;
  const motivo = $("cq-motivo").value.trim();
  if (!fechaHora) return aviso("Indica la fecha y hora de la consulta.", "cq-fecha");
  if (!motivo) return aviso("El motivo de consulta es obligatorio.", "cq-motivo");

  let petId = cq.petId;
  let nuevo = null;

  if (cq.modo === "existente"){
    if (!petId) return aviso("Selecciona un paciente o cambia a «Nuevo Paciente».", "cq-q");
  } else {
    const nombre = $("cq-n-nombre").value.trim();
    const prop = $("cq-n-prop").value.trim();
    const tel = $("cq-phone-input").value.trim();
    if (!nombre) return aviso("El nombre de la mascota es obligatorio.", "cq-n-nombre");
    if (!prop) return aviso("El nombre del propietario es obligatorio.", "cq-n-prop");
    const dialSolo = /^\+\d{1,4}$/.test(tel);
    if (!tel || dialSolo || cqDigits(tel).length < 8) return aviso("Ingresa un teléfono / WhatsApp válido.", "cq-phone-input");
    const edad = cqParseEdad($("cq-n-edad").value);
    if (edad?.error) return aviso(edad.error, "cq-n-edad");
    nuevo = { nombre, prop, tel, edad };
  }

  const btn = $("cq-guardar"); btn.disabled = true;
  try {
    /* Alta rápida: propietario + mascota */
    if (nuevo){
      const ident = $("cq-n-ident").value.trim();
      let propietario = cqBuscarPropietario({ nombre: nuevo.prop, telefono: nuevo.tel, identificacion: ident });

      const duplicada = (state.mascotas || []).find(m =>
        cqNorm(m.nombre) === cqNorm(nuevo.nombre) &&
        cqNorm(m.duenio_nombre) === cqNorm(propietario?.nombre || nuevo.prop));
      if (duplicada){
        if (!(await cqAsk({
          title: "Paciente ya registrado",
          message: `Ya existe el paciente «${duplicada.nombre}» de ${duplicada.duenio_nombre}.\n\n¿Registrar la consulta en esa ficha?`,
          confirmText: "Registrar en esa ficha", cancelText: "Revisar datos"
        }))){
          btn.disabled = false; return;
        }
        petId = String(duplicada.id);
      } else {
        if (!propietario){
          propietario = await db.insert("propietarios", {
            nombre: nuevo.prop, telefono: nuevo.tel, email: "", identificacion: ident, direccion: "", observaciones: ""
          });
        }
        const peso = $("cq-peso").value ? Number($("cq-peso").value) : null;
        const mascota = await db.insert("mascotas", {
          nombre: nuevo.nombre,
          especie: $("cq-n-especie").value,
          raza: $("cq-n-raza").value.trim(),
          sexo: cq.sexo,
          fecha_nacimiento: nuevo.edad?.iso || null,
          color: "", peso_kg: peso, microchip: "",
          esterilizado: false, vacunas_al_dia: true, nfc_uid: null, foto_url: null,
          duenio_nombre: propietario?.nombre || nuevo.prop,
          duenio_telefono: nuevo.tel,
          duenio_email: propietario?.email || "",
          duenio_direccion: propietario?.direccion || "",
          notas: $("cq-n-notas").value.trim()
        });
        petId = String(mascota?.id);
        log("Registró paciente (alta rápida)", "mascotas", nuevo.nombre);
      }
    }

    const peso = $("cq-peso").value ? Number($("cq-peso").value) : null;
    const payload = {
      mascota_id: petId,
      fecha: fechaHora.slice(0, 10),
      hora: fechaHora.slice(11, 16),
      peso_kg: peso,
      temperatura: $("cq-temp").value ? Number($("cq-temp").value) : null,
      frecuencia_cardiaca: $("cq-fc").value ? Number($("cq-fc").value) : null,
      veterinario: cq.vetNombre,
      motivo,
      anamnesis: ($("f-cons").elements.anamnesis?.value || "").trim(),
      diagnostico: ($("f-cons").elements.diagnostico?.value || "").trim(),
      tratamiento: ($("f-cons").elements.tratamiento?.value || "").trim()
    };
    const filaConsulta = await db.insert("consultas", payload);
    if (peso) await db.update("mascotas", petId, { peso_kg: peso });
    log("Registró consulta", "consultas", motivo);

    /* Casillas del pie */
    if ($("cq-pos")?.checked && typeof vxVincularARecibo === "function")
      await vxVincularARecibo("consultas", payload, petId, "", true);
    if ($("cq-sala")?.checked){
      const cita = cqCitaEnSala(petId);
      if (cita) await db.update("citas", cita.id, { estado: "Completada" });
    }

    closeModal();
    await syncAllData();
    state.selectedPetId = petId;
    state.route = "historia";
    renderSaas();
    toast(nuevo ? "Paciente y consulta registrados." : "Consulta médica guardada.");
    /* Además de ir a la historia clínica, abre la ventana «Editar Registro de Consulta» con lo recién guardado */
    if (typeof openConsultaAtencion === "function" && filaConsulta?.id){
      try { openConsultaAtencion({ consultaId: filaConsulta.id, petId }); }
      catch (e){ console.error(e); }
    }
  } catch (err){
    console.error(err);
    btn.disabled = false;
    toast("No se pudo guardar la consulta. Inténtalo de nuevo.", true);
  }
}