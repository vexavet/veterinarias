/* ============ 4. MASCOTAS / PACIENTES ============ */
function viewMascotas(){
  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Pacientes / Mascotas</h1>
        <p class="page-sub">Fichas clínicas, carnet digital público, tarjetas NFC y control preventivo</p>
      </div>
      <div class="fila">
        <button class="btn" id="toggle-pet-view"><i data-lucide="${state.petViewMode==="cards"?"list":"layout-grid"}"></i> ${state.petViewMode==="cards"?"Vista Tabla":"Vista Tarjetas"}</button>
        <button class="btn pri" onclick="openMascotaModal()"><i data-lucide="plus"></i> Registrar Paciente</button>
      </div>
    </div>

    <div class="toolbar">
      <input id="pet-q" type="search" placeholder="Buscar por nombre, especie, propietario, microchip o NFC…" style="min-width:290px">
      <select id="pet-esp">
        <option value="">Todas las especies</option>
        ${[...new Set(state.mascotas.map(m=>m.especie).filter(Boolean))].map(e => `<option>${esc(e)}</option>`).join("")}
      </select>
    </div>

    <div id="pets-container"></div>
  `;

  const paintPets = () => {
    const q = ($("pet-q").value || "").trim().toLowerCase();
    const esp = $("pet-esp").value;
    const list = state.mascotas.filter(m =>
      (!esp || m.especie === esp) &&
      (m.nombre + " " + (m.especie||"") + " " + (m.raza||"") + " " + (m.duenio_nombre||"") + " " + (m.microchip||"") + " " + (m.nfc_uid||"")).toLowerCase().includes(q)
    );
    const cont = $("pets-container");
    if (!list.length){
      cont.innerHTML = `<div class="card card-body" style="text-align:center;color:#64748b;padding:34px">No se encontraron mascotas con los filtros actuales.</div>`;
      return;
    }

    if (state.petViewMode === "table"){
      cont.innerHTML = `<div class="card"><div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Paciente</th><th>Especie / Raza</th><th>Edad / Sexo</th><th>Propietario</th><th>Carnet / NFC</th><th>Acciones</th></tr></thead>
        <tbody>
          ${list.map(m => `<tr>
            <td><div class="fila"><div class="pet-ava" style="width:36px;height:36px;font-size:.9rem">${avatarHTML(m.foto_url, m.nombre)}</div><strong>${esc(m.nombre)}</strong></div></td>
            <td>${esc(m.especie)} · ${esc(m.raza||"—")}</td>
            <td>${edad(m.fecha_nacimiento)} · ${esc(m.sexo||"—")}</td>
            <td>${esc(m.duenio_nombre||"—")}<div style="font-size:.76rem;color:#64748b">${esc(m.duenio_telefono||"")}</div></td>
            <td>
              <div class="fila">
                <span class="badge ${m.vacunas_al_dia?"b-ok":"b-warn"}">${m.vacunas_al_dia?"Al día":"Pendiente"}</span>
                ${m.nfc_uid ? `<span class="badge b-teal" title="UID NFC: ${esc(m.nfc_uid)}">NFC</span>` : ""}
              </div>
            </td>
            <td>
              <div class="fila">
                <button class="btn sm pri" onclick="navTo('historia','${m.id}')">Historia</button>
                <button class="btn sm" onclick="openMascotaModal('${m.id}')">Editar</button>
                <button class="btn sm" onclick="verCarnetPublico('${m.id}')">Carnet</button>
              </div>
            </td>
          </tr>`).join("")}
        </tbody>
      </table></div></div>`;
    } else {
      cont.innerHTML = `<div class="pet-grid">
        ${list.map(m => `
          <div class="pet-card">
            <div style="display:flex;align-items:center;gap:12px">
              <div class="pet-ava">${avatarHTML(m.foto_url, m.nombre)}</div>
              <div style="min-width:0;flex:1">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong style="font-size:1.05rem">${esc(m.nombre)}</strong>
                  <div class="fila" style="gap:4px">
                    ${m.nfc_uid ? `<span class="badge b-teal" title="UID NFC: ${esc(m.nfc_uid)}">NFC</span>` : ""}
                    <span class="badge ${m.vacunas_al_dia?"b-ok":"b-warn"}">${m.vacunas_al_dia?"Vacunas OK":"Pendiente"}</span>
                  </div>
                </div>
                <div style="font-size:.82rem;color:#64748b">${esc([m.especie, m.raza].filter(Boolean).join(" · "))}</div>
                <div style="font-size:.78rem;color:#64748b">${edad(m.fecha_nacimiento)} · ${esc(m.sexo||"—")} ${m.peso_kg ? `· ${m.peso_kg} kg` : ""}</div>
              </div>
            </div>
            <div style="font-size:.82rem;padding:8px 10px;background:#f8fafc;border-radius:8px;border:1px solid #f1f5f9">
              <strong>Dueño:</strong> ${esc(m.duenio_nombre || "Sin asignar")} ${m.duenio_telefono ? `(${esc(m.duenio_telefono)})` : ""}
            </div>
            <div class="fila" style="margin-top:auto">
              <button class="btn sm pri" style="flex:1" onclick="navTo('historia','${m.id}')">Historia Clínica</button>
              <button class="btn sm" onclick="openMascotaModal('${m.id}')">Editar</button>
              <button class="btn sm" onclick="verCarnetPublico('${m.id}')" title="Carnet Digital Público (vista previa)">Carnet</button>
            </div>
          </div>
        `).join("")}
      </div>`;
    }
  };
  paintPets();
  $("pet-q").oninput = paintPets;
  $("pet-esp").onchange = paintPets;
  $("toggle-pet-view").onclick = () => { state.petViewMode = state.petViewMode === "cards" ? "table" : "cards"; viewMascotas(); };
}

function openMascotaModal(id = null, defaultNfcUid = "", defaultOwner = ""){
  const m = id ? state.mascotas.find(x => String(x.id) === String(id)) : null;
  const currentNfc = m ? getPetNfcUid(m) : normalizeNfcUid(defaultNfcUid);
  openModal({
    title: m ? `Editar Paciente · ${m.nombre}` : "Registrar Nuevo Paciente",
    size: "wide",
    bodyHTML: `
      <form id="f-mascota" class="form-grid">
        <div><label>Nombre de la Mascota *</label><input name="nombre" value="${esc(m?.nombre||"")}" required></div>
        <div><label>Especie *</label><input name="especie" list="dl-esp" value="${esc(m?.especie||"Canino")}" required><datalist id="dl-esp"><option>Canino</option><option>Felino</option><option>Ave</option><option>Conejo</option><option>Roedor</option><option>Reptil</option></datalist></div>
        <div><label>Raza</label><input name="raza" value="${esc(m?.raza||"")}"></div>
        <div><label>Sexo</label><select name="sexo"><option ${m?.sexo==="Macho"?"selected":""}>Macho</option><option ${m?.sexo==="Hembra"?"selected":""}>Hembra</option></select></div>
        <div><label>Fecha de Nacimiento</label><input type="date" name="fecha_nacimiento" value="${m?.fecha_nacimiento||""}"></div>
        <div><label>Color / Señas</label><input name="color" value="${esc(m?.color||"")}"></div>
        <div><label>Peso Actual (kg)</label><input type="number" step="0.01" name="peso_kg" value="${m?.peso_kg ?? ""}"></div>
        <div><label>Microchip</label><input name="microchip" value="${esc(m?.microchip||"")}"></div>
        <div><label>Esterilizado</label><select name="esterilizado"><option value="false" ${!m?.esterilizado?"selected":""}>No</option><option value="true" ${m?.esterilizado?"selected":""}>Sí</option></select></div>
        <div><label>Estado Vacunas</label><select name="vacunas_al_dia"><option value="true" ${m?.vacunas_al_dia!==false?"selected":""}>Al día</option><option value="false" ${m?.vacunas_al_dia===false?"selected":""}>Pendientes</option></select></div>

        <div class="full" style="background:${currentNfc?"#f0fdf4":"#f8fafc"};border:1.5px dashed ${currentNfc?"#16a34a":"#94a3b8"};border-radius:10px;padding:12px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">
            <label style="margin:0;color:#0f172a"><i data-lucide="nfc" style="width:15px;height:15px;vertical-align:-3px;color:#0d9488;margin-right:4px"></i>Tarjeta NFC Única (ACR122U-A9)</label>
            <span class="badge ${nfcState.connected?"b-ok":"b-gray"}">${nfcState.connected ? "Lector listo: acerca la tarjeta ahora" : "Puedes acercar la tarjeta o escribir UID"}</span>
          </div>
          <div class="fila">
            <input name="nfc_uid" id="pm-nfc-uid" data-pet-id="${esc(m?.id || "")}" value="${esc(currentNfc)}" placeholder="Acerca una tarjeta NFC al lector USB para capturar su código único…" style="flex:1;font-family:monospace;font-weight:600;letter-spacing:.05em">
            <button type="button" class="btn sm pel" onclick="$('pm-nfc-uid').value=''">Desvincular</button>
          </div>
          <div style="font-size:.76rem;color:#64748b;margin-top:4px">Cada tarjeta NFC es única por mascota y se bloquea automáticamente para no duplicarse en otro paciente.</div>
        </div>

        <div class="full"><label>Foto de la Mascota</label><input type="file" id="pm-foto" accept="image/jpeg,image/png,image/webp"></div>
        <div class="full" style="border-top:1px solid #e2e8f0;padding-top:10px;margin-top:4px"><strong>Datos del Propietario</strong></div>
        <div><label>Nombre del Propietario *</label><input name="duenio_nombre" list="dl-props" value="${esc(m?.duenio_nombre || defaultOwner)}" required><datalist id="dl-props">${state.propietarios.map(p=>`<option value="${esc(p.nombre)}">`).join("")}</datalist></div>
        <div><label>Teléfono / WhatsApp</label><input name="duenio_telefono" value="${esc(m?.duenio_telefono||"")}"></div>
        <div><label>Correo Propietario</label><input type="email" name="duenio_email" value="${esc(m?.duenio_email||"")}"></div>
        <div><label>Dirección</label><input name="duenio_direccion" value="${esc(m?.duenio_direccion||"")}"></div>
        <div class="full"><label>Alergias / Notas Médicas Importantes</label><textarea name="notas">${esc(m?.notas||"")}</textarea></div>
      </form>
    `,
    footHTML: `
      ${m ? `<button type="button" class="btn pel" style="margin-right:auto" onclick="eliminarMascota('${m.id}')">Eliminar</button>` : ""}
      <button type="button" class="btn" onclick="closeModal()">Cancelar</button>
      <button type="submit" form="f-mascota" class="btn pri">Guardar Paciente</button>
    `
  });

  $("f-mascota").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const nfcUid = normalizeNfcUid(fd.get("nfc_uid"));

    if (nfcUid){
      const conflictPet = state.mascotas.find(x => getPetNfcUid(x) === nfcUid && String(x.id) !== String(m?.id || ""));
      if (conflictPet){
        toast(`La tarjeta NFC (${nfcUid}) ya está asignada a ${conflictPet.nombre}.`, true);
        return;
      }
    }

    let foto_url = m?.foto_url || null;
    const f = $("pm-foto").files[0];
    if (f){
      const bmp = await createImageBitmap(f), k = Math.min(1, 500 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
      const ruta = `${m?.id || crypto.randomUUID()}/${Date.now()}.jpg`;
      if (!(await sb.storage.from(BUCKET).upload(ruta, blob, {contentType:"image/jpeg", upsert:true})).error){
        foto_url = sb.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
      }
    }
    const payload = {
      nombre: fd.get("nombre").trim(),
      especie: fd.get("especie").trim(),
      raza: fd.get("raza").trim(),
      sexo: fd.get("sexo"),
      fecha_nacimiento: fd.get("fecha_nacimiento") || null,
      color: fd.get("color").trim(),
      peso_kg: fd.get("peso_kg") ? Number(fd.get("peso_kg")) : null,
      microchip: fd.get("microchip").trim(),
      esterilizado: fd.get("esterilizado") === "true",
      vacunas_al_dia: fd.get("vacunas_al_dia") === "true",
      nfc_uid: nfcUid || null,
      foto_url,
      duenio_nombre: fd.get("duenio_nombre").trim(),
      duenio_telefono: fd.get("duenio_telefono").trim(),
      duenio_email: fd.get("duenio_email").trim(),
      duenio_direccion: fd.get("duenio_direccion").trim(),
      notas: fd.get("notas").trim()
    };
    let savedPet = null;
    if (m){
      savedPet = await db.update("mascotas", m.id, payload);
      saveLocalNfcMap(nfcUid, m.id);
    } else {
      savedPet = await db.insert("mascotas", payload);
      if (savedPet?.id) saveLocalNfcMap(nfcUid, savedPet.id);
      state.selectedPetId = savedPet?.id || state.selectedPetId;
    }
    log(m ? "Editó paciente" : "Registró paciente", "mascotas", payload.nombre);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Ficha de paciente guardada.");
  };
}
async function eliminarMascota(id){
  if (!confirm("¿Eliminar este paciente y toda su información?")) return;
  saveLocalNfcMap("", id);
  await db.remove("mascotas", id);
  state.selectedPetId = null;
  closeModal();
  await syncAllData();
  renderSaas();
  toast("Paciente eliminado.");
}
