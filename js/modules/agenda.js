/* ============ 2. AGENDA, SALA DE ESPERA Y CONSULTORIOS ============ */
let fcInstance = null;
let agConsDocBound = false;

/* ---------- Helpers de estado de consultorios ---------- */
function consultorioEstaOcupado(cons){
  if (!cons) return false;
  return cons.estado === "Ocupado" || Boolean(agBuscarCitaEnConsulta(cons.nombre));
}

function estadoEfectivoConsultorio(cons){
  if (!cons) return "Disponible";
  if (agBuscarCitaEnConsulta(cons.nombre)) return "Ocupado";
  if (cons.estado === "Mantenimiento") return "Mantenimiento";
  return cons.estado === "Ocupado" ? "Ocupado" : "Disponible";
}

function badgeClaseConsultorio(estado){
  if (estado === "Ocupado") return "b-err";
  if (estado === "Mantenimiento") return "b-warn";
  return "b-ok";
}

/* Mantiene el estado real en BD:
   - "Ocupado" si tiene al menos una cita en "En consulta"
   - "Disponible" si deja de tener citas "En consulta" (respeta "Mantenimiento") */
async function sincronizarEstadoConsultorios(){
  const ocupados = new Set(
    state.citas
      .filter(c => c.estado === "En consulta" && agNormNombre(c.consultorio))
      .map(c => agNormNombre(c.consultorio))
  );
  const cambios = [];
  for (const cons of state.consultorios){
    const actual = cons.estado || "Disponible";
    const ocupado = ocupados.has(agNormNombre(cons.nombre));
    if (ocupado && actual !== "Ocupado"){
      cambios.push({ id: cons.id, estado: "Ocupado" });
    } else if (!ocupado && actual === "Ocupado"){
      cambios.push({ id: cons.id, estado: "Disponible" });
    }
  }
  for (const ch of cambios){
    await db.update("consultorios", ch.id, { estado: ch.estado });
    const local = state.consultorios.find(r => String(r.id) === String(ch.id));
    if (local) local.estado = ch.estado;
  }
  return cambios.length > 0;
}

/* ---------- Diálogo de confirmación propio (apilable sobre #dlg-saas) ---------- */
function ensureAgConfirmStyles(){
  if (document.getElementById("ag-confirm-styles")) return;
  const st = document.createElement("style");
  st.id = "ag-confirm-styles";
  st.textContent = `
    dialog#dlg-ag-confirm{
      margin:auto;
      padding:0;
      border:0;
      border-radius:14px;
      width:min(420px, calc(100% - 32px));
      background:#fff;
      color:#0f172a;
      box-shadow:0 24px 60px rgba(15,23,42,.28);
      overflow:hidden;
    }
    dialog#dlg-ag-confirm::backdrop{
      background:rgba(15,23,42,.48);
    }
    dialog#dlg-ag-confirm .vx-cfm-head{
      padding:16px 20px 8px;
      font-weight:700;
      font-size:1rem;
    }
    dialog#dlg-ag-confirm .vx-cfm-body{
      padding:0 20px 14px;
      font-size:.9rem;
      line-height:1.45;
      color:var(--saas-muted, #475569);
    }
    dialog#dlg-ag-confirm .vx-cfm-err{
      margin:0 20px 12px;
      padding:8px 10px;
      border-radius:8px;
      background:#fef2f2;
      border:1px solid #fecaca;
      color:#b91c1c;
      font-size:.82rem;
    }
    dialog#dlg-ag-confirm .vx-cfm-err[hidden]{
      display:none;
    }
    dialog#dlg-ag-confirm .vx-cfm-foot{
      padding:12px 20px 16px;
      display:flex;
      justify-content:flex-end;
      gap:8px;
      flex-wrap:wrap;
      background:#f8fafc;
      border-top:1px solid #e2e8f0;
    }
  `;
  document.head.appendChild(st);
}

function openAgConfirm({ title, message, confirmText = "Eliminar", confirmClass = "btn pel", busyText = "Procesando…", onConfirm }){
  ensureAgConfirmStyles();
  let d = document.getElementById("dlg-ag-confirm");
  if (!d){
    d = document.createElement("dialog");
    d.id = "dlg-ag-confirm";
    d.innerHTML = `
      <div class="vx-cfm-head"></div>
      <div class="vx-cfm-body"></div>
      <div class="vx-cfm-err" hidden></div>
      <div class="vx-cfm-foot">
        <button type="button" class="btn" data-act="cancel">Cancelar</button>
        <button type="button" data-act="ok"></button>
      </div>
    `;
    document.body.appendChild(d);
  }

  const head = d.querySelector(".vx-cfm-head");
  const body = d.querySelector(".vx-cfm-body");
  const errBox = d.querySelector(".vx-cfm-err");
  const btnCancel = d.querySelector('[data-act="cancel"]');
  const btnOk = d.querySelector('[data-act="ok"]');

  head.textContent = title || "Confirmar acción";
  body.textContent = message || "";
  errBox.hidden = true;
  errBox.textContent = "";
  btnOk.className = confirmClass;
  btnOk.textContent = confirmText;

  let busy = false;
  const setBusy = flag => {
    busy = flag;
    btnCancel.disabled = flag;
    btnOk.disabled = flag;
    btnOk.textContent = flag ? busyText : confirmText;
  };

  d.oncancel = e => { if (busy) e.preventDefault(); };
  d.onclick = e => {
    if (busy || e.target !== d) return;
    const r = d.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) d.close();
  };
  btnCancel.onclick = () => { if (!busy) d.close(); };

  btnOk.onclick = async () => {
    if (busy) return;
    errBox.hidden = true;
    errBox.textContent = "";
    setBusy(true);
    try {
      await onConfirm();
      setBusy(false);
      if (d.open) d.close();
    } catch (err){
      setBusy(false);
      const msg = err?.message || "No se pudo completar la acción.";
      errBox.textContent = msg;
      errBox.hidden = false;
      toast(msg, true);
    }
  };

  if (!d.open) d.showModal();
  btnCancel.focus();
}

const AG_SERVICIO_COLORES = {
  "consulta": "#0d9488",
  "consulta general": "#0d9488",
  "vacunacion": "#2563eb",
  "cirugia": "#dc2626",
  "peluqueria": "#d97706",
  "peluqueria/grooming": "#d97706",
  "grooming": "#d97706",
  "control": "#7c3aed",
  "emergencia": "#be123c",
  "urgencias": "#be123c",
  "urgencias 24h": "#be123c",
  "atencion a domicilio": "#0891b2",
  "laboratorio": "#4f46e5",
  "desparasitacion": "#16a34a",
  "imagenologia / ecografia": "#9333ea",
  "imagenologia": "#9333ea"
};
const AG_PALETA_EXTRA = ["#0d9488", "#2563eb", "#7c3aed", "#d97706", "#0891b2", "#4f46e5", "#16a34a", "#db2777", "#ea580c", "#475569"];

function agColorServicio(tipo){
  const key = typeof agNormBusqueda === "function"
    ? agNormBusqueda(tipo)
    : String(tipo || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
  if (!key) return "#0d9488";
  if (AG_SERVICIO_COLORES[key]) return AG_SERVICIO_COLORES[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++){
    hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
  }
  return AG_PALETA_EXTRA[Math.abs(hash) % AG_PALETA_EXTRA.length];
}


/* ---------- Vista principal ---------- */
function viewAgenda(){
  const todayStr = hoy();
  /*const salaEspera = state.citas.filter(c => (c.fecha_inicio||"").slice(0,10) === todayStr && ["Confirmada","En sala de espera","En consulta"].includes(c.estado));*/
  const salaEspera = state.citas.filter(c =>
  toClinicDateISO(c.fecha_inicio) === todayStr &&
  ["Confirmada","En sala de espera","En consulta"].includes(c.estado)
  );
  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Agenda Médica, Sala de Espera y Consultorios</h1>
        <p class="page-sub">Programación interactiva de citas, cirugías, grooming y disponibilidad por sala</p>
      </div>
      <div class="fila">
        <button class="btn" onclick="openConsultorioModal()"><i data-lucide="door-open"></i> Consultorios (${state.consultorios.length})</button>
        <button class="btn pri" onclick="openCitaModal()"><i data-lucide="calendar-plus"></i> Nueva Cita</button>
      </div>
    </div>

    <div class="grid-2" style="grid-template-columns:2fr 1fr;align-items:start">
      <div class="card">
        <div class="card-body"><div id="fc-calendar"></div></div>
      </div>

      <div style="display:grid;gap:16px">
        <div id="ag-solicitudes" hidden></div>
        <div class="card">
          <div class="card-head">
            <span class="card-title">Sala de Espera Hoy (${salaEspera.length})</span>
            <span class="badge b-warn">Tiempo real</span>
          </div>
          <div class="card-body" style="display:grid;gap:10px">
            ${salaEspera.length ? salaEspera.map(c => `
              <div style="border:1px solid var(--saas-border);border-radius:10px;padding:12px;background:#f8fafc">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong>${esc(c.mascota_nombre)}</strong>
                  <span class="badge ${c.estado==="En consulta"?"b-teal":c.estado==="En sala de espera"?"b-warn":"b-info"}">${esc(c.estado)}</span>
                </div>
                <div style="font-size:.8rem;color:#64748b;margin:3px 0 8px">${c.fecha_inicio ? toClinicDateTimeLocal(c.fecha_inicio).slice(11, 16) : ""} · ${esc(c.tipo_servicio)} · ${esc(c.consultorio || "Sin consultorio")}</div>
                <div class="fila">
                  ${c.estado==="Confirmada" ? `<button class="btn sm" onclick="cambiarEstadoCita('${c.id}','En sala de espera')">Pasar a Sala</button>` : ""}
                  ${c.estado!=="En consulta" ? `<button class="btn sm sec" onclick="cambiarEstadoCita('${c.id}','En consulta')">Atender</button>` : ""}
                  <button class="btn sm pri" onclick="cambiarEstadoCita('${c.id}','Completada')">Finalizar</button>
                </div>
              </div>
            `).join("") : `<p style="color:#64748b;font-size:.86rem;margin:0">No hay pacientes en sala de espera en este momento.</p>`}
          </div>
        </div>

        <div class="card">
          <div class="card-head"><span class="card-title">Consultorios y Recursos</span></div>
          <div class="card-body" style="display:grid;gap:8px">
            ${state.consultorios.length ? state.consultorios.map(r => {
              const est = estadoEfectivoConsultorio(r);
              return `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid #f1f5f9;border-radius:8px">
                <span style="font-weight:600;font-size:.86rem">${esc(r.nombre)}</span>
                <span class="badge ${badgeClaseConsultorio(est)}">${esc(est)}</span>
              </div>`;
            }).join("") : `<p style="color:#64748b;font-size:.86rem;margin:0">Aún no has creado consultorios. Usa el botón <strong>Consultorios</strong> para agregarlos.</p>`}
          </div>
        </div>
      </div>
    </div>
  `;

  agCargarSolicitudes();
  const calEl = $("fc-calendar");
  if (calEl && window.FullCalendar){
    if (fcInstance) fcInstance.destroy();
   /* const colorMap = { Consulta: "#0d9488", Vacunación: "#2563eb", Cirugía: "#dc2626", Peluquería: "#d97706", Control: "#7c3aed" };
    fcInstance = new FullCalendar.Calendar(calEl, {
      initialView: "timeGridWeek",
      locale: "es",
      headerToolbar: { left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,timeGridDay" },
      businessHours: agBusinessHours(),
      slotMinTime: agSlotRange().min,
      slotMaxTime: agSlotRange().max,
      slotDuration: agSlotDuration(),
      buttonText: { today: "Hoy", month: "Mes", week: "Semana", day: "Día" },
      allDayText: "Todo el día",
      height: 620,
      selectable: true,
      events: state.citas.map(c => ({
        id: c.id,
        title: `${c.mascota_nombre || "Paciente"} · ${c.tipo_servicio}`,
        start: c.fecha_inicio,
        end: agFinDesdeInicio(c.fecha_inicio, agDuracionMin(c.tipo_servicio)),
        backgroundColor: colorMap[c.tipo_servicio] || "#0d9488",
        borderColor: colorMap[c.tipo_servicio] || "#0d9488"
      })),
      dateClick: info => openCitaModal(null, info.dateStr.slice(0,16)),
      eventClick: info => openCitaModal(info.event.id)
    });*/

    fcInstance = new FullCalendar.Calendar(calEl, {
      initialView: "timeGridWeek",
      timeZone: "local",
      locale: "es",
      headerToolbar: { left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,timeGridDay" },
      businessHours: agBusinessHours(),
      slotMinTime: agSlotRange().min,
      slotMaxTime: agSlotRange().max,
      slotDuration: agSlotDuration(),
      buttonText: { today: "Hoy", month: "Mes", week: "Semana", day: "Día" },
      allDayText: "Todo el día",
      height: 620,
      selectable: true,
      events: state.citas.map(c => {
        const dtIni = parseInClinicTZ(c.fecha_inicio);
        const dtFinDB = c.fecha_fin ? parseInClinicTZ(c.fecha_fin) : null;
        const dtFin = (dtFinDB && !isNaN(dtFinDB) && dtFinDB > dtIni)
          ? dtFinDB
          : (!isNaN(dtIni) ? new Date(dtIni.getTime() + agDuracionMin(c.tipo_servicio) * 60000) : null);
        /*return {
          id: c.id,
          title: `${c.mascota_nombre || "Paciente"} · ${c.tipo_servicio}`,
          start: !isNaN(dtIni) ? toClinicDateTimeLocal(dtIni) : "",
          end: (dtFin && !isNaN(dtFin)) ? toClinicDateTimeLocal(dtFin) : undefined,
          backgroundColor: colorMap[c.tipo_servicio] || "#0d9488",
          borderColor: colorMap[c.tipo_servicio] || "#0d9488"
        };*/
        const evColor = agColorServicio(c.tipo_servicio);
        return {
          id: c.id,
          title: `${c.mascota_nombre || "Paciente"} · ${c.tipo_servicio}`,
          start: !isNaN(dtIni) ? toClinicDateTimeLocal(dtIni) : "",
          end: (dtFin && !isNaN(dtFin)) ? toClinicDateTimeLocal(dtFin) : undefined,
          backgroundColor: evColor,
          borderColor: evColor
        };
      }),
      dateClick: info => {
        const raw = String(info.dateStr || "");
        const startDef = raw.length === 10
          ? `${raw}T${(agInicioPorDefecto() || "").slice(11, 16) || "09:00"}`
          : raw.slice(0, 16);
        openCitaModal(null, startDef);
      },
      eventClick: info => openCitaModal(info.event.id)
    });

    fcInstance.render();
  }
}

async function cambiarEstadoCita(id, estado){
  const cita = state.citas.find(x => String(x.id) === String(id));
  if (!cita) return;
  if (estado === "En consulta"){
    const cons = (state.consultorios || []).find(r => agNormNombre(r.nombre) === agNormNombre(cita.consultorio));
    if (cons && cons.estado === "Mantenimiento"){
      toast(`El consultorio "${cons.nombre}" está en mantenimiento. Asigna otro consultorio antes de pasar a consulta.`, true);
      return;
    }
    const enCurso = agBuscarCitaEnConsulta(cita.consultorio, cita.id);
    if (enCurso){
      toast(`El consultorio "${cita.consultorio}" ya está ocupado con otra cita en consulta (${enCurso.mascota_nombre || "paciente"}).`, true);
      return;
    }
  }
  try {
    await db.update("citas", id, { estado });
    log("Cambió estado cita", "citas", `${id} -> ${estado}`);
    await syncAllData();
    await sincronizarEstadoConsultorios();
    renderSaas();
    toast(`Cita marcada como: ${estado}`);
  } catch (err){
    toast("No se pudo cambiar el estado de la cita: " + (err?.message || "error"), true);
  }
}

/* ---------- Modal de Consultorios y Salas Clínicas ---------- */
function renderConsultorioModalList(){
  const cont = $("cons-modal-list");
  if (!cont) return;
  if (!state.consultorios.length){
    cont.innerHTML = `<p style="color:#64748b;margin:0">Aún no has creado consultorios personalizados.</p>`;
    return;
  }
  cont.innerHTML = state.consultorios.map(c => {
    const est = estadoEfectivoConsultorio(c);
    const ocupado = est === "Ocupado";
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 12px;border:1px solid #e2e8f0;border-radius:8px;${ocupado ? "background:#f8fafc;opacity:.7;" : ""}">
        <strong style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${ocupado ? "color:#64748b;" : ""}">${esc(c.nombre)}</strong>
        <div class="fila" style="flex-wrap:nowrap;gap:8px">
          <select data-cons-estado="${esc(c.id)}" aria-label="Estado de ${esc(c.nombre)}" ${ocupado ? "disabled" : ""} style="width:auto;min-width:138px;${ocupado ? "cursor:not-allowed;" : ""}">
            ${ocupado
              ? `<option value="Ocupado" selected>Ocupado</option>`
              : `<option value="Disponible" ${est === "Disponible" ? "selected" : ""}>Disponible</option>
                 <option value="Mantenimiento" ${est === "Mantenimiento" ? "selected" : ""}>Mantenimiento</option>`
            }
          </select>
          <button type="button" class="btn sm pel" data-cons-del="${esc(c.id)}" ${ocupado ? 'disabled title="No se puede eliminar mientras está ocupado" style="cursor:not-allowed;opacity:.55"' : ""}>Eliminar</button>
        </div>
      </div>
    `;
  }).join("");
}

function openConsultorioModal(){
  openModal({
    title: "Consultorios y Salas Clínicas",
    bodyHTML: `
      <form id="f-cons-sala" style="margin-bottom:14px">
        <label for="cons-nombre-inp" style="display:block;font-weight:600;font-size:.86rem;margin-bottom:6px">Nombre del consultorio</label>
        <div class="fila" style="gap:8px">
          <input type="text" id="cons-nombre-inp" name="nombre" placeholder="Ej. Consultorio 2 - Ecografía" required style="flex:1">
          <button type="submit" class="btn pri">Agregar</button>
        </div>
      </form>
      <div id="cons-modal-list" style="display:grid;gap:8px"></div>
    `
  });

  renderConsultorioModalList();

  // Autocorrige en BD si hubiera algún consultorio desfasado frente a las citas actuales
  const desfasado = state.consultorios.some(r => (r.estado === "Ocupado") !== Boolean(agBuscarCitaEnConsulta(r.nombre)));
  if (desfasado){
    sincronizarEstadoConsultorios().then(cambio => {
      if (cambio){ renderConsultorioModalList(); renderSaas(); }
    }).catch(() => {});
  }

  const listEl = $("cons-modal-list");
  listEl.addEventListener("change", async e => {
    const sel = e.target.closest("select[data-cons-estado]");
    if (!sel || sel.disabled) return;
    await cambiarEstadoConsultorio(sel.dataset.consEstado, sel.value);
  });
  listEl.addEventListener("click", async e => {
    const btn = e.target.closest("button[data-cons-del]");
    if (!btn || btn.disabled) return;
    await delConsultorio(btn.dataset.consDel);
  });

  $("f-cons-sala").onsubmit = async e => {
    e.preventDefault();
    const inp = $("cons-nombre-inp");
    const nombre = (inp.value || "").trim().replace(/\s+/g, " ");
    if (!nombre){
      toast("Escribe el nombre del consultorio.", true);
      inp.focus();
      return;
    }
    const yaExiste = state.consultorios.some(c => agNormNombre(c.nombre) === agNormNombre(nombre));
    if (yaExiste){
      toast(`El consultorio "${nombre}" ya existe.`, true);
      inp.focus();
      inp.select();
      return;
    }
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await db.insert("consultorios", { nombre, estado: "Disponible" });
      await syncAllData();
      renderSaas();
      renderConsultorioModalList();
      e.target.reset();
      inp.focus();
      toast("Consultorio agregado.");
    } catch (err){
      toast("No se pudo agregar el consultorio: " + (err?.message || "error"), true);
    } finally {
      if (btn) btn.disabled = false;
    }
  };
}

async function cambiarEstadoConsultorio(id, nuevoEstado){
  const cons = state.consultorios.find(r => String(r.id) === String(id));
  if (!cons) return;
  if (consultorioEstaOcupado(cons)){
    toast("Este consultorio está ocupado en consulta y no se puede cambiar su estado.", true);
    renderConsultorioModalList();
    return;
  }
  if (nuevoEstado !== "Disponible" && nuevoEstado !== "Mantenimiento"){
    toast("El estado Ocupado se asigna automáticamente cuando hay un paciente en consulta.", true);
    renderConsultorioModalList();
    return;
  }
  try {
    await db.update("consultorios", id, { estado: nuevoEstado });
    await syncAllData();
    renderSaas();
    renderConsultorioModalList();
    toast(`Consultorio "${cons.nombre}" marcado como ${nuevoEstado}.`);
  } catch (err){
    renderConsultorioModalList();
    toast("No se pudo actualizar el estado del consultorio: " + (err?.message || "error"), true);
  }
}

async function delConsultorio(id){
  const cons = state.consultorios.find(r => String(r.id) === String(id));
  if (!cons) return;
  if (consultorioEstaOcupado(cons)){
    toast("No se puede eliminar un consultorio que está ocupado.", true);
    return;
  }
  openAgConfirm({
    title: "Eliminar consultorio",
    message: `¿Seguro que deseas eliminar el consultorio "${cons.nombre}"? Esta acción no se puede deshacer.`,
    confirmText: "Eliminar",
    confirmClass: "btn pel",
    busyText: "Eliminando…",
    onConfirm: async () => {
      const actual = state.consultorios.find(r => String(r.id) === String(id));
      if (!actual){
        throw new Error("Este consultorio ya no existe.");
      }
      if (consultorioEstaOcupado(actual)){
        renderConsultorioModalList();
        throw new Error("No se puede eliminar un consultorio que está ocupado.");
      }
      try {
        await db.remove("consultorios", id);
      } catch (err){
        throw new Error("No se pudo eliminar el consultorio: " + (err?.message || "error"));
      }
      try {
        await syncAllData();
        renderSaas();
        renderConsultorioModalList();
        toast("Consultorio eliminado.");
      } catch (refreshErr){
        toast("El consultorio se eliminó, pero no se pudo actualizar la lista: " + (refreshErr?.message || "error"), true);
      }
    }
  });
}

/* ---------- Modal de Citas (diseño con pestañas: Paciente Registrado / Nuevo Paciente) ----------
   Depende de consulta-modal.js: cqNorm, cqDigits, cqParseEdad, cqBuscarPropietario, cqEspecies */
let ct = { modo: "existente", petId: null, sexo: "Macho" };

function ctPintarPaciente(){
  const m = (state.mascotas || []).find(x => String(x.id) === String(ct.petId));
  const card = $("ct-card"), q = $("ct-q");
  if (!m){ card.hidden = true; q.parentElement.hidden = false; return; }
  q.parentElement.hidden = true;
  card.hidden = false;
  card.innerHTML = `
    <div class="cq-card-ava">${esc((m.nombre || "?")[0].toUpperCase())}</div>
    <div class="cq-card-info">
      <strong>${esc(m.nombre)}</strong>
      <span>${esc([m.especie, m.raza].filter(Boolean).join(" · "))}${m.sexo ? ` · ${esc(m.sexo)}` : ""}</span>
      <span>Propietario: ${esc(m.duenio_nombre || "—")}${m.duenio_telefono ? ` · ${esc(m.duenio_telefono)}` : ""}</span>
      ${m.notas ? `<span class="cq-alerta">⚠ ${esc(m.notas)}</span>` : ""}
    </div>
    <button type="button" class="btn sm" data-ct-cambiar>Cambiar</button>`;
}

function ctCambiarModo(modo){
  ct.modo = modo;
  document.querySelectorAll(".ct-tab").forEach(b => b.setAttribute("aria-selected", String(b.dataset.ctModo === modo)));
  $("ct-existente").hidden = modo !== "existente";
  $("ct-nuevo").hidden = modo !== "nuevo";
  $("ct-aviso").hidden = modo !== "nuevo";
  $("ct-t1").textContent = modo === "nuevo" ? "1. Datos de la Mascota Nueva y Tutor" : "1. Paciente";
  setTimeout(() => (modo === "nuevo" ? $("ct-n-nombre") : $("ct-q"))?.focus(), 30);
}

function ctEnlazarPaciente(){
  const dlg = $("dlg-saas");

  const tabs = dlg.querySelector(".ct-tabs");
  if (tabs) tabs.onclick = e => {
    const b = e.target.closest("[data-ct-modo]");
    if (b) ctCambiarModo(b.dataset.ctModo);
  };
  dlg.querySelectorAll("[data-ct-sexo]").forEach(b => b.onclick = () => {
    ct.sexo = b.dataset.ctSexo;
    dlg.querySelectorAll("[data-ct-sexo]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  });

  /* Edad / fecha de nacimiento con ayuda en vivo */
  const edad = $("ct-n-edad");
  if (edad) edad.oninput = () => {
    const r = cqParseEdad(edad.value);
    const h = $("ct-edad-help");
    h.className = "cq-help" + (r?.error ? " err" : "");
    h.textContent = !r ? "" : r.error || r.label;
  };

  /* Aviso de propietario existente */
  const avisoProp = () => {
    const p = cqBuscarPropietario({ nombre: $("ct-n-prop").value, telefono: $("ct-phone-input")?.value, identificacion: $("ct-n-ident").value });
    $("ct-prop-help").textContent = p && $("ct-n-prop").value.trim() ? `Propietario ya registrado: se usará ${p.nombre}.` : "";
  };
  ["ct-n-prop", "ct-n-ident", "ct-phone-input"].forEach(id => $(id)?.addEventListener("input", avisoProp));

  /* Buscador de paciente registrado */
  const q = $("ct-q"), res = $("ct-results");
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
  const elegir = id => { ct.petId = String(id); res.hidden = true; q.value = ""; ctPintarPaciente(); };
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
  $("ct-card").onclick = e => {
    if (e.target.closest("[data-ct-cambiar]")){ ct.petId = null; ctPintarPaciente(); q.focus(); }
  };
  dlg.addEventListener("click", e => {
    if (!res.hidden && !e.target.closest(".cq-search")) res.hidden = true;
  });
}

function openCitaModal(id = null, defaultStart = ""){
  const c = id ? state.citas.find(x => String(x.id) === String(id)) : null;
  if (!agAntesDeAbrirCita(c)) return false;
  const startVal = c?.fecha_inicio
    ? toClinicDateTimeLocal(c.fecha_inicio)
    : (defaultStart || agInicioPorDefecto());

  const consultorios = state.consultorios || [];
  const mostrarBuscador = consultorios.length > 5;
  const inicialCons = c?.consultorio || "";
  const textoInicial = inicialCons
    ? inicialCons
    : (consultorios.length ? "Seleccionar consultorio…" : "Primero crea un consultorio");
  const especies = cqEspecies();
  const editando = Boolean(c);
  const petInicial = c && (state.mascotas || []).some(m => String(m.id) === String(c.mascota_id)) ? String(c.mascota_id) : null;
  ct = { modo: "existente", petId: petInicial, sexo: "Macho" };

  openModal({
    title: c ? "Editar / Gestionar Cita" : "Programar Nueva Cita",
    size: "xl",
    bodyHTML: `
      <p class="cq-sub">${editando ? "Modifica los datos de la cita o cambia su estado" : "Agenda la cita de un paciente existente o ingresa uno nuevo en el acto"}</p>

      ${editando ? "" : `
      <div class="cq-tabs ct-tabs" role="tablist">
        <button type="button" role="tab" class="cq-tab ct-tab" data-ct-modo="existente" aria-selected="true">
          <strong><i data-lucide="search"></i> Paciente Registrado</strong><small>Buscar mascota registrada en el sistema</small>
        </button>
        <button type="button" role="tab" class="cq-tab ct-tab" data-ct-modo="nuevo" aria-selected="false">
          <strong><i data-lucide="paw-print"></i> Nuevo Paciente (Alta Rápida)</strong><small>Registrar nueva mascota y propietario en el acto</small>
        </button>
      </div>

      <div class="cq-aviso" id="ct-aviso" hidden>
        <i data-lucide="lightbulb"></i>
        <span><strong>Modo Alta Rápida:</strong> el sistema creará simultáneamente la ficha de la mascota, el propietario y la cita en un solo paso.</span>
      </div>`}

      <form id="f-cita" novalidate>
        <div class="cq-cols">

          <!-- COLUMNA 1: PACIENTE -->
          <section class="cq-panel">
            <h4 id="ct-t1">1. Paciente</h4>

            <div id="ct-existente">
              <div class="cq-search">
                <label>Buscar paciente *</label>
                <input id="ct-q" autocomplete="off" placeholder="Nombre de la mascota, propietario o microchip…">
                <div class="cq-results" id="ct-results" role="listbox" hidden></div>
              </div>
              <div class="cq-card" id="ct-card" hidden></div>
            </div>

            <div id="ct-nuevo" hidden>
              <div class="cq-g2">
                <div><label>Nombre de la Mascota <b>*</b></label><input id="ct-n-nombre" maxlength="60"></div>
                <div><label>Especie <b>*</b></label>
                  <select id="ct-n-especie">${especies.map(e => `<option>${esc(e)}</option>`).join("")}</select></div>
                <div><label>Raza</label><input id="ct-n-raza" maxlength="60"></div>
                <div><label>Sexo</label>
                  <div class="cq-seg" role="group">
                    <button type="button" data-ct-sexo="Macho" aria-pressed="true">♂ Macho</button>
                    <button type="button" data-ct-sexo="Hembra" aria-pressed="false">♀ Hembra</button>
                  </div></div>
              </div>
              <div class="cq-mt"><label>Edad / F. Nacimiento</label>
                <input id="ct-n-edad" placeholder="Ej. 2 años, 8 meses o 12/04/2024" maxlength="40">
                <div class="cq-help" id="ct-edad-help"></div></div>
              <div class="cq-mt"><label>Nombre del Propietario <b>*</b></label><input id="ct-n-prop" maxlength="100"></div>
              <div class="cq-g2 cq-mt">
                <div><label>Teléfono / WhatsApp <b>*</b></label>${buildPhoneIntlHTML("ct", "")}</div>
                <div><label>Identificación / Cédula</label><input id="ct-n-ident" inputmode="numeric" maxlength="20"></div>
              </div>
              <div class="cq-help" id="ct-prop-help"></div>
              <div class="cq-mt"><label>Alergias / Notas médicas</label>
                <textarea id="ct-n-notas" rows="3" maxlength="500" placeholder="Ej. Alérgico a penicilina, ninguna conocida…"></textarea></div>
            </div>
          </section>

          <!-- COLUMNA 2: DATOS DE LA CITA -->
          <section class="cq-panel">
            <h4>2. Datos de la Cita</h4>
            <div class="cq-g2">
              <div>
                <label>Tipo de Servicio *</label>
                <select name="tipo_servicio">
                  ${AGENDA_TIPOS_CITA.map(s => `<option ${c?.tipo_servicio===s?"selected":""}>${s}</option>`).join("")}
                </select>
              </div>
              <div>
                <label>Estado de la Cita</label>
                <select name="estado">
                  ${["Confirmada","En sala de espera","En consulta","Completada","Cancelada"].map(s => `<option ${c?.estado===s?"selected":""}>${s}</option>`).join("")}
                </select>
              </div>
              <div><label>Fecha y Hora Inicio *</label><input type="datetime-local" name="fecha_inicio" value="${startVal}" required><div id="cita-info" class="cl-field-help"></div></div>
              <div>
                <label>Veterinario Asignado</label>
                <select name="veterinario">
                  ${agVeterinariosOptionsHTML(c?.veterinario)}
                </select>
              </div>
            </div>

            <div class="cq-mt">
              <label>Consultorio / Sala *</label>
              <div id="cons-dd-wrap" class="cl-ms-wrap" style="position:relative">
                <input type="hidden" name="consultorio" id="cita-consultorio-val" value="${esc(inicialCons)}">
                <button type="button" id="cons-dd-trigger" class="cl-ms-trigger" aria-haspopup="listbox" aria-expanded="false" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;${consultorios.length ? "" : "color:#94a3b8;"}">
                  <span id="cons-dd-label" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${!inicialCons ? "color:#64748b;" : ""}">${esc(textoInicial)}</span>
                  <i data-lucide="chevron-down" style="width:16px;height:16px;color:#64748b;flex-shrink:0"></i>
                </button>
                <div id="cons-dd-menu" class="cl-ms-dropdown" hidden style="position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:40;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 28px rgba(15,23,42,.14);padding:8px;display:grid;gap:6px">
                  ${mostrarBuscador ? `<input type="search" id="cons-dd-search" placeholder="Buscar consultorio..." autocomplete="off" style="width:100%;box-sizing:border-box">` : ""}
                  <div id="cons-dd-list" role="listbox" style="max-height:210px;overflow-y:auto;display:grid;gap:4px"></div>
                </div>
              </div>
              <div id="cons-dd-msg" class="cl-field-help" style="color:#dc2626"></div>
            </div>

            <div class="cq-mt"><label>Motivo / Notas de la Cita</label>
              <textarea name="motivo" rows="4" placeholder="Ej. Control general, vacunación, decaimiento…">${esc(c?.motivo || "")}</textarea></div>
          </section>
        </div>
      </form>
    `,
    footHTML: `
      <div class="cq-foot">
        ${c ? `<button type="button" class="btn pel" onclick="eliminarCita('${c.id}')">Eliminar Cita</button>` : ""}
        <div class="cq-btns">
          <button type="button" class="btn" onclick="closeModal()">Cancelar</button>
          <button type="submit" form="f-cita" class="btn pri" id="ct-guardar"><i data-lucide="save"></i> Guardar Cita</button>
        </div>
      </div>
    `
  });
  $("ds-title").innerHTML = `<span class="cq-title"><i data-lucide="calendar-plus"></i> ${c ? "Editar / Gestionar Cita" : "Programar Nueva Cita"}</span>`;
  if (typeof icons === "function") icons();
  initPhoneIntlWidget("ct");
  ctEnlazarPaciente();
  ctPintarPaciente();
  if (!editando && !(state.mascotas || []).length) ctCambiarModo("nuevo");
  const form = $("f-cita");
  const consWrap = $("cons-dd-wrap");
  const consTrigger = $("cons-dd-trigger");
  const consLabel = $("cons-dd-label");
  const consMenu = $("cons-dd-menu");
  const consList = $("cons-dd-list");
  const consInput = $("cita-consultorio-val");
  const consSearch = $("cons-dd-search");
  const consMsg = $("cons-dd-msg");

  if (!agConsDocBound){
    agConsDocBound = true;
    document.addEventListener("click", e => {
      const menu = $("cons-dd-menu");
      const wrap = $("cons-dd-wrap");
      const tgl = $("cons-dd-trigger");
      if (menu && !menu.hidden && wrap && !wrap.contains(e.target)){
        menu.hidden = true;
        if (tgl) tgl.setAttribute("aria-expanded", "false");
      }
    });
  }

  const getRangoActual = () => {
    const start = form.elements.fecha_inicio.value;
    const tipo = form.elements.tipo_servicio.value;
    const end = agFinDesdeInicio(start, agDuracionMin(tipo));
    return { start, end, estado: form.elements.estado.value };
  };

  const renderConsDropdown = () => {
    if (!consultorios.length){
      consList.innerHTML = `<div style="padding:8px 10px;font-size:.84rem;color:#64748b">Primero crea un consultorio desde el botón <strong>Consultorios</strong>.</div>`;
      return;
    }
    const { start, end, estado } = getRangoActual();
    const q = consSearch ? agNormBusqueda(consSearch.value) : "";
    const filtrados = consultorios.filter(r => !q || agNormBusqueda(r.nombre).includes(q));
    if (!filtrados.length){
      consList.innerHTML = `<div style="padding:8px 10px;font-size:.84rem;color:#64748b">Sin coincidencias para "${esc(consSearch.value.trim())}".</div>`;
      return;
    }
    const selKey = agNormNombre(consInput.value);
    const esLibre = AG_ESTADOS_LIBRES.includes(estado);

    consList.innerHTML = filtrados.map(r => {
      const enMant = r.estado === "Mantenimiento";
      const choque = (!esLibre && !enMant) ? agBuscarChoqueConsultorio({ start, end, consultorio: r.nombre, excludeId: c?.id }) : null;
      const enConsultaAhora = (!esLibre && !enMant && estado === "En consulta") ? agBuscarCitaEnConsulta(r.nombre, c?.id) : null;
      const inactivo = enMant || Boolean(choque) || Boolean(enConsultaAhora);
      const selected = selKey && selKey === agNormNombre(r.nombre);

      let badgeHTML = `<span class="badge b-ok">Disponible</span>`;
      let detalle = "";
      if (enMant){
        badgeHTML = `<span class="badge b-warn">Mantenimiento</span>`;
      } else if (choque){
        badgeHTML = `<span class="badge b-err">No disponible</span>`;
        detalle = `Cita a las ${choque.fecha_inicio ? toClinicDateTimeLocal(choque.fecha_inicio).slice(11, 16) : ""} · ${choque.mascota_nombre || "paciente"}`;
      } else if (enConsultaAhora){
        badgeHTML = `<span class="badge b-err">Ocupado ahora</span>`;
        detalle = `En consulta · ${enConsultaAhora.mascota_nombre || "paciente"}`;
      } else if (estadoEfectivoConsultorio(r) === "Ocupado"){
        badgeHTML = `<span class="badge b-ok">Libre en este horario</span>`;
      }

      return `
        <button type="button" role="option" aria-selected="${selected ? "true" : "false"}" data-cons-opt="${esc(r.nombre)}" ${inactivo ? "disabled" : ""}
          style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:8px 10px;border:1px solid ${selected ? "#99f6e4" : "transparent"};border-radius:8px;background:${inactivo ? "#f8fafc" : (selected ? "#f0fdfa" : "#fff")};color:${inactivo ? "#94a3b8" : "inherit"};cursor:${inactivo ? "not-allowed" : "pointer"};opacity:${inactivo ? ".72" : "1"};">
          <span style="min-width:0;display:grid;gap:2px">
            <span style="font-weight:${selected ? "700" : "600"};font-size:.86rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.nombre)}</span>
            ${detalle ? `<span style="font-size:.74rem;color:#64748b">${esc(detalle)}</span>` : ""}
          </span>
          <span style="flex-shrink:0">${badgeHTML}</span>
        </button>
      `;
    }).join("");
  };

  const validarSeleccionActual = () => {
    consMsg.textContent = "";
    const actual = consInput.value;
    if (!actual){
      if (!consultorios.length) consMsg.textContent = "Crea al menos un consultorio desde el botón Consultorios.";
      return;
    }
    const { start, end, estado } = getRangoActual();
    if (AG_ESTADOS_LIBRES.includes(estado)) return;

    const reg = consultorios.find(r => agNormNombre(r.nombre) === agNormNombre(actual));
    if (reg && reg.estado === "Mantenimiento"){
      consInput.value = "";
      consLabel.textContent = "Seleccionar consultorio…";
      consLabel.style.color = "#64748b";
      consMsg.textContent = `"${reg.nombre}" está en mantenimiento. Selecciona otro consultorio.`;
      return;
    }
    const choque = agBuscarChoqueConsultorio({ start, end, consultorio: actual, excludeId: c?.id });
    if (choque){
      consInput.value = "";
      consLabel.textContent = "Seleccionar consultorio…";
      consLabel.style.color = "#64748b";
      consMsg.textContent = `"${actual}" ya tiene una cita el ${fechaHora(choque.fecha_inicio)}. Selecciona otro consultorio u horario.`;
      return;
    }
    if (estado === "En consulta"){
      const enCurso = agBuscarCitaEnConsulta(actual, c?.id);
      if (enCurso){
        consInput.value = "";
        consLabel.textContent = "Seleccionar consultorio…";
        consLabel.style.color = "#64748b";
        consMsg.textContent = `"${actual}" ya está ocupado en consulta (${enCurso.mascota_nombre || "paciente"}).`;
      }
    }
  };

  const cerrarMenuCons = () => {
    consMenu.hidden = true;
    consTrigger.setAttribute("aria-expanded", "false");
  };

  consTrigger.addEventListener("click", () => {
    const abrir = consMenu.hidden;
    if (abrir){
      renderConsDropdown();
      consMenu.hidden = false;
      consMenu.style.top = "calc(100% + 4px)";
      consMenu.style.bottom = "auto";
      consTrigger.setAttribute("aria-expanded", "true");
      // Si no cabe abajo dentro del modal, lo abre hacia arriba
      const dlgBody = $("ds-body");
      const limitBottom = dlgBody ? dlgBody.getBoundingClientRect().bottom : window.innerHeight;
      const rect = consWrap.getBoundingClientRect();
      if (limitBottom - rect.bottom < 220 && rect.top > 240){
        consMenu.style.top = "auto";
        consMenu.style.bottom = "calc(100% + 4px)";
      }
      if (consSearch){
        consSearch.value = "";
        renderConsDropdown();
        consSearch.focus();
      }
    } else {
      cerrarMenuCons();
    }
  });

  if (consSearch){
    consSearch.addEventListener("input", renderConsDropdown);
    consSearch.addEventListener("keydown", e => {
      if (e.key === "Escape"){
        e.preventDefault();
        e.stopPropagation();
        cerrarMenuCons();
        consTrigger.focus();
      }
    });
  }

  consList.addEventListener("click", e => {
    const btn = e.target.closest("button[data-cons-opt]");
    if (!btn || btn.disabled) return;
    consInput.value = btn.dataset.consOpt;
    consLabel.textContent = btn.dataset.consOpt;
    consLabel.style.color = "";
    consMsg.textContent = "";
    cerrarMenuCons();
  });

  const refrescarDisponibilidad = () => {
    agActualizarInfoCita();
    validarSeleccionActual();
    if (!consMenu.hidden) renderConsDropdown();
  };

  form.addEventListener("input", e => {
    if (e.target === consSearch) return;
    refrescarDisponibilidad();
  });
  form.addEventListener("change", refrescarDisponibilidad);
  refrescarDisponibilidad();

  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const start = fd.get("fecha_inicio");
    const tipo = fd.get("tipo_servicio");
    const vet = fd.get("veterinario");
    const estado = fd.get("estado");
    const consultorio = (consInput.value || "").trim();
    const end = agFinDesdeInicio(start, agDuracionMin(tipo));

    /* ----- Validación del paciente ----- */
    let nuevo = null;
    if (ct.modo === "existente"){
      if (!ct.petId){
        toast("Selecciona un paciente o cambia a «Nuevo Paciente».", true);
        $("ct-q")?.focus();
        return;
      }
    } else {
      const nombre = $("ct-n-nombre").value.trim();
      const prop = $("ct-n-prop").value.trim();
      const tel = $("ct-phone-input").value.trim();
      if (!nombre){ toast("El nombre de la mascota es obligatorio.", true); $("ct-n-nombre").focus(); return; }
      if (!prop){ toast("El nombre del propietario es obligatorio.", true); $("ct-n-prop").focus(); return; }
      const dialSolo = /^\+\d{1,4}$/.test(tel);
      if (!tel || dialSolo || cqDigits(tel).length < 8){
        toast("Ingresa un teléfono / WhatsApp válido.", true); $("ct-phone-input").focus(); return;
      }
      const edad = cqParseEdad($("ct-n-edad").value);
      if (edad?.error){ toast(edad.error, true); $("ct-n-edad").focus(); return; }
      nuevo = { nombre, prop, tel, edad };
    }

    /* ----- Validación de la cita (sin tocar la base de datos todavía) ----- */
    if (!start){
      toast("Indica la fecha y hora de la cita.", true);
      return;
    }
    if (!consultorios.length){
      toast("Primero crea un consultorio desde el botón Consultorios.", true);
      return;
    }
    if (!consultorio){
      toast("Selecciona un consultorio o sala.", true);
      return;
    }
    if (!AG_ESTADOS_LIBRES.includes(estado)){
      const consReg = consultorios.find(r => agNormNombre(r.nombre) === agNormNombre(consultorio));
      if (consReg && consReg.estado === "Mantenimiento"){
        toast(`El consultorio "${consReg.nombre}" está en mantenimiento y no puede seleccionarse.`, true);
        return;
      }
      const choqueCons = agBuscarChoqueConsultorio({ start, end, consultorio, excludeId: c?.id });
      if (choqueCons){
        toast(`El consultorio "${consultorio}" ya tiene una cita el ${fechaHora(choqueCons.fecha_inicio)} (${choqueCons.mascota_nombre || "paciente"}) que se cruza con este horario.`, true);
        return;
      }
      if (estado === "En consulta"){
        const enCurso = agBuscarCitaEnConsulta(consultorio, c?.id);
        if (enCurso){
          toast(`El consultorio "${consultorio}" ya está ocupado con otra cita en consulta (${enCurso.mascota_nombre || "paciente"}).`, true);
          return;
        }
      }
    }

    const choque = agBuscarSolapamiento({ start, end, veterinario: vet, excludeId: c?.id });
    if (choque){
      toast(`${vet} ya tiene una cita a las ${toClinicDateTimeLocal(choque.fecha_inicio).slice(11, 16)} (${choque.mascota_nombre || "paciente"}) que se cruza con este horario.`, true);
      return;
    }
    if (!agDentroDeHorario(start, end) && !confirm("La cita queda fuera del horario de atención configurado. ¿Agendarla de todos modos?")) return;

    const fechaInicioISO = toDBISO(start);
    const fechaFinISO = toDBISO(end);
    if (!fechaInicioISO || !fechaFinISO){
      toast("Fecha u hora de la cita inválida.", true);
      return;
    }

    const submitBtn = $("ct-guardar");
    if (submitBtn) submitBtn.disabled = true;
    const creados = { propietario: null, mascota: null };   // para revertir si algo falla
    let citaGuardada = false;

    try {
      let petId = ct.petId;
      let mascota = (state.mascotas || []).find(m => String(m.id) === String(petId)) || null;
      let duenioNombre = mascota?.duenio_nombre || "";
      let duenioTel = mascota?.duenio_telefono || "";

      /* ----- Alta rápida: propietario + mascota ----- */
      if (nuevo){
        const ident = $("ct-n-ident").value.trim();
        let propietario = cqBuscarPropietario({ nombre: nuevo.prop, telefono: nuevo.tel, identificacion: ident });

        const duplicada = (state.mascotas || []).find(m =>
          cqNorm(m.nombre) === cqNorm(nuevo.nombre) &&
          cqNorm(m.duenio_nombre) === cqNorm(propietario?.nombre || nuevo.prop));

        if (duplicada){
          if (!confirm(`Ya existe el paciente «${duplicada.nombre}» de ${duplicada.duenio_nombre}.\n\nAceptar: agendar la cita en esa ficha.\nCancelar: volver y revisar los datos.`)){
            if (submitBtn) submitBtn.disabled = false;
            return;
          }
          mascota = duplicada;
          petId = String(duplicada.id);
          duenioNombre = duplicada.duenio_nombre || "";
          duenioTel = duplicada.duenio_telefono || "";
        } else {
          if (!propietario){
            propietario = await db.insert("propietarios", {
              nombre: nuevo.prop, telefono: nuevo.tel, email: "", identificacion: ident, direccion: "", observaciones: ""
            });
            creados.propietario = propietario;
          }
          mascota = await db.insert("mascotas", {
            nombre: nuevo.nombre,
            especie: $("ct-n-especie").value,
            raza: $("ct-n-raza").value.trim(),
            sexo: ct.sexo,
            fecha_nacimiento: nuevo.edad?.iso || null,
            color: "", peso_kg: null, microchip: "",
            esterilizado: false, vacunas_al_dia: true, nfc_uid: null, foto_url: null,
            duenio_nombre: propietario?.nombre || nuevo.prop,
            duenio_telefono: nuevo.tel,
            duenio_email: propietario?.email || "",
            duenio_direccion: propietario?.direccion || "",
            notas: $("ct-n-notas").value.trim()
          });
          creados.mascota = mascota;
          petId = String(mascota?.id);
          duenioNombre = propietario?.nombre || nuevo.prop;
          duenioTel = nuevo.tel;
        }
      }

      /* ----- Cita ----- */
      const payload = {
        mascota_id: petId,
        mascota_nombre: mascota?.nombre || nuevo?.nombre || "Mascota",
        duenio_nombre: duenioNombre,
        duenio_telefono: duenioTel,
        tipo_servicio: tipo,
        fecha_inicio: fechaInicioISO,
        fecha_fin: fechaFinISO,
        estado,
        veterinario: vet,
        consultorio,
        motivo: fd.get("motivo")
      };

      const guardada = c ? await db.update("citas", c.id, payload) : await db.insert("citas", payload);
      citaGuardada = true;
      if (creados.mascota) log("Registró paciente (alta rápida)", "mascotas", payload.mascota_nombre);
      log(c ? "Editó cita" : "Creó cita", "citas", payload.mascota_nombre);

      closeModal();
      await syncAllData();
      await sincronizarEstadoConsultorios();
      renderSaas();
      toast(creados.mascota ? "Paciente y cita registrados en agenda." : "Cita guardada en agenda.");
      await agDespuesDeGuardarCita({ ...payload, ...(guardada || {}), id: guardada?.id ?? c?.id });
    } catch (err){
      /* Si se crearon registros nuevos y la cita NO se guardó, se eliminan para no dejar fichas a medias */
      if (!citaGuardada){
        if (creados.mascota?.id){
          try { await db.remove("mascotas", creados.mascota.id); } catch (_) {}
        }
        if (creados.propietario?.id){
          try { await db.remove("propietarios", creados.propietario.id); } catch (_) {}
        }
        toast("No se pudo guardar la cita: " + (err?.message || "error"), true);
      } else {
        toast("La cita se guardó, pero no se pudo actualizar la agenda: " + (err?.message || "error"), true);
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  };
  if (typeof enhanceDateTimePickers === "function"){
    enhanceDateTimePickers($("f-cita"));
  }
  return true;
}

async function eliminarCita(id){
  const cita = state.citas.find(x => String(x.id) === String(id));
  const descPaciente = cita?.mascota_nombre ? ` de "${cita.mascota_nombre}"` : "";
  const rawLocal = cita?.fecha_inicio ? toClinicDateTimeLocal(cita.fecha_inicio) : "";
  const descFecha = rawLocal ? ` (${rawLocal.replace("T", " ")})` : "";

  openAgConfirm({
    title: "Eliminar cita",
    message: `¿Seguro que deseas eliminar la cita${descPaciente}${descFecha}? Esta acción no se puede deshacer.`,
    confirmText: "Eliminar",
    confirmClass: "btn pel",
    busyText: "Eliminando…",
    onConfirm: async () => {
      try {
        await db.remove("citas", id);
      } catch (err){
        throw new Error("No se pudo eliminar la cita: " + (err?.message || "error"));
      }
      try {
        closeModal();
        await syncAllData();
        await sincronizarEstadoConsultorios();
        renderSaas();
        toast("Cita eliminada.");
      } catch (refreshErr){
        toast("La cita se eliminó, pero no se pudo actualizar la agenda: " + (refreshErr?.message || "error"), true);
      }
    }
  });
}