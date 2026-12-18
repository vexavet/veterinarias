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
    const colorMap = { Consulta: "#0d9488", Vacunación: "#2563eb", Cirugía: "#dc2626", Peluquería: "#d97706", Control: "#7c3aed" };
   /* fcInstance = new FullCalendar.Calendar(calEl, {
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
        return {
          id: c.id,
          title: `${c.mascota_nombre || "Paciente"} · ${c.tipo_servicio}`,
          start: !isNaN(dtIni) ? toClinicDateTimeLocal(dtIni) : "",
          end: (dtFin && !isNaN(dtFin)) ? toClinicDateTimeLocal(dtFin) : undefined,
          backgroundColor: colorMap[c.tipo_servicio] || "#0d9488",
          borderColor: colorMap[c.tipo_servicio] || "#0d9488"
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

/* ---------- Modal de Citas con selector buscable de Consultorio / Sala ---------- */
function openCitaModal(id = null, defaultStart = ""){
  /*const c = id ? state.citas.find(x => String(x.id) === String(id)) : null;
  if (!agAntesDeAbrirCita(c)) return;
  const startVal = c?.fecha_inicio ? c.fecha_inicio.slice(0,16) : (defaultStart || agInicioPorDefecto());*/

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

  openModal({
    title: c ? "Editar / Gestionar Cita" : "Programar Nueva Cita",
    size: "wide",
    bodyHTML: `
      <form id="f-cita" class="form-grid">
        <div>
          <label>Paciente (Mascota) *</label>
          <select name="mascota_id" id="cita-pet" required>
            <option value="">Seleccionar mascota…</option>
            ${state.mascotas.map(m => `<option value="${m.id}" data-nombre="${esc(m.nombre||"")}" data-duenio="${esc(m.duenio_nombre||"")}" data-tel="${esc(m.duenio_telefono||"")}" ${String(c?.mascota_id)===String(m.id)?"selected":""}>${esc(m.nombre)} (${esc(m.duenio_nombre||"Sin dueño")})</option>`).join("")}
          </select>
        </div>
        <div>
          <label>Tipo de Servicio *</label>
          <select name="tipo_servicio">
            ${AGENDA_TIPOS_CITA.map(s => `<option ${c?.tipo_servicio===s?"selected":""}>${s}</option>`).join("")}
          </select>
        </div>
        <div><label>Fecha y Hora Inicio *</label><input type="datetime-local" name="fecha_inicio" value="${startVal}" required><div id="cita-info" class="cl-field-help"></div></div>
        <div>
          <label>Estado de la Cita</label>
          <select name="estado">
            ${["Confirmada","En sala de espera","En consulta","Completada","Cancelada"].map(s => `<option ${c?.estado===s?"selected":""}>${s}</option>`).join("")}
          </select>
        </div>
        <div>
          <label>Veterinario Asignado</label>
          <select name="veterinario">
            ${agVeterinariosOptionsHTML(c?.veterinario)}
          </select>
        </div>
        <div>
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
        <div class="full"><label>Motivo / Notas de la Cita</label><textarea name="motivo">${esc(c?.motivo || "")}</textarea></div>
      </form>
    `,
    footHTML: `
      ${c ? `<button type="button" class="btn pel" style="margin-right:auto" onclick="eliminarCita('${c.id}')">Eliminar Cita</button>` : ""}
      <button type="button" class="btn" onclick="closeModal()">Cancelar</button>
      <button type="submit" form="f-cita" class="btn pri">Guardar Cita</button>
    `
  });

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
    const fd = new FormData(e.target);
    const petSel = $("cita-pet");
    const opt = petSel.options[petSel.selectedIndex];
    const start = fd.get("fecha_inicio");
    const tipo = fd.get("tipo_servicio");
    const vet = fd.get("veterinario");
    const estado = fd.get("estado");
    const consultorio = (consInput.value || "").trim();
    const end = agFinDesdeInicio(start, agDuracionMin(tipo));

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

    /*const choque = agBuscarSolapamiento({ start, end, veterinario: vet, excludeId: c?.id });
    const choque = agBuscarSolapamiento({ start, end, veterinario: vet, excludeId: c?.id });

    if (choque){
      toast(`${vet} ya tiene una cita a las ${choque.fecha_inicio.slice(11,16)} (${choque.mascota_nombre || "paciente"}) que se cruza con este horario.`, true);
      return;
    }
    if (!agDentroDeHorario(start, end) && !confirm("La cita queda fuera del horario de atención configurado. ¿Agendarla de todos modos?")) return;

    const payload = {
      mascota_id: fd.get("mascota_id"),
      mascota_nombre: opt?.dataset?.nombre || "Mascota",
      duenio_nombre: opt?.dataset?.duenio || "",
      duenio_telefono: opt?.dataset?.tel || "",
      tipo_servicio: tipo,
      fecha_inicio: start,
      fecha_fin: end,
      estado,
      veterinario: vet,
      consultorio,
      motivo: fd.get("motivo")
    };
    */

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

    const payload = {
      mascota_id: fd.get("mascota_id"),
      mascota_nombre: opt?.dataset?.nombre || "Mascota",
      duenio_nombre: opt?.dataset?.duenio || "",
      duenio_telefono: opt?.dataset?.tel || "",
      tipo_servicio: tipo,
      fecha_inicio: fechaInicioISO,
      fecha_fin: fechaFinISO,
      estado,
      veterinario: vet,
      consultorio,
      motivo: fd.get("motivo")
    };
    
    const submitBtn = document.querySelector('button[form="f-cita"][type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const guardada = c ? await db.update("citas", c.id, payload) : await db.insert("citas", payload);
      log(c ? "Editó cita" : "Creó cita", "citas", payload.mascota_nombre);
      closeModal();
      await syncAllData();
      await sincronizarEstadoConsultorios();
      renderSaas();
      toast("Cita guardada en agenda.");
      await agDespuesDeGuardarCita({ ...payload, ...(guardada || {}), id: guardada?.id ?? c?.id });
    } catch (err){
      toast("No se pudo guardar la cita: " + (err?.message || "error"), true);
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