/* ============ PESTAÑA "AGENDA Y DISPONIBILIDAD" ============
   Archivo: js/components/clinic-agenda.js
   Contiene:
     - normalizeAgendaConfig(ov)      → valores por defecto + lo guardado de la clínica
     - renderAgendaTabHTML(...)       → HTML de la pestaña
     - initClinicAgenda(prefix, ...)  → eventos (dropdowns, agregar/quitar filas)
     - extractAgendaFromForm(formEl)  → lee el formulario y devuelve lo que se guarda
*/

const AGENDA_DIAS = [
  { v: "Lun", n: "Lunes" },
  { v: "Mar", n: "Martes" },
  { v: "Mié", n: "Miércoles" },
  { v: "Jue", n: "Jueves" },
  { v: "Vie", n: "Viernes" },
  { v: "Sáb", n: "Sábado" },
  { v: "Dom", n: "Domingo" }
];
const AGENDA_UNIDADES = ["Minutos", "Horas", "Días"];
const AGENDA_CANALES = [
  { k: "email", n: "Email" },
  { k: "sms", n: "SMS" },
  { k: "whatsapp", n: "WhatsApp" }
];

/* ---------- Valores por defecto y normalización ---------- */
function agendaDefaults(){
  return {
    horarios_atencion: [
      { dias: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"], abre: "08:00", cierra: "20:00" }
    ],
    duracion_cita: 30,
    duracion_por_servicio: {},
    prevenir_solapamientos: true,
    agenda_usuarios: [],
    agenda_admins: [],
    recibir_solicitudes: false,
    email_evento: true,
    recordatorios: [
      { valor: 2, unidad: "Horas", canales: { email: true, sms: false, whatsapp: false } },
      { valor: 1, unidad: "Días", canales: { email: true, sms: false, whatsapp: false } }
    ]
  };
}

function normalizeAgendaConfig(ov){
  const d = agendaDefaults();
  const o = ov || {};
  return {
    horarios_atencion: Array.isArray(o.horarios_atencion) ? o.horarios_atencion : d.horarios_atencion,
    duracion_cita: Number(o.duracion_cita) || d.duracion_cita,
    duracion_por_servicio: (o.duracion_por_servicio && typeof o.duracion_por_servicio === "object") ? o.duracion_por_servicio : d.duracion_por_servicio,
    prevenir_solapamientos: o.prevenir_solapamientos ?? d.prevenir_solapamientos,
    agenda_usuarios: Array.isArray(o.agenda_usuarios) ? o.agenda_usuarios.map(String) : d.agenda_usuarios,
    agenda_admins: Array.isArray(o.agenda_admins) ? o.agenda_admins.map(String) : d.agenda_admins,
    recibir_solicitudes: o.recibir_solicitudes ?? d.recibir_solicitudes,
    email_evento: o.email_evento ?? d.email_evento,
    recordatorios: Array.isArray(o.recordatorios) ? o.recordatorios : d.recordatorios
  };
}

/* Origen de los datos: lo guardado en la base de datos (data.config_agenda)
   tiene prioridad; lo guardado en el navegador (ov) queda como respaldo. */
function agendaSource(data, ov){
  return { ...(ov || {}), ...((data && data.config_agenda) || {}) };
}

/* Combina ov y data dando prioridad a data solo cuando el campo viene definido */
function agServiciosSource(data, ov){
  const out = { ...(ov || {}) };
  if (data && typeof data === "object"){
    ["servicios_activos", "servicios_lista", "servicios_custom"].forEach(k => {
      if (data[k] !== undefined && data[k] !== null) out[k] = data[k];
    });
  }
  return out;
}

function agNormSvcKey(s){
  return typeof _srvNormKey === "function"
    ? _srvNormKey(s)
    : String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
}

function agBuscarDuracionMap(map, servicio){
  if (!map || typeof map !== "object") return "";
  if (map[servicio] !== undefined && map[servicio] !== null && map[servicio] !== ""){
    return map[servicio];
  }
  const target = agNormSvcKey(servicio);
  if (!target) return "";
  for (const [k, v] of Object.entries(map)){
    if (agNormSvcKey(k) === target && v !== undefined && v !== null && v !== ""){
      return v;
    }
  }
  return "";
}

function agCustomDuracionesHTML(servicios, durMap, durGeneral, dis = ""){
  const lista = Array.isArray(servicios) ? servicios : [];
  if (!lista.length){
    return `<div class="cl-field-help" style="grid-column:1/-1">No hay servicios activos. Selecciónalos en <strong>Localización y servicios</strong> para configurar duraciones personalizadas.</div>`;
  }
  return `
    ${lista.map(s => `
      <label>
        <span>${esc(s)}</span>
        <input type="number" min="5" max="240" step="5" data-ag-svc="${esc(s)}"
               value="${esc(agBuscarDuracionMap(durMap, s))}" placeholder="${esc(durGeneral)} min" ${dis}>
      </label>
    `).join("")}
    <div class="cl-field-help" style="grid-column:1/-1">Duración por tipo de cita. Déjalo vacío para usar la duración general.</div>`;
}

/* Repuebla "Duración personalizada" en vivo al cambiar de pestaña sin haber guardado */
function refreshAgendaServiciosUI(formEl, liveServicios){
  if (!formEl) return;
  const root = formEl.querySelector("[data-ag-root]");
  const box = root?.querySelector("[data-ag-custom]");
  if (!box) return;

  const durInput = root.querySelector("[data-ag-duracion]");
  const durGeneral = Number(durInput?.value) || agendaDefaults().duracion_cita;
  const dis = durInput?.disabled ? "disabled" : "";

  let mergedMap = {};
  try { mergedMap = JSON.parse(box.dataset.agDurCache || "{}"); } catch {}
  box.querySelectorAll("[data-ag-svc]").forEach(inp => {
    const k = inp.dataset.agSvc;
    const val = String(inp.value ?? "").trim();
    if (val !== "") {
      mergedMap[k] = val;
    } else {
      const norm = agNormSvcKey(k);
      Object.keys(mergedMap).forEach(existing => {
        if (agNormSvcKey(existing) === norm) delete mergedMap[existing];
      });
    }
  });
  box.dataset.agDurCache = JSON.stringify(mergedMap);
  box.innerHTML = agCustomDuracionesHTML(liveServicios, mergedMap, durGeneral, dis);
}

/* ---------- Helpers de texto ---------- */
/* Convierte ["Lun","Mar","Mié","Vie"] en "Lun - Mié, Vie" (o "Lunes a Miércoles, Viernes") */
function agDiasTexto(dias, largo = false, sep = " - "){
  const idx = AGENDA_DIAS.map((d, i) => (dias || []).includes(d.v) ? i : -1).filter(i => i >= 0);
  const runs = [];
  idx.forEach(i => {
    const last = runs[runs.length - 1];
    if (last && i === last[last.length - 1] + 1) last.push(i);
    else runs.push([i]);
  });
  const name = i => largo ? AGENDA_DIAS[i].n : AGENDA_DIAS[i].v;
  return runs
    .map(r => r.length >= 3 ? `${name(r[0])}${sep}${name(r[r.length - 1])}` : r.map(name).join(", "))
    .join(", ");
}
const agResumen = (labels, placeholder) => labels.length ? labels.join(", ") : placeholder;

/* ---------- Piezas de HTML reutilizables ---------- */
function agSwitchHTML(attr, checked, dis, text = "", cls = ""){
  return `
    <label class="vx-switch-wrap ${cls} ${dis ? "is-disabled" : ""}">
      <span class="vx-switch">
        <input type="checkbox" ${attr} ${checked ? "checked" : ""} ${dis}>
        <span class="vx-switch-slider"></span>
      </span>
      ${text ? `<span class="vx-switch-text">${text}</span>` : ""}
    </label>`;
}

/* Multiselect con la misma apariencia (cl-ms-*) que Servicios y Especies */
function agMultiSelectHTML({ items, selected, attr, placeholder, dis, emptyMsg }){
  const sel = (selected || []).map(String);
  const labels = items.filter(it => sel.includes(String(it.value))).map(it => it.short || it.label);
  return `
    <div class="cl-ms-wrap">
      <button type="button" class="cl-ms-trigger" data-ag-toggle data-placeholder="${esc(placeholder)}" ${dis}>
        <span data-ag-summary>${esc(agResumen(labels, placeholder))}</span>
        <i data-lucide="chevron-down" style="width:16px;height:16px;color:#64748b"></i>
      </button>
      <div class="cl-ms-dropdown" data-ag-dd hidden>
        <div class="cl-ms-list">
          ${items.length ? items.map(it => `
            <label class="cl-ms-item">
              <input type="checkbox" ${attr} value="${esc(it.value)}" data-label="${esc(it.short || it.label)}" ${sel.includes(String(it.value)) ? "checked" : ""} ${dis}>
              <span>${esc(it.label)}</span>
            </label>
          `).join("") : `<span class="cl-field-help" style="padding:6px 8px">${esc(emptyMsg || "Sin opciones disponibles.")}</span>`}
        </div>
      </div>
    </div>`;
}

const agDelBtn = (dis, title) => `
  <button type="button" class="btn sm pel ag-del" data-ag-del title="${esc(title)}" ${dis}>
    <i data-lucide="trash-2" style="width:14px;height:14px"></i>
  </button>`;

function agHorarioRowHTML(r, dis){
  return `
    <div class="ag-row ag-row-sched" data-ag-sched-row>
      ${agMultiSelectHTML({
        items: AGENDA_DIAS.map(d => ({ value: d.v, label: d.n, short: d.v })),
        selected: r.dias || [],
        attr: "data-ag-day",
        placeholder: "Selecciona días",
        dis
      })}
      <input type="time" data-ag-abre value="${esc(r.abre || "08:00")}" ${dis}>
      <input type="time" data-ag-cierra value="${esc(r.cierra || "18:00")}" ${dis}>
      ${agDelBtn(dis, "Eliminar horario")}
    </div>`;
}

function agRecordatorioRowHTML(r, dis){
  const can = r.canales || {};
  return `
    <div class="ag-row ag-row-rem" data-ag-rem-row>
      <div class="ag-rem-period">
        <input type="number" min="1" max="999" data-ag-rem-valor value="${esc(r.valor ?? 1)}" ${dis}>
        <select data-ag-rem-unidad ${dis}>
          ${AGENDA_UNIDADES.map(u => `<option ${u === r.unidad ? "selected" : ""}>${u}</option>`).join("")}
        </select>
        <span class="ag-antes">antes</span>
      </div>
      ${AGENDA_CANALES.map(c => agSwitchHTML(`data-ag-ch="${c.k}"`, Boolean(can[c.k]), dis, c.n, "ag-ch")).join("")}
      ${agDelBtn(dis, "Eliminar recordatorio")}
    </div>`;
}

/* ---------- HTML principal de la pestaña ---------- */
function renderAgendaTabHTML({ prefix, data, ov, dis = "" }){
  const cfg = normalizeAgendaConfig(agendaSource(data, ov));

  /* Usuarios de la clínica que se está editando (sin el Super Admin) */
  const cid = (data === undefined || data === null) ? activeClinicaId() : data.id;
  const staff = (state.perfiles || [])
    .filter(p => cid != null && String(p.clinica_id) === String(cid) && p.rol !== ROL_SUPER)
    .map(p => ({ value: String(p.id), label: p.nombre || p.usuario || p.email || "Usuario" }));
  const emptyStaff = cid == null
    ? "Guarda la clínica primero y luego asigna usuarios."
    : "Aún no hay usuarios en esta clínica.";

  /* Tipos de cita para la duración personalizada (los mismos del formulario de citas) */
  /*const servicios = AGENDA_TIPOS_CITA;*/

  /* Tipos de cita para la duración personalizada (única fuente: Localización y servicios) */
  const serviciosSrc = agServiciosSource(data, ov);
  const servicios = typeof agTiposCita === "function"
    ? agTiposCita(serviciosSrc)
    : (typeof getServiciosActivos === "function" ? getServiciosActivos(serviciosSrc) : AGENDA_TIPOS_CITA);


  return `
    <div data-ag-root>

      <!-- BLOQUE 1: DISPONIBILIDAD -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading">
          <h4>Disponibilidad</h4>
          <p class="cl-sec-sub">Configura los horarios de atención al público</p>
        </div>
        <div class="cl-field-row">
          <label>Agrega las filas necesarias para configurar el horario de atención</label>
          <div class="ag-table">
            <div class="ag-row ag-row-sched ag-head">
              <span>Días de la semana</span><span>Abre a las</span><span>Cierra las</span><span class="ag-head-center">Ops.</span>
            </div>
            <div class="ag-list" id="${prefix}-ag-sched">
              ${cfg.horarios_atencion.map(r => agHorarioRowHTML(r, dis)).join("")}
            </div>
            <button type="button" class="btn ag-add" data-ag-add="sched" ${dis}>
              <i data-lucide="plus" style="width:14px;height:14px"></i> Agregar horario
            </button>
          </div>
        </div>
      </div>

      <!-- BLOQUE 2: DURACIÓN Y SOLAPAMIENTOS -->
      <div class="cl-sec-block">
        <div class="cl-field-row">
          <label>Duración de citas</label>
          <div>
            <div class="ag-dur">
              <input type="number" min="5" max="240" step="5" name="duracion_cita" data-ag-duracion value="${esc(cfg.duracion_cita)}" ${dis}>
              <button type="button" class="btn" data-ag-custom-toggle>
                <i data-lucide="sliders-horizontal" style="width:14px;height:14px"></i> Personalizado
              </button>
            </div>

            <div class="cl-field-help">Duración promedio de tus servicios en minutos</div>
              
              <div class="ag-custom" data-ag-custom data-ag-dur-cache="${esc(JSON.stringify(cfg.duracion_por_servicio || {}))}" hidden>
                ${agCustomDuracionesHTML(servicios, cfg.duracion_por_servicio, cfg.duracion_cita, dis)}
              </div>

              <div class="cl-field-help" style="grid-column:1/-1">Duración por tipo de cita. Déjalo vacío para usar la duración general.</div>
            </div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Prevenir solapamientos</label>
          <div>
            ${agSwitchHTML("data-ag-overlap", cfg.prevenir_solapamientos, dis,
              "Si está activa esta opción no se permite que se registren eventos que coincidan con agendamientos previos de los encargados asignados.")}
          </div>
        </div>
      </div>

      <!-- BLOQUE 3: ACCESO Y USUARIOS -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Acceso y usuarios:</h4></div>
        <div class="cl-field-row">
          <label>Usuarios en la agenda</label>
          <div>
            ${agMultiSelectHTML({ items: staff, selected: cfg.agenda_usuarios, attr: "data-ag-user", placeholder: "Selecciona usuarios", dis, emptyMsg: emptyStaff })}
            <div class="cl-field-help">Profesionales que aparecen en la agenda y a quienes se pueden asignar citas. Vacío = todos.</div>
          </div>
        </div>
        <div class="cl-field-row">
          <label>Administradores de agenda</label>
          <div>
            ${agMultiSelectHTML({ items: staff, selected: cfg.agenda_admins, attr: "data-ag-admin", placeholder: "Selecciona administradores", dis, emptyMsg: emptyStaff })}
            <div class="cl-field-help">Pueden gestionar las citas de otros usuarios; el resto solo gestiona las suyas. Vacío = sin restricción.</div>
          </div>
        </div>
      </div>

      <!-- BLOQUE 4: SOLICITUDES DE AGENDAMIENTO -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Solicitudes de agendamiento:</h4></div>
        <div class="cl-field-row">
          <label>Recibir solicitudes</label>
          <div>
            ${agSwitchHTML("data-ag-solicitudes", cfg.recibir_solicitudes, dis,
              "Marca esta opción para habilitar la recepción de solicitudes de agendamiento por parte de propietarios existentes o nuevos a través del carnet público de la clínica.")}
          </div>
        </div>
      </div>

      <!-- BLOQUE 5: NOTIFICACIONES -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Notificaciones:</h4></div>
        <div class="cl-field-row">
          <label>Email de evento</label>
          <div>
            ${agSwitchHTML("data-ag-email-evento", cfg.email_evento, dis,
              "Envía por correo al propietario y a los responsables de la cita un evento de calendario cuando se crea, edita o elimina un agendamiento.")}
          </div>
        </div>
        <div class="cl-field-row">
          <label>Recordatorios</label>
          <div>
            <div class="cl-field-help" style="margin:0 0 8px">Configura cuánto tiempo antes de la cita se envía cada recordatorio al propietario y por qué canal.</div>
            <div class="ag-table">
              <div class="ag-row ag-row-rem ag-head">
                <span>Período</span>
                ${AGENDA_CANALES.map(c => `<span class="ag-head-center">${c.n}</span>`).join("")}
                <span class="ag-head-center">Ops.</span>
              </div>
              <div class="ag-list" id="${prefix}-ag-rem">
                ${cfg.recordatorios.map(r => agRecordatorioRowHTML(r, dis)).join("")}
              </div>
              <div>
                <button type="button" class="btn sm pri" data-ag-add="rem" ${dis}>
                  <i data-lucide="plus" style="width:14px;height:14px"></i> Agregar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  `;
}

/* ---------- Eventos de la pestaña ---------- */
let agDocBound = false;

function initClinicAgenda(prefix, { disabled = false } = {}){
  const panel = document.querySelector(`[data-${prefix}-panel="agenda"]`);
  if (!panel) return;
  const dis = disabled ? "disabled" : "";

  /* Cerrar los desplegables al hacer clic fuera (se registra una sola vez) */
  if (!agDocBound){
    agDocBound = true;
    document.addEventListener("click", e => {
      document.querySelectorAll("[data-ag-dd]:not([hidden])").forEach(dd => {
        if (!dd.parentElement.contains(e.target)) dd.hidden = true;
      });
    });
  }

  const refreshSummary = wrap => {
    const trigger = wrap.querySelector("[data-ag-toggle]");
    const out = wrap.querySelector("[data-ag-summary]");
    if (!trigger || !out) return;
    const labels = [...wrap.querySelectorAll("input[type=checkbox]:checked")].map(c => c.dataset.label);
    out.textContent = agResumen(labels, trigger.dataset.placeholder || "Selecciona");
  };

  panel.addEventListener("click", e => {
    /* Abrir / cerrar un desplegable */
    const tgl = e.target.closest("[data-ag-toggle]");
    if (tgl && !tgl.disabled){
      const dd = tgl.parentElement.querySelector("[data-ag-dd]");
      const willOpen = dd.hidden;
      panel.querySelectorAll("[data-ag-dd]").forEach(x => { x.hidden = true; });
      dd.hidden = !willOpen;
      return;
    }

    /* Agregar fila de horario o de recordatorio */
    const add = e.target.closest("[data-ag-add]");
    if (add && !add.disabled){
      if (add.dataset.agAdd === "sched"){
        $(`${prefix}-ag-sched`).insertAdjacentHTML("beforeend",
          agHorarioRowHTML({ dias: [], abre: "09:00", cierra: "18:00" }, dis));
      } else {
        $(`${prefix}-ag-rem`).insertAdjacentHTML("beforeend",
          agRecordatorioRowHTML({ valor: 1, unidad: "Días", canales: { email: true } }, dis));
      }
      icons();
      return;
    }

    /* Eliminar fila */
    const del = e.target.closest("[data-ag-del]");
    if (del && !del.disabled){
      del.closest("[data-ag-sched-row], [data-ag-rem-row]")?.remove();
      return;
    }

    /* Mostrar / ocultar duración personalizada por servicio */
    /*if (e.target.closest("[data-ag-custom-toggle]")){
      const box = panel.querySelector("[data-ag-custom]");
      box.hidden = !box.hidden;
    }*/
    if (e.target.closest("[data-ag-custom-toggle]")){
      const box = panel.querySelector("[data-ag-custom]");
      if (box) box.hidden = !box.hidden;
    }

  });

  /* Actualizar el texto resumen cuando cambia una casilla del desplegable */
  panel.addEventListener("change", e => {
    const wrap = e.target.closest(".cl-ms-wrap");
    if (wrap && e.target.matches("input[type=checkbox]")) refreshSummary(wrap);
  });

  icons();
}

/* ---------- Lectura del formulario al guardar ---------- */
function extractAgendaFromForm(formEl){
  /*const root = formEl.querySelector("[data-ag-root]");
  if (!root) return { error: "", horario: undefined, config: {} };*/

  /* Horarios de atención */
  /*const horarios = [...root.querySelectorAll("[data-ag-sched-row]")].map(row => ({
    dias: [...row.querySelectorAll("[data-ag-day]:checked")].map(c => c.value),
    abre: row.querySelector("[data-ag-abre]").value || "08:00",
    cierra: row.querySelector("[data-ag-cierra]").value || "18:00"
  })).filter(r => r.dias.length);

  let error = "";
  for (const r of horarios){
    if (r.cierra <= r.abre){
      error = `En el horario de ${agDiasTexto(r.dias)} la hora de cierre debe ser posterior a la de apertura.`;
      break;
    }
  }

  const todosLosDias = Array.from(new Set(horarios.flatMap(r => r.dias)));
  const horario = horarios.length
    ? horarios.map(r => `${agDiasTexto(r.dias)}: ${r.abre} - ${r.cierra}`).join(" | ")
    : "Sin horario definido";*/

  /* Duración general y por servicio *//*
  const clampMin = v => Math.min(240, Math.max(5, Number(v) || 0));
  const duracion = clampMin(root.querySelector("[data-ag-duracion]").value) || 30;
  const porServicio = {};
  root.querySelectorAll("[data-ag-svc]").forEach(inp => {
    const n = Number(inp.value);
    if (inp.value !== "" && n >= 5) porServicio[inp.dataset.agSvc] = Math.min(240, n);
  });*/

  /* Recordatorios *//*
  const recordatorios = [...root.querySelectorAll("[data-ag-rem-row]")].map(row => ({
    valor: Math.max(1, Number(row.querySelector("[data-ag-rem-valor]").value) || 1),
    unidad: row.querySelector("[data-ag-rem-unidad]").value,
    canales: Object.fromEntries(
      AGENDA_CANALES.map(c => [c.k, Boolean(row.querySelector(`[data-ag-ch="${c.k}"]`)?.checked)])
    )
  }));

  return {
    error,
    horario,
    config: {
      horarios_atencion: horarios,
      dias_laborales: agDiasTexto(todosLosDias, true, " a ") || "Sin días definidos",
      duracion_cita: duracion,
      duracion_por_servicio: porServicio,
      prevenir_solapamientos: Boolean(root.querySelector("[data-ag-overlap]")?.checked),
      agenda_usuarios: [...root.querySelectorAll("[data-ag-user]:checked")].map(c => c.value),
      agenda_admins: [...root.querySelectorAll("[data-ag-admin]:checked")].map(c => c.value),
      recibir_solicitudes: Boolean(root.querySelector("[data-ag-solicitudes]")?.checked),
      email_evento: Boolean(root.querySelector("[data-ag-email-evento]")?.checked),
      recordatorios
    }
  };*/

  const root = formEl.querySelector("[data-ag-root]");
  if (!root) return { error: "", horario: undefined, config: {} };

  /* Horarios de atención */
  const horarios = [...root.querySelectorAll("[data-ag-sched-row]")].map(row => ({
    dias: [...row.querySelectorAll("[data-ag-day]:checked")].map(c => c.value),
    abre: row.querySelector("[data-ag-abre]").value || "08:00",
    cierra: row.querySelector("[data-ag-cierra]").value || "18:00"
  })).filter(r => r.dias.length);

  let error = "";
  for (const r of horarios){
    if (r.cierra <= r.abre){
      error = `En el horario de ${agDiasTexto(r.dias)} la hora de cierre debe ser posterior a la de apertura.`;
      break;
    }
  }

  const todosLosDias = Array.from(new Set(horarios.flatMap(r => r.dias)));
  const horario = horarios.length
    ? horarios.map(r => `${agDiasTexto(r.dias)}: ${r.abre} - ${r.cierra}`).join(" | ")
    : "Sin horario definido";

  /* Duración general y por servicio */
  const clampMin = v => Math.min(240, Math.max(5, Number(v) || 0));
  const rawDur = Number(root.querySelector("[data-ag-duracion]")?.value);
  const duracion = rawDur > 0 ? clampMin(rawDur) : 30;

  // Parte del caché para conservar duraciones de servicios desactivados temporalmente
  const box = root.querySelector("[data-ag-custom]");
  const porServicio = {};
  const borrarPorNorm = norm => {
    if (!norm) return;
    Object.keys(porServicio).forEach(k => {
      if (agNormSvcKey(k) === norm) delete porServicio[k];
    });
  };

  let cache = {};
  try { cache = JSON.parse(box?.dataset.agDurCache || "{}"); } catch {}
  if (cache && typeof cache === "object"){
    Object.entries(cache).forEach(([k, v]) => {
      const n = Number(v);
      if (k && n >= 5){
        borrarPorNorm(agNormSvcKey(k));
        porServicio[k] = Math.min(240, n);
      }
    });
  }

  // Sobrescribe o elimina según los inputs visibles actuales
  root.querySelectorAll("[data-ag-svc]").forEach(inp => {
    const key = inp.dataset.agSvc;
    const norm = agNormSvcKey(key);
    const raw = String(inp.value ?? "").trim();
    borrarPorNorm(norm);
    const n = Number(raw);
    if (raw !== "" && n >= 5) porServicio[key] = Math.min(240, n);
  });

  /* Recordatorios */
  const recordatorios = [...root.querySelectorAll("[data-ag-rem-row]")].map(row => ({
    valor: Math.max(1, Number(row.querySelector("[data-ag-rem-valor]").value) || 1),
    unidad: row.querySelector("[data-ag-rem-unidad]").value,
    canales: Object.fromEntries(
      AGENDA_CANALES.map(c => [c.k, Boolean(row.querySelector(`[data-ag-ch="${c.k}"]`)?.checked)])
    )
  }));

  return {
    error,
    horario,
    config: {
      horarios_atencion: horarios,
      dias_laborales: agDiasTexto(todosLosDias, true, " a ") || "Sin días definidos",
      duracion_cita: duracion,
      duracion_por_servicio: porServicio,
      prevenir_solapamientos: Boolean(root.querySelector("[data-ag-overlap]")?.checked),
      agenda_usuarios: [...root.querySelectorAll("[data-ag-user]:checked")].map(c => c.value),
      agenda_admins: [...root.querySelectorAll("[data-ag-admin]:checked")].map(c => c.value),
      recibir_solicitudes: Boolean(root.querySelector("[data-ag-solicitudes]")?.checked),
      email_evento: Boolean(root.querySelector("[data-ag-email-evento]")?.checked),
      recordatorios
    }
  };
}
