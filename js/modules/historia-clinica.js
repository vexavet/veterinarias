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

  /* Filas clicables (abren la ventana de edición) con una ✕ para eliminar */
  const hcAttrs = (tipo, id) => `tabindex="0" role="button" data-hc-open="${tipo}" data-hc-id="${esc(id)}"`;
  const hcXBtn = (tipo, id, nombre) => `<button type="button" class="hc-x" data-hc-del="${tipo}" data-hc-id="${esc(id)}" aria-label="Eliminar ${esc(nombre || "registro")}" title="Eliminar"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
  const hcX = (tipo, id, nombre) => `<td class="hc-x-td">${hcXBtn(tipo, id, nombre)}</td>`;
  const hcXTh = `<th class="hc-x-th"></th>`;

  let tabBody = "";
  if (state.clinTab === "cronologia"){
    const events = [
      ...cons.map(x => ({ tipo: "consulta", id: x.id, date: x.fecha, type: "Consulta", badge: "b-teal", title: x.motivo || "Consulta general", detail: `Dx: ${x.diagnostico || "—"} · Tx: ${x.tratamiento || "—"}` })),
      ...vacs.map(x => ({ tipo: "vacuna", id: x.id, date: x.fecha, type: "Vacuna", badge: "b-info", title: x.vacuna, detail: `Lote: ${x.lote || "—"} · Próxima: ${fecha(x.proxima_dosis)}` })),
      ...desp.map(x => ({ tipo: "desp", id: x.id, date: x.fecha, type: "Desparasitación", badge: "b-warn", title: x.producto, detail: `Dosis: ${x.dosis || "—"} · Próxima: ${fecha(x.proxima_dosis)}` })),
      ...cirs.map(x => ({ tipo: "cirugia", id: x.id, date: x.fecha, type: "Cirugía", badge: "b-err", title: x.procedimiento, detail: `Cirujano: ${x.cirujano || "—"} · ${x.notas || ""}` })),
      ...procs.map(x => ({ tipo: "proc", id: x.id, date: x.fecha, type: "Procedimiento", badge: "b-gray", title: x.nombre_procedimiento, detail: x.notas || "" }))
    ].sort((a,b) => String(b.date||"").localeCompare(String(a.date||"")));

    tabBody = events.length
      ? `<div class="timeline">${events.map(ev => `
          <div class="tl-item hc-row" ${hcAttrs(ev.tipo, ev.id)}>
            <span class="tl-dot"></span>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
              <div><span class="badge ${ev.badge}">${ev.type}</span> <strong style="margin-left:6px">${esc(ev.title)}</strong></div>
              <div style="display:flex;align-items:center;gap:8px"><span style="font-size:.78rem;color:#64748b">${fecha(ev.date)}</span>${hcXBtn(ev.tipo, ev.id, ev.title)}</div>
            </div>
            <div style="font-size:.86rem;color:#334155">${esc(ev.detail)}</div>
          </div>
        `).join("")}</div>`
      : `<div style="text-align:center;padding:28px;color:#64748b">Este paciente aún no tiene eventos registrados en su cronología clínica.</div>`;
  } else if (state.clinTab === "consultas"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openConsultaModal('${pid}')">+ Nueva Consulta Médica</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Fecha</th><th>Motivo / Anamnesis</th><th>Signos Vitales</th><th>Diagnóstico</th><th>Tratamiento / Receta</th>${hcXTh}</tr></thead>
        <tbody>
          ${cons.map(c => `<tr class="hc-row" ${hcAttrs("consulta", c.id)}>
            <td><strong>${fecha(c.fecha)}${c.hora ? " · " + esc(c.hora) : ""}</strong><div style="font-size:.75rem;color:#64748b">${esc(c.veterinario||"")}</div></td>
            <td><strong>${esc(c.motivo)}</strong><div style="font-size:.78rem;color:#64748b">${esc(c.anamnesis||"")}</div></td>
            <td style="font-size:.8rem">${c.peso_kg?`Peso: ${c.peso_kg}kg<br>`:""}${c.temperatura?`Temp: ${c.temperatura}°C<br>`:""}${c.frecuencia_cardiaca?`FC: ${c.frecuencia_cardiaca}lpm`:""}</td>
            <td>${esc(c.diagnostico || "—")}</td>
            <td>${esc(c.tratamiento || "—")}</td>
            ${hcX("consulta", c.id, c.motivo)}
          </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px">Sin consultas registradas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "vacunas"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openVacunaModal('${pid}')">+ Registrar Vacuna</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Vacuna</th><th>Fecha Aplicación</th><th>Próxima Dosis</th><th>Lote / Laboratorio</th><th>Veterinario</th>${hcXTh}</tr></thead>
        <tbody>
          ${vacs.map(v => `<tr class="hc-row" ${hcAttrs("vacuna", v.id)}>
            <td><strong>${esc(v.vacuna)}</strong></td>
            <td>${fecha(v.fecha)}</td>
            <td>${v.proxima_dosis ? `<span class="badge ${v.proxima_dosis < hoy() ? "b-err" : "b-ok"}">${fecha(v.proxima_dosis)}</span>` : "—"}</td>
            <td>${esc(v.lote || "—")}</td>
            <td>${esc(v.veterinario || "—")}</td>
            ${hcX("vacuna", v.id, v.vacuna)}
          </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px">Sin vacunas registradas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "desparasitacion"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openDespModal('${pid}')">+ Registrar Desparasitación</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Producto</th><th>Tipo</th><th>Dosis / Peso</th><th>Fecha</th><th>Próxima Dosis</th>${hcXTh}</tr></thead>
        <tbody>
          ${desp.map(d => `<tr class="hc-row" ${hcAttrs("desp", d.id)}>
            <td><strong>${esc(d.producto)}</strong></td>
            <td>${esc(d.tipo || "Interna")}</td>
            <td>${esc(d.dosis || "—")}</td>
            <td>${fecha(d.fecha)}</td>
            <td>${fecha(d.proxima_dosis)}</td>
            ${hcX("desp", d.id, d.producto)}
          </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px">Sin desparasitaciones registradas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "cirugias"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openCirugiaModal('${pid}')">+ Registrar Cirugía</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Fecha</th><th>Procedimiento Quirúrgico</th><th>Anestesia</th><th>Cirujano</th><th>Notas Postoperatorias</th>${hcXTh}</tr></thead>
        <tbody>
          ${cirs.map(c => `<tr class="hc-row" ${hcAttrs("cirugia", c.id)}>
            <td>${fecha(c.fecha)}</td>
            <td><strong>${esc(c.procedimiento)}</strong></td>
            <td>${esc(c.anestesia || "—")}</td>
            <td>${esc(c.cirujano || "—")}</td>
            <td>${esc(c.notas || "—")}</td>
            ${hcX("cirugia", c.id, c.procedimiento)}
          </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px">Sin cirugías registradas.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "examenes"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openExamenModal('${pid}')">+ Registrar Examen / Laboratorio</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Fecha</th><th>Tipo de Examen</th><th>Resultados / Hallazgos</th><th>Adjunto</th>${hcXTh}</tr></thead>
        <tbody>
          ${exas.map(ex => `<tr class="hc-row" ${hcAttrs("examen", ex.id)}>
            <td>${fecha(ex.fecha)}</td>
            <td><strong>${esc(ex.tipo_examen ?? ex.tipo ?? "—")}</strong></td>
            <td>${esc(ex.resultados ?? ex.resultado ?? "—")}</td>
            <td>${ex.archivo_path
              ? `<button type="button" class="btn sm" title="${esc(ex.archivo_nombre || "PDF")}" onclick="verExamenPDF('${esc(ex.id)}')">Ver PDF</button>`
              : ex.archivo_url ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(ex.archivo_url)}">Ver Archivo</a>` : "—"}</td>
            ${hcX("examen", ex.id, ex.tipo_examen ?? ex.tipo)}
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">Sin exámenes registrados.</td></tr>`}
        </tbody>
      </table></div>`;
  } else if (state.clinTab === "medicacion"){
    tabBody = `
      <div style="margin-bottom:12px"><button class="btn pri sm" onclick="openMedicacionModal('${pid}')">+ Prescribir Medicación</button></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Medicamento</th><th>Dosis</th><th>Frecuencia</th><th>Duración</th><th>Inicio</th>${hcXTh}</tr></thead>
        <tbody>
          ${meds.map(md => `<tr class="hc-row" ${hcAttrs("medicacion", md.id)}>
            <td><strong>${esc(md.medicamento)}</strong></td>
            <td>${esc(md.dosis)}</td>
            <td>${esc(md.frecuencia)}</td>
            <td>${esc(md.duracion || "—")}</td>
            <td>${fecha(md.fecha_inicio)}</td>
            ${hcX("medicacion", md.id, md.medicamento)}
          </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px">Sin prescripciones activas.</td></tr>`}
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
        <thead><tr><th>Fecha</th><th>Tipo</th><th>Título</th><th>Contenido</th><th>Imprimir</th>${hcXTh}</tr></thead>
        <tbody>
          ${docs.map(dc => `<tr class="hc-row" ${hcAttrs("doc", dc.id)}>
            <td>${fecha(dc.fecha)}</td>
            <td><span class="badge b-info">${esc(dc.tipo)}</span></td>
            <td><strong>${esc(dc.titulo)}</strong></td>
            <td style="max-width:340px;white-space:pre-wrap;font-size:.82rem">${esc(dc.contenido)}</td>
            <td><button class="btn sm" onclick="window.print()">Imprimir</button></td>
            ${hcX("doc", dc.id, dc.titulo)}
          </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px">Sin documentos clínicos emitidos.</td></tr>`}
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
  hcEnlazar();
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
function openVacunaModal(pid, id = null){
  const r = id ? hcBuscar(state.vacunas, id) : null;
  if (id && !r){ toast("No se encontró el registro.", true); return; }
  openModal({
    title: r ? "Editar Vacuna" : "Registrar Vacuna",
    bodyHTML: `
      <form id="f-vac" class="form-grid">
        <div class="full"><label>Vacuna *</label><input name="vacuna" list="dl-v" required value="${esc(r?.vacuna || "")}"><datalist id="dl-v"><option>Séxtuple / Óctuple Canina</option><option>Antirrábica</option><option>Triple Felina</option><option>Leucemia Felina (FeLV)</option><option>Bordetella (Tos de perreras)</option></datalist></div>
        <div><label>Fecha Aplicación *</label><input type="date" name="fecha" value="${esc(hcFecha(r?.fecha))}" required></div>
        <div><label>Próxima Dosis / Refuerzo</label><input type="date" name="proxima_dosis" value="${esc(r?.proxima_dosis ? String(r.proxima_dosis).slice(0, 10) : "")}"></div>
        <div><label>Lote / Serie</label><input name="lote" value="${esc(r?.lote || "")}"></div>
        <div><label>Veterinario</label><input name="veterinario" value="${esc(r ? (r.veterinario || "") : perfil.nombre)}"></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-vac" class="btn pri">${r ? "Guardar Cambios" : "Guardar Vacuna"}</button>`
  });
  $("f-vac").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    payload.proxima_dosis = payload.proxima_dosis || null;
    if (r){
      await db.update("vacunas", r.id, payload);
      log("Editó vacuna", "vacunas", payload.vacuna);
    } else {
      await db.insert("vacunas", payload);
      await vxVincularARecibo("vacunaciones", payload, pid);
      await db.update("mascotas", pid, { vacunas_al_dia: true });
      log("Aplicó vacuna", "vacunas", payload.vacuna);
    }
    closeModal();
    await syncAllData();
    renderSaas();
    toast(r ? "Vacuna actualizada." : "Vacuna registrada.");
  };
}

function openDespModal(pid, id = null){
  const r = id ? hcBuscar(state.desparasitaciones, id) : null;
  if (id && !r){ toast("No se encontró el registro.", true); return; }
  openModal({
    title: r ? "Editar Desparasitación" : "Registrar Desparasitación",
    bodyHTML: `
      <form id="f-desp" class="form-grid">
        <div><label>Producto *</label><input name="producto" required placeholder="Ej. Bravecto, Drontal, NexGard" value="${esc(r?.producto || "")}"></div>
        <div><label>Tipo</label><select name="tipo">${["Interna", "Externa", "Interna y Externa"].map(o => `<option ${(r?.tipo || "Interna") === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>
        <div><label>Dosis Administrada</label><input name="dosis" placeholder="1 tableta / 1 pipeta" value="${esc(r?.dosis || "")}"></div>
        <div><label>Fecha *</label><input type="date" name="fecha" value="${esc(hcFecha(r?.fecha))}" required></div>
        <div class="full"><label>Próxima Aplicación</label><input type="date" name="proxima_dosis" value="${esc(r?.proxima_dosis ? String(r.proxima_dosis).slice(0, 10) : "")}"></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-desp" class="btn pri">${r ? "Guardar Cambios" : "Guardar"}</button>`
  });
  $("f-desp").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    payload.proxima_dosis = payload.proxima_dosis || null;
    if (r){
      await db.update("desparasitaciones", r.id, payload);
    } else {
      await db.insert("desparasitaciones", payload);
      await vxVincularARecibo("desparasitaciones", payload, pid);
    }
    closeModal();
    await syncAllData();
    renderSaas();
    toast(r ? "Desparasitación actualizada." : "Desparasitación registrada.");
  };
}

function openCirugiaModal(pid, id = null){
  const r = id ? hcBuscar(state.cirugias, id) : null;
  if (id && !r){ toast("No se encontró el registro.", true); return; }
  openModal({
    title: r ? "Editar Procedimiento Quirúrgico" : "Registrar Procedimiento Quirúrgico",
    bodyHTML: `
      <form id="f-cir" class="form-grid">
        <div class="full"><label>Cirugía / Intervención *</label><input name="procedimiento" required placeholder="Ej. Ovariohisterectomía, Orquiectomía, Profilaxis dental" value="${esc(r?.procedimiento || "")}"></div>
        <div><label>Fecha *</label><input type="date" name="fecha" value="${esc(hcFecha(r?.fecha))}" required></div>
        <div><label>Protocolo Anestésico</label><input name="anestesia" placeholder="Inhalatoria / Disociativa" value="${esc(r?.anestesia || "")}"></div>
        <div class="full"><label>Cirujano Responsable</label><input name="cirujano" value="${esc(r ? (r.cirujano || "") : perfil.nombre)}"></div>
        <div class="full"><label>Descripción Quirúrgica y Cuidados Postoperatorios</label><textarea name="notas">${esc(r?.notas || "")}</textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-cir" class="btn pri">${r ? "Guardar Cambios" : "Guardar Cirugía"}</button>`
  });
  $("f-cir").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    if (r){
      await db.update("cirugias", r.id, payload);
    } else {
      await db.insert("cirugias", payload);
      await vxVincularARecibo("cirugias", payload, pid);
    }
    closeModal();
    await syncAllData();
    renderSaas();
    toast(r ? "Cirugía actualizada." : "Cirugía registrada.");
  };
}

/* ---------- Exámenes: PDF subido a Supabase Storage ---------- */
const BUCKET_EXAMENES = "examenes-pdf";
const EXAMEN_PDF_MAX_MB = 10;

function exaFmtTam(bytes){
  return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
}

/* Valida extensión/tipo y que el contenido empiece con la firma «%PDF» */
async function exaEsPDF(file){
  if (!file) return false;
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") return false;
  try { return (await file.slice(0, 5).text()).startsWith("%PDF"); } catch { return false; }
}

/* Abre el PDF con un enlace firmado temporal (5 min), porque el bucket es privado */
async function verExamenPDF(id){
  const ex = (state.examenes || []).find(x => String(x.id) === String(id));
  if (!ex?.archivo_path){ toast("Este examen no tiene PDF adjunto.", true); return; }
  const w = window.open("", "_blank");   // se abre ya para que el navegador no lo bloquee
  try {
    const { data, error } = await sb.storage.from(BUCKET_EXAMENES).createSignedUrl(ex.archivo_path, 300);
    if (error || !data?.signedUrl) throw error || new Error("no se generó el enlace");
    if (w) w.location.href = data.signedUrl; else window.open(data.signedUrl, "_blank");
  } catch (err){
    if (w) w.close();
    toast("No se pudo abrir el PDF: " + (err?.message || "error"), true);
  }
}

function openExamenModal(pid, exId = null){
  const ex = exId ? (state.examenes || []).find(x => String(x.id) === String(exId)) : null;
  if (exId && !ex){ toast("No se encontró el examen.", true); return; }
  const editando = Boolean(ex);
  const actual = ex?.archivo_path ? { path: ex.archivo_path, nombre: ex.archivo_nombre || "documento.pdf" } : null;
  let archivo = null;          // PDF nuevo elegido en este modal
  let quitarActual = false;    // true si el usuario quitó el PDF que ya tenía
  let urlGuardada = "";        // para no perder el enlace al alternar entre PDF y URL

  const vTipo = ex ? (ex.tipo_examen ?? ex.tipo ?? "") : "";
  const vRes = ex ? (ex.resultados ?? ex.resultado ?? "") : "";
  const vFecha = ex?.fecha ? String(ex.fecha).slice(0, 10) : hoy();
  const vUrl = ex?.archivo_url || "";

  openModal({
    title: editando ? "Editar Examen / Resultado de Laboratorio" : "Registrar Examen / Resultado de Laboratorio",
    bodyHTML: `
      <form id="f-exa" class="form-grid">
        <div><label>Tipo de Examen *</label><input name="tipo_examen" required value="${esc(vTipo)}" placeholder="Hemograma, Bioquímica, Ecografía, Rayos X"></div>
        <div><label>Fecha *</label><input type="date" name="fecha" data-vxdtp value="${esc(vFecha)}" required></div>
        <div class="full"><label>Resultados e Interpretación *</label><textarea name="resultados" required>${esc(vRes)}</textarea></div>

        <div class="full">
          <label>Archivo PDF (Opcional)</label>
          <input type="file" id="exa-file" accept="application/pdf,.pdf" hidden>
          <div class="vx-pdf-drop" id="exa-drop" tabindex="0" role="button" aria-label="Subir archivo PDF">
            <i data-lucide="upload-cloud"></i>
            <div><strong>Subir PDF desde tu computadora</strong><span>Arrastra el archivo aquí o haz clic · máx. ${EXAMEN_PDF_MAX_MB} MB</span></div>
          </div>
          <div class="vx-pdf-file" id="exa-file-info" hidden>
            <i data-lucide="file-text"></i>
            <div><strong id="exa-file-name"></strong><span id="exa-file-size"></span></div>
            <button type="button" class="btn sm" id="exa-file-del">Quitar</button>
          </div>
          <div class="vx-pdf-file" id="exa-actual" hidden>
            <i data-lucide="file-check"></i>
            <div><strong>${esc(actual?.nombre || "")}</strong><span>PDF guardado</span></div>
            <div class="vx-pdf-acts">
              <button type="button" class="btn sm" id="exa-act-ver">Ver PDF</button>
              <button type="button" class="btn sm" id="exa-act-rep">Reemplazar</button>
              <button type="button" class="btn sm pel" id="exa-act-del">Quitar</button>
            </div>
          </div>
          <div class="cl-field-help" id="exa-pdf-help"></div>
        </div>

        <div class="full">
          <label>URL / Enlace de Archivo (Opcional)</label>
          <input name="archivo_url" id="exa-url" value="${esc(vUrl)}" placeholder="https://...">
          <div class="cl-field-help" id="exa-url-help"></div>
        </div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-exa" class="btn pri" id="exa-guardar">${editando ? "Guardar Cambios" : "Guardar Examen"}</button>`
  });
  if (typeof icons === "function") icons(); else window.lucide?.createIcons?.();
  if (typeof enhanceDateTimePickers === "function") enhanceDateTimePickers($("f-exa"));

  const drop = $("exa-drop"), input = $("exa-file"), info = $("exa-file-info"), panelActual = $("exa-actual"), url = $("exa-url");

  const pintar = () => {
    const mostrarActual = !!actual && !quitarActual && !archivo;
    const bloqueaURL = !!archivo || mostrarActual;
    drop.hidden = !!archivo || mostrarActual;
    info.hidden = !archivo;
    panelActual.hidden = !mostrarActual;
    if (archivo){
      $("exa-file-name").textContent = archivo.name;
      $("exa-file-size").textContent = exaFmtTam(archivo.size);
    }
    if (bloqueaURL){
      if (url.value){ urlGuardada = url.value; }
      url.value = "";
    } else if (!url.value && urlGuardada){
      url.value = urlGuardada;
      urlGuardada = "";
    }
    url.disabled = bloqueaURL;
    $("exa-url-help").textContent = archivo
      ? "Se usará el PDF; el enlace queda desactivado."
      : mostrarActual ? "Quita o reemplaza el PDF guardado para usar un enlace." : "";
    $("exa-pdf-help").textContent = (actual && quitarActual && !archivo)
      ? "El PDF guardado se eliminará al guardar los cambios."
      : (actual && archivo) ? "El PDF guardado será reemplazado al guardar los cambios." : "";
  };

  const elegir = async file => {
    if (!file) return;
    if (!(await exaEsPDF(file))){ toast("El archivo debe ser un PDF válido.", true); return; }
    if (file.size > EXAMEN_PDF_MAX_MB * 1024 * 1024){
      toast(`El PDF pesa ${exaFmtTam(file.size)}. El máximo es ${EXAMEN_PDF_MAX_MB} MB.`, true);
      return;
    }
    archivo = file;
    pintar();
  };

  drop.onclick = () => input.click();
  drop.onkeydown = e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); input.click(); } };
  input.onchange = () => { elegir(input.files[0]); input.value = ""; };
  drop.ondragover = e => { e.preventDefault(); drop.classList.add("on"); };
  drop.ondragleave = () => drop.classList.remove("on");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("on"); elegir(e.dataTransfer.files[0]); };
  $("exa-file-del").onclick = () => { archivo = null; pintar(); };
  $("exa-act-ver").onclick = () => verExamenPDF(ex.id);
  $("exa-act-rep").onclick = () => input.click();
  $("exa-act-del").onclick = () => { quitarActual = true; pintar(); };
  pintar();

  $("f-exa").onsubmit = async e => {
    e.preventDefault();
    const btn = $("exa-guardar");
    const textoBtn = btn.textContent;
    const fd = Object.fromEntries(new FormData(e.target));   // el campo URL no aparece si está desactivado
    const campos = { tipo_examen: fd.tipo_examen, fecha: fd.fecha, resultados: fd.resultados };
    let ruta = null, fila = null;
    btn.disabled = true;

    try {
      const extra = {};
      if (archivo){
        btn.textContent = "Subiendo PDF…";
        ruta = `${activeClinicaId() || "sin-clinica"}/${pid}/${crypto.randomUUID()}.pdf`;
        const { error } = await sb.storage.from(BUCKET_EXAMENES).upload(ruta, archivo, { contentType: "application/pdf", upsert: false });
        if (error){
          ruta = null;
          throw new Error(/not found/i.test(error.message || "")
            ? `Falta crear el bucket «${BUCKET_EXAMENES}» en Supabase (ejecuta el SQL indicado).`
            : error.message);
        }
        extra.archivo_path = ruta;
        extra.archivo_nombre = archivo.name;
        extra.archivo_url = "";
      } else if (actual && quitarActual){
        extra.archivo_path = null;
        extra.archivo_nombre = null;
        extra.archivo_url = fd.archivo_url || "";
      } else if (!actual){
        extra.archivo_url = fd.archivo_url || "";
      }   // si conserva el PDF actual, no se tocan las columnas de archivo

      const datos = { ...campos, ...extra };
      /* Se envían ambos nombres de columna (tipo/resultado y tipo_examen/resultados): db descarta los que no existan */
      const dbDatos = { ...datos, tipo: datos.tipo_examen, resultado: datos.resultados };

      btn.textContent = "Guardando…";
      fila = editando
        ? await db.update("examenes", ex.id, dbDatos)
        : await db.insert("examenes", { mascota_id: pid, ...dbDatos });
      if (ruta && fila?.archivo_path !== ruta){
        throw new Error("La tabla «examenes» no tiene las columnas archivo_path y archivo_nombre (ejecuta el SQL indicado).");
      }

      /* Guardado correcto: ahora sí se elimina el PDF anterior, si fue reemplazado o quitado */
      if (actual && (archivo || quitarActual)){
        try { await sb.storage.from(BUCKET_EXAMENES).remove([actual.path]); } catch (_) {}
      }
      if (!editando){
        let avisoRecibo = false;
        try { await vxVincularARecibo(vxFormExamen({ mascota_id: pid, ...datos }), { mascota_id: pid, ...datos }, pid); } catch (_) { avisoRecibo = true; }
        closeModal();
        await syncAllData();
        renderSaas();
        toast(avisoRecibo ? "Examen guardado, pero no se pudo vincular al recibo." : (ruta ? "Examen y PDF guardados." : "Examen guardado."), avisoRecibo);
        return;
      }
      closeModal();
      await syncAllData();
      renderSaas();
      toast("Examen actualizado.");
    } catch (err){
      /* Revertir: el PDF nuevo no queda huérfano y, si era un registro nuevo, tampoco su fila */
      if (ruta){ try { await sb.storage.from(BUCKET_EXAMENES).remove([ruta]); } catch (_) {} }
      if (!editando && fila?.id){ try { await db.remove("examenes", fila.id); } catch (_) {} }
      toast("No se pudo guardar el examen: " + (err?.message || "error"), true);
      btn.disabled = false;
      btn.textContent = textoBtn;
    }
  };
}

async function eliminarExamen(id){
  const ex = (state.examenes || []).find(x => String(x.id) === String(id));
  if (!ex) return;
  const nombre = ex.tipo_examen ?? ex.tipo ?? "este examen";
  if (!(await hcAsk({
    title: "Eliminar examen",
    message: `¿Eliminar el examen «${nombre}»${ex.archivo_path ? " y su PDF adjunto" : ""}?\n\nEsta acción no se puede deshacer.`,
    confirmText: "Eliminar", danger: true
  }))) return;
  try {
    await db.remove("examenes", id);
  } catch (err){
    toast("No se pudo eliminar el examen: " + (err?.message || "error"), true);
    return;
  }
  if (ex.archivo_path){
    try { await sb.storage.from(BUCKET_EXAMENES).remove([ex.archivo_path]); } catch (_) {}
  }
  if (typeof log === "function") log("Eliminó examen", "examenes", nombre);
  await syncAllData();
  renderSaas();
  toast("Examen eliminado.");
}

function openMedicacionModal(pid, id = null){
  const r = id ? hcBuscar(state.medicacion, id) : null;
  if (id && !r){ toast("No se encontró el registro.", true); return; }
  openModal({
    title: r ? "Editar Medicación" : "Prescribir Medicación",
    bodyHTML: `
      <form id="f-med" class="form-grid">
        <div class="full"><label>Medicamento / Principio Activo *</label><input name="medicamento" required value="${esc(r?.medicamento || "")}"></div>
        <div><label>Dosis *</label><input name="dosis" required placeholder="10 mg/kg o 1 comprimido" value="${esc(r?.dosis || "")}"></div>
        <div><label>Frecuencia *</label><input name="frecuencia" required placeholder="Cada 12 horas" value="${esc(r?.frecuencia || "")}"></div>
        <div><label>Duración</label><input name="duracion" placeholder="7 días" value="${esc(r?.duracion || "")}"></div>
        <div><label>Fecha Inicio</label><input type="date" name="fecha_inicio" value="${esc(hcFecha(r?.fecha_inicio))}"></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-med" class="btn pri">${r ? "Guardar Cambios" : "Prescribir"}</button>`
  });
  $("f-med").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    if (r){
      /* si cambió el inicio o la duración, se recalcula la fecha de fin */
      const dias = parseInt((String(payload.duracion || "").match(/\d+/) || [])[0], 10);
      if (dias && payload.fecha_inicio && typeof addDaysYMD === "function") payload.fecha_fin = addDaysYMD(payload.fecha_inicio, dias);
      await db.update("medicacion", r.id, payload);
      await hcEspejoMedEnConsulta(r.id, { ...r, ...payload });
    } else {
      await db.insert("medicacion", payload);
      await vxVincularARecibo("formulas", payload, pid);
    }
    closeModal();
    await syncAllData();
    renderSaas();
    toast(r ? "Medicación actualizada." : "Medicación prescrita.");
  };
}

function openDocModal(pid, tipo, id = null){
  const r = id ? hcBuscar(state.documentos, id) : null;
  if (id && !r){ toast("No se encontró el registro.", true); return; }
  if (r) tipo = r.tipo;
  const pet = state.mascotas.find(m => String(m.id) === String(pid));
  const templates = {
    "Receta Médica": `Rp/\n1. Medicamento: \n   Indicaciones: Administrar vía oral cada 12 horas por 7 días.\n\nRecomendaciones generales: Mantener hidratación constante y acudir a control.`,
    "Consentimiento Quirúrgico": `Yo, ${pet?.duenio_nombre || "________________"}, en calidad de propietario/responsable del paciente ${pet?.nombre || "________"} (${pet?.especie || ""}), autorizo al equipo médico de ${state.config.nombre_clinica} a realizar el procedimiento quirúrgico y anestésico indicado, habiendo sido informado de los beneficios y riesgos inherentes.`,
    "Certificado de Salud": `Certifico que el ejemplar ${pet?.nombre || "________"}, especie ${pet?.especie || ""}, raza ${pet?.raza || ""}, propiedad de ${pet?.duenio_nombre || "________"}, ha sido evaluado clínicamente en ${state.config.nombre_clinica} encontrándose clínicamente sano y apto.`
  };
  openModal({
    title: r ? `Editar ${tipo}` : `Generar ${tipo}`,
    size: "wide",
    bodyHTML: `
      <form id="f-doc" class="form-grid">
        <div><label>Tipo Documento</label><input name="tipo" value="${esc(tipo)}" readonly></div>
        <div><label>Fecha</label><input type="date" name="fecha" value="${esc(hcFecha(r?.fecha))}"></div>
        <div class="full"><label>Título *</label><input name="titulo" value="${esc(r ? (r.titulo || "") : tipo + " - " + (pet?.nombre||""))}" required></div>
        <div class="full"><label>Contenido del Documento *</label><textarea name="contenido" style="min-height:160px" required>${esc(r ? (r.contenido || "") : (templates[tipo] || ""))}</textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-doc" class="btn pri">${r ? "Guardar Cambios" : "Guardar Documento"}</button>`
  });
  $("f-doc").onsubmit = async e => {
    e.preventDefault();
    const payload = { mascota_id: pid, ...Object.fromEntries(new FormData(e.target)) };
    if (r) await db.update("documentos_clinicos", r.id, payload);
    else await db.insert("documentos_clinicos", payload);
    closeModal();
    await syncAllData();
    renderSaas();
    toast(r ? "Documento actualizado." : "Documento clínico guardado.");
  };
}

/* ============ Filas editables de la historia clínica ============ */
const HC_TIPOS = {
  vacuna:     { tabla: "vacunas",                etiqueta: "la vacuna",          nombre: r => r.vacuna,                lista: () => state.vacunas },
  desp:       { tabla: "desparasitaciones",      etiqueta: "la desparasitación", nombre: r => r.producto,             lista: () => state.desparasitaciones },
  cirugia:    { tabla: "cirugias",               etiqueta: "la cirugía",         nombre: r => r.procedimiento,        lista: () => state.cirugias },
  medicacion: { tabla: "medicacion",             etiqueta: "la medicación",      nombre: r => r.medicamento,          lista: () => state.medicacion },
  doc:        { tabla: "documentos_clinicos",    etiqueta: "el documento",       nombre: r => r.titulo,               lista: () => state.documentos },
  proc:       { tabla: "procedimientos_mascota", etiqueta: "el procedimiento",   nombre: r => r.nombre_procedimiento, lista: () => state.procMascota }
};

/* Confirmación propia de la app (si el módulo no está cargado, usa la del navegador) */
const hcAsk = o => typeof vxConfirm === "function" ? vxConfirm(o) : Promise.resolve(confirm(o.message));
const hcBuscar = (lista, id) => (lista || []).find(x => String(x.id) === String(id)) || null;
const hcFecha = f => f ? String(f).slice(0, 10) : hoy();
const hcLista = v => Array.isArray(v) ? v : (typeof v === "string" && v ? (() => { try { return JSON.parse(v); } catch { return []; } })() : []);

/* Una prescripción creada desde una consulta guarda su id dentro de la consulta: se mantienen sincronizadas */
async function hcEspejoMedEnConsulta(medId, fila){
  for (const c of state.consultas || []){
    const lista = hcLista(c.medicamentos);
    if (!lista.some(m => String(m.medicacion_id) === String(medId))) continue;
    const nueva = lista.map(m => String(m.medicacion_id) !== String(medId) ? m : {
      ...m, nombre: fila.medicamento, frecuencia: fila.frecuencia || "", duracion: fila.duracion || "",
      dosis: [fila.dosis, fila.via_administracion].filter(Boolean).join(" - ")
    });
    try { await db.update("consultas", c.id, { medicamentos: nueva }); } catch (_) {}
  }
}

async function hcMarcarMedSinAgenda(medId){
  for (const c of state.consultas || []){
    const lista = hcLista(c.medicamentos);
    if (!lista.some(m => String(m.medicacion_id) === String(medId))) continue;
    const nueva = lista.map(m => {
      if (String(m.medicacion_id) !== String(medId)) return m;
      const { medicacion_id, ...resto } = m;
      return { ...resto, sin_agenda: true };
    });
    try { await db.update("consultas", c.id, { medicamentos: nueva }); } catch (_) {}
  }
}

function hcAbrir(tipo, id){
  const pid = state.selectedPetId;
  if (tipo === "consulta"){
    if (typeof openConsultaAtencion === "function") openConsultaAtencion({ consultaId: id, petId: pid });
    else toast("La ventana de consulta no está cargada.", true);
  }
  else if (tipo === "vacuna") openVacunaModal(pid, id);
  else if (tipo === "desp") openDespModal(pid, id);
  else if (tipo === "cirugia") openCirugiaModal(pid, id);
  else if (tipo === "examen") openExamenModal(pid, id);
  else if (tipo === "medicacion") openMedicacionModal(pid, id);
  else if (tipo === "doc") openDocModal(pid, null, id);
  else if (tipo === "proc"){
    if (typeof openRegistrarProcPacienteModal === "function") openRegistrarProcPacienteModal(id);
    else toast("La ventana de procedimientos no está cargada.", true);
  }
}

async function hcEliminar(tipo, id){
  if (tipo === "consulta"){
    if (typeof eaEliminarConsulta === "function") return eaEliminarConsulta(id);
    toast("La ventana de consulta no está cargada.", true);
    return;
  }
  if (tipo === "examen") return eliminarExamen(id);
  const t = HC_TIPOS[tipo];
  const r = t && hcBuscar(t.lista(), id);
  if (!r) return;
  const nombre = t.nombre(r) || "";
  if (!(await hcAsk({
    title: "Eliminar " + t.etiqueta.replace(/^(el|la) /, ""),
    message: `¿Eliminar ${t.etiqueta} «${nombre}»?\n\nEsta acción no se puede deshacer.`,
    confirmText: "Eliminar", danger: true
  }))) return;
  try {
    await db.remove(t.tabla, id);
  } catch (err){
    toast("No se pudo eliminar: " + (err?.message || "error"), true);
    return;
  }
  if (tipo === "medicacion") await hcMarcarMedSinAgenda(id);
  if (typeof log === "function") log("Eliminó " + t.etiqueta.replace(/^(el|la) /, ""), t.tabla, nombre);
  try { await syncAllData(); renderSaas(); } catch (_) {}
  toast("Registro eliminado.");
}

function hcEnlazar(){
  const root = $("workspace");
  if (!root || root._hcBound) return;
  root._hcBound = true;
  root.addEventListener("click", e => {
    const del = e.target.closest("[data-hc-del]");
    if (del){ e.preventDefault(); e.stopPropagation(); hcEliminar(del.dataset.hcDel, del.dataset.hcId); return; }
    const fila = e.target.closest("[data-hc-open]");
    if (!fila || e.target.closest("a, button, input, select, textarea, label")) return;
    hcAbrir(fila.dataset.hcOpen, fila.dataset.hcId);
  });
  root.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-hc-open]")){
      e.preventDefault();
      hcAbrir(e.target.dataset.hcOpen, e.target.dataset.hcId);
    }
  });
}
