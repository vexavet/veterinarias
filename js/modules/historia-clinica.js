/* ============ 5. HISTORIA CLÍNICA COMPLETA ============ */
function viewHistoriaClinica(){
  if (!state.mascotas.length){
    $("workspace").innerHTML = `<div class="card card-body" style="text-align:center;padding:40px">
      <h3>No hay pacientes registrados aún</h3>
      <p style="color:#64748b">Registra la primera mascota para comenzar su historia clínica digital.</p>
      <button class="btn pri" onclick="openMascotaModal()">Registrar Primer Paciente</button>
    </div>`;
    return;
  }
  const pet = state.mascotas.find(m => String(m.id) === String(state.selectedPetId)) || state.mascotas[0];
  state.selectedPetId = pet.id;
  const pid = pet.id;
  const petNfc = getPetNfcUid(pet);

  const cons = state.consultas.filter(x => String(x.mascota_id) === String(pid));
  const vacs = state.vacunas.filter(x => String(x.mascota_id) === String(pid));
  const desp = state.desparasitaciones.filter(x => String(x.mascota_id) === String(pid));
  const cirs = state.cirugias.filter(x => String(x.mascota_id) === String(pid));
  const exas = state.examenes.filter(x => String(x.mascota_id) === String(pid));
  const meds = state.medicacion.filter(x => String(x.mascota_id) === String(pid));
  const docs = state.documentos.filter(x => String(x.mascota_id) === String(pid));
  const procs = state.procMascota.filter(x => String(x.mascota_id) === String(pid));

  const tabs = [
    { id: "cronologia", label: `Cronología (${cons.length + vacs.length + desp.length + cirs.length})` },
    { id: "consultas", label: `Consultas (${cons.length})` },
    { id: "vacunas", label: `Vacunas (${vacs.length})` },
    { id: "desparasitacion", label: `Desparasitación (${desp.length})` },
    { id: "cirugias", label: `Cirugías (${cirs.length})` },
    { id: "examenes", label: `Exámenes (${exas.length})` },
    { id: "medicacion", label: `Medicación (${meds.length})` },
    { id: "documentos", label: `Documentos y Recetas (${docs.length})` }
  ];

  let tabBody = "";
  if (state.clinTab === "cronologia"){
    const events = [
      ...cons.map(x => ({ date: x.fecha, type: "Consulta", badge: "b-teal", title: x.motivo || "Consulta General", detail: `Dx: ${x.diagnostico || "—"} · Tx: ${x.tratamiento || "—"}` })),
      ...vacs.map(x => ({ date: x.fecha, type: "Vacuna", badge: "b-info", title: x.vacuna, detail: `Lote: ${x.lote || "—"} · Próxima: ${fecha(x.proxima_dosis)}` })),
      ...desp.map(x => ({ date: x.fecha, type: "Desparasitación", badge: "b-warn", title: x.producto, detail: `Dosis: ${x.dosis || "—"} · Próxima: ${fecha(x.proxima_dosis)}` })),
      ...cirs.map(x => ({ date: x.fecha, type: "Cirugía", badge: "b-err", title: x.procedimiento, detail: `Cirujano: ${x.cirujano || "—"} · ${x.notas || ""}` })),
      ...procs.map(x => ({ date: x.fecha, type: "Procedimiento", badge: "b-gray", title: x.nombre_procedimiento, detail: x.notas || "" }))
    ].sort((a,b) => String(b.date||"").localeCompare(String(a.date||"")));

    tabBody = events.length
      ? `<div class="timeline">${events.map(ev => `
          <div class="tl-item">
            <span class="tl-dot"></span>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
              <div><span class="badge ${ev.badge}">${ev.type}</span> <strong style="margin-left:6px">${esc(ev.title)}</strong></div>
              <span style="font-size:.78rem;color:#64748b">${fecha(ev.date)}</span>
            </div>
            <div style="font-size:.86rem;color:#334155">${esc(ev.detail)}</div>
          </div>
        `).join("")}</div>`
      : `<div style="text-align:center;padding:28px;color:#64748b">Este paciente aún no tiene eventos registrados en su cronología clínica.</div>`;
  } else if (state.clinTab === "consultas"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openConsultaModal('${pid}')">+ Nueva Consulta Médica</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Fecha</th><th>Motivo / Anamnesis</th><th>Signos Vitales</th><th>Diagnóstico</th><th>Tratamiento / Receta</th></tr></thead>
        <tbody>
          ${cons.map(c => `<tr>
            <td><strong>${fecha(c.fecha)}${c.hora ? " · " + esc(c.hora) : ""}</strong><div style="font-size:.75rem;color:#64748b">${esc(c.veterinario||"")}</div></td>
            <td><strong>${esc(c.motivo)}</strong><div style="font-size:.78rem;color:#64748b">${esc(c.anamnesis||"")}</div></td>
            <td style="font-size:.8rem">${c.peso_kg?`Peso: ${c.peso_kg}kg<br>`:""}${c.temperatura?`Temp: ${c.temperatura}°C<br>`:""}${c.frecuencia_cardiaca?`FC: ${c.frecuencia_cardiaca}lpm`:""}</td>
            <td>${esc(c.diagnostico || "—")}</td>
            <td>${esc(c.tratamiento || "—")}</td>
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">Sin consultas registradas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "vacunas"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openVacunaModal('${pid}')">+ Registrar Vacuna</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Vacuna</th><th>Fecha Aplicación</th><th>Próxima Dosis</th><th>Lote / Laboratorio</th><th>Veterinario</th></tr></thead>
        <tbody>
          ${vacs.map(v => `<tr>
            <td><strong>${esc(v.vacuna)}</strong></td>
            <td>${fecha(v.fecha)}</td>
            <td>${v.proxima_dosis ? `<span class="badge ${v.proxima_dosis < hoy() ? "b-err" : "b-ok"}">${fecha(v.proxima_dosis)}</span>` : "—"}</td>
            <td>${esc(v.lote || "—")}</td>
            <td>${esc(v.veterinario || "—")}</td>
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">Sin vacunas registradas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "desparasitacion"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openDespModal('${pid}')">+ Registrar Desparasitación</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Producto</th><th>Tipo</th><th>Dosis / Peso</th><th>Fecha</th><th>Próxima Dosis</th></tr></thead>
        <tbody>
          ${desp.map(d => `<tr>
            <td><strong>${esc(d.producto)}</strong></td>
            <td>${esc(d.tipo || "Interna")}</td>
            <td>${esc(d.dosis || "—")}</td>
            <td>${fecha(d.fecha)}</td>
            <td>${fecha(d.proxima_dosis)}</td>
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">Sin desparasitaciones registradas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "cirugias"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openCirugiaModal('${pid}')">+ Registrar Cirugía</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Fecha</th><th>Procedimiento Quirúrgico</th><th>Anestesia</th><th>Cirujano</th><th>Notas Postoperatorias</th></tr></thead>
        <tbody>
          ${cirs.map(c => `<tr>
            <td>${fecha(c.fecha)}</td>
            <td><strong>${esc(c.procedimiento)}</strong></td>
            <td>${esc(c.anestesia || "—")}</td>
            <td>${esc(c.cirujano || "—")}</td>
            <td>${esc(c.notas || "—")}</td>
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">Sin cirugías registradas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "examenes"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openExamenModal('${pid}')">+ Registrar Examen / Laboratorio</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Fecha</th><th>Tipo de Examen</th><th>Resultados / Hallazgos</th><th>Adjunto</th></tr></thead>
        <tbody>
          ${exas.map(ex => `<tr>
            <td>${fecha(ex.fecha)}</td>
            <td><strong>${esc(ex.tipo_examen)}</strong></td>
            <td>${esc(ex.resultados || "—")}</td>
            <td>${ex.archivo_url ? `<a class="btn sm" target="_blank" href="${esc(ex.archivo_url)}">Ver Archivo</a>` : "—"}</td>
          </tr>`).join("") || `<tr><td colspan="4" style="text-align:center;color:#64748b;padding:20px">Sin exámenes registrados.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "medicacion"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openMedicacionModal('${pid}')">+ Prescribir Medicación</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Medicamento</th><th>Dosis</th><th>Frecuencia</th><th>Duración</th><th>Inicio</th></tr></thead>
        <tbody>
          ${meds.map(md => `<tr>
            <td><strong>${esc(md.medicamento)}</strong></td>
            <td>${esc(md.dosis)}</td>
            <td>${esc(md.frecuencia)}</td>
            <td>${esc(md.duracion || "—")}</td>
            <td>${fecha(md.fecha_inicio)}</td>
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">Sin prescripciones activas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "documentos"){
    tabBody = `
      <div class="fila" style="margin-bottom:12px">
        <button class="btn pri sm" onclick="openDocModal('${pid}','Receta Médica')">+ Generar Receta</button>
        <button class="btn sm" onclick="openDocModal('${pid}','Consentimiento Quirúrgico')">+ Consentimiento Informado</button>
        <button class="btn sm" onclick="openDocModal('${pid}','Certificado de Salud')">+ Certificado de Salud</button>
      </div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Fecha</th><th>Tipo</th><th>Título</th><th>Contenido</th><th>Imprimir</th></tr></thead>
        <tbody>
          ${docs.map(dc => `<tr>
            <td>${fecha(dc.fecha)}</td>
            <td><span class="badge b-info">${esc(dc.tipo)}</span></td>
            <td><strong>${esc(dc.titulo)}</strong></td>
            <td style="max-width:340px;white-space:pre-wrap;font-size:.82rem">${esc(dc.contenido)}</td>
            <td><button class="btn sm" onclick="window.print()">Imprimir</button></td>
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">Sin documentos clínicos emitidos.</td></tr>`}
        </tbody>
      </table></div>`;
  }

  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Historia Clínica Electrónica</h1>
        <p class="page-sub">Expediente médico integral, evolución, vacunas y documentos legales</p>
      </div>
      <div class="fila">
        <select id="hc-pet-select" style="min-width:230px">
          ${state.mascotas.map(m => `<option value="${m.id}" ${String(m.id)===String(pid)?"selected":""}>${esc(m.nombre)} (${esc(m.duenio_nombre||"")})</option>`).join("")}
        </select>
        <button class="btn" onclick="openMascotaModal('${pid}')"><i data-lucide="edit-3"></i> Editar Ficha</button>
        <button class="btn" onclick="verCarnetPublico('${pid}')"><i data-lucide="eye"></i> Carnet Público</button>
        <button class="btn pri" onclick="openConsultaModal('${pid}')"><i data-lucide="plus"></i> Consulta</button>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px">
      <div class="card-body" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
        <div class="avatar" style="width:78px;height:78px;font-size:1.9rem">${avatarHTML(pet.foto_url, pet.nombre)}</div>
        <div style="flex:1;min-width:220px">
          <div class="fila">
            <h2 style="font-size:1.35rem">${esc(pet.nombre)}</h2>
            <span class="badge b-teal">${esc(pet.especie)} · ${esc(pet.raza || "Mestizo")}</span>
            <span class="badge ${pet.vacunas_al_dia?"b-ok":"b-warn"}">${pet.vacunas_al_dia?"Vacunas al día":"Vacunas pendientes"}</span>
            ${petNfc ? `<span class="badge b-info"><i data-lucide="nfc" style="width:12px;height:12px"></i> NFC: ${esc(petNfc)}</span>` : ""}
          </div>
          <div style="font-size:.86rem;color:#475569;margin-top:4px">
            <strong>Edad:</strong> ${edad(pet.fecha_nacimiento)} · <strong>Sexo:</strong> ${esc(pet.sexo||"—")} · <strong>Peso:</strong> ${pet.peso_kg ? pet.peso_kg + " kg" : "—"} · <strong>Microchip:</strong> ${esc(pet.microchip||"—")}
          </div>
          <div style="font-size:.84rem;color:#64748b;margin-top:2px">
            <strong>Propietario:</strong> ${esc(pet.duenio_nombre||"—")} · <strong>Tel:</strong> ${esc(pet.duenio_telefono||"—")} ${pet.notas ? `· <span style="color:#dc2626"><strong>Alerta:</strong> ${esc(pet.notas)}</span>` : ""}
          </div>
        </div>
        <div class="fila">
          <button class="btn sm" onclick="openVacunaModal('${pid}')">+ Vacuna</button>
          <button class="btn sm" onclick="openDespModal('${pid}')">+ Desparasitación</button>
          <button class="btn sm" onclick="openHospitalizarModal('${pid}')">Hospitalizar</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-body">
        <div class="tabs-bar">
          ${tabs.map(t => `<button class="tab-btn ${state.clinTab===t.id?"active":""}" data-ctab="${t.id}">${t.label}</button>`).join("")}
        </div>
        ${tabBody}
      </div>
    </div>
  `;

  $("hc-pet-select").onchange = e => { state.selectedPetId = e.target.value; viewHistoriaClinica(); };
  document.querySelectorAll("[data-ctab]").forEach(b => b.onclick = () => { state.clinTab = b.dataset.ctab; viewHistoriaClinica(); });
}

/* Modales Clínicos */
/*
POR CONFIRMAR ESTA ELIMINACION
function openConsultaModal(petId = null){
  const pid = petId || state.selectedPetId || state.mascotas[0]?.id;
  openModal({
    title: "Registrar Consulta Médica",
    size: "wide",
    bodyHTML: `
      <form id="f-cons" class="form-grid">
        <div><label>Paciente *</label><select name="mascota_id" required>${state.mascotas.map(m => `<option value="${m.id}" ${String(m.id)===String(pid)?"selected":""}>${esc(m.nombre)} (${esc(m.duenio_nombre||"")})</option>`).join("")}</select></div>
        <div><label>Fecha *</label><input type="date" name="fecha" value="${hoy()}" required></div>
        <div><label>Peso (kg)</label><input type="number" step="0.01" name="peso_kg"></div>
        <div><label>Temperatura (°C)</label><input type="number" step="0.1" name="temperatura" placeholder="38.5"></div>
        <div><label>Frecuencia Cardíaca (lpm)</label><input type="number" name="frecuencia_cardiaca" placeholder="90"></div>
        <div><label>Veterinario Tratante</label><input name="veterinario" value="${esc(perfil.nombre)}"></div>
        <div class="full"><label>Motivo de Consulta *</label><input name="motivo" required placeholder="Ej. Control general, decaimiento, vómitos…"></div>
        <div class="full"><label>Anamnesis / Examen Físico</label><textarea name="anamnesis"></textarea></div>
        <div class="full"><label>Diagnóstico Presuntivo / Definitivo *</label><textarea name="diagnostico" required></textarea></div>
        <div class="full"><label>Plan Terapéutico / Tratamiento *</label><textarea name="tratamiento" required></textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-cons" class="btn pri">Guardar Consulta</button>`
  });
  $("f-cons").onsubmit = async e => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target));
    payload.peso_kg = payload.peso_kg ? Number(payload.peso_kg) : null;
    payload.temperatura = payload.temperatura ? Number(payload.temperatura) : null;
    payload.frecuencia_cardiaca = payload.frecuencia_cardiaca ? Number(payload.frecuencia_cardiaca) : null;
    await db.insert("consultas", payload);
    await vxVincularARecibo("consultas", payload, payload.mascota_id);
    if (payload.peso_kg) await db.update("mascotas", payload.mascota_id, { peso_kg: payload.peso_kg });
    log("Registró consulta", "consultas", payload.motivo);
    closeModal();
    await syncAllData();
    state.selectedPetId = payload.mascota_id;
    state.route = "historia";
    renderSaas();
    toast("Consulta médica guardada.");
  };
}
*/
function openVacunaModal(pid){
  openModal({
    title: "Registrar Vacuna",
    bodyHTML: `
      <form id="f-vac" class="form-grid">
        <div class="full"><label>Vacuna *</label><input name="vacuna" list="dl-v" required><datalist id="dl-v"><option>Séxtuple / Óctuple Canina</option><option>Antirrábica</option><option>Triple Felina</option><option>Leucemia Felina (FeLV)</option><option>Bordetella (Tos de perreras)</option></datalist></div>
        <div><label>Fecha Aplicación *</label><input type="date" name="fecha" value="${hoy()}" required></div>
        <div><label>Próxima Dosis / Refuerzo</label><input type="date" name="proxima_dosis"></div>
        <div><label>Lote / Serie</label><input name="lote"></div>
        <div><label>Veterinario</label><input name="veterinario" value="${esc(perfil.nombre)}"></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-vac" class="btn pri">Guardar Vacuna</button>`
  });
  $("f-vac").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    payload.proxima_dosis = payload.proxima_dosis || null;
    await db.insert("vacunas", payload);
    await vxVincularARecibo("vacunaciones", payload, pid);
    await db.update("mascotas", pid, { vacunas_al_dia: true });
    log("Aplicó vacuna", "vacunas", payload.vacuna);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Vacuna registrada.");
  };
}

function openDespModal(pid){
  openModal({
    title: "Registrar Desparasitación",
    bodyHTML: `
      <form id="f-desp" class="form-grid">
        <div><label>Producto *</label><input name="producto" required placeholder="Ej. Bravecto, Drontal, NexGard"></div>
        <div><label>Tipo</label><select name="tipo"><option>Interna</option><option>Externa</option><option>Interna y Externa</option></select></div>
        <div><label>Dosis Administrada</label><input name="dosis" placeholder="1 tableta / 1 pipeta"></div>
        <div><label>Fecha *</label><input type="date" name="fecha" value="${hoy()}" required></div>
        <div class="full"><label>Próxima Aplicación</label><input type="date" name="proxima_dosis"></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-desp" class="btn pri">Guardar</button>`
  });
  $("f-desp").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    payload.proxima_dosis = payload.proxima_dosis || null;
    await db.insert("desparasitaciones", payload);
    await vxVincularARecibo("desparasitaciones", payload, pid);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Desparasitación registrada.");
  };
}

function openCirugiaModal(pid){
  openModal({
    title: "Registrar Procedimiento Quirúrgico",
    bodyHTML: `
      <form id="f-cir" class="form-grid">
        <div class="full"><label>Cirugía / Intervención *</label><input name="procedimiento" required placeholder="Ej. Ovariohisterectomía, Orquiectomía, Profilaxis dental"></div>
        <div><label>Fecha *</label><input type="date" name="fecha" value="${hoy()}" required></div>
        <div><label>Protocolo Anestésico</label><input name="anestesia" placeholder="Inhalatoria / Disociativa"></div>
        <div class="full"><label>Cirujano Responsable</label><input name="cirujano" value="${esc(perfil.nombre)}"></div>
        <div class="full"><label>Descripción Quirúrgica y Cuidados Postoperatorios</label><textarea name="notas"></textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-cir" class="btn pri">Guardar Cirugía</button>`
  });
  $("f-cir").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    await db.insert("cirugias", payload);
    await vxVincularARecibo("cirugias", payload, pid);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Cirugía registrada.");
  };
}

function openExamenModal(pid){
  openModal({
    title: "Registrar Examen / Resultado de Laboratorio",
    bodyHTML: `
      <form id="f-exa" class="form-grid">
        <div><label>Tipo de Examen *</label><input name="tipo_examen" required placeholder="Hemograma, Bioquímica, Ecografía, Rayos X"></div>
        <div><label>Fecha *</label><input type="date" name="fecha" value="${hoy()}" required></div>
        <div class="full"><label>Resultados e Interpretación *</label><textarea name="resultados" required></textarea></div>
        <div class="full"><label>URL / Enlace de Archivo (Opcional)</label><input name="archivo_url" placeholder="https://..."></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-exa" class="btn pri">Guardar Examen</button>`
  });
  $("f-exa").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    await db.insert("examenes", payload);
    await vxVincularARecibo(vxFormExamen(payload), payload, pid);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Examen guardado.");
  };
}

function openMedicacionModal(pid){
  openModal({
    title: "Prescribir Medicación",
    bodyHTML: `
      <form id="f-med" class="form-grid">
        <div class="full"><label>Medicamento / Principio Activo *</label><input name="medicamento" required></div>
        <div><label>Dosis *</label><input name="dosis" required placeholder="10 mg/kg o 1 comprimido"></div>
        <div><label>Frecuencia *</label><input name="frecuencia" required placeholder="Cada 12 horas"></div>
        <div><label>Duración</label><input name="duracion" placeholder="7 días"></div>
        <div><label>Fecha Inicio</label><input type="date" name="fecha_inicio" value="${hoy()}"></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-med" class="btn pri">Prescribir</button>`
  });
  $("f-med").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    await db.insert("medicacion", payload);
    await vxVincularARecibo("formulas", payload, pid);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Medicación prescrita.");
  };
}

function openDocModal(pid, tipo){
  const pet = state.mascotas.find(m => String(m.id) === String(pid));
  const templates = {
    "Receta Médica": `Rp/\n1. Medicamento: \n   Indicaciones: Administrar vía oral cada 12 horas por 7 días.\n\nRecomendaciones generales: Mantener hidratación constante y acudir a control.`,
    "Consentimiento Quirúrgico": `Yo, ${pet?.duenio_nombre || "________________"}, en calidad de propietario/responsable del paciente ${pet?.nombre || "________"} (${pet?.especie || ""}), autorizo al equipo médico de ${state.config.nombre_clinica} a realizar el procedimiento quirúrgico y anestésico indicado, habiendo sido informado de los beneficios y riesgos inherentes.`,
    "Certificado de Salud": `Certifico que el ejemplar ${pet?.nombre || "________"}, especie ${pet?.especie || ""}, raza ${pet?.raza || ""}, propiedad de ${pet?.duenio_nombre || "________"}, ha sido evaluado clínicamente en ${state.config.nombre_clinica} encontrándose clínicamente sano y apto.`
  };
  openModal({
    title: `Generar ${tipo}`,
    size: "wide",
    bodyHTML: `
      <form id="f-doc" class="form-grid">
        <div><label>Tipo Documento</label><input name="tipo" value="${esc(tipo)}" readonly></div>
        <div><label>Fecha</label><input type="date" name="fecha" value="${hoy()}"></div>
        <div class="full"><label>Título *</label><input name="titulo" value="${esc(tipo + " - " + (pet?.nombre||""))}" required></div>
        <div class="full"><label>Contenido del Documento *</label><textarea name="contenido" style="min-height:160px" required>${esc(templates[tipo] || "")}</textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-doc" class="btn pri">Guardar Documento</button>`
  });
  $("f-doc").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    await db.insert("documentos_clinicos", payload);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Documento clínico guardado.");
  };
}
