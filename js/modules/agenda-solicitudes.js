/* ============ SOLICITUDES DE AGENDAMIENTO ============
   Archivo: js/modules/agenda-solicitudes.js
   - Carnet público: formulario "Solicitar cita" (solo si la clínica activó "Recibir solicitudes")
   - Agenda: tarjeta con las solicitudes pendientes (Agendar / Rechazar)
   Requiere el SQL de solicitudes-cita.sql ejecutado en Supabase.
*/

/* ---------- Lado público (carnet de la mascota) ---------- */
/*async function agMontarSolicitudPublica(mascotaId){
  let info = null;
  try {
    const { data, error } = await sb.rpc("solicitud_cita_info", { p_mascota: String(mascotaId) });
    if (error) return;
    info = data;
  } catch { return; }
  if (!info || !info.habilitada) return;

  const main = $("pub-main");
  if (!main) return;
  main.insertAdjacentHTML("beforeend", `
    <article class="panel pub" id="ag-pub-solicitud" style="margin-top:16px">
      <h3 style="font-size:1.08rem;margin:0 0 4px">Solicitar una cita</h3>
      <p style="margin:0 0 14px;color:var(--saas-muted);font-size:.88rem">
        ${esc(info.clinica || "La clínica")} revisará tu solicitud y te contactará para confirmarla.
        ${info.horario ? `<br>Horario de atención: <strong>${esc(info.horario)}</strong>` : ""}
      </p>
      <form id="f-ag-solicitud" class="form-grid">
        <div><label>Tu nombre *</label><input name="nombre" required maxlength="120"></div>
        <div><label>Teléfono / WhatsApp *</label><input name="telefono" required maxlength="40" inputmode="tel"></div>
        <div><label>Correo (opcional)</label><input type="email" name="email" maxlength="120"></div>
        <div><label>Fecha y hora preferida *</label>
          <input type="datetime-local" name="fecha" required min="${agLocalInput(new Date())}"></div>
        <div class="full"><label>Motivo de la consulta</label><textarea name="motivo" maxlength="500"></textarea></div>
        <div class="full"><button class="btn pri" type="submit">Enviar solicitud</button></div>
      </form>
    </article>`);

  $("f-ag-solicitud").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const { data, error } = await sb.rpc("solicitar_cita_publica", {
        p_mascota: String(mascotaId),
        p_nombre: (fd.get("nombre") || "").trim(),
        p_telefono: (fd.get("telefono") || "").trim(),
        p_email: (fd.get("email") || "").trim(),
        p_fecha: fd.get("fecha") || "",
        p_motivo: (fd.get("motivo") || "").trim()
      });
      if (error || !data?.ok) throw error || new Error(data?.error || "error");
      $("ag-pub-solicitud").innerHTML = `
        <h3 style="font-size:1.08rem;margin:0 0 6px">¡Solicitud enviada!</h3>
        <p style="margin:0;color:var(--saas-muted)">La clínica la revisará y te contactará para confirmar la cita.</p>`;
    } catch {
      btn.disabled = false;
      toast("No se pudo enviar la solicitud. Inténtalo de nuevo.", true);
    }
  };
}
*/

async function agMontarSolicitudPublica(mascotaId){
  let info = null;
  try {
    const { data, error } = await sb.rpc("solicitud_cita_info", { p_mascota: String(mascotaId) });
    if (error) return;
    info = data;
  } catch { return; }
  if (!info || !info.habilitada) return;

  const tzClinica = resolveTZ(info.zona_horaria);
  const main = $("pub-main");
  if (!main) return;
  main.insertAdjacentHTML("beforeend", `
    <article class="panel pub" id="ag-pub-solicitud" style="margin-top:16px">
      <h3 style="font-size:1.08rem;margin:0 0 4px">Solicitar una cita</h3>
      <p style="margin:0 0 14px;color:var(--saas-muted);font-size:.88rem">
        ${esc(info.clinica || "La clínica")} revisará tu solicitud y te contactará para confirmarla.
        ${info.horario ? `<br>Horario de atención: <strong>${esc(info.horario)}</strong>` : ""}
      </p>
      <form id="f-ag-solicitud" class="form-grid">
        <div><label>Tu nombre *</label><input name="nombre" required maxlength="120"></div>
        <div><label>Teléfono / WhatsApp *</label><input name="telefono" required maxlength="40" inputmode="tel"></div>
        <div><label>Correo (opcional)</label><input type="email" name="email" maxlength="120"></div>
        <div><label>Fecha y hora preferida * <span style="font-weight:400;color:var(--saas-muted)">(${esc(tzClinica)})</span></label>
          <input type="datetime-local" name="fecha" required min="${esc(toClinicDateTimeLocal(new Date(), tzClinica))}"></div>
        <div class="full"><label>Motivo de la consulta</label><textarea name="motivo" maxlength="500"></textarea></div>
        <div class="full"><button class="btn pri" type="submit">Enviar solicitud</button></div>
      </form>
    </article>`);
    
  if (typeof attachDateTimePicker === "function"){
    const fechaInput = document.querySelector('#f-ag-solicitud [name="fecha"]');
    if (fechaInput){
      attachDateTimePicker(fechaInput, {
        tz: tzClinica,
        min: toClinicDateTimeLocal(new Date(), tzClinica),
        placeholder: "Seleccionar fecha y hora"
      });
    }
  }

  $("f-ag-solicitud").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const rawFecha = String(fd.get("fecha") || "").trim();
    const pFecha = rawFecha ? toDBISO(rawFecha, tzClinica) : "";
    if (rawFecha && !pFecha){
      toast("La fecha y hora seleccionada no es válida.", true);
      return;
    }

    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const { data, error } = await sb.rpc("solicitar_cita_publica", {
        p_mascota: String(mascotaId),
        p_nombre: (fd.get("nombre") || "").trim(),
        p_telefono: (fd.get("telefono") || "").trim(),
        p_email: (fd.get("email") || "").trim(),
        p_fecha: pFecha,
        p_motivo: (fd.get("motivo") || "").trim()
      });
      if (error || !data?.ok){
        if (data?.error === "fecha_invalida"){
          btn.disabled = false;
          toast("La fecha y hora seleccionada no es válida.", true);
          return;
        }
        throw error || new Error(data?.error || "error");
      }
      $("ag-pub-solicitud").innerHTML = `
        <h3 style="font-size:1.08rem;margin:0 0 6px">¡Solicitud enviada!</h3>
        <p style="margin:0;color:var(--saas-muted)">La clínica la revisará y te contactará para confirmar la cita.</p>`;
    } catch {
      btn.disabled = false;
      toast("No se pudo enviar la solicitud. Inténtalo de nuevo.", true);
    }
  };
}

/* ---------- Lado clínica (módulo Agenda) ---------- */
async function agCargarSolicitudes(){
  const box = $("ag-solicitudes");
  if (!box) return;
  if (!agCfg().recibir_solicitudes){ box.hidden = true; box.innerHTML = ""; return; }

  let rows = [];
  try { rows = await db.list("solicitudes_cita", "creado_en", false); } catch { rows = []; }
  window.agSolicitudes = rows;
  const pend = rows.filter(r => (r.estado || "Pendiente") === "Pendiente");

  box.hidden = false;
  box.innerHTML = `
    <div class="card">
      <div class="card-head">
        <span class="card-title">Solicitudes de cita (${pend.length})</span>
        <span class="badge ${pend.length ? "b-warn" : "b-gray"}">${pend.length ? "Por revisar" : "Al día"}</span>
      </div>
      <div class="card-body" style="display:grid;gap:10px">
        ${pend.map(r => `
          <div style="border:1px solid var(--saas-border);border-radius:10px;padding:12px;background:#f8fafc">
            <div style="display:flex;justify-content:space-between;gap:6px">
              <strong>${esc(r.mascota_nombre || "Mascota")}</strong>
              <span style="font-size:.8rem;color:#64748b">${esc(fechaHora(r.fecha_preferida))}</span>
            </div>
            <div style="font-size:.82rem;color:#64748b;margin:3px 0 8px">
              ${esc(r.duenio_nombre || "")} · ${esc(r.telefono || "")}${r.email ? ` · ${esc(r.email)}` : ""}
              ${r.motivo ? `<br>${esc(r.motivo)}` : ""}
            </div>
            <div class="fila">
              <button class="btn sm pri" onclick="agAgendarSolicitud('${r.id}')">Agendar</button>
              <button class="btn sm pel" onclick="agResolverSolicitud('${r.id}','Rechazada')">Rechazar</button>
            </div>
          </div>`).join("") || `<p style="color:#64748b;font-size:.86rem;margin:0">No hay solicitudes pendientes.</p>`}
      </div>
    </div>`;
  icons();
}
/*
function agAgendarSolicitud(id){
  const r = (window.agSolicitudes || []).find(x => String(x.id) === String(id));
  if (!r) return;
  openCitaModal(null, (r.fecha_preferida || "").slice(0, 16));
  const pet = $("cita-pet");
  if (pet && r.mascota_id) pet.value = r.mascota_id;
  const motivo = document.querySelector('#f-cita [name="motivo"]');
  if (motivo) motivo.value = [r.motivo, `Solicitud de ${r.duenio_nombre || "propietario"} (${r.telefono || ""})`].filter(Boolean).join(" — ");
  agActualizarInfoCita();
  window.agSolicitudEnCurso = r.id;        // se marca "Agendada" al guardar la cita
}

async function agCerrarSolicitud(id, estado){
  try { await db.update("solicitudes_cita", id, { estado }); } catch {}
  await agCargarSolicitudes();
}
async function agResolverSolicitud(id, estado){
  await agCerrarSolicitud(id, estado);
  toast(`Solicitud ${estado.toLowerCase()}.`);
}
*/

function agAgendarSolicitud(id){
  const r = (window.agSolicitudes || []).find(x => String(x.id) === String(id));
  if (!r) return;
  const prefLocal = r.fecha_preferida ? toClinicDateTimeLocal(r.fecha_preferida) : "";
  if (!openCitaModal(null, prefLocal)) return;
  const pet = $("cita-pet");
  if (pet && r.mascota_id) pet.value = r.mascota_id;
  const motivo = document.querySelector('#f-cita [name="motivo"]');
  if (motivo) motivo.value = [r.motivo, `Solicitud de ${r.duenio_nombre || "propietario"} (${r.telefono || ""})`].filter(Boolean).join(" — ");
  agActualizarInfoCita();
  window.agSolicitudEnCurso = r.id;        // se marca "Agendada" al guardar la cita
}

async function agCerrarSolicitud(id, estado){
  try {
    await db.update("solicitudes_cita", id, { estado });
    await agCargarSolicitudes();
    return true;
  } catch (err){
    toast("No se pudo actualizar la solicitud: " + (err?.message || "error"), true);
    await agCargarSolicitudes();
    return false;
  }
}

async function agResolverSolicitud(id, estado){
  const ok = await agCerrarSolicitud(id, estado);
  if (ok) toast(`Solicitud ${estado.toLowerCase()}.`);
}