/* ============ 2. AGENDA, SALA DE ESPERA Y CONSULTORIOS ============ */
let fcInstance = null;
function viewAgenda(){
  const todayStr = hoy();
  const salaEspera = state.citas.filter(c => (c.fecha_inicio||"").slice(0,10) === todayStr && ["Confirmada","En sala de espera","En consulta"].includes(c.estado));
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
                <div style="font-size:.8rem;color:#64748b;margin:3px 0 8px">${(c.fecha_inicio||"").slice(11,16)} · ${esc(c.tipo_servicio)} · ${esc(c.consultorio || "Consultorio 1")}</div>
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
            ${(state.consultorios.length ? state.consultorios : [
              {nombre:"Consultorio 1 - General", estado:"Disponible"},
              {nombre:"Quirófano Central", estado:"Disponible"},
              {nombre:"Sala de Peluquería / Grooming", estado:"Disponible"}
            ]).map(r => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid #f1f5f9;border-radius:8px">
                <span style="font-weight:600;font-size:.86rem">${esc(r.nombre)}</span>
                <span class="badge ${r.estado==="Ocupado"?"b-err":"b-ok"}">${esc(r.estado || "Disponible")}</span>
              </div>
            `).join("")}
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
    });
    fcInstance.render();
  }
}

async function cambiarEstadoCita(id, estado){
  await db.update("citas", id, { estado });
  log("Cambió estado cita", "citas", `${id} -> ${estado}`);
  await syncAllData();
  renderSaas();
  toast(`Cita marcada como: ${estado}`);
}

function openConsultorioModal(){
  openModal({
    title: "Consultorios y Salas Clínicas",
    bodyHTML: `
      <form id="f-cons-sala" class="fila" style="margin-bottom:14px">
        <input name="nombre" placeholder="Ej. Consultorio 2 - Ecografía" required style="flex:1">
        <select name="estado" style="width:auto"><option>Disponible</option><option>Ocupado</option><option>Mantenimiento</option></select>
        <button class="btn pri">Agregar</button>
      </form>
      <div style="display:grid;gap:8px">
        ${state.consultorios.map(c => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border:1px solid #e2e8f0;border-radius:8px">
            <strong>${esc(c.nombre)}</strong>
            <div class="fila">
              <span class="badge ${c.estado==="Ocupado"?"b-err":"b-ok"}">${esc(c.estado)}</span>
              <button class="btn sm pel" onclick="delConsultorio('${c.id}')">Eliminar</button>
            </div>
          </div>
        `).join("") || `<p style="color:#64748b">Aún no has creado consultorios personalizados.</p>`}
      </div>
    `
  });
  $("f-cons-sala").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await db.insert("consultorios", { nombre: fd.get("nombre"), estado: fd.get("estado") });
    await syncAllData();
    closeModal();
    renderSaas();
    toast("Consultorio agregado.");
  };
}
async function delConsultorio(id){ await db.remove("consultorios", id); await syncAllData(); closeModal(); renderSaas(); }

function openCitaModal(id = null, defaultStart = ""){
  const c = id ? state.citas.find(x => String(x.id) === String(id)) : null;
  if (!agAntesDeAbrirCita(c)) return;
  const startVal = c?.fecha_inicio ? c.fecha_inicio.slice(0,16) : (defaultStart || agInicioPorDefecto());
  openModal({
    title: c ? "Editar / Gestionar Cita" : "Programar Nueva Cita",
    bodyHTML: `
      <form id="f-cita" class="form-grid">
        <div>
          <label>Paciente (Mascota) *</label>
          <select name="mascota_id" id="cita-pet" required>
            <option value="">Seleccionar mascota…</option>
            ${state.mascotas.map(m => `<option value="${m.id}" data-duenio="${esc(m.duenio_nombre||"")}" data-tel="${esc(m.duenio_telefono||"")}" ${String(c?.mascota_id)===String(m.id)?"selected":""}>${esc(m.nombre)} (${esc(m.duenio_nombre||"Sin dueño")})</option>`).join("")}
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
          <label>Consultorio / Sala</label>
          <input name="consultorio" value="${esc(c?.consultorio || "Consultorio 1")}" placeholder="Consultorio 1">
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
  $("f-cita").addEventListener("input", agActualizarInfoCita);
  agActualizarInfoCita();
  $("f-cita").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const petSel = $("cita-pet");
    const opt = petSel.options[petSel.selectedIndex];
    const start = fd.get("fecha_inicio");
    const tipo = fd.get("tipo_servicio");
    const vet = fd.get("veterinario");
    const end = agFinDesdeInicio(start, agDuracionMin(tipo));
    const choque = agBuscarSolapamiento({ start, end, veterinario: vet, excludeId: c?.id });
    if (choque){
      toast(`${vet} ya tiene una cita a las ${choque.fecha_inicio.slice(11,16)} (${choque.mascota_nombre || "paciente"}) que se cruza con este horario.`, true);
      return;
    }
    if (!agDentroDeHorario(start, end) && !confirm("La cita queda fuera del horario de atención configurado. ¿Agendarla de todos modos?")) return;
    const payload = {
      mascota_id: fd.get("mascota_id"),
      mascota_nombre: opt ? opt.text.split(" (")[0] : "Mascota",
      duenio_nombre: opt?.dataset?.duenio || "",
      duenio_telefono: opt?.dataset?.tel || "",
      tipo_servicio: fd.get("tipo_servicio"),
      fecha_inicio: start,
      fecha_fin: end,
      estado: fd.get("estado"),
      veterinario: fd.get("veterinario"),
      consultorio: fd.get("consultorio"),
      motivo: fd.get("motivo")
    };
    const guardada = c ? await db.update("citas", c.id, payload) : await db.insert("citas", payload);
    log(c ? "Editó cita" : "Creó cita", "citas", payload.mascota_nombre);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Cita guardada en agenda.");
    await agDespuesDeGuardarCita({ ...payload, ...(guardada || {}), id: guardada?.id ?? c?.id });
  };
}
async function eliminarCita(id){
  if (!confirm("¿Eliminar esta cita?")) return;
  await db.remove("citas", id);
  closeModal();
  await syncAllData();
  renderSaas();
  toast("Cita eliminada.");
}
