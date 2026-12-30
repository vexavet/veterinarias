/* ============ 6. PROCEDIMIENTOS VETERINARIOS ============ */
function viewProcedimientos(){
  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Catálogo de Procedimientos Veterinarios</h1>
        <p class="page-sub">Servicios clínicos, cirugías, curaciones, grooming y registro aplicado a pacientes</p>
      </div>
      <div class="fila">
        <button class="btn" onclick="openRegistrarProcPacienteModal()"><i data-lucide="check-square"></i> Aplicar a Paciente</button>
        <button class="btn pri" onclick="openCatalogoProcModal()"><i data-lucide="plus"></i> Nuevo Procedimiento</button>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head"><span class="card-title">Tarifario de Procedimientos (${state.procedimientos.length})</span></div>
        <div class="tbl-wrap"><table class="saas-tbl">
          <thead><tr><th>Procedimiento</th><th>Categoría</th><th>Precio</th><th>Acciones</th></tr></thead>
          <tbody>
            ${state.procedimientos.map(p => `<tr>
              <td><strong>${esc(p.nombre)}</strong><div style="font-size:.76rem;color:#64748b">${esc(p.descripcion||"")}</div></td>
              <td><span class="badge b-teal">${esc(p.categoria || "Clínico")}</span></td>
              <td><strong>${money(p.precio)}</strong></td>
              <td><button class="btn sm pri" onclick="addProcToPOS('${p.id}')">+ Cobrar POS</button></td>
            </tr>`).join("") || `<tr><td colspan="4" style="text-align:center;color:#64748b;padding:22px">Crea tu catálogo de servicios y procedimientos veterinarios.</td></tr>`}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">Historial de Procedimientos Realizados</span></div>
        <div class="tbl-wrap"><table class="saas-tbl">
          <thead><tr><th>Fecha</th><th>Paciente</th><th>Procedimiento</th><th>Veterinario</th></tr></thead>
          <tbody>
            ${state.procMascota.map(pm => `<tr>
              <td>${fecha(pm.fecha)}</td>
              <td><strong>${esc(pm.mascota_nombre)}</strong></td>
              <td>${esc(pm.nombre_procedimiento)}</td>
              <td>${esc(pm.veterinario || "—")}</td>
            </tr>`).join("") || `<tr><td colspan="4" style="text-align:center;color:#64748b;padding:22px">Aún no se han registrado procedimientos realizados.</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>
  `;
}

function openCatalogoProcModal(){
  openModal({
    title: "Nuevo Procedimiento en Catálogo",
    bodyHTML: `
      <form id="f-catp" class="form-grid">
        <div class="full"><label>Nombre del Procedimiento *</label><input name="nombre" required placeholder="Ej. Limpieza Dental Ultrasónica"></div>
        <div><label>Categoría</label><select name="categoria"><option>Consulta</option><option>Cirugía</option><option>Laboratorio</option><option>Imagenología</option><option>Peluquería / Estética</option><option>Urgencias</option></select></div>
        <div><label>Precio (${state.config.moneda}) *</label><input type="number" step="0.01" name="precio" required></div>
        <div class="full"><label>Descripción / Protocolo</label><textarea name="descripcion"></textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-catp" class="btn pri">Guardar</button>`
  });
  $("f-catp").onsubmit = async e => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target));
    payload.precio = Number(payload.precio || 0);
    await db.insert("procedimientos", payload);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Procedimiento añadido al catálogo.");
  };
}

function openRegistrarProcPacienteModal(procId = null){
  const pm = procId ? (state.procMascota || []).find(x => String(x.id) === String(procId)) : null;
  if (procId && !pm){ toast("No se encontró el procedimiento.", true); return; }
  openModal({
    title: pm ? "Editar Procedimiento Realizado" : "Registrar Procedimiento Realizado a Paciente",
    bodyHTML: `
      <form id="f-procp" class="form-grid">
        <div><label>Paciente *</label><select name="mascota_id" id="pp-pet" required ${pm ? "disabled" : ""}>${state.mascotas.map(m => `<option value="${m.id}" ${pm && String(pm.mascota_id) === String(m.id) ? "selected" : ""}>${esc(m.nombre)}</option>`).join("")}</select></div>
        <div><label>Fecha *</label><input type="date" name="fecha" value="${esc(pm?.fecha ? String(pm.fecha).slice(0, 10) : hoy())}" required></div>
        <div class="full"><label>Procedimiento *</label><input name="nombre_procedimiento" list="dl-procs" required value="${esc(pm?.nombre_procedimiento || "")}"><datalist id="dl-procs">${state.procedimientos.map(p=>`<option value="${esc(p.nombre)}">`).join("")}</datalist></div>
        <div class="full"><label>Veterinario</label><input name="veterinario" value="${esc(pm ? (pm.veterinario || "") : perfil.nombre)}"></div>
        <div class="full"><label>Observaciones</label><textarea name="notas">${esc(pm?.notas || "")}</textarea></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-procp" class="btn pri">${pm ? "Guardar Cambios" : "Registrar"}</button>`
  });
  $("f-procp").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (pm){
      await db.update("procedimientos_mascota", pm.id, {
        fecha: fd.get("fecha"),
        nombre_procedimiento: fd.get("nombre_procedimiento"),
        veterinario: fd.get("veterinario"),
        notas: fd.get("notas")
      });
      closeModal();
      await syncAllData();
      renderSaas();
      toast("Procedimiento actualizado.");
      return;
    }
    const sel = $("pp-pet");
    await db.insert("procedimientos_mascota", {
      mascota_id: fd.get("mascota_id"),
      mascota_nombre: sel.options[sel.selectedIndex]?.text || "Paciente",
      fecha: fd.get("fecha"),
      nombre_procedimiento: fd.get("nombre_procedimiento"),
      veterinario: fd.get("veterinario"),
      notas: fd.get("notas")
    });
    await vxVincularARecibo("procedimientos", { nombre_procedimiento: fd.get("nombre_procedimiento") }, fd.get("mascota_id"));
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Procedimiento clínico registrado.");
  };
}
