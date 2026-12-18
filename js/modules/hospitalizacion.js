/* ============ 7. HOSPITALIZACIÓN Y KARDEX ============ */
const HOSP_EXCLUIR_SUPER_ADMIN = true; // Cambiar a false si super_admin también atiende pacientes
let _hospOutsideClick = null;

function ensureHospStyles(){
  if ($("vx-hosp-styles")) return;
  const st = document.createElement("style");
  st.id = "vx-hosp-styles";
  st.textContent = `
    .vx-dd{position:relative}
    .vx-dd-btn{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font:inherit;text-align:left;cursor:pointer;min-height:40px}
    .vx-dd-btn.err{border-color:#dc2626;box-shadow:0 0 0 2px rgba(220,38,38,.15)}
    .vx-dd-btn .ph{color:#64748b}
    .vx-dd-panel{position:absolute;top:calc(100% + 4px);left:0;right:0;z-index:40;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 28px rgba(15,23,42,.14);padding:6px;display:none;max-height:260px;overflow:hidden}
    .vx-dd-panel.open{display:flex;flex-direction:column;gap:6px}
    .vx-dd-search{width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;font:inherit;font-size:.86rem}
    .vx-dd-list{overflow-y:auto;max-height:200px;display:grid;gap:2px}
    .vx-dd-opt{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:0;border-radius:7px;background:transparent;color:#0f172a;font:inherit;font-size:.88rem;text-align:left;cursor:pointer}
    .vx-dd-opt:hover:not(:disabled){background:#f1f5f9}
    .vx-dd-opt.sel{background:#eff6ff;color:#1d4ed8;font-weight:600}
    .vx-dd-opt:disabled{opacity:.58;cursor:not-allowed;color:#64748b;background:#f8fafc}
    .vx-jaula-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border:1px solid #e2e8f0;border-radius:9px;background:#fff}
    .vx-jaula-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}
    .vx-jaula-actions select{min-width:142px}

    dialog#dlg-hosp-confirm{margin:auto;padding:0;border:1px solid #e2e8f0;border-radius:14px;background:#fff;color:#0f172a;width:min(440px,calc(100vw - 24px));max-width:440px;max-height:calc(100vh - 24px);box-shadow:0 22px 50px rgba(15,23,42,.26);overflow:auto}
    dialog#dlg-hosp-confirm::backdrop{background:rgba(15,23,42,.48);backdrop-filter:blur(2px)}
    .vx-cfm-inner{display:flex;flex-direction:column}
    .vx-cfm-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-bottom:1px solid #e2e8f0}
    .vx-cfm-title-wrap{display:flex;align-items:center;gap:10px;min-width:0}
    .vx-cfm-icon{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex-shrink:0}
    .vx-cfm-icon.is-danger{background:#fee2e2;color:#dc2626}
    .vx-cfm-icon.is-pri{background:#ccfbf1;color:#0f766e}
    .vx-cfm-title{margin:0;font-size:1rem;font-weight:700;color:#0f172a}
    .vx-cfm-body{padding:16px 18px;display:grid;gap:8px}
    .vx-cfm-msg{margin:0;font-size:.94rem;font-weight:600;color:#0f172a;line-height:1.45}
    .vx-cfm-detail{margin:0;font-size:.86rem;color:#475569;line-height:1.45}
    .vx-cfm-err{margin:2px 0 0;padding:8px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:.82rem}
    .vx-cfm-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:12px 18px;border-top:1px solid #e2e8f0;background:#f8fafc}
  `;
  document.head.appendChild(st);
}

const HOSP_SVG_DANGER = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`;
const HOSP_SVG_CHECK = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;

function ensureHospConfirmDialog(){
  ensureHospStyles();
  let dlg = $("dlg-hosp-confirm");
  if (dlg) return dlg;

  dlg = document.createElement("dialog");
  dlg.id = "dlg-hosp-confirm";
  dlg.setAttribute("aria-modal", "true");
  dlg.setAttribute("aria-labelledby", "vx-cfm-title");
  dlg.innerHTML = `
    <div class="vx-cfm-inner">
      <div class="vx-cfm-head">
        <div class="vx-cfm-title-wrap">
          <div class="vx-cfm-icon is-danger" id="vx-cfm-icon">${HOSP_SVG_DANGER}</div>
          <h3 class="vx-cfm-title" id="vx-cfm-title">Confirmar acción</h3>
        </div>
        <button type="button" class="btn sm" id="vx-cfm-close" aria-label="Cerrar advertencia">✕</button>
      </div>
      <div class="vx-cfm-body">
        <p class="vx-cfm-msg" id="vx-cfm-msg"></p>
        <p class="vx-cfm-detail" id="vx-cfm-detail"></p>
        <p class="vx-cfm-err" id="vx-cfm-err" hidden></p>
      </div>
      <div class="vx-cfm-foot">
        <button type="button" class="btn" id="vx-cfm-cancel">Cancelar</button>
        <button type="button" class="btn pel" id="vx-cfm-ok">Confirmar</button>
      </div>
    </div>
  `;
  document.body.appendChild(dlg);
  return dlg;
}

function openHospConfirm({
  title = "Confirmar acción",
  message = "",
  detail = "",
  confirmText = "Confirmar",
  busyText = "Procesando...",
  cancelText = "Cancelar",
  danger = true,
  onConfirm
}){
  const dlg = ensureHospConfirmDialog();
  const iconEl = $("vx-cfm-icon");
  const titleEl = $("vx-cfm-title");
  const msgEl = $("vx-cfm-msg");
  const detailEl = $("vx-cfm-detail");
  const errEl = $("vx-cfm-err");
  const btnClose = $("vx-cfm-close");
  const btnCancel = $("vx-cfm-cancel");
  const btnOk = $("vx-cfm-ok");

  iconEl.className = "vx-cfm-icon " + (danger ? "is-danger" : "is-pri");
  iconEl.innerHTML = danger ? HOSP_SVG_DANGER : HOSP_SVG_CHECK;

  titleEl.textContent = title;
  msgEl.textContent = message;
  detailEl.textContent = detail;
  detailEl.hidden = !detail;

  errEl.textContent = "";
  errEl.hidden = true;

  btnCancel.textContent = cancelText;
  btnOk.textContent = confirmText;
  btnOk.className = danger ? "btn pel" : "btn pri";
  btnClose.disabled = false;
  btnCancel.disabled = false;
  btnOk.disabled = false;

  let busy = false;
  const closeSafe = () => {
    if (busy) return;
    if (dlg.open) dlg.close("cancel");
  };

  dlg.oncancel = ev => {
    if (busy) ev.preventDefault();
  };
  dlg.onclick = ev => {
    if (!busy && ev.target === dlg) dlg.close("cancel");
  };
  btnClose.onclick = closeSafe;
  btnCancel.onclick = closeSafe;

  btnOk.onclick = async () => {
    if (busy) return;
    busy = true;
    btnClose.disabled = true;
    btnCancel.disabled = true;
    btnOk.disabled = true;
    btnOk.textContent = busyText;
    errEl.textContent = "";
    errEl.hidden = true;

    try {
      await onConfirm();
      if (dlg.open) dlg.close("confirmed");
    } catch (err) {
      console.error("[hospitalizacion] Confirmación:", err);
      const msg = err?.message || "No se pudo completar la acción.";
      errEl.textContent = msg;
      errEl.hidden = false;
      toast(msg, true);
      btnClose.disabled = false;
      btnCancel.disabled = false;
      btnOk.disabled = false;
      btnOk.textContent = confirmText;
    } finally {
      busy = false;
    }
  };

  if (!dlg.open) dlg.showModal();
  btnCancel.focus();
}

const normJaulaKey = s => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
const cleanJaulaLabel = s => String(s || "").trim().replace(/\s+/g, " ");
const hospEsActiva = h => String(h?.estado || "").trim() !== "Alta médica";

function getJaulasOcupadasMap(){
  const map = new Map();
  (state.hospitalizaciones || []).forEach(h => {
    if (!hospEsActiva(h)) return;
    const key = normJaulaKey(h.jaula);
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(h);
  });
  return map;
}

function getEstadoEfectivoJaula(jaula, ocupadasMap = getJaulasOcupadasMap()){
  const key = normJaulaKey(jaula?.nombre);
  if (key && ocupadasMap.has(key)) return "Ocupado";
  if (jaula?.estado === "Mantenimiento") return "Mantenimiento";
  return "Disponible";
}

function getJaulasOrdenadas(){
  return [...(state.jaulasHospitalizacion || [])]
    .sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"));
}

function getVeterinariosActivos(){
  return (state.perfiles || [])
    .filter(p => {
      if (p.activo === false) return false;
      if (p.rol === ROL_ADMIN) return false;
      if (HOSP_EXCLUIR_SUPER_ADMIN && p.rol === ROL_SUPER) return false;
      return true;
    })
    .sort((a, b) =>
      String(a.nombre || a.usuario || a.email || "")
        .localeCompare(String(b.nombre || b.usuario || b.email || ""), "es")
    );
}

async function syncEstadoJaulaDB(nombreJaula){
  const key = normJaulaKey(nombreJaula);
  if (!key) return;
  const jaula = (state.jaulasHospitalizacion || []).find(j => normJaulaKey(j.nombre) === key);
  if (!jaula) return;

  const ocupada = getJaulasOcupadasMap().has(key);
  let targetEstado = jaula.estado;
  if (ocupada) {
    targetEstado = "Ocupado";
  } else if (jaula.estado === "Ocupado") {
    targetEstado = "Disponible";
  }
  if (targetEstado !== jaula.estado) {
    await db.update("jaulas_hospitalizacion", jaula.id, { estado: targetEstado });
  }
}

function clearHospDropdownListener(){
  if (_hospOutsideClick) {
    document.removeEventListener("click", _hospOutsideClick);
    _hospOutsideClick = null;
  }
}

function viewHospitalizacion(){
  ensureHospStyles();
  const activos = (state.hospitalizaciones || []).filter(hospEsActiva);
  const altas = (state.hospitalizaciones || []).filter(h => !hospEsActiva(h));
  const jaulasTotal = (state.jaulasHospitalizacion || []).length;

  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Hospitalización y Kardex Clínico</h1>
        <p class="page-sub">Control de pacientes internados, jaulas, signos vitales, medicación administrada y evolución</p>
      </div>
      <div class="fila">
        <button class="btn" onclick="openJaulasModal()"><i data-lucide="box"></i> Jaulas / Boxes (${jaulasTotal})</button>
        <button class="btn pri" onclick="openHospitalizarModal()"><i data-lucide="plus"></i> Ingresar Paciente a Hospitalización</button>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:20px">
      ${activos.length ? activos.map(h => {
        const logs = (state.kardex || []).filter(k => String(k.hospitalizacion_id) === String(h.id));
        const motivoTxt = h.motivo || h.motivo_diagnostico || "—";
        const dxTxt = h.diagnostico ? ` · Dx: ${esc(h.diagnostico)}` : "";
        const vetTxt = h.medico_responsable || h.veterinario || "";
        return `<div class="card">
          <div class="card-head">
            <div>
              <strong>${esc(h.mascota_nombre || "Paciente")}</strong>
              <span class="badge b-gray">${esc(h.jaula || "Sin jaula")}</span>
              <div style="font-size:.78rem;color:#64748b">
                Ingreso: ${fechaHora(h.fecha_ingreso)} · Motivo: ${esc(motivoTxt)}${dxTxt}${vetTxt ? ` · Vet: ${esc(vetTxt)}` : ""}
              </div>
              ${h.observaciones ? `<div style="font-size:.76rem;color:#475569;margin-top:2px">${esc(h.observaciones)}</div>` : ""}
            </div>
            <span class="badge ${h.estado==="Crítico"?"b-err":h.estado==="Observación"?"b-warn":"b-ok"}">${esc(h.estado)}</span>
          </div>
          <div class="card-body">
            <div class="fila" style="margin-bottom:12px">
              <button class="btn sm pri" onclick="openKardexModal('${esc(h.id)}')">+ Registro Kardex</button>
              <button class="btn sm" onclick="cambiarEstadoHosp('${esc(h.id)}','Estable')">Estable</button>
              <button class="btn sm" onclick="cambiarEstadoHosp('${esc(h.id)}','Crítico')">Crítico</button>
              <button class="btn sm sec" onclick="cambiarEstadoHosp('${esc(h.id)}','Alta médica')">Dar Alta</button>
            </div>
            <div style="max-height:220px;overflow-y:auto;display:grid;gap:8px">
              ${logs.length ? logs.map(k => {
                const tipo = k.tipo || k.tipo_registro || "Evolución";
                const desc = k.descripcion || k.detalle || "";
                const resp = k.responsable || k.registrado_por || "";
                const signos = k.signos_vitales || [
                  k.temperatura ? `Temp: ${k.temperatura}°C` : "",
                  k.frecuencia_cardiaca ? `FC: ${k.frecuencia_cardiaca} lpm` : ""
                ].filter(Boolean).join(" · ");
                const posologia = [k.dosis, k.via, k.frecuencia].filter(Boolean).join(" · ");
                return `
                  <div style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:.82rem">
                    <div style="display:flex;justify-content:space-between;gap:8px">
                      <strong>${esc(tipo)}</strong>
                      <span style="color:#64748b">${fechaHora(k.creado_en)}${resp ? ` · ${esc(resp)}` : ""}</span>
                    </div>
                    <div>${esc(desc)}</div>
                    ${(posologia || signos) ? `<div style="font-size:.77rem;color:#475569;margin-top:2px">${esc([posologia, signos].filter(Boolean).join(" · "))}</div>` : ""}
                    ${k.observaciones ? `<div style="font-size:.76rem;color:#64748b;margin-top:2px">${esc(k.observaciones)}</div>` : ""}
                  </div>
                `;
              }).join("") : `<div style="color:#64748b;font-size:.83rem">Sin registros en Kardex aún.</div>`}
            </div>
          </div>
        </div>`;
      }).join("") : `<div class="card card-body full" style="grid-column:1/-1;text-align:center;padding:32px;color:#64748b">No hay pacientes hospitalizados en este momento.</div>`}
    </div>

    ${altas.length ? `<div class="card">
      <div class="card-head"><span class="card-title">Historial de Altas Médicas (${altas.length})</span></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Paciente</th><th>Jaula</th><th>Motivo / Diagnóstico</th><th>Veterinario</th><th>Ingreso</th><th>Alta</th><th>Estado</th></tr></thead>
        <tbody>${altas.map(a => `
          <tr>
            <td><strong>${esc(a.mascota_nombre || "Paciente")}</strong></td>
            <td>${esc(a.jaula || "—")}</td>
            <td>${esc(a.motivo || a.motivo_diagnostico || "—")}${a.diagnostico ? `<div style="font-size:.75rem;color:#64748b">Dx: ${esc(a.diagnostico)}</div>` : ""}</td>
            <td>${esc(a.medico_responsable || a.veterinario || "—")}</td>
            <td>${fechaHora(a.fecha_ingreso)}</td>
            <td>${fechaHora(a.fecha_alta)}</td>
            <td><span class="badge b-ok">Alta médica</span></td>
          </tr>`).join("")}
        </tbody>
      </table></div>
    </div>` : ""}
  `;
}

/* -------- Gestión de Jaulas / Boxes (mismo patrón que Consultorios) -------- */
function renderJaulasModalList(){
  const cont = $("jaulas-modal-list");
  if (!cont) return;
  const list = getJaulasOrdenadas();
  const ocupadasMap = getJaulasOcupadasMap();
  const cntEl = $("jaulas-modal-count");
  if (cntEl) cntEl.textContent = String(list.length);

  if (!list.length) {
    cont.innerHTML = `<div style="padding:18px;text-align:center;color:#64748b;font-size:.86rem;border:1px dashed #cbd5e1;border-radius:9px">Aún no hay jaulas o boxes registrados.</div>`;
    return;
  }

  cont.innerHTML = list.map(j => {
    const estadoReal = getEstadoEfectivoJaula(j, ocupadasMap);
    const ocupada = estadoReal === "Ocupado";
    const activas = ocupadasMap.get(normJaulaKey(j.nombre)) || [];
    const detalleOcup = ocupada
      ? `Con paciente: ${activas.map(p => p.mascota_nombre || "Paciente").join(", ")}`
      : "";

    return `
      <div class="vx-jaula-row">
        <div style="min-width:0">
          <strong style="font-size:.9rem">${esc(j.nombre)}</strong>
          ${detalleOcup ? `<div style="font-size:.75rem;color:#64748b">${esc(detalleOcup)}</div>` : ""}
        </div>
        <div class="vx-jaula-actions">
          ${ocupada
            ? `<select disabled title="Ocupada por paciente activo"><option selected>Ocupado</option></select>`
            : `<select aria-label="Estado de ${esc(j.nombre)}" onchange="cambiarEstadoJaulaHosp('${esc(j.id)}', this)">
                <option value="Disponible" ${estadoReal==="Disponible"?"selected":""}>Disponible</option>
                <option value="Mantenimiento" ${estadoReal==="Mantenimiento"?"selected":""}>Mantenimiento</option>
              </select>`}
          <button type="button" class="btn sm pel" ${ocupada ? "disabled title='No se puede eliminar mientras tenga un paciente activo'" : ""} onclick="delJaulaHosp('${esc(j.id)}')">Eliminar</button>
        </div>
      </div>
    `;
  }).join("");
}

function openJaulasModal(){
  ensureHospStyles();
  clearHospDropdownListener();

  openModal({
    title: "Jaulas y Boxes de Hospitalización",
    size: "wide",
    bodyHTML: `
      <form id="f-jaula" style="display:flex;gap:8px;align-items:flex-end;margin-bottom:6px">
        <div style="flex:1">
          <label for="fj-nombre">Nombre de la jaula / box</label>
          <input type="text" id="fj-nombre" name="nombre" required maxlength="80" placeholder="Ej. Box Hospitalización 1">
        </div>
        <button type="submit" class="btn pri" id="btn-fj-add">Agregar</button>
      </form>
      <div id="fj-err" style="font-size:.8rem;color:#dc2626;min-height:18px;margin-bottom:10px"></div>
      <div style="font-size:.82rem;color:#64748b;margin-bottom:8px">
        Registradas (<span id="jaulas-modal-count">0</span>) · El estado <strong>Ocupado</strong> se asigna automáticamente mientras haya un paciente internado.
      </div>
      <div id="jaulas-modal-list" style="display:grid;gap:8px;max-height:320px;overflow-y:auto"></div>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cerrar</button>`
  });

  renderJaulasModalList();

  $("f-jaula").onsubmit = async e => {
    e.preventDefault();
    const input = $("fj-nombre");
    const errEl = $("fj-err");
    const btn = $("btn-fj-add");
    const nombre = cleanJaulaLabel(input.value);
    if (errEl) errEl.textContent = "";

    if (!nombre) {
      if (errEl) errEl.textContent = "Ingresa el nombre de la jaula / box.";
      input.focus();
      return;
    }

    const existe = (state.jaulasHospitalizacion || []).some(j => normJaulaKey(j.nombre) === normJaulaKey(nombre));
    if (existe) {
      const msg = `La jaula / box "${nombre}" ya existe.`;
      if (errEl) errEl.textContent = msg;
      toast(msg, true);
      input.focus();
      return;
    }

    if (btn) { btn.disabled = true; btn.textContent = "Agregando..."; }
    try {
      const created = await db.insert("jaulas_hospitalizacion", {
        nombre,
        estado: "Disponible"
      });
      if (!created || !created.id) {
        throw new Error("No se pudo guardar la jaula / box.");
      }
      input.value = "";
      await log("crear", "jaulas_hospitalizacion", `Jaula/Box creada: ${nombre}`);
      await syncAllData();
      renderJaulasModalList();
      renderSaas();
      toast(`Jaula / box "${nombre}" agregada.`);
      input.focus();
    } catch (err) {
      console.error("[jaulas] Error al crear:", err);
      const dup = err?.code === "23505";
      const msg = dup ? `La jaula / box "${nombre}" ya existe.` : (err?.message || "No se pudo agregar la jaula / box.");
      if (errEl) errEl.textContent = msg;
      toast(msg, true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Agregar"; }
    }
  };
}

async function cambiarEstadoJaulaHosp(id, selectEl){
  const jaula = (state.jaulasHospitalizacion || []).find(j => String(j.id) === String(id));
  if (!jaula) return;

  const ocupadasMap = getJaulasOcupadasMap();
  if (ocupadasMap.has(normJaulaKey(jaula.nombre))) {
    toast("No puedes cambiar el estado de una jaula ocupada por un paciente activo.", true);
    renderJaulasModalList();
    return;
  }

  const nuevoEstado = selectEl.value === "Mantenimiento" ? "Mantenimiento" : "Disponible";
  selectEl.disabled = true;
  try {
    const updated = await db.update("jaulas_hospitalizacion", jaula.id, { estado: nuevoEstado });
    if (!updated) {
      throw new Error("No se actualizó la jaula / box (revisa permisos RLS).");
    }
    await log("actualizar", "jaulas_hospitalizacion", `${jaula.nombre} → ${nuevoEstado}`);
    await syncAllData();
    renderJaulasModalList();
    renderSaas();
    toast(`${jaula.nombre}: ${nuevoEstado}`);
  } catch (err) {
    console.error("[jaulas] Error al cambiar estado:", err);
    toast(err?.message || "No se pudo cambiar el estado de la jaula / box.", true);
    renderJaulasModalList();
  }
}

function delJaulaHosp(id){
  const jaula = (state.jaulasHospitalizacion || []).find(j => String(j.id) === String(id));
  if (!jaula) return;

  if (getJaulasOcupadasMap().has(normJaulaKey(jaula.nombre))) {
    toast("No puedes eliminar una jaula / box ocupada por un paciente activo.", true);
    return;
  }

  openHospConfirm({
    title: "Eliminar jaula / box",
    message: `¿Eliminar "${jaula.nombre}"?`,
    detail: "Esta acción quitará la jaula / box del registro de hospitalización.",
    confirmText: "Eliminar",
    busyText: "Eliminando...",
    cancelText: "Cancelar",
    danger: true,
    onConfirm: async () => {
      const actual = (state.jaulasHospitalizacion || []).find(j => String(j.id) === String(id));
      if (!actual) {
        throw new Error("La jaula / box ya no existe en el registro.");
      }
      if (getJaulasOcupadasMap().has(normJaulaKey(actual.nombre))) {
        throw new Error("No puedes eliminar una jaula / box ocupada por un paciente activo.");
      }

      await db.remove("jaulas_hospitalizacion", actual.id);
      await log("eliminar", "jaulas_hospitalizacion", `Jaula/Box eliminada: ${actual.nombre}`);

      try {
        await syncAllData();
        renderJaulasModalList();
        renderSaas();
      } catch (errSync) {
        console.warn("[jaulas] Eliminada, pero falló la recarga:", errSync);
        toast(`"${actual.nombre}" eliminada, recarga la vista si aún aparece.`, true);
        return;
      }
      toast(`Jaula / box "${actual.nombre}" eliminada.`);
    }
  });
}

/* -------- Modal: Ingreso a Hospitalización -------- */
function openHospitalizarModal(defaultPetId = null){
  ensureHospStyles();
  clearHospDropdownListener();

  const mascotas = state.mascotas || [];
  const jaulas = getJaulasOrdenadas();
  const ocupadasMap = getJaulasOcupadasMap();
  const vets = getVeterinariosActivos();
  const mostrarBuscador = jaulas.length > 5;

  const renderJaulaOptions = (filtro = "") => {
    const q = String(filtro || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const selVal = $("hp-jaula")?.value || "";
    const filtradas = q
      ? jaulas.filter(j => String(j.nombre || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(q))
      : jaulas;

    if (!jaulas.length) {
      return `<div style="padding:10px;color:#64748b;font-size:.84rem;text-align:center">No hay jaulas / boxes registradas.</div>`;
    }
    if (!filtradas.length) {
      return `<div style="padding:10px;color:#64748b;font-size:.84rem;text-align:center">Sin coincidencias para "${esc(filtro)}".</div>`;
    }

    return filtradas.map(j => {
      const estadoReal = getEstadoEfectivoJaula(j, ocupadasMap);
      const disabled = estadoReal !== "Disponible";
      const selected = !disabled && normJaulaKey(selVal) === normJaulaKey(j.nombre);
      const badgeCls = estadoReal === "Ocupado" ? "b-err" : estadoReal === "Mantenimiento" ? "b-warn" : "b-ok";
      return `
        <button type="button" class="vx-dd-opt ${selected ? "sel" : ""}" data-jaula-id="${esc(j.id)}" ${disabled ? "disabled aria-disabled='true'" : ""}>
          <span>${esc(j.nombre)}</span>
          <span class="badge ${badgeCls}">${esc(estadoReal)}</span>
        </button>
      `;
    }).join("");
  };

  openModal({
    title: "Ingreso a Hospitalización",
    size: "wide",
    bodyHTML: `
      <form id="f-hosp" class="form-grid">
        <div>
          <label for="hp-pet">Paciente *</label>
          <select name="mascota_id" id="hp-pet" required>
            <option value="">Seleccionar paciente...</option>
            ${mascotas.map(m => `<option value="${esc(m.id)}" ${String(m.id)===String(defaultPetId)?"selected":""}>${esc(m.nombre)}</option>`).join("")}
          </select>
        </div>

        <div>
          <label>Jaula / Box *</label>
          <div class="vx-dd" id="hp-jaula-dd">
            <input type="hidden" id="hp-jaula" name="jaula" value="">
            <button type="button" class="vx-dd-btn" id="hp-jaula-btn" aria-haspopup="listbox" aria-expanded="false">
              <span id="hp-jaula-lbl" class="ph">Seleccionar jaula / box...</span>
              <span aria-hidden="true">▾</span>
            </button>
            <div class="vx-dd-panel" id="hp-jaula-panel" role="listbox">
              ${mostrarBuscador ? `<input type="search" class="vx-dd-search" id="hp-jaula-q" placeholder="Buscar jaula o box..." autocomplete="off">` : ""}
              <div class="vx-dd-list" id="hp-jaula-list">${renderJaulaOptions("")}</div>
            </div>
          </div>
          ${!jaulas.length ? `<div style="margin-top:4px"><button type="button" class="btn sm" id="hp-btn-jaulas">+ Registrar Jaula / Box</button></div>` : ""}
        </div>

        <div>
          <label for="hp-estado">Estado Clínico</label>
          <select name="estado" id="hp-estado">
            <option value="Observación">Observación</option>
            <option value="Estable">Estable</option>
            <option value="Crítico">Crítico</option>
          </select>
        </div>

        <div>
          <label for="hp-vet">Veterinario Responsable</label>
          <select name="medico_responsable" id="hp-vet">
            <option value="">${vets.length ? "Sin asignar" : "No hay veterinarios activos"}</option>
            ${vets.map(v => {
              const label = v.nombre || v.usuario || v.email || "Usuario";
              const selected = String(v.id) === String(perfil?.id);
              return `<option value="${esc(label)}" ${selected ? "selected" : ""}>${esc(label)}</option>`;
            }).join("")}
          </select>
          ${!vets.length ? `<div style="font-size:.75rem;color:#64748b;margin-top:4px">Se excluyen administradores e inactivos${HOSP_EXCLUIR_SUPER_ADMIN ? " (y super_admin)" : ""}.</div>` : ""}
        </div>

        <div class="full">
          <label for="hp-motivo">Motivo de Ingreso *</label>
          <textarea name="motivo" id="hp-motivo" required placeholder="Ej. Vómitos persistentes y deshidratación moderada."></textarea>
        </div>

        <div class="full">
          <label for="hp-dx">Diagnóstico Presuntivo / Definitivo</label>
          <input type="text" name="diagnostico" id="hp-dx" placeholder="Opcional">
        </div>

        <div class="full">
          <label for="hp-obs">Observaciones</label>
          <textarea name="observaciones" id="hp-obs" rows="2" placeholder="Indicaciones adicionales (opcional)"></textarea>
        </div>
      </form>
    `,
    footHTML: `
      <button type="button" class="btn" onclick="closeModal()">Cancelar</button>
      <button type="submit" form="f-hosp" class="btn pri" id="btn-hp-submit">Ingresar Paciente</button>
    `
  });

  const dd = $("hp-jaula-dd");
  const ddBtn = $("hp-jaula-btn");
  const ddPanel = $("hp-jaula-panel");
  const ddList = $("hp-jaula-list");
  const ddLbl = $("hp-jaula-lbl");
  const ddHidden = $("hp-jaula");
  const ddSearch = $("hp-jaula-q");
  const btnCrearJaula = $("hp-btn-jaulas");

  if (btnCrearJaula) {
    btnCrearJaula.onclick = () => {
      clearHospDropdownListener();
      closeModal();
      openJaulasModal();
    };
  }

  const closeDd = () => {
    ddPanel.classList.remove("open");
    ddBtn.setAttribute("aria-expanded", "false");
  };

  ddBtn.onclick = ev => {
    ev.stopPropagation();
    const opening = !ddPanel.classList.contains("open");
    ddPanel.classList.toggle("open", opening);
    ddBtn.setAttribute("aria-expanded", opening ? "true" : "false");
    if (opening && ddSearch) {
      ddSearch.value = "";
      ddList.innerHTML = renderJaulaOptions("");
      ddSearch.focus();
    }
  };

  if (ddSearch) {
    ddSearch.oninput = () => { ddList.innerHTML = renderJaulaOptions(ddSearch.value); };
    ddSearch.onkeydown = ev => { if (ev.key === "Enter") ev.preventDefault(); };
  }

  ddList.onclick = ev => {
    const opt = ev.target.closest("button[data-jaula-id]");
    if (!opt || opt.disabled) return;
    const j = jaulas.find(x => String(x.id) === String(opt.dataset.jaulaId));
    if (!j) return;
    ddHidden.value = j.nombre;
    ddLbl.textContent = j.nombre;
    ddLbl.classList.remove("ph");
    ddBtn.classList.remove("err");
    ddList.innerHTML = renderJaulaOptions(ddSearch ? ddSearch.value : "");
    closeDd();
  };

  _hospOutsideClick = ev => {
    if (!$("dlg-saas")?.open) {
      clearHospDropdownListener();
      return;
    }
    if (!dd.contains(ev.target)) closeDd();
  };
  document.addEventListener("click", _hospOutsideClick);
  $("dlg-saas").addEventListener("close", clearHospDropdownListener, { once: true });

  $("f-hosp").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const btn = $("btn-hp-submit");
    const sel = $("hp-pet");

    const mascotaId = String(fd.get("mascota_id") || "").trim();
    const jaulaNombre = cleanJaulaLabel(fd.get("jaula"));
    const estado = String(fd.get("estado") || "Observación").trim();
    const medico = String(fd.get("medico_responsable") || "").trim();
    const motivo = String(fd.get("motivo") || "").trim();
    const diagnostico = String(fd.get("diagnostico") || "").trim();
    const observaciones = String(fd.get("observaciones") || "").trim();

    if (!mascotaId) {
      toast("Selecciona un paciente.", true);
      sel.focus();
      return;
    }
    if (!jaulaNombre) {
      ddBtn.classList.add("err");
      toast("Selecciona una jaula / box disponible.", true);
      ddBtn.focus();
      return;
    }

    const jaulaObj = (state.jaulasHospitalizacion || []).find(j => normJaulaKey(j.nombre) === normJaulaKey(jaulaNombre));
    if (!jaulaObj) {
      ddBtn.classList.add("err");
      toast("La jaula / box seleccionada ya no existe.", true);
      return;
    }
    const estadoJaula = getEstadoEfectivoJaula(jaulaObj);
    if (estadoJaula !== "Disponible") {
      ddBtn.classList.add("err");
      toast(`La jaula / box "${jaulaObj.nombre}" está en estado ${estadoJaula} y no puede seleccionarse.`, true);
      return;
    }
    if (!motivo) {
      toast("Ingresa el motivo de hospitalización.", true);
      $("hp-motivo").focus();
      return;
    }

    if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }
    try {
      const inserted = await db.insert("hospitalizaciones", {
        mascota_id: mascotaId,
        mascota_nombre: sel.options[sel.selectedIndex]?.text || "Paciente",
        jaula: jaulaObj.nombre,
        estado,
        medico_responsable: medico || null,
        motivo,
        diagnostico: diagnostico || null,
        observaciones: observaciones || null,
        fecha_ingreso: new Date().toISOString()
      });
      if (!inserted || !inserted.id) {
        throw new Error("Supabase no confirmó la creación del ingreso.");
      }

      try {
        await db.update("jaulas_hospitalizacion", jaulaObj.id, { estado: "Ocupado" });
      } catch (errJaula) {
        console.warn("[hospitalizacion] Paciente ingresado, pero no se pudo marcar la jaula como Ocupado:", errJaula);
      }

      await log("hospitalizar", "hospitalizaciones", `${inserted.mascota_nombre} → ${jaulaObj.nombre}`);
      clearHospDropdownListener();
      closeModal();
      await syncAllData();
      state.route = "hospitalizacion";
      renderSaas();
      toast("Paciente ingresado a hospitalización.");
    } catch (err) {
      console.error("[hospitalizacion] Error al ingresar paciente:", err);
      toast(err?.message || "No se pudo ingresar el paciente a hospitalización.", true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Ingresar Paciente"; }
    }
  };
}

/* -------- Modal: Registro Kardex -------- */
function openKardexModal(hospId){
  clearHospDropdownListener();
  const hosp = (state.hospitalizaciones || []).find(h => String(h.id) === String(hospId));
  if (!hosp) {
    toast("No se encontró la hospitalización.", true);
    return;
  }

  openModal({
    title: `Nuevo Registro Kardex · ${hosp.mascota_nombre || "Paciente"}`,
    bodyHTML: `
      <form id="f-kdx" class="form-grid">
        <div>
          <label for="kdx-tipo">Tipo de Registro</label>
          <select name="tipo" id="kdx-tipo">
            <option value="Medicamento">Medicamento</option>
            <option value="Signos Vitales">Signos Vitales</option>
            <option value="Alimentación / Hidratación">Alimentación / Hidratación</option>
            <option value="Evolución Clínica">Evolución Clínica</option>
          </select>
        </div>
        <div>
          <label for="kdx-resp">Responsable</label>
          <input type="text" name="responsable" id="kdx-resp" value="${esc(perfil?.nombre || perfil?.usuario || "")}">
        </div>
        <div>
          <label for="kdx-temp">Temperatura (°C)</label>
          <input type="number" step="0.1" name="temperatura" id="kdx-temp" placeholder="Opcional">
        </div>
        <div>
          <label for="kdx-fc">Frecuencia Cardíaca (lpm)</label>
          <input type="number" step="1" name="frecuencia_cardiaca" id="kdx-fc" placeholder="Opcional">
        </div>
        <div>
          <label for="kdx-dosis">Dosis</label>
          <input type="text" name="dosis" id="kdx-dosis" placeholder="Ej. 0.1 mg/kg">
        </div>
        <div>
          <label for="kdx-via">Vía / Frecuencia</label>
          <input type="text" name="via" id="kdx-via" placeholder="Ej. SC · c/12h">
        </div>
        <div class="full">
          <label for="kdx-desc">Descripción / Evolución *</label>
          <textarea name="descripcion" id="kdx-desc" required placeholder="Ej. Meloxicam administrado, paciente alerta y con buen apetito."></textarea>
        </div>
        <div class="full">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500">
            <input type="checkbox" name="administrado" id="kdx-adm" checked style="width:auto">
            Marcar como administrado / realizado ahora
          </label>
        </div>
      </form>
    `,
    footHTML: `
      <button type="button" class="btn" onclick="closeModal()">Cancelar</button>
      <button type="submit" form="f-kdx" class="btn pri" id="btn-kdx-submit">Guardar en Kardex</button>
    `
  });

  $("f-kdx").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const btn = $("btn-kdx-submit");

    const tipo = String(fd.get("tipo") || "Evolución Clínica").trim();
    const descripcion = String(fd.get("descripcion") || "").trim();
    const temp = String(fd.get("temperatura") || "").trim();
    const fc = String(fd.get("frecuencia_cardiaca") || "").trim();
    const dosis = String(fd.get("dosis") || "").trim();
    const via = String(fd.get("via") || "").trim();
    const responsable = String(fd.get("responsable") || "").trim();
    const administrado = $("kdx-adm").checked;

    if (!descripcion) {
      toast("Ingresa la descripción del registro.", true);
      $("kdx-desc").focus();
      return;
    }

    const signos = [
      temp ? `Temp: ${temp}°C` : "",
      fc ? `FC: ${fc} lpm` : ""
    ].filter(Boolean).join(" · ");

    if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }
    try {
      const inserted = await db.insert("kardex_hospitalizacion", {
        hospitalizacion_id: hosp.id,
        tipo,
        descripcion,
        dosis: dosis || null,
        via: via || null,
        responsable: responsable || null,
        signos_vitales: signos || null,
        administrado,
        hora_administracion: administrado ? new Date().toISOString() : null
      });
      if (!inserted || !inserted.id) {
        throw new Error("Supabase no confirmó el registro en Kardex.");
      }
      await log("kardex", "kardex_hospitalizacion", `${hosp.mascota_nombre || "Paciente"}: ${tipo}`);
      closeModal();
      await syncAllData();
      renderSaas();
      toast("Registro añadido al Kardex.");
    } catch (err) {
      console.error("[kardex] Error al guardar:", err);
      toast(err?.message || "No se pudo guardar el registro en Kardex.", true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "Guardar en Kardex"; }
    }
  };
}

async function ejecutarCambioEstadoHosp(id, estado, hosp){
  const patch = estado === "Alta médica"
    ? { estado, fecha_alta: new Date().toISOString() }
    : { estado };
  const updated = await db.update("hospitalizaciones", id, patch);
  if (!updated) {
    throw new Error("No se pudo actualizar el estado de la hospitalización.");
  }

  if (estado === "Alta médica") {
    try {
      await vxVincularHospitalizacion(id);
    } catch (errVinc) {
      console.warn("[hospitalizacion] Alta guardada, error en vxVincularHospitalizacion:", errVinc);
    }
  }

  try {
    await syncAllData();
    await syncEstadoJaulaDB(hosp.jaula);
    await syncAllData();
    renderSaas();
  } catch (errSync) {
    console.warn("[hospitalizacion] Estado guardado, pero falló la recarga:", errSync);
    toast(`Estado actualizado a "${estado}", recarga la vista si aún no se refleja.`, true);
    return;
  }
  toast(`Estado actualizado a: ${estado}`);
}

async function cambiarEstadoHosp(id, estado){
  const hosp = (state.hospitalizaciones || []).find(h => String(h.id) === String(id));
  if (!hosp) return;

  if (estado === "Alta médica") {
    const paciente = hosp.mascota_nombre || "este paciente";
    const detalle = hosp.jaula
      ? `Se liberará la jaula "${hosp.jaula}" y se vinculará la hospitalización a cobros pendientes.`
      : "Se registrará el alta médica y se vinculará la hospitalización a cobros pendientes.";

    openHospConfirm({
      title: "Dar de alta médica",
      message: `¿Dar de alta médica a "${paciente}"?`,
      detail: detalle,
      confirmText: "Dar Alta",
      busyText: "Procesando...",
      cancelText: "Cancelar",
      danger: false,
      onConfirm: async () => {
        const actual = (state.hospitalizaciones || []).find(h => String(h.id) === String(id));
        if (!actual) {
          throw new Error("La hospitalización ya no se encuentra en el registro.");
        }
        await ejecutarCambioEstadoHosp(id, estado, actual);
      }
    });
    return;
  }

  try {
    await ejecutarCambioEstadoHosp(id, estado, hosp);
  } catch (err) {
    console.error("[hospitalizacion] Error al cambiar estado:", err);
    toast(err?.message || "No se pudo actualizar el estado.", true);
  }
}