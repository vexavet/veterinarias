/* ============ 2. AGENDA, SALA DE ESPERA Y CONSULTORIOS ============ */
let fcInstance = null;
let agConsDocBound = false;

/* ---------- Helpers de estado de consultorios ---------- */
function consultorioEstaOcupado(cons){
  if (!cons) return false;
  return cons.estado === "Ocupado" || Boolean(agBuscarCitaEnConsulta(cons.nombre));
}

function estadoEfectivoConsultorio(cons){
  if (!cons) return "Disponible";
  if (agBuscarCitaEnConsulta(cons.nombre)) return "Ocupado";
  if (cons.estado === "Mantenimiento") return "Mantenimiento";
  return cons.estado === "Ocupado" ? "Ocupado" : "Disponible";
}

function badgeClaseConsultorio(estado){
  if (estado === "Ocupado") return "b-err";
  if (estado === "Mantenimiento") return "b-warn";
  return "b-ok";
}

/* Mantiene el estado real en BD:
   - "Ocupado" si tiene al menos una cita en "En consulta"
   - "Disponible" si deja de tener citas "En consulta" (respeta "Mantenimiento") */
async function sincronizarEstadoConsultorios(){
  const ocupados = new Set(
    state.citas
      .filter(c => c.estado === "En consulta" && agNormNombre(c.consultorio))
      .map(c => agNormNombre(c.consultorio))
  );
  const cambios = [];
  for (const cons of state.consultorios){
    const actual = cons.estado || "Disponible";
    const ocupado = ocupados.has(agNormNombre(cons.nombre));
    if (ocupado && actual !== "Ocupado"){
      cambios.push({ id: cons.id, estado: "Ocupado" });
    } else if (!ocupado && actual === "Ocupado"){
      cambios.push({ id: cons.id, estado: "Disponible" });
    }
  }
  for (const ch of cambios){
    await db.update("consultorios", ch.id, { estado: ch.estado });
    const local = state.consultorios.find(r => String(r.id) === String(ch.id));
    if (local) local.estado = ch.estado;
  }
  return cambios.length > 0;
}

/* ---------- Diálogo de confirmación propio (apilable sobre #dlg-saas) ---------- */
/* Confirmación propia (promesa) sobre confirm.js; si no está cargado, usa la del navegador */
const agAsk = o => typeof vxConfirm === "function" ? vxConfirm(o) : Promise.resolve(confirm(o.message));

function ensureAgConfirmStyles(){
  if (document.getElementById("ag-confirm-styles")) return;
  const st = document.createElement("style");
  st.id = "ag-confirm-styles";
  st.textContent = `
    dialog#dlg-ag-confirm{
      margin:auto;
      padding:0;
      border:0;
      border-radius:14px;
      width:min(420px, calc(100% - 32px));
      background:#fff;
      color:#0f172a;
      box-shadow:0 24px 60px rgba(15,23,42,.28);
      overflow:hidden;
    }
    dialog#dlg-ag-confirm::backdrop{
      background:rgba(15,23,42,.48);
    }
    dialog#dlg-ag-confirm .vx-cfm-head{
      padding:16px 20px 8px;
      font-weight:700;
      font-size:1rem;
    }
    dialog#dlg-ag-confirm .vx-cfm-body{
      padding:0 20px 14px;
      font-size:.9rem;
      line-height:1.45;
      color:var(--saas-muted, #475569);
    }
    dialog#dlg-ag-confirm .vx-cfm-err{
      margin:0 20px 12px;
      padding:8px 10px;
      border-radius:8px;
      background:#fef2f2;
      border:1px solid #fecaca;
      color:#b91c1c;
      font-size:.82rem;
    }
    dialog#dlg-ag-confirm .vx-cfm-err[hidden]{
      display:none;
    }
    dialog#dlg-ag-confirm .vx-cfm-foot{
      padding:12px 20px 16px;
      display:flex;
      justify-content:flex-end;
      gap:8px;
      flex-wrap:wrap;
      background:#f8fafc;
      border-top:1px solid #e2e8f0;
    }
  `;
  document.head.appendChild(st);
}

function openAgConfirm({ title, message, confirmText = "Eliminar", confirmClass = "btn pel", busyText = "Procesando…", onConfirm }){
  ensureAgConfirmStyles();
  let d = document.getElementById("dlg-ag-confirm");
  if (!d){
    d = document.createElement("dialog");
    d.id = "dlg-ag-confirm";
    d.innerHTML = `
      <div class="vx-cfm-head"></div>
      <div class="vx-cfm-body"></div>
      <div class="vx-cfm-err" hidden></div>
      <div class="vx-cfm-foot">
        <button type="button" class="btn" data-act="cancel">Cancelar</button>
        <button type="button" data-act="ok"></button>
      </div>
    `;
    document.body.appendChild(d);
  }

  const head = d.querySelector(".vx-cfm-head");
  const body = d.querySelector(".vx-cfm-body");
  const errBox = d.querySelector(".vx-cfm-err");
  const btnCancel = d.querySelector('[data-act="cancel"]');
  const btnOk = d.querySelector('[data-act="ok"]');

  head.textContent = title || "Confirmar acción";
  body.textContent = message || "";
  errBox.hidden = true;
  errBox.textContent = "";
  btnOk.className = confirmClass;
  btnOk.textContent = confirmText;

  let busy = false;
  const setBusy = flag => {
    busy = flag;
    btnCancel.disabled = flag;
    btnOk.disabled = flag;
    btnOk.textContent = flag ? busyText : confirmText;
  };

  d.oncancel = e => { if (busy) e.preventDefault(); };
  d.onclick = e => {
    if (busy || e.target !== d) return;
    const r = d.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) d.close();
  };
  btnCancel.onclick = () => { if (!busy) d.close(); };

  btnOk.onclick = async () => {
    if (busy) return;
    errBox.hidden = true;
    errBox.textContent = "";
    setBusy(true);
    try {
      await onConfirm();
      setBusy(false);
      if (d.open) d.close();
    } catch (err){
      setBusy(false);
      const msg = err?.message || "No se pudo completar la acción.";
      errBox.textContent = msg;
      errBox.hidden = false;
      toast(msg, true);
    }
  };

  if (!d.open) d.showModal();
  btnCancel.focus();
}

const AG_SERVICIO_COLORES = {
  "consulta": "#0d9488",
  "consulta general": "#0d9488",
  "vacunacion": "#2563eb",
  "cirugia": "#dc2626",
  "peluqueria": "#d97706",
  "peluqueria/grooming": "#d97706",
  "grooming": "#d97706",
  "control": "#7c3aed",
  "emergencia": "#be123c",
  "urgencias": "#be123c",
  "urgencias 24h": "#be123c",
  "atencion a domicilio": "#0891b2",
  "laboratorio": "#4f46e5",
  "desparasitacion": "#16a34a",
  "imagenologia / ecografia": "#9333ea",
  "imagenologia": "#9333ea"
};
const AG_PALETA_EXTRA = ["#0d9488", "#2563eb", "#7c3aed", "#d97706", "#0891b2", "#4f46e5", "#16a34a", "#db2777", "#ea580c", "#475569"];

/* «Consulta» y «Consulta general» son el mismo servicio: se comparan sin tildes ni mayúsculas y sin el sufijo «general».
   agTipoCanonico() devuelve el nombre tal como está hoy en el catálogo (AGENDA_TIPOS_CITA), así las citas antiguas
   guardadas como «Consulta» se muestran, se colorean y se miden igual que las nuevas «Consulta general». */
const agTipoClave = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ").replace(/ general$/, "");
/* Tipos de servicio que se pueden agendar: los servicios que ofrece la clínica (Configuración → Localización y servicios).
   Si la clínica aún no tiene servicios configurados, se usa el catálogo base de la agenda. */
function agTiposCita(){
  const propios = Array.isArray(state.config?.servicios_lista)
    ? [...new Set(state.config.servicios_lista.map(x => String(x ?? "").trim()).filter(Boolean))]
    : [];
  if (propios.length) return propios;
  return typeof AGENDA_TIPOS_CITA !== "undefined" ? AGENDA_TIPOS_CITA : [];
}
function agTipoCanonico(tipo){
  return agTiposCita().find(t => agTipoClave(t) === agTipoClave(tipo)) || tipo || "";
}
/* Opciones del desplegable «Tipo de servicio»: si la cita trae un tipo que ya no está en el catálogo, se conserva como opción extra */
function agTiposOpcionesHTML(actual){
  const lista = agTiposCita();
  const sel = agTipoCanonico(actual);
  const opciones = sel && !lista.includes(sel) ? [sel, ...lista] : lista;
  return opciones.map(t => `<option ${sel === t ? "selected" : ""}>${esc(t)}</option>`).join("");
}

function agColorServicio(tipo){
  const key = typeof agNormBusqueda === "function"
    ? agNormBusqueda(tipo)
    : String(tipo || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
  if (!key) return "#0d9488";
  if (AG_SERVICIO_COLORES[key]) return AG_SERVICIO_COLORES[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++){
    hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
  }
  return AG_PALETA_EXTRA[Math.abs(hash) % AG_PALETA_EXTRA.length];
}


/* ---------- Vista principal ---------- */
function viewAgenda(){
  const todayStr = hoy();
  /*const salaEspera = state.citas.filter(c => (c.fecha_inicio||"").slice(0,10) === todayStr && ["Confirmada","En sala de espera","En consulta"].includes(c.estado));*/
  const salaEspera = state.citas.filter(c =>
  toClinicDateISO(c.fecha_inicio) === todayStr &&
  ["Confirmada","En sala de espera","En consulta"].includes(c.estado)
  );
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
        <div class="card-body">
          <label class="ag-cerradas"><input type="checkbox" id="ag-ver-cerradas" ${state.agVerCerradas ? "checked" : ""} onchange="agToggleCerradas(this.checked)"> Mostrar citas finalizadas y canceladas</label>
          <div id="fc-calendar"></div>
        </div>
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
                <div style="font-size:.8rem;color:#64748b;margin:3px 0 8px">${c.fecha_inicio ? toClinicDateTimeLocal(c.fecha_inicio).slice(11, 16) : ""} · ${esc(agTipoCanonico(c.tipo_servicio))} · ${esc(c.consultorio || "Sin consultorio")}</div>
                <div class="fila">
                  ${c.estado==="Confirmada" ? `<button class="btn sm" onclick="cambiarEstadoCita('${c.id}','En sala de espera')">Pasar a Sala</button>` : ""}
                  ${c.estado!=="En consulta" ? `<button class="btn sm sec" onclick="atenderCita('${c.id}')">Atender</button>` : (/^consulta/i.test(c.tipo_servicio || "") ? `<button class="btn sm sec" onclick="atenderCita('${c.id}')">Abrir consulta</button>` : "")}
                  <button class="btn sm pri" onclick="cambiarEstadoCita('${c.id}','Completada')">Finalizar</button>
                </div>
              </div>
            `).join("") : `<p style="color:#64748b;font-size:.86rem;margin:0">No hay pacientes en sala de espera en este momento.</p>`}
          </div>
        </div>

        <div class="card">
          <div class="card-head"><span class="card-title">Consultorios y Recursos</span></div>
          <div class="card-body" style="display:grid;gap:8px">
            ${state.consultorios.length ? state.consultorios.map(r => {
              const est = estadoEfectivoConsultorio(r);
              return `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid #f1f5f9;border-radius:8px">
                <span style="font-weight:600;font-size:.86rem">${esc(r.nombre)}</span>
                <span class="badge ${badgeClaseConsultorio(est)}">${esc(est)}</span>
              </div>`;
            }).join("") : `<p style="color:#64748b;font-size:.86rem;margin:0">Aún no has creado consultorios. Usa el botón <strong>Consultorios</strong> para agregarlos.</p>`}
          </div>
        </div>
      </div>
    </div>
  `;

  agCargarSolicitudes();
  const calEl = $("fc-calendar");
  if (calEl && window.FullCalendar){
    if (fcInstance) fcInstance.destroy();
   /* const colorMap = { Consulta: "#0d9488", Vacunación: "#2563eb", Cirugía: "#dc2626", Peluquería: "#d97706", Control: "#7c3aed" };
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
    });*/

    fcInstance = new FullCalendar.Calendar(calEl, {
      initialView: "timeGridWeek",
      timeZone: "local",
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
      events: agEventosCalendario(),
      dateClick: info => {
        const raw = String(info.dateStr || "");
        const startDef = raw.length === 10
          ? `${raw}T${(agInicioPorDefecto() || "").slice(11, 16) || "09:00"}`
          : raw.slice(0, 16);
        openCitaModal(null, startDef);
      },
      eventClick: info => openCitaModal(info.event.id)
    });

    fcInstance.render();
  }
}

/* Citas que ya no ocupan agenda: no se muestran en el calendario salvo que se pida */
const AG_CITAS_CERRADAS = ["Completada", "Cancelada"];

function agEventosCalendario(){
  const verCerradas = Boolean(state.agVerCerradas);
  return (state.citas || [])
    .filter(c => verCerradas || !AG_CITAS_CERRADAS.includes(c.estado))
    .map(c => {
      const dtIni = parseInClinicTZ(c.fecha_inicio);
      const dtFinDB = c.fecha_fin ? parseInClinicTZ(c.fecha_fin) : null;
      const dtFin = (dtFinDB && !isNaN(dtFinDB) && dtFinDB > dtIni)
        ? dtFinDB
        : (!isNaN(dtIni) ? new Date(dtIni.getTime() + agDuracionMin(agTipoCanonico(c.tipo_servicio)) * 60000) : null);
      const evColor = agColorServicio(c.tipo_servicio);
      return {
        id: c.id,
        title: `${c.mascota_nombre || "Paciente"} · ${agTipoCanonico(c.tipo_servicio)}`,
        start: !isNaN(dtIni) ? toClinicDateTimeLocal(dtIni) : "",
        end: (dtFin && !isNaN(dtFin)) ? toClinicDateTimeLocal(dtFin) : undefined,
        backgroundColor: evColor,
        borderColor: evColor,
        classNames: AG_CITAS_CERRADAS.includes(c.estado) ? ["fc-ev-cerrada"] : []
      };
    });
}

function agToggleCerradas(v){
  state.agVerCerradas = Boolean(v);
  if (fcInstance) fcInstance.setOption("events", agEventosCalendario());
}

async function cambiarEstadoCita(id, estado){
  const cita = state.citas.find(x => String(x.id) === String(id));
  if (!cita) return false;
  if (estado === "En consulta"){
    const cons = (state.consultorios || []).find(r => agNormNombre(r.nombre) === agNormNombre(cita.consultorio));
    if (cons && cons.estado === "Mantenimiento"){
      toast(`El consultorio "${cons.nombre}" está en mantenimiento. Asigna otro consultorio antes de pasar a consulta.`, true);
      return false;
    }
    const enCurso = agBuscarCitaEnConsulta(cita.consultorio, cita.id);
    if (enCurso){
      toast(`El consultorio "${cita.consultorio}" ya está ocupado con otra cita en consulta (${enCurso.mascota_nombre || "paciente"}).`, true);
      return false;
    }
  }
  try {
    await db.update("citas", id, { estado });
    log("Cambió estado cita", "citas", `${id} -> ${estado}`);
    await syncAllData();
    await sincronizarEstadoConsultorios();
    renderSaas();
    toast(`Cita marcada como: ${estado}`);
    return true;
  } catch (err){
    toast("No se pudo cambiar el estado de la cita: " + (err?.message || "error"), true);
    return false;
  }
}

/* ---------- Modal de Consultorios y Salas Clínicas ---------- */
const CONS_TIPOS = ["Consultorio", "Sala de Clínica"];
const CONS_TIPO_ICONO = { "Consultorio": "stethoscope", "Sala de Clínica": "building-2" };
const CONS_TIPO_PLURAL = { "Consultorio": "Consultorios", "Sala de Clínica": "Salas de Clínica" };

/* Áreas y nombres que se crean la primera vez que una clínica abre esta ventana */
const CONS_PREDEFINIDOS_BASE = {
  "Consultorio": [
    ["Consulta General", ["Consulta General", "Consultorio 1", "Consultorio 2", "Consulta de Control"]],
    ["Especialidades", ["Consultorio Felino", "Consultorio Canino", "Consultorio Vacunación", "Consultorio Urgencias"]],
    ["Triage y Recepción Médica", []],
    ["Consultorios de Especialistas", []]
  ],
  "Sala de Clínica": [
    ["Cirugía y Quirófano", ["Sala de Cirugía", "Pre-quirófano", "Sala de Recuperación", "Sala de Procedimientos"]],
    ["Imagenología y Diagnóstico", ["Sala de Ecografía", "Sala de Rayos X", "Sala de Tomografía"]],
    ["Hospitalización y Cuidados", []],
    ["Laboratorio y Servicios de Apoyo", []]
  ]
};

let consUI = { tipo: "Consultorio", q: "", editing: {}, abiertas: {} };
let consPre = null;            // estado de la ventana «Gestionar predefinidos»
let consAvisoSQLMostrado = false;

const consIcons = () => { if (typeof icons === "function") icons(); else window.lucide?.createIcons?.(); };
const consLimpio = s => String(s || "").trim().replace(/\s+/g, " ");
const consTipoDe = c => c?.tipo || "Consultorio";
const consAreasDe = tipo => (state.consAreas || []).filter(a => (a.tipo || "Consultorio") === tipo);
const consPredefDe = areaId => (state.consPredef || []).filter(p => String(p.area_id) === String(areaId));
const consFaltaTabla = () => typeof missingTables !== "undefined" &&
  (missingTables.has("consultorio_areas") || missingTables.has("consultorio_predefinidos"));
const consFaltaColumnas = () => (state.consultorios || []).length > 0 && !("tipo" in state.consultorios[0]);

/* ---------- Carga y siembra de predefinidos ---------- */
async function consCargarPredef(){
  const porFecha = (a, b) => String(a.creado_en || "").localeCompare(String(b.creado_en || ""));
  const [areas, pre] = await Promise.all([
    db.list("consultorio_areas", "creado_en", true),
    db.list("consultorio_predefinidos", "creado_en", true)
  ]);
  state.consAreas = [...areas].sort(porFecha);
  state.consPredef = [...pre].sort(porFecha);
}

async function consSembrarPredef(){
  const clave = "vx_cons_seed_" + activeClinicaId();
  if (localStorage.getItem(clave) === "1") return;
  let sembrado = false;
  for (const tipo of CONS_TIPOS){
    if (consAreasDe(tipo).length) continue;
    for (const [nombre, nombres] of CONS_PREDEFINIDOS_BASE[tipo]){
      const area = await db.insert("consultorio_areas", { nombre, tipo });
      for (const n of nombres){
        await db.insert("consultorio_predefinidos", { area_id: area.id, nombre: n, tipo });
      }
    }
    sembrado = true;
  }
  localStorage.setItem(clave, "1");
  if (sembrado) await consCargarPredef();
}

/* ---------- Render: ventana principal ---------- */
function consBodyHTML(){
  return `
    <div class="cs-wrap">
      <h4 class="cs-q">¿Qué desea agregar?</h4>
      <div class="cs-tipos" id="cs-tipos"></div>
      <div class="cs-warn" id="cs-warn" hidden></div>

      <h4 class="cs-sub" id="cs-pre-title"></h4>
      <div class="cs-pre-list" id="cs-pre-list"></div>
      <button type="button" class="cs-link" id="cs-gestionar"><i data-lucide="plus"></i> Gestionar predefinidos</button>
      <p class="cs-nota">(* Abre ventana externa para agregar nuevos predefinidos)</p>

      <hr class="cs-hr">
      <h4 class="cs-sub">Consultorios y Salas Registradas</h4>
      <label class="cs-search"><i data-lucide="search"></i><input type="search" id="cs-q" placeholder="Buscar consultorio o sala por nombre..." autocomplete="off"></label>
      <div class="cs-tabla-wrap">
        <table class="cs-tabla">
          <thead><tr><th class="cs-th-lock"></th><th>Nombre</th><th>Tipo</th><th>Área</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody id="cs-tbody"></tbody>
        </table>
      </div>
      <p class="cs-info"><i data-lucide="info"></i> El estado y nombre están bloqueados. Presione 'Editar' para modificar; el botón 'Guardar' se habilitará solo al editar.</p>
    </div>`;
}

function consRenderTipos(){
  const el = $("cs-tipos");
  if (!el) return;
  el.innerHTML = CONS_TIPOS.map(t => {
    const on = t === consUI.tipo;
    return `<button type="button" class="cs-tipo${on ? " on" : ""}" data-tipo="${esc(t)}" aria-pressed="${on}">
      <i data-lucide="${CONS_TIPO_ICONO[t]}"></i><span>${esc(t)}</span>${on ? `<i data-lucide="check" class="cs-chk"></i>` : ""}
    </button>`;
  }).join("");
}

function consRenderAviso(){
  const el = $("cs-warn");
  if (!el) return;
  const msgs = [];
  if (consFaltaTabla()) msgs.push("Faltan las tablas de predefinidos: por ahora se guardan solo en este navegador.");
  if (consFaltaColumnas()) msgs.push("Falta la columna «tipo» / «área» en consultorios: el tipo y el área no se están guardando.");
  el.hidden = !msgs.length;
  el.innerHTML = msgs.length ? `<i data-lucide="alert-triangle"></i><span>${msgs.join(" ")} Ejecuta el SQL <strong>consultorios-predefinidos.sql</strong> en Supabase.</span>` : "";
}

function consRenderPredef(){
  const cont = $("cs-pre-list");
  if (!cont) return;
  const tipo = consUI.tipo;
  $("cs-pre-title").textContent = `Nombres predefinidos por área (${tipo})`;
  const areas = consAreasDe(tipo);
  if (!consUI.abiertas[tipo]) consUI.abiertas[tipo] = new Set(areas.slice(0, 2).map(a => String(a.id)));
  const abiertas = consUI.abiertas[tipo];
  const usados = new Set((state.consultorios || []).map(c => agNormNombre(c.nombre)));

  if (!areas.length){
    cont.innerHTML = `<p class="cs-vacio">No hay áreas para ${esc(CONS_TIPO_PLURAL[tipo].toLowerCase())}. Usa «Gestionar predefinidos» para crearlas.</p>`;
  } else {
    cont.innerHTML = areas.map(a => {
      const abierta = abiertas.has(String(a.id));
      const nombres = consPredefDe(a.id);
      const chips = nombres.length
        ? nombres.map(p => {
            const usado = usados.has(agNormNombre(p.nombre));
            return `<button type="button" class="cs-chip${usado ? " used" : ""}" data-chip="${esc(p.nombre)}" data-area="${esc(a.nombre)}" ${usado ? 'aria-disabled="true" title="Ya registrado"' : ""}>${esc(p.nombre)}</button>`;
          }).join("")
        : `<span class="cs-vacio">Sin nombres predefinidos.</span>`;
      return `
        <div class="cs-acc">
          <button type="button" class="cs-acc-h" data-acc="${esc(a.id)}" aria-expanded="${abierta}">
            <span>${esc(a.nombre)}</span><span class="cs-tg"><i data-lucide="${abierta ? "minus" : "plus"}"></i></span>
          </button>
          <div class="cs-collapse${abierta ? " is-open" : ""}"><div><div class="cs-chips">${chips}</div></div></div>
        </div>`;
    }).join("");
  }
  consRenderAviso();
  consIcons();
}

function consRenderTabla(){
  const tb = $("cs-tbody");
  if (!tb) return;
  const todos = state.consultorios || [];
  Object.keys(consUI.editing).forEach(id => { if (!todos.some(c => String(c.id) === id)) delete consUI.editing[id]; });

  const q = agNormBusqueda(consUI.q || "");
  const lista = todos.filter(c => !q || agNormBusqueda([c.nombre, consTipoDe(c), c.area || ""].join(" ")).includes(q));

  if (!todos.length){
    tb.innerHTML = `<tr><td colspan="6" class="cs-vacio-td">Aún no has creado consultorios ni salas. Toca un nombre predefinido para agregarlo.</td></tr>`;
  } else if (!lista.length){
    tb.innerHTML = `<tr><td colspan="6" class="cs-vacio-td">Sin resultados para «${esc(consUI.q)}».</td></tr>`;
  } else {
    tb.innerHTML = lista.map(c => {
      const id = String(c.id);
      const est = estadoEfectivoConsultorio(c);
      const ocupado = est === "Ocupado";
      const ed = consUI.editing[id];
      const estSel = ed ? ed.estado : est;
      const opciones = ocupado
        ? `<option value="Ocupado" selected>Ocupado</option>`
        : [["Disponible", "Disponible"], ["Mantenimiento", "En mantenimiento"]]
            .map(([v, l]) => `<option value="${v}" ${estSel === v ? "selected" : ""}>${l}</option>`).join("");
      const titleOcupado = 'title="No disponible mientras está ocupado"';
      return `
        <tr data-id="${esc(id)}" class="${ocupado ? "is-busy" : ""}${ed ? " is-editing" : ""}">
          <td class="cs-td-lock"><i data-lucide="${ed ? "lock-open" : "lock"}"></i></td>
          <td class="cs-td-nombre">${ed
            ? `<input class="cs-in" data-ed-nombre value="${esc(ed.nombre)}" maxlength="60" aria-label="Nombre">`
            : `<strong>${esc(c.nombre)}</strong>`}</td>
          <td>${esc(consTipoDe(c))}</td>
          <td>${esc(c.area || "—")}</td>
          <td><select class="cs-sel" data-ed-estado aria-label="Estado de ${esc(c.nombre)}" ${ed && !ocupado ? "" : "disabled"}>${opciones}</select></td>
          <td>
            <div class="cs-acts">
              <button type="button" class="cs-b ed" data-act="${ed ? "cancel" : "edit"}" ${ocupado ? `disabled ${titleOcupado}` : ""}><i data-lucide="${ed ? "x" : "pencil"}"></i> ${ed ? "Cancelar" : "Editar"}</button>
              <button type="button" class="cs-b gu" data-act="save" ${ed ? "" : "disabled"}><i data-lucide="${ed ? "save" : "lock"}"></i> Guardar</button>
              <button type="button" class="cs-b el" data-act="del" ${ocupado ? `disabled ${titleOcupado}` : ""}>Eliminar</button>
            </div>
          </td>
        </tr>`;
    }).join("");
  }
  consIcons();
}

/* La usan delConsultorio y otras rutinas existentes */
function renderConsultorioModalList(){
  consRenderTabla();
  if (state.consAreas) consRenderPredef();   // refresca qué nombres ya están registrados
}

/* ---------- Acciones: ventana principal ---------- */
async function consAgregarDesdePredef(nombre, area, btn){
  const n = consLimpio(nombre);
  if ((state.consultorios || []).some(c => agNormNombre(c.nombre) === agNormNombre(n))){
    toast(`«${n}» ya está registrado.`, true);
    return;
  }
  if (btn) btn.disabled = true;
  try {
    const fila = await db.insert("consultorios", { nombre: n, estado: "Disponible", tipo: consUI.tipo, area });
    await syncAllData();
    renderSaas();
    consRenderPredef();
    consRenderTabla();
    if (fila && !("tipo" in fila) && !consAvisoSQLMostrado){
      consAvisoSQLMostrado = true;
      toast("Se agregó, pero falta ejecutar el SQL: el tipo y el área no se guardaron.", true);
    } else {
      toast(`${consUI.tipo} «${n}» agregado.`);
    }
  } catch (err){
    toast("No se pudo agregar: " + (err?.message || "error"), true);
  } finally {
    if (btn && btn.isConnected) btn.disabled = false;
  }
}

async function consGuardarFila(id){
  const cons = (state.consultorios || []).find(r => String(r.id) === String(id));
  const ed = consUI.editing[String(id)];
  if (!cons || !ed) return;
  if (consultorioEstaOcupado(cons)){
    delete consUI.editing[String(id)];
    consRenderTabla();
    toast("Este consultorio está ocupado en consulta y no se puede modificar.", true);
    return;
  }
  const nombre = consLimpio(ed.nombre);
  if (!nombre){ toast("El nombre no puede quedar vacío.", true); return; }
  if (ed.estado !== "Disponible" && ed.estado !== "Mantenimiento"){ toast("Estado no válido.", true); return; }
  const repetido = state.consultorios.some(r => String(r.id) !== String(id) && agNormNombre(r.nombre) === agNormNombre(nombre));
  if (repetido){ toast(`Ya existe «${nombre}».`, true); return; }

  const cambios = {};
  if (nombre !== cons.nombre) cambios.nombre = nombre;
  if (ed.estado !== estadoEfectivoConsultorio(cons)) cambios.estado = ed.estado;
  if (!Object.keys(cambios).length){
    delete consUI.editing[String(id)];
    consRenderTabla();
    toast("Sin cambios que guardar.");
    return;
  }

  const viejo = cons.nombre;
  const citasAfectadas = cambios.nombre
    ? (state.citas || []).filter(c => agNormNombre(c.consultorio) === agNormNombre(viejo))
    : [];
  const hechas = [];
  try {
    await db.update("consultorios", id, cambios);
    for (const cita of citasAfectadas){
      await db.update("citas", cita.id, { consultorio: nombre });
      hechas.push(cita.id);
    }
  } catch (err){
    try {
      if (cambios.nombre){
        await db.update("consultorios", id, { nombre: viejo });
        for (const cid of hechas) await db.update("citas", cid, { consultorio: viejo });
      }
    } catch (_) {}
    toast("No se pudo guardar el cambio: " + (err?.message || "error"), true);
    return;
  }
  delete consUI.editing[String(id)];
  try {
    await syncAllData();
    renderSaas();
  } catch (_) {}
  consRenderTabla();
  consRenderPredef();
  const extra = citasAfectadas.length ? ` (${citasAfectadas.length} cita${citasAfectadas.length === 1 ? "" : "s"} actualizada${citasAfectadas.length === 1 ? "" : "s"})` : "";
  toast(`«${nombre}» actualizado${extra}.`);
}

function consEnlazar(){
  $("cs-tipos").onclick = e => {
    const b = e.target.closest("[data-tipo]");
    if (!b || b.dataset.tipo === consUI.tipo) return;
    consUI.tipo = b.dataset.tipo;
    consRenderTipos();
    consRenderPredef();
  };

  $("cs-pre-list").onclick = e => {
    const chip = e.target.closest("[data-chip]");
    if (chip){
      if (chip.getAttribute("aria-disabled") === "true"){ toast(`«${chip.dataset.chip}» ya está registrado.`, true); return; }
      consAgregarDesdePredef(chip.dataset.chip, chip.dataset.area, chip);
      return;
    }
    const h = e.target.closest("[data-acc]");
    if (h){
      const id = h.dataset.acc;
      const set = consUI.abiertas[consUI.tipo];
      const abrir = !set.has(id);
      abrir ? set.add(id) : set.delete(id);
      h.setAttribute("aria-expanded", String(abrir));
      h.parentElement.querySelector(".cs-collapse").classList.toggle("is-open", abrir);
      h.querySelector(".cs-tg").innerHTML = `<i data-lucide="${abrir ? "minus" : "plus"}"></i>`;
      consIcons();
    }
  };

  $("cs-gestionar").onclick = () => openGestionPredefinidos();
  $("cs-q").oninput = e => { consUI.q = e.target.value; consRenderTabla(); };

  const tb = $("cs-tbody");
  tb.onclick = async e => {
    const b = e.target.closest("button[data-act]");
    if (!b || b.disabled) return;
    const id = b.closest("tr").dataset.id;
    const cons = (state.consultorios || []).find(r => String(r.id) === id);
    if (!cons) return;
    const act = b.dataset.act;
    if (act === "edit"){
      if (consultorioEstaOcupado(cons)){ toast("Este consultorio está ocupado en consulta y no se puede editar.", true); return; }
      consUI.editing[id] = { nombre: cons.nombre, estado: estadoEfectivoConsultorio(cons) };
      consRenderTabla();
      tb.querySelector(`tr[data-id="${CSS.escape(id)}"] [data-ed-nombre]`)?.focus();
    } else if (act === "cancel"){
      delete consUI.editing[id];
      consRenderTabla();
    } else if (act === "save"){
      b.disabled = true;
      await consGuardarFila(id);
      if (b.isConnected && consUI.editing[id]) b.disabled = false;
    } else if (act === "del"){
      await delConsultorio(id);
    }
  };
  tb.oninput = e => {
    const inp = e.target.closest("[data-ed-nombre]");
    if (!inp) return;
    const ed = consUI.editing[inp.closest("tr").dataset.id];
    if (ed) ed.nombre = inp.value;
  };
  tb.onchange = e => {
    const sel = e.target.closest("[data-ed-estado]");
    if (!sel) return;
    const ed = consUI.editing[sel.closest("tr").dataset.id];
    if (ed) ed.estado = sel.value;
  };
  tb.onkeydown = e => {
    if (e.key !== "Enter" || !e.target.matches("[data-ed-nombre]")) return;
    e.preventDefault();
    consGuardarFila(e.target.closest("tr").dataset.id);
  };
}

async function openConsultorioModal(){
  consUI = { tipo: "Consultorio", q: "", editing: {}, abiertas: {} };
  openModal({
    title: "Consultorios y Salas Clínicas",
    size: "xl",
    bodyHTML: consBodyHTML(),
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cerrar</button>`
  });
  consRenderTipos();
  consRenderTabla();
  $("cs-pre-list").innerHTML = `<p class="cs-vacio">Cargando predefinidos…</p>`;
  consEnlazar();
  consIcons();

  try {
    await consCargarPredef();
    await consSembrarPredef();
  } catch (err){
    toast("No se pudieron cargar los predefinidos: " + (err?.message || "error"), true);
  }
  consRenderPredef();

  // Autocorrige en BD si hubiera algún consultorio desfasado frente a las citas actuales
  const desfasado = state.consultorios.some(r => (r.estado === "Ocupado") !== Boolean(agBuscarCitaEnConsulta(r.nombre)));
  if (desfasado){
    sincronizarEstadoConsultorios().then(cambio => {
      if (cambio){ renderConsultorioModalList(); renderSaas(); }
    }).catch(() => {});
  }
}

/* ============ Ventana «Gestionar Áreas y Nombres Predefinidos» ============ */
function prePendientes(){
  const o = consPre.orig, d = consPre;
  const existe = (lista, id) => lista.some(x => String(x.id) === String(id));
  const nombreOrig = (lista, id) => lista.find(x => String(x.id) === String(id))?.nombre;
  return {
    areasAdd: d.areas.filter(a => a.tmp),
    areasDel: o.areas.filter(a => !existe(d.areas, a.id)),
    areasRen: d.areas.filter(a => !a.tmp && nombreOrig(o.areas, a.id) !== a.nombre),
    preAdd: d.pre.filter(p => p.tmp),
    preDel: o.pre.filter(p => !existe(d.pre, p.id)),
    preRen: d.pre.filter(p => !p.tmp && nombreOrig(o.pre, p.id) !== p.nombre)
  };
}
const preTotal = () => Object.values(prePendientes()).reduce((n, l) => n + l.length, 0);

function preItemHTML(kind, it){
  const id = String(it.id);
  const editando = consPre.edit && consPre.edit.kind === kind && String(consPre.edit.id) === id;
  if (editando){
    return `<div class="cs-item is-edit">
      <input class="cs-in" data-edit-input value="${esc(consPre.edit.valor)}" maxlength="60" aria-label="Nombre">
      <button type="button" class="cs-b gu" data-pe="${kind}" data-pa="ok"><i data-lucide="check"></i> Listo</button>
      <button type="button" class="cs-b ed" data-pe="${kind}" data-pa="cancel"><i data-lucide="x"></i></button>
    </div>`;
  }
  const sel = kind === "area" && String(consPre.sel) === id;
  return `<div class="cs-item${sel ? " sel" : ""}${it.tmp ? " is-new" : ""}" ${kind === "area" ? `data-sel-area="${esc(id)}"` : ""}>
    <span class="cs-item-n">${esc(it.nombre)}${it.tmp ? ` <em class="cs-nuevo">nuevo</em>` : ""}</span>
    <div class="cs-acts">
      <button type="button" class="cs-b ed" data-pe="${kind}" data-pa="edit" data-id="${esc(id)}"><i data-lucide="pencil"></i> Editar</button>
      <button type="button" class="cs-b el" data-pe="${kind}" data-pa="del" data-id="${esc(id)}"><i data-lucide="trash-2"></i> Eliminar</button>
    </div>
  </div>`;
}

function preRender(){
  if (!consPre) return;
  const dlg = $("dlg-cons-pre");
  const qa = agNormBusqueda(consPre.qa), qp = agNormBusqueda(consPre.qp);

  const areas = consPre.areas.filter(a => !qa || agNormBusqueda(a.nombre).includes(qa));
  $("pre-list-areas").innerHTML = areas.length
    ? areas.map(a => preItemHTML("area", a)).join("")
    : `<p class="cs-vacio">${consPre.areas.length ? "Sin resultados." : "No hay áreas. Crea la primera."}</p>`;

  const deArea = consPre.pre.filter(p => String(p.area_id) === String(consPre.sel));
  const nombres = deArea.filter(p => !qp || agNormBusqueda(p.nombre).includes(qp));
  $("pre-count").textContent = `${deArea.length} nombre${deArea.length === 1 ? "" : "s"}`;
  $("pre-list-nombres").innerHTML = !consPre.sel
    ? `<p class="cs-vacio">Selecciona un área para ver sus nombres.</p>`
    : nombres.length
      ? nombres.map(p => preItemHTML("pre", p)).join("")
      : `<p class="cs-vacio">${deArea.length ? "Sin resultados." : "Esta área aún no tiene nombres predefinidos."}</p>`;

  ["area", "pre"].forEach(k => dlg.querySelector(`#pre-add-${k}`).classList.toggle("is-open", consPre.addOpen[k]));

  const n = preTotal();
  $("pre-pend").textContent = n ? ` · ${n} cambio${n === 1 ? "" : "s"} sin guardar` : "";
  $("pre-guardar").disabled = !n || consPre.busy;
  consIcons();
  if (consPre.edit) dlg.querySelector("[data-edit-input]")?.focus();
}

function preAbrirAgregar(kind){
  if (kind === "pre" && !consPre.sel){ toast("Primero crea o selecciona un área.", true); return; }
  consPre.addOpen[kind] = true;
  preRender();
  const inp = $(`pre-add-${kind}-inp`);
  setTimeout(() => inp?.focus(), 80);
}

function preCerrarAgregar(kind){
  consPre.addOpen[kind] = false;
  const inp = $(`pre-add-${kind}-inp`);
  if (inp) inp.value = "";
  preRender();
}

function preAgregar(kind){
  const inp = $(`pre-add-${kind}-inp`);
  const nombre = consLimpio(inp.value);
  if (!nombre){ toast("Escribe un nombre.", true); inp.focus(); return; }
  if (kind === "area"){
    if (consPre.areas.some(a => agNormNombre(a.nombre) === agNormNombre(nombre))){ toast(`El área «${nombre}» ya existe.`, true); inp.focus(); return; }
    const id = "tmp-" + (++consPre.seq);
    consPre.areas.push({ id, nombre, tipo: consPre.tipo, tmp: true });
    consPre.sel = id;
  } else {
    if (consPre.pre.some(p => agNormNombre(p.nombre) === agNormNombre(nombre))){ toast(`«${nombre}» ya existe en la lista de predefinidos.`, true); inp.focus(); return; }
    consPre.pre.push({ id: "tmp-" + (++consPre.seq), area_id: consPre.sel, nombre, tipo: consPre.tipo, tmp: true });
  }
  inp.value = "";
  consPre.addOpen[kind] = false;
  preRender();
}

function preEditarOk(){
  const { kind, id, valor } = consPre.edit;
  const nombre = consLimpio(valor);
  if (!nombre){ toast("El nombre no puede quedar vacío.", true); return; }
  const lista = kind === "area" ? consPre.areas : consPre.pre;
  if (lista.some(x => String(x.id) !== String(id) && agNormNombre(x.nombre) === agNormNombre(nombre))){
    toast(`«${nombre}» ya existe.`, true);
    return;
  }
  const item = lista.find(x => String(x.id) === String(id));
  if (item) item.nombre = nombre;
  consPre.edit = null;
  preRender();
}

function preEliminar(kind, id){
  if (kind === "area"){
    consPre.areas = consPre.areas.filter(a => String(a.id) !== String(id));
    consPre.pre = consPre.pre.filter(p => String(p.area_id) !== String(id));
    if (String(consPre.sel) === String(id)) consPre.sel = consPre.areas[0]?.id ?? null;
  } else {
    consPre.pre = consPre.pre.filter(p => String(p.id) !== String(id));
  }
  if (consPre.edit && String(consPre.edit.id) === String(id)) consPre.edit = null;
  preRender();
}

function preRecargarDesdeBD(){
  const clon = x => ({ ...x });
  const areasO = consAreasDe(consPre.tipo).map(clon);
  const ids = new Set(areasO.map(a => String(a.id)));
  const preO = (state.consPredef || []).filter(p => ids.has(String(p.area_id))).map(clon);
  consPre.orig = { areas: areasO, pre: preO };
  consPre.areas = areasO.map(clon);
  consPre.pre = preO.map(clon);
  consPre.sel = areasO.some(a => String(a.id) === String(consPre.sel)) ? consPre.sel : (areasO[0]?.id ?? null);
  consPre.edit = null;
}

async function preAplicar(){
  if (!consPre || consPre.busy) return;
  const d = prePendientes();
  const tipo = consPre.tipo;
  consPre.busy = true;
  const btn = $("pre-guardar");
  btn.disabled = true;
  btn.textContent = "Guardando…";
  let propagar = false;
  try {
    for (const p of d.preDel) await db.remove("consultorio_predefinidos", p.id);
    for (const a of d.areasDel) await db.remove("consultorio_areas", a.id);

    for (const a of d.areasRen){
      const viejo = consPre.orig.areas.find(o => String(o.id) === String(a.id))?.nombre;
      await db.update("consultorio_areas", a.id, { nombre: a.nombre });
      /* El área se guarda como texto en cada consultorio: se actualiza para que no quede con el nombre viejo */
      for (const c of state.consultorios || []){
        if (c.area !== undefined && consTipoDe(c) === tipo && c.area === viejo){
          await db.update("consultorios", c.id, { area: a.nombre });
          propagar = true;
        }
      }
    }

    const mapa = {};
    for (const a of d.areasAdd){
      const fila = await db.insert("consultorio_areas", { nombre: a.nombre, tipo });
      mapa[a.id] = fila.id;
    }
    for (const p of d.preRen) await db.update("consultorio_predefinidos", p.id, { nombre: p.nombre });
    for (const p of d.preAdd){
      await db.insert("consultorio_predefinidos", { area_id: mapa[p.area_id] ?? p.area_id, nombre: p.nombre, tipo });
    }
  } catch (err){
    consPre.busy = false;
    btn.textContent = "Guardar Cambios";
    try { await consCargarPredef(); preRecargarDesdeBD(); } catch (_) {}
    preRender();
    toast("No se pudieron aplicar todos los cambios: " + (err?.message || "error") + ". Revisa la lista y repite lo que falte.", true);
    return;
  }

  try { await consCargarPredef(); } catch (_) {}
  if (propagar){
    try { await syncAllData(); renderSaas(); } catch (_) {}
    consRenderTabla();
  }
  consPre.busy = false;
  preCerrar(true);
  toast("Cambios guardados.");
}

async function preCerrar(forzar = false){
  if (!consPre) return;
  if (!forzar && preTotal() > 0 && !(await agAsk({
    title: "Cambios sin guardar",
    message: "Tienes cambios sin guardar en los nombres predefinidos.\n\n¿Descartarlos?",
    confirmText: "Descartar", danger: true
  }))) return;
  $("dlg-cons-pre")?.close();
}

function openGestionPredefinidos(){
  if (document.getElementById("dlg-cons-pre")) return;
  const tipo = consUI.tipo;
  consPre = { tipo, orig: { areas: [], pre: [] }, areas: [], pre: [], sel: null, qa: "", qp: "",
              edit: null, addOpen: { area: false, pre: false }, seq: 0, busy: false };
  preRecargarDesdeBD();
  consPre.sel = consPre.areas[0]?.id ?? null;

  const dlg = document.createElement("dialog");
  dlg.id = "dlg-cons-pre";
  dlg.className = "cs-dlg";
  dlg.innerHTML = `
    <div class="cs-dlg-head">
      <div>
        <h3>Gestionar Áreas y Nombres Predefinidos <span class="cs-badge">${esc(CONS_TIPO_PLURAL[tipo])}</span></h3>
        <p>Agrega, edita o elimina áreas y los nombres predefinidos asociados a cada una.</p>
      </div>
      <button type="button" class="btn sm" id="pre-x" aria-label="Cerrar">✕</button>
    </div>
    <div class="cs-dlg-body">
      <section class="cs-col">
        <div class="cs-col-h"><h4>Áreas</h4><button type="button" class="cs-plus" data-add-open="area" aria-label="Agregar área"><i data-lucide="plus"></i></button></div>
        <label class="cs-search"><i data-lucide="search"></i><input type="search" id="pre-qa" placeholder="Buscar área..." autocomplete="off"></label>
        <div class="cs-list" id="pre-list-areas"></div>
        <div class="cs-collapse" id="pre-add-area"><div><div class="cs-addbox">
          <input class="cs-in" id="pre-add-area-inp" placeholder="Nombre de la nueva área…" maxlength="60">
          <button type="button" class="cs-b sv" data-add-save="area"><i data-lucide="save"></i> Guardar</button>
          <button type="button" class="cs-trash" data-add-cancel="area" aria-label="Descartar"><i data-lucide="trash-2"></i></button>
        </div></div></div>
        <button type="button" class="cs-dashed" data-add-open="area"><i data-lucide="plus"></i> Agregar Área</button>
      </section>

      <section class="cs-col">
        <div class="cs-col-h"><h4>Nombres Predefinidos <span class="cs-count" id="pre-count"></span></h4><button type="button" class="cs-plus" data-add-open="pre" aria-label="Agregar nombre"><i data-lucide="plus"></i></button></div>
        <label class="cs-search"><i data-lucide="search"></i><input type="search" id="pre-qp" placeholder="Buscar nombre predefinido..." autocomplete="off"></label>
        <div class="cs-list" id="pre-list-nombres"></div>
        <div class="cs-collapse" id="pre-add-pre"><div><div class="cs-addbox">
          <input class="cs-in" id="pre-add-pre-inp" placeholder="Nuevo nombre predefinido…" maxlength="60">
          <button type="button" class="cs-b sv" data-add-save="pre"><i data-lucide="save"></i> Guardar</button>
          <button type="button" class="cs-trash" data-add-cancel="pre" aria-label="Descartar"><i data-lucide="trash-2"></i></button>
        </div></div></div>
        <button type="button" class="cs-dashed" data-add-open="pre"><i data-lucide="plus"></i> Agregar Nombre Predefinido</button>
      </section>
    </div>
    <div class="cs-dlg-foot">
      <span class="cs-hint"><i data-lucide="info"></i><span>Selecciona un área a la izquierda para ver y gestionar sus nombres predefinidos.<b id="pre-pend"></b></span></span>
      <div class="cs-foot-btns">
        <button type="button" class="btn pri" id="pre-guardar" disabled>Guardar Cambios</button>
        <button type="button" class="btn" id="pre-cerrar">Cerrar</button>
      </div>
    </div>`;
  document.body.appendChild(dlg);

  dlg.addEventListener("cancel", e => { e.preventDefault(); preCerrar(); });
  dlg.addEventListener("close", () => {
    dlg.remove();
    consPre = null;
    consRenderPredef();
  });
  $("pre-x").onclick = () => preCerrar();
  $("pre-cerrar").onclick = () => preCerrar();
  $("pre-guardar").onclick = () => preAplicar();
  $("pre-qa").oninput = e => { consPre.qa = e.target.value; preRender(); $("pre-qa").focus(); };
  $("pre-qp").oninput = e => { consPre.qp = e.target.value; preRender(); $("pre-qp").focus(); };

  dlg.addEventListener("click", e => {
    const t = e.target;
    const abrir = t.closest("[data-add-open]");
    if (abrir){ preAbrirAgregar(abrir.dataset.addOpen); return; }
    const guardarAdd = t.closest("[data-add-save]");
    if (guardarAdd){ preAgregar(guardarAdd.dataset.addSave); return; }
    const cancelarAdd = t.closest("[data-add-cancel]");
    if (cancelarAdd){ preCerrarAgregar(cancelarAdd.dataset.addCancel); return; }
    const accion = t.closest("[data-pa]");
    if (accion){
      const kind = accion.dataset.pe, pa = accion.dataset.pa, id = accion.dataset.id;
      if (pa === "edit"){
        const lista = kind === "area" ? consPre.areas : consPre.pre;
        const it = lista.find(x => String(x.id) === String(id));
        if (it){ consPre.edit = { kind, id: it.id, valor: it.nombre }; preRender(); }
      } else if (pa === "del"){ preEliminar(kind, id); }
      else if (pa === "ok"){ preEditarOk(); }
      else if (pa === "cancel"){ consPre.edit = null; preRender(); }
      return;
    }
    const fila = t.closest("[data-sel-area]");
    if (fila && !t.closest("input")){
      consPre.sel = fila.dataset.selArea;
      preRender();
    }
  });
  dlg.addEventListener("input", e => {
    if (e.target.matches("[data-edit-input]") && consPre.edit) consPre.edit.valor = e.target.value;
  });
  dlg.addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    if (e.target.matches("[data-edit-input]")){ e.preventDefault(); preEditarOk(); }
    else if (e.target.id === "pre-add-area-inp"){ e.preventDefault(); preAgregar("area"); }
    else if (e.target.id === "pre-add-pre-inp"){ e.preventDefault(); preAgregar("pre"); }
  });

  dlg.showModal();
  preRender();
}

async function cambiarEstadoConsultorio(id, nuevoEstado){
  const cons = state.consultorios.find(r => String(r.id) === String(id));
  if (!cons) return;
  if (consultorioEstaOcupado(cons)){
    toast("Este consultorio está ocupado en consulta y no se puede cambiar su estado.", true);
    renderConsultorioModalList();
    return;
  }
  if (nuevoEstado !== "Disponible" && nuevoEstado !== "Mantenimiento"){
    toast("El estado Ocupado se asigna automáticamente cuando hay un paciente en consulta.", true);
    renderConsultorioModalList();
    return;
  }
  try {
    await db.update("consultorios", id, { estado: nuevoEstado });
    await syncAllData();
    renderSaas();
    renderConsultorioModalList();
    toast(`Consultorio "${cons.nombre}" marcado como ${nuevoEstado}.`);
  } catch (err){
    renderConsultorioModalList();
    toast("No se pudo actualizar el estado del consultorio: " + (err?.message || "error"), true);
  }
}

async function delConsultorio(id){
  const cons = state.consultorios.find(r => String(r.id) === String(id));
  if (!cons) return;
  if (consultorioEstaOcupado(cons)){
    toast("No se puede eliminar un consultorio que está ocupado.", true);
    return;
  }
  openAgConfirm({
    title: "Eliminar consultorio",
    message: `¿Seguro que deseas eliminar el consultorio "${cons.nombre}"? Esta acción no se puede deshacer.`,
    confirmText: "Eliminar",
    confirmClass: "btn pel",
    busyText: "Eliminando…",
    onConfirm: async () => {
      const actual = state.consultorios.find(r => String(r.id) === String(id));
      if (!actual){
        throw new Error("Este consultorio ya no existe.");
      }
      if (consultorioEstaOcupado(actual)){
        renderConsultorioModalList();
        throw new Error("No se puede eliminar un consultorio que está ocupado.");
      }
      try {
        await db.remove("consultorios", id);
      } catch (err){
        throw new Error("No se pudo eliminar el consultorio: " + (err?.message || "error"));
      }
      try {
        await syncAllData();
        renderSaas();
        renderConsultorioModalList();
        toast("Consultorio eliminado.");
      } catch (refreshErr){
        toast("El consultorio se eliminó, pero no se pudo actualizar la lista: " + (refreshErr?.message || "error"), true);
      }
    }
  });
}

/* ---------- Modal de Citas (diseño con pestañas: Paciente Registrado / Nuevo Paciente) ----------
   Depende de consulta-modal.js: cqNorm, cqDigits, cqParseEdad, cqBuscarPropietario, cqEspecies */
let ct = { modo: "existente", petId: null, sexo: "Macho" };

function ctPintarPaciente(){
  const m = (state.mascotas || []).find(x => String(x.id) === String(ct.petId));
  const card = $("ct-card"), q = $("ct-q");
  if (!m){ card.hidden = true; q.parentElement.hidden = false; return; }
  q.parentElement.hidden = true;
  card.hidden = false;
  card.innerHTML = `
    <div class="cq-card-ava">${esc((m.nombre || "?")[0].toUpperCase())}</div>
    <div class="cq-card-info">
      <strong>${esc(m.nombre)}</strong>
      <span>${esc([m.especie, m.raza].filter(Boolean).join(" · "))}${m.sexo ? ` · ${esc(m.sexo)}` : ""}</span>
      <span>Propietario: ${esc(m.duenio_nombre || "—")}${m.duenio_telefono ? ` · ${esc(m.duenio_telefono)}` : ""}</span>
      ${m.notas ? `<span class="cq-alerta">⚠ ${esc(m.notas)}</span>` : ""}
    </div>
    <button type="button" class="btn sm" data-ct-cambiar>Cambiar</button>`;
}

function ctCambiarModo(modo){
  ct.modo = modo;
  document.querySelectorAll(".ct-tab").forEach(b => b.setAttribute("aria-selected", String(b.dataset.ctModo === modo)));
  $("ct-existente").hidden = modo !== "existente";
  $("ct-nuevo").hidden = modo !== "nuevo";
  $("ct-aviso").hidden = modo !== "nuevo";
  $("ct-t1").textContent = modo === "nuevo" ? "1. Datos de la Mascota Nueva y Tutor" : "1. Paciente";
  setTimeout(() => (modo === "nuevo" ? $("ct-n-nombre") : $("ct-q"))?.focus(), 30);
}

function ctEnlazarPaciente(){
  const dlg = $("dlg-saas");

  const tabs = dlg.querySelector(".ct-tabs");
  if (tabs) tabs.onclick = e => {
    const b = e.target.closest("[data-ct-modo]");
    if (b) ctCambiarModo(b.dataset.ctModo);
  };
  dlg.querySelectorAll("[data-ct-sexo]").forEach(b => b.onclick = () => {
    ct.sexo = b.dataset.ctSexo;
    dlg.querySelectorAll("[data-ct-sexo]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  });

  /* Edad / fecha de nacimiento con ayuda en vivo */
  const edad = $("ct-n-edad");
  if (edad) edad.oninput = () => {
    const r = cqParseEdad(edad.value);
    const h = $("ct-edad-help");
    h.className = "cq-help" + (r?.error ? " err" : "");
    h.textContent = !r ? "" : r.error || r.label;
  };

  /* Aviso de propietario existente */
  const avisoProp = () => {
    const p = cqBuscarPropietario({ nombre: $("ct-n-prop").value, telefono: $("ct-phone-input")?.value, identificacion: $("ct-n-ident").value });
    $("ct-prop-help").textContent = p && $("ct-n-prop").value.trim() ? `Propietario ya registrado: se usará ${p.nombre}.` : "";
  };
  ["ct-n-prop", "ct-n-ident", "ct-phone-input"].forEach(id => $(id)?.addEventListener("input", avisoProp));

  /* Buscador de paciente registrado */
  const q = $("ct-q"), res = $("ct-results");
  let activo = -1;
  const pintarResultados = () => {
    const t = cqNorm(q.value);
    if (!t){ res.hidden = true; res.innerHTML = ""; return; }
    const hallados = (state.mascotas || []).filter(m =>
      cqNorm([m.nombre, m.duenio_nombre, m.microchip].join(" ")).includes(t)).slice(0, 8);
    activo = hallados.length ? 0 : -1;
    res.innerHTML = hallados.map((m, i) => `
      <button type="button" role="option" class="cq-res ${i === 0 ? "on" : ""}" data-id="${esc(m.id)}">
        <strong>${esc(m.nombre)}</strong>
        <span>${esc([m.especie, m.raza].filter(Boolean).join(" · "))} — ${esc(m.duenio_nombre || "sin propietario")}</span>
      </button>`).join("") || `<div class="cq-sin">Sin resultados. Puedes registrarlo en «Nuevo Paciente».</div>`;
    res.hidden = false;
  };
  const elegir = id => { ct.petId = String(id); res.hidden = true; q.value = ""; ctPintarPaciente(); };
  q.oninput = pintarResultados;
  q.onfocus = pintarResultados;
  q.onkeydown = e => {
    const items = [...res.querySelectorAll(".cq-res")];
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp"){
      e.preventDefault();
      activo = (activo + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items.forEach((b, i) => b.classList.toggle("on", i === activo));
      items[activo].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter"){
      e.preventDefault();
      elegir(items[Math.max(0, activo)].dataset.id);
    } else if (e.key === "Escape" && !res.hidden){
      e.preventDefault(); e.stopPropagation(); res.hidden = true;
    }
  };
  res.onclick = e => { const b = e.target.closest(".cq-res"); if (b) elegir(b.dataset.id); };
  $("ct-card").onclick = e => {
    if (e.target.closest("[data-ct-cambiar]")){ ct.petId = null; ctPintarPaciente(); q.focus(); }
  };
  dlg.addEventListener("click", e => {
    if (!res.hidden && !e.target.closest(".cq-search")) res.hidden = true;
  });
}

function openCitaModal(id = null, defaultStart = ""){
  const c = id ? state.citas.find(x => String(x.id) === String(id)) : null;
  if (!agAntesDeAbrirCita(c)) return false;
  const startVal = c?.fecha_inicio
    ? toClinicDateTimeLocal(c.fecha_inicio)
    : (defaultStart || agInicioPorDefecto());

  const consultorios = state.consultorios || [];
  const mostrarBuscador = consultorios.length > 5;
  const inicialCons = c?.consultorio || "";
  const textoInicial = inicialCons
    ? inicialCons
    : (consultorios.length ? "Seleccionar consultorio…" : "Primero crea un consultorio");
  const especies = cqEspecies();
  const editando = Boolean(c);
  const petInicial = c && (state.mascotas || []).some(m => String(m.id) === String(c.mascota_id)) ? String(c.mascota_id) : null;
  ct = { modo: "existente", petId: petInicial, sexo: "Macho" };

  openModal({
    title: c ? "Editar / Gestionar Cita" : "Programar Nueva Cita",
    size: "xl",
    bodyHTML: `
      <p class="cq-sub">${editando ? "Modifica los datos de la cita o cambia su estado" : "Agenda la cita de un paciente existente o ingresa uno nuevo en el acto"}</p>

      ${editando ? "" : `
      <div class="cq-tabs ct-tabs" role="tablist">
        <button type="button" role="tab" class="cq-tab ct-tab" data-ct-modo="existente" aria-selected="true">
          <strong><i data-lucide="search"></i> Paciente Registrado</strong><small>Buscar mascota registrada en el sistema</small>
        </button>
        <button type="button" role="tab" class="cq-tab ct-tab" data-ct-modo="nuevo" aria-selected="false">
          <strong><i data-lucide="paw-print"></i> Nuevo Paciente (Alta Rápida)</strong><small>Registrar nueva mascota y propietario en el acto</small>
        </button>
      </div>

      <div class="cq-aviso" id="ct-aviso" hidden>
        <i data-lucide="lightbulb"></i>
        <span><strong>Modo Alta Rápida:</strong> el sistema creará simultáneamente la ficha de la mascota, el propietario y la cita en un solo paso.</span>
      </div>`}

      <form id="f-cita" novalidate>
        <div class="cq-cols">

          <!-- COLUMNA 1: PACIENTE -->
          <section class="cq-panel">
            <h4 id="ct-t1">1. Paciente</h4>

            <div id="ct-existente">
              <div class="cq-search">
                <label>Buscar paciente *</label>
                <input id="ct-q" autocomplete="off" placeholder="Nombre de la mascota, propietario o microchip…">
                <div class="cq-results" id="ct-results" role="listbox" hidden></div>
              </div>
              <div class="cq-card" id="ct-card" hidden></div>
            </div>

            <div id="ct-nuevo" hidden>
              <div class="cq-g2">
                <div><label>Nombre de la Mascota <b>*</b></label><input id="ct-n-nombre" maxlength="60"></div>
                <div><label>Especie <b>*</b></label>
                  <select id="ct-n-especie">${especies.map(e => `<option>${esc(e)}</option>`).join("")}</select></div>
                <div><label>Raza</label><input id="ct-n-raza" maxlength="60"></div>
                <div><label>Sexo</label>
                  <div class="cq-seg" role="group">
                    <button type="button" data-ct-sexo="Macho" aria-pressed="true">♂ Macho</button>
                    <button type="button" data-ct-sexo="Hembra" aria-pressed="false">♀ Hembra</button>
                  </div></div>
              </div>
              <div class="cq-mt"><label>Edad / F. Nacimiento</label>
                <input id="ct-n-edad" placeholder="Ej. 2 años, 8 meses o 12/04/2024" maxlength="40">
                <div class="cq-help" id="ct-edad-help"></div></div>
              <div class="cq-mt"><label>Nombre del Propietario <b>*</b></label><input id="ct-n-prop" maxlength="100"></div>
              <div class="cq-g2 cq-mt">
                <div><label>Teléfono / WhatsApp <b>*</b></label>${buildPhoneIntlHTML("ct", "")}</div>
                <div><label>Identificación / Cédula</label><input id="ct-n-ident" inputmode="numeric" maxlength="20"></div>
              </div>
              <div class="cq-help" id="ct-prop-help"></div>
              <div class="cq-mt"><label>Alergias / Notas médicas</label>
                <textarea id="ct-n-notas" rows="3" maxlength="500" placeholder="Ej. Alérgico a penicilina, ninguna conocida…"></textarea></div>
            </div>
          </section>

          <!-- COLUMNA 2: DATOS DE LA CITA -->
          <section class="cq-panel">
            <h4>2. Datos de la Cita</h4>
            <div class="cq-g2">
              <div>
                <label>Tipo de Servicio *</label>
                <select name="tipo_servicio">
                  ${agTiposOpcionesHTML(c?.tipo_servicio)}
                </select>
              </div>
              <div>
                <label>Estado de la Cita</label>
                <select name="estado">
                  ${["Confirmada","En sala de espera","En consulta","Completada","Cancelada"].map(s => `<option ${c?.estado===s?"selected":""}>${s}</option>`).join("")}
                </select>
              </div>
              <div><label>Fecha y Hora Inicio *</label><input type="datetime-local" name="fecha_inicio" value="${startVal}" required><div id="cita-info" class="cl-field-help"></div></div>
              <div>
                <label>Veterinario Asignado</label>
                <select name="veterinario">
                  ${agVeterinariosOptionsHTML(c?.veterinario)}
                </select>
              </div>
            </div>

            <div class="cq-mt">
              <label>Consultorio / Sala *</label>
              <div id="cons-dd-wrap" class="cl-ms-wrap" style="position:relative">
                <input type="hidden" name="consultorio" id="cita-consultorio-val" value="${esc(inicialCons)}">
                <button type="button" id="cons-dd-trigger" class="cl-ms-trigger" aria-haspopup="listbox" aria-expanded="false" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;${consultorios.length ? "" : "color:#94a3b8;"}">
                  <span id="cons-dd-label" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${!inicialCons ? "color:#64748b;" : ""}">${esc(textoInicial)}</span>
                  <i data-lucide="chevron-down" style="width:16px;height:16px;color:#64748b;flex-shrink:0"></i>
                </button>
                <div id="cons-dd-menu" class="cl-ms-dropdown" hidden style="position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:40;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 28px rgba(15,23,42,.14);padding:8px;display:grid;gap:6px">
                  ${mostrarBuscador ? `<input type="search" id="cons-dd-search" placeholder="Buscar consultorio..." autocomplete="off" style="width:100%;box-sizing:border-box">` : ""}
                  <div id="cons-dd-list" role="listbox" style="max-height:210px;overflow-y:auto;display:grid;gap:4px"></div>
                </div>
              </div>
              <div id="cons-dd-msg" class="cl-field-help" style="color:#dc2626"></div>
            </div>

            <div class="cq-mt"><label>Motivo / Notas de la Cita</label>
              <textarea name="motivo" rows="4" placeholder="Ej. Control general, vacunación, decaimiento…">${esc(c?.motivo || "")}</textarea></div>
          </section>
        </div>
      </form>
    `,
    footHTML: `
      <div class="cq-foot">
        ${c ? `<button type="button" class="btn pel" onclick="eliminarCita('${c.id}')">Eliminar Cita</button>` : ""}
        <div class="cq-btns">
          <button type="button" class="btn" onclick="closeModal()">Cancelar</button>
          <button type="submit" form="f-cita" class="btn pri" id="ct-guardar"><i data-lucide="save"></i> Guardar Cita</button>
        </div>
      </div>
    `
  });
  $("ds-title").innerHTML = `<span class="cq-title"><i data-lucide="calendar-plus"></i> ${c ? "Editar / Gestionar Cita" : "Programar Nueva Cita"}</span>`;
  if (typeof icons === "function") icons();
  initPhoneIntlWidget("ct");
  ctEnlazarPaciente();
  ctPintarPaciente();
  if (!editando && !(state.mascotas || []).length) ctCambiarModo("nuevo");
  const form = $("f-cita");
  const consWrap = $("cons-dd-wrap");
  const consTrigger = $("cons-dd-trigger");
  const consLabel = $("cons-dd-label");
  const consMenu = $("cons-dd-menu");
  const consList = $("cons-dd-list");
  const consInput = $("cita-consultorio-val");
  const consSearch = $("cons-dd-search");
  const consMsg = $("cons-dd-msg");

  if (!agConsDocBound){
    agConsDocBound = true;
    document.addEventListener("click", e => {
      const menu = $("cons-dd-menu");
      const wrap = $("cons-dd-wrap");
      const tgl = $("cons-dd-trigger");
      if (menu && !menu.hidden && wrap && !wrap.contains(e.target)){
        menu.hidden = true;
        if (tgl) tgl.setAttribute("aria-expanded", "false");
      }
    });
  }

  const getRangoActual = () => {
    const start = form.elements.fecha_inicio.value;
    const tipo = form.elements.tipo_servicio.value;
    const end = agFinDesdeInicio(start, agDuracionMin(tipo));
    return { start, end, estado: form.elements.estado.value };
  };

  const renderConsDropdown = () => {
    if (!consultorios.length){
      consList.innerHTML = `<div style="padding:8px 10px;font-size:.84rem;color:#64748b">Primero crea un consultorio desde el botón <strong>Consultorios</strong>.</div>`;
      return;
    }
    const { start, end, estado } = getRangoActual();
    const q = consSearch ? agNormBusqueda(consSearch.value) : "";
    const filtrados = consultorios.filter(r => !q || agNormBusqueda(r.nombre).includes(q));
    if (!filtrados.length){
      consList.innerHTML = `<div style="padding:8px 10px;font-size:.84rem;color:#64748b">Sin coincidencias para "${esc(consSearch.value.trim())}".</div>`;
      return;
    }
    const selKey = agNormNombre(consInput.value);
    const esLibre = AG_ESTADOS_LIBRES.includes(estado);

    consList.innerHTML = filtrados.map(r => {
      const enMant = r.estado === "Mantenimiento";
      const choque = (!esLibre && !enMant) ? agBuscarChoqueConsultorio({ start, end, consultorio: r.nombre, excludeId: c?.id }) : null;
      const enConsultaAhora = (!esLibre && !enMant && estado === "En consulta") ? agBuscarCitaEnConsulta(r.nombre, c?.id) : null;
      const inactivo = enMant || Boolean(choque) || Boolean(enConsultaAhora);
      const selected = selKey && selKey === agNormNombre(r.nombre);

      let badgeHTML = `<span class="badge b-ok">Disponible</span>`;
      let detalle = "";
      if (enMant){
        badgeHTML = `<span class="badge b-warn">Mantenimiento</span>`;
      } else if (choque){
        badgeHTML = `<span class="badge b-err">No disponible</span>`;
        detalle = `Cita a las ${choque.fecha_inicio ? toClinicDateTimeLocal(choque.fecha_inicio).slice(11, 16) : ""} · ${choque.mascota_nombre || "paciente"}`;
      } else if (enConsultaAhora){
        badgeHTML = `<span class="badge b-err">Ocupado ahora</span>`;
        detalle = `En consulta · ${enConsultaAhora.mascota_nombre || "paciente"}`;
      } else if (estadoEfectivoConsultorio(r) === "Ocupado"){
        badgeHTML = `<span class="badge b-ok">Libre en este horario</span>`;
      }

      return `
        <button type="button" role="option" aria-selected="${selected ? "true" : "false"}" data-cons-opt="${esc(r.nombre)}" ${inactivo ? "disabled" : ""}
          style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:8px 10px;border:1px solid ${selected ? "#99f6e4" : "transparent"};border-radius:8px;background:${inactivo ? "#f8fafc" : (selected ? "#f0fdfa" : "#fff")};color:${inactivo ? "#94a3b8" : "inherit"};cursor:${inactivo ? "not-allowed" : "pointer"};opacity:${inactivo ? ".72" : "1"};">
          <span style="min-width:0;display:grid;gap:2px">
            <span style="font-weight:${selected ? "700" : "600"};font-size:.86rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.nombre)}</span>
            ${detalle ? `<span style="font-size:.74rem;color:#64748b">${esc(detalle)}</span>` : ""}
          </span>
          <span style="flex-shrink:0">${badgeHTML}</span>
        </button>
      `;
    }).join("");
  };

  const validarSeleccionActual = () => {
    consMsg.textContent = "";
    const actual = consInput.value;
    if (!actual){
      if (!consultorios.length) consMsg.textContent = "Crea al menos un consultorio desde el botón Consultorios.";
      return;
    }
    const { start, end, estado } = getRangoActual();
    if (AG_ESTADOS_LIBRES.includes(estado)) return;

    const reg = consultorios.find(r => agNormNombre(r.nombre) === agNormNombre(actual));
    if (reg && reg.estado === "Mantenimiento"){
      consInput.value = "";
      consLabel.textContent = "Seleccionar consultorio…";
      consLabel.style.color = "#64748b";
      consMsg.textContent = `"${reg.nombre}" está en mantenimiento. Selecciona otro consultorio.`;
      return;
    }
    const choque = agBuscarChoqueConsultorio({ start, end, consultorio: actual, excludeId: c?.id });
    if (choque){
      consInput.value = "";
      consLabel.textContent = "Seleccionar consultorio…";
      consLabel.style.color = "#64748b";
      consMsg.textContent = `"${actual}" ya tiene una cita el ${fechaHora(choque.fecha_inicio)}. Selecciona otro consultorio u horario.`;
      return;
    }
    if (estado === "En consulta"){
      const enCurso = agBuscarCitaEnConsulta(actual, c?.id);
      if (enCurso){
        consInput.value = "";
        consLabel.textContent = "Seleccionar consultorio…";
        consLabel.style.color = "#64748b";
        consMsg.textContent = `"${actual}" ya está ocupado en consulta (${enCurso.mascota_nombre || "paciente"}).`;
      }
    }
  };

  const cerrarMenuCons = () => {
    consMenu.hidden = true;
    consTrigger.setAttribute("aria-expanded", "false");
  };

  consTrigger.addEventListener("click", () => {
    const abrir = consMenu.hidden;
    if (abrir){
      renderConsDropdown();
      consMenu.hidden = false;
      consMenu.style.top = "calc(100% + 4px)";
      consMenu.style.bottom = "auto";
      consTrigger.setAttribute("aria-expanded", "true");
      // Si no cabe abajo dentro del modal, lo abre hacia arriba
      const dlgBody = $("ds-body");
      const limitBottom = dlgBody ? dlgBody.getBoundingClientRect().bottom : window.innerHeight;
      const rect = consWrap.getBoundingClientRect();
      if (limitBottom - rect.bottom < 220 && rect.top > 240){
        consMenu.style.top = "auto";
        consMenu.style.bottom = "calc(100% + 4px)";
      }
      if (consSearch){
        consSearch.value = "";
        renderConsDropdown();
        consSearch.focus();
      }
    } else {
      cerrarMenuCons();
    }
  });

  if (consSearch){
    consSearch.addEventListener("input", renderConsDropdown);
    consSearch.addEventListener("keydown", e => {
      if (e.key === "Escape"){
        e.preventDefault();
        e.stopPropagation();
        cerrarMenuCons();
        consTrigger.focus();
      }
    });
  }

  consList.addEventListener("click", e => {
    const btn = e.target.closest("button[data-cons-opt]");
    if (!btn || btn.disabled) return;
    consInput.value = btn.dataset.consOpt;
    consLabel.textContent = btn.dataset.consOpt;
    consLabel.style.color = "";
    consMsg.textContent = "";
    cerrarMenuCons();
  });

  const refrescarDisponibilidad = () => {
    agActualizarInfoCita();
    validarSeleccionActual();
    if (!consMenu.hidden) renderConsDropdown();
  };

  form.addEventListener("input", e => {
    if (e.target === consSearch) return;
    refrescarDisponibilidad();
  });
  form.addEventListener("change", refrescarDisponibilidad);
  refrescarDisponibilidad();

  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const start = fd.get("fecha_inicio");
    const tipo = fd.get("tipo_servicio");
    const vet = fd.get("veterinario");
    const estado = fd.get("estado");
    const consultorio = (consInput.value || "").trim();
    const end = agFinDesdeInicio(start, agDuracionMin(tipo));

    /* ----- Validación del paciente ----- */
    let nuevo = null;
    if (ct.modo === "existente"){
      if (!ct.petId){
        toast("Selecciona un paciente o cambia a «Nuevo Paciente».", true);
        $("ct-q")?.focus();
        return;
      }
    } else {
      const nombre = $("ct-n-nombre").value.trim();
      const prop = $("ct-n-prop").value.trim();
      const tel = $("ct-phone-input").value.trim();
      if (!nombre){ toast("El nombre de la mascota es obligatorio.", true); $("ct-n-nombre").focus(); return; }
      if (!prop){ toast("El nombre del propietario es obligatorio.", true); $("ct-n-prop").focus(); return; }
      const dialSolo = /^\+\d{1,4}$/.test(tel);
      if (!tel || dialSolo || cqDigits(tel).length < 8){
        toast("Ingresa un teléfono / WhatsApp válido.", true); $("ct-phone-input").focus(); return;
      }
      const edad = cqParseEdad($("ct-n-edad").value);
      if (edad?.error){ toast(edad.error, true); $("ct-n-edad").focus(); return; }
      nuevo = { nombre, prop, tel, edad };
    }

    /* ----- Validación de la cita (sin tocar la base de datos todavía) ----- */
    if (!start){
      toast("Indica la fecha y hora de la cita.", true);
      return;
    }
    if (!consultorios.length){
      toast("Primero crea un consultorio desde el botón Consultorios.", true);
      return;
    }
    if (!consultorio){
      toast("Selecciona un consultorio o sala.", true);
      return;
    }
    if (!AG_ESTADOS_LIBRES.includes(estado)){
      const consReg = consultorios.find(r => agNormNombre(r.nombre) === agNormNombre(consultorio));
      if (consReg && consReg.estado === "Mantenimiento"){
        toast(`El consultorio "${consReg.nombre}" está en mantenimiento y no puede seleccionarse.`, true);
        return;
      }
      const choqueCons = agBuscarChoqueConsultorio({ start, end, consultorio, excludeId: c?.id });
      if (choqueCons){
        toast(`El consultorio "${consultorio}" ya tiene una cita el ${fechaHora(choqueCons.fecha_inicio)} (${choqueCons.mascota_nombre || "paciente"}) que se cruza con este horario.`, true);
        return;
      }
      if (estado === "En consulta"){
        const enCurso = agBuscarCitaEnConsulta(consultorio, c?.id);
        if (enCurso){
          toast(`El consultorio "${consultorio}" ya está ocupado con otra cita en consulta (${enCurso.mascota_nombre || "paciente"}).`, true);
          return;
        }
      }
    }

    const choque = agBuscarSolapamiento({ start, end, veterinario: vet, excludeId: c?.id });
    if (choque){
      toast(`${vet} ya tiene una cita a las ${toClinicDateTimeLocal(choque.fecha_inicio).slice(11, 16)} (${choque.mascota_nombre || "paciente"}) que se cruza con este horario.`, true);
      return;
    }
    if (!agDentroDeHorario(start, end) && !(await agAsk({
      title: "Fuera del horario de atención",
      message: "La cita queda fuera del horario de atención configurado.\n\n¿Agendarla de todos modos?",
      confirmText: "Agendar de todos modos"
    }))) return;

    const fechaInicioISO = toDBISO(start);
    const fechaFinISO = toDBISO(end);
    if (!fechaInicioISO || !fechaFinISO){
      toast("Fecha u hora de la cita inválida.", true);
      return;
    }

    const submitBtn = $("ct-guardar");
    if (submitBtn) submitBtn.disabled = true;
    const creados = { propietario: null, mascota: null };   // para revertir si algo falla
    let citaGuardada = false;

    try {
      let petId = ct.petId;
      let mascota = (state.mascotas || []).find(m => String(m.id) === String(petId)) || null;
      let duenioNombre = mascota?.duenio_nombre || "";
      let duenioTel = mascota?.duenio_telefono || "";

      /* ----- Alta rápida: propietario + mascota ----- */
      if (nuevo){
        const ident = $("ct-n-ident").value.trim();
        let propietario = cqBuscarPropietario({ nombre: nuevo.prop, telefono: nuevo.tel, identificacion: ident });

        const duplicada = (state.mascotas || []).find(m =>
          cqNorm(m.nombre) === cqNorm(nuevo.nombre) &&
          cqNorm(m.duenio_nombre) === cqNorm(propietario?.nombre || nuevo.prop));

        if (duplicada){
          if (!(await agAsk({
            title: "Paciente ya registrado",
            message: `Ya existe el paciente «${duplicada.nombre}» de ${duplicada.duenio_nombre}.\n\n¿Agendar la cita en esa ficha?`,
            confirmText: "Agendar en esa ficha", cancelText: "Revisar datos"
          }))){
            if (submitBtn) submitBtn.disabled = false;
            return;
          }
          mascota = duplicada;
          petId = String(duplicada.id);
          duenioNombre = duplicada.duenio_nombre || "";
          duenioTel = duplicada.duenio_telefono || "";
        } else {
          if (!propietario){
            propietario = await db.insert("propietarios", {
              nombre: nuevo.prop, telefono: nuevo.tel, email: "", identificacion: ident, direccion: "", observaciones: ""
            });
            creados.propietario = propietario;
          }
          mascota = await db.insert("mascotas", {
            nombre: nuevo.nombre,
            especie: $("ct-n-especie").value,
            raza: $("ct-n-raza").value.trim(),
            sexo: ct.sexo,
            fecha_nacimiento: nuevo.edad?.iso || null,
            color: "", peso_kg: null, microchip: "",
            esterilizado: false, vacunas_al_dia: true, nfc_uid: null, foto_url: null,
            duenio_nombre: propietario?.nombre || nuevo.prop,
            duenio_telefono: nuevo.tel,
            duenio_email: propietario?.email || "",
            duenio_direccion: propietario?.direccion || "",
            notas: $("ct-n-notas").value.trim()
          });
          creados.mascota = mascota;
          petId = String(mascota?.id);
          duenioNombre = propietario?.nombre || nuevo.prop;
          duenioTel = nuevo.tel;
        }
      }

      /* ----- Cita ----- */
      const payload = {
        mascota_id: petId,
        mascota_nombre: mascota?.nombre || nuevo?.nombre || "Mascota",
        duenio_nombre: duenioNombre,
        duenio_telefono: duenioTel,
        tipo_servicio: tipo,
        fecha_inicio: fechaInicioISO,
        fecha_fin: fechaFinISO,
        estado,
        veterinario: vet,
        consultorio,
        motivo: fd.get("motivo")
      };

      const guardada = c ? await db.update("citas", c.id, payload) : await db.insert("citas", payload);
      citaGuardada = true;
      if (creados.mascota) log("Registró paciente (alta rápida)", "mascotas", payload.mascota_nombre);
      log(c ? "Editó cita" : "Creó cita", "citas", payload.mascota_nombre);

      closeModal();
      await syncAllData();
      await sincronizarEstadoConsultorios();
      renderSaas();
      toast(creados.mascota ? "Paciente y cita registrados en agenda." : "Cita guardada en agenda.");
      await agDespuesDeGuardarCita({ ...payload, ...(guardada || {}), id: guardada?.id ?? c?.id });
    } catch (err){
      /* Si se crearon registros nuevos y la cita NO se guardó, se eliminan para no dejar fichas a medias */
      if (!citaGuardada){
        if (creados.mascota?.id){
          try { await db.remove("mascotas", creados.mascota.id); } catch (_) {}
        }
        if (creados.propietario?.id){
          try { await db.remove("propietarios", creados.propietario.id); } catch (_) {}
        }
        toast("No se pudo guardar la cita: " + (err?.message || "error"), true);
      } else {
        toast("La cita se guardó, pero no se pudo actualizar la agenda: " + (err?.message || "error"), true);
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  };
  if (typeof enhanceDateTimePickers === "function"){
    enhanceDateTimePickers($("f-cita"));
  }
  return true;
}

async function eliminarCita(id){
  const cita = state.citas.find(x => String(x.id) === String(id));
  const descPaciente = cita?.mascota_nombre ? ` de "${cita.mascota_nombre}"` : "";
  const rawLocal = cita?.fecha_inicio ? toClinicDateTimeLocal(cita.fecha_inicio) : "";
  const descFecha = rawLocal ? ` (${rawLocal.replace("T", " ")})` : "";

  openAgConfirm({
    title: "Eliminar cita",
    message: `¿Seguro que deseas eliminar la cita${descPaciente}${descFecha}? Esta acción no se puede deshacer.`,
    confirmText: "Eliminar",
    confirmClass: "btn pel",
    busyText: "Eliminando…",
    onConfirm: async () => {
      try {
        await db.remove("citas", id);
      } catch (err){
        throw new Error("No se pudo eliminar la cita: " + (err?.message || "error"));
      }
      try {
        closeModal();
        await syncAllData();
        await sincronizarEstadoConsultorios();
        renderSaas();
        toast("Cita eliminada.");
      } catch (refreshErr){
        toast("La cita se eliminó, pero no se pudo actualizar la agenda: " + (refreshErr?.message || "error"), true);
      }
    }
  });
}