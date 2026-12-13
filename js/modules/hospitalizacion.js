/* ============ 7. HOSPITALIZACIÓN Y KARDEX ============ */
function viewHospitalizacion(){
  const activos = state.hospitalizaciones.filter(h => h.estado !== "Alta médica");
  const altas = state.hospitalizaciones.filter(h => h.estado === "Alta médica");
  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Hospitalización y Kardex Clínico</h1>
        <p class="page-sub">Control de pacientes internados, jaulas, signos vitales, medicación administrada y evolución</p>
      </div>
      <button class="btn pri" onclick="openHospitalizarModal()"><i data-lucide="plus"></i> Ingresar Paciente a Hospitalización</button>
    </div>

    <div class="grid-2" style="margin-bottom:20px">
      ${activos.length ? activos.map(h => {
        const logs = state.kardex.filter(k => String(k.hospitalizacion_id) === String(h.id));
        return `<div class="card">
          <div class="card-head">
            <div>
              <strong>${esc(h.mascota_nombre)}</strong> <span class="badge b-gray">${esc(h.jaula || "Jaula 1")}</span>
              <div style="font-size:.78rem;color:#64748b">Ingreso: ${fechaHora(h.fecha_ingreso)} · Dx: ${esc(h.motivo_diagnostico)}</div>
            </div>
            <span class="badge ${h.estado==="Crítico"?"b-err":h.estado==="Observación"?"b-warn":"b-ok"}">${esc(h.estado)}</span>
          </div>
          <div class="card-body">
            <div class="fila" style="margin-bottom:12px">
              <button class="btn sm pri" onclick="openKardexModal('${h.id}','${esc(h.mascota_nombre)}')">+ Registro Kardex</button>
              <button class="btn sm" onclick="cambiarEstadoHosp('${h.id}','Estable')">Estable</button>
              <button class="btn sm" onclick="cambiarEstadoHosp('${h.id}','Crítico')">Crítico</button>
              <button class="btn sm sec" onclick="cambiarEstadoHosp('${h.id}','Alta médica')">Dar Alta</button>
            </div>
            <div style="max-height:210px;overflow-y:auto;display:grid;gap:8px">
              ${logs.length ? logs.map(k => `
                <div style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:.82rem">
                  <div style="display:flex;justify-content:space-between">
                    <strong>${esc(k.tipo_registro || "Evolución")}</strong>
                    <span style="color:#64748b">${fechaHora(k.creado_en)} · ${esc(k.registrado_por||"")}</span>
                  </div>
                  <div>${esc(k.detalle)} ${k.temperatura ? `· Temp: ${k.temperatura}°C` : ""} ${k.frecuencia_cardiaca ? `· FC: ${k.frecuencia_cardiaca}` : ""}</div>
                </div>
              `).join("") : `<div style="color:#64748b;font-size:.83rem">Sin registros en Kardex aún.</div>`}
            </div>
          </div>
        </div>`;
      }).join("") : `<div class="card card-body full" style="grid-column:1/-1;text-align:center;padding:32px;color:#64748b">No hay pacientes hospitalizados en este momento.</div>`}
    </div>

    ${altas.length ? `<div class="card">
      <div class="card-head"><span class="card-title">Historial de Altas Médicas (${altas.length})</span></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Paciente</th><th>Jaula</th><th>Motivo / Diagnóstico</th><th>Ingreso</th><th>Estado</th></tr></thead>
        <tbody>${altas.map(a => `<tr><td><strong>${esc(a.mascota_nombre)}</strong></td><td>${esc(a.jaula)}</td><td>${esc(a.motivo_diagnostico)}</td><td>${fechaHora(a.fecha_ingreso)}</td><td><span class="badge b-ok">Alta médica</span></td></tr>`).join("")}</tbody>
      </table></div>
    </div>` : ""}
  `;
}

function openHospitalizarModal(defaultPetId = null){
  openModal({
    title: "Ingreso a Hospitalización",
    bodyHTML: `
      <form id="f-hosp" class="form-grid">
        <div><label>Paciente *</label><select name="mascota_id" id="hp-pet" required>${state.mascotas.map(m => `<option value="${m.id}" ${String(m.id)===String(defaultPetId)?"selected":""}>${esc(m.nombre)}</option>`).join("")}</select></div>
        <div><label>Jaula / Box *</label><input name="jaula" value="Box Hospitalización 1" required></div>
        <div><label>Estado Clínico</label><select name="estado"><option>Observación</option><option>Estable</option><option>Crítico</option></select></div>
        <div><label>Veterinario Responsable</label><input name="veterinario" value="${esc(perfil.nombre)}"></div>
        <div class="full"><label>Motivo de Ingreso / Diagnóstico *</label><textarea name="motivo_diagnostico" required></textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-hosp" class="btn pri">Ingresar Paciente</button>`
  });
  $("f-hosp").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const sel = $("hp-pet");
    await db.insert("hospitalizaciones", {
      mascota_id: fd.get("mascota_id"),
      mascota_nombre: sel.options[sel.selectedIndex]?.text || "Paciente",
      jaula: fd.get("jaula"),
      estado: fd.get("estado"),
      veterinario: fd.get("veterinario"),
      motivo_diagnostico: fd.get("motivo_diagnostico"),
      fecha_ingreso: new Date().toISOString()
    });
    closeModal();
    await syncAllData();
    state.route = "hospitalizacion";
    renderSaas();
    toast("Paciente ingresado a hospitalización.");
  };
}

function openKardexModal(hospId, petName){
  openModal({
    title: `Nuevo Registro Kardex · ${petName}`,
    bodyHTML: `
      <form id="f-kdx" class="form-grid">
        <div><label>Tipo de Registro</label><select name="tipo_registro"><option>Medicación Administrada</option><option>Signos Vitales</option><option>Alimentación / Hidratación</option><option>Evolución Clínica</option></select></div>
        <div><label>Temperatura (°C)</label><input type="number" step="0.1" name="temperatura"></div>
        <div><label>Frecuencia Cardíaca (lpm)</label><input type="number" name="frecuencia_cardiaca"></div>
        <div><label>Registrado por</label><input name="registrado_por" value="${esc(perfil.nombre)}"></div>
        <div class="full"><label>Detalle / Observaciones *</label><textarea name="detalle" required placeholder="Ej. Se administra Meloxicam 0.1 mg/kg SC, paciente alerta y con buen apetito."></textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-kdx" class="btn pri">Guardar en Kardex</button>`
  });
  $("f-kdx").onsubmit = async e => {
    e.preventDefault();
    const payload = { hospitalizacion_id: hospId, ...Object.fromEntries(new FormData(e.target)) };
    await db.insert("kardex_hospitalizacion", payload);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Registro añadido al Kardex.");
  };
}
async function cambiarEstadoHosp(id, estado){
  await db.update("hospitalizaciones", id, { estado });
  if (estado === "Alta médica") await vxVincularHospitalizacion(id);
  await syncAllData();
  renderSaas();
  toast(`Estado actualizado a: ${estado}`);
}
