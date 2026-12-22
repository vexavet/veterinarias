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
        <thead><tr><th>Fecha</th><th>Tipo de Examen</th><th>Resultados / Hallazgos</th><th>Adjunto</th><th>Acciones</th></tr></thead>
        <tbody>
          ${exas.map(ex => `<tr>
            <td>${fecha(ex.fecha)}</td>
            <td><strong>${esc(ex.tipo_examen ?? ex.tipo ?? "—")}</strong></td>
            <td>${esc(ex.resultados ?? ex.resultado ?? "—")}</td>
            <td>${ex.archivo_path
              ? `<button type="button" class="btn sm" title="${esc(ex.archivo_nombre || "PDF")}" onclick="verExamenPDF('${esc(ex.id)}')">Ver PDF</button>`
              : ex.archivo_url ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(ex.archivo_url)}">Ver Archivo</a>` : "—"}</td>
            <td><div class="vx-row-acts">
              <button type="button" class="btn sm" onclick="openExamenModal('${pid}', '${esc(ex.id)}')">Editar</button>
              <button type="button" class="btn sm pel" onclick="eliminarExamen('${esc(ex.id)}')">Eliminar</button>
            </div></td>
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">Sin exámenes registrados.</td></tr>`}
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
    size:"wide",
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
    size:"wide",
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
    size:"wide",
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
    size:"wide",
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
  if (!confirm(`¿Eliminar el examen «${nombre}»${ex.archivo_path ? " y su PDF adjunto" : ""}?\n\nEsta acción no se puede deshacer.`)) return;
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
