/* ============ REGLAS DE LA AGENDA ============
   Archivo: js/services/agenda-rules.js
   Convierte los ajustes de la pestaña "Agenda y disponibilidad" en comportamiento real:
     - Duración de citas (general y por tipo)
     - Horario de atención (calendario y validación)
     - Prevenir solapamientos (veterinario y consultorio)
     - Usuarios y administradores de la agenda
     - Recordatorios (alertas con envío en 1 clic)
     - Email de evento (invitación de calendario)
   Depende de: normalizeAgendaConfig / AGENDA_DIAS / AGENDA_CANALES (clinic-agenda.js)
*/

/*const AGENDA_TIPOS_CITA = ["Consulta", "Vacunación", "Cirugía", "Peluquería", "Control", "Emergencia"];*/
// Sin lista fija: la única fuente de verdad es "Localización y servicios" (catalogs.js)
function agTiposCita(cfg){
  return getServiciosActivos(cfg || state.config);
}

// Homólogo de agVeterinariosOptionsHTML(actual) para cualquier desplegable de servicio
function agServiciosOptionsHTML(actual = "", opts = {}){
  return getServiciosOptionsHTML({ actual, cfg: state.config, ...opts });
}

// Puente temporal SOLO mientras algún archivo externo siga leyendo AGENDA_TIPOS_CITA directamente.
// Quítalo una vez migrados todos los consumidores a agTiposCita().
Object.defineProperty(window, "AGENDA_TIPOS_CITA", {
  configurable: true,
  get: () => agTiposCita()
});


const AG_ESTADOS_LIBRES = ["Cancelada", "Completada"];
const AG_DIA_IDX = { "Dom": 0, "Lun": 1, "Mar": 2, "Mié": 3, "Jue": 4, "Vie": 5, "Sáb": 6 };
const AG_UNIDAD_MS = { "Minutos": 60000, "Horas": 3600000, "Días": 86400000 };

/* ---------- Configuración vigente ---------- */
const agCfg = () => normalizeAgendaConfig(state.config);

/* ---------- Normalización de texto ---------- */
const agNormNombre = s => String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
const agNormBusqueda = s => agNormNombre(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* ---------- Fechas en hora local (sin pasar por UTC) ---------- */
/*
const agPad = n => String(n).padStart(2, "0");
function agLocalInput(d){
  return `${d.getFullYear()}-${agPad(d.getMonth() + 1)}-${agPad(d.getDate())}T${agPad(d.getHours())}:${agPad(d.getMinutes())}`;
}
function agParse(str){
  const m = String(str || "").match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date(NaN);
}
const agMin = hhmm => { const [h, m] = String(hhmm || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
*/
/* ---------- 1. Duración ---------- */
/*
function agDuracionMin(tipo){
  const cfg = agCfg();
  const n = Number(cfg.duracion_por_servicio?.[tipo]);
  return n >= 5 ? n : cfg.duracion_cita;
}
function agFinDesdeInicio(startStr, minutos){
  return agLocalInput(new Date(agParse(startStr).getTime() + minutos * 60000));
}
*/

/* ---------- Fechas en la zona horaria de la clínica ---------- */
const agPad = tzPad;
const agLocalInput = d => toClinicDateTimeLocal(d instanceof Date ? d : parseInClinicTZ(d));
const agParse = str => parseInClinicTZ(str);
const agToDBISO = str => toDBISO(str);
const agMin = hhmm => { const [h, m] = String(hhmm || "0:0").split(":").map(Number); return h * 60 + (m || 0); };

/* ---------- 1. Duración ---------- */
/*function agDuracionMin(tipo){
  const cfg = agCfg();
  const n = Number(cfg.duracion_por_servicio?.[tipo]);
  return n >= 5 ? n : cfg.duracion_cita;
}*/
function agDuracionMin(tipo){
  const cfg = agCfg();
  const map = cfg.duracion_por_servicio || {};
  const exacto = Number(map[tipo]);
  if (exacto >= 5) return exacto;

  const target = agNormNombre(tipo);
  if (target){
    for (const [k, v] of Object.entries(map)){
      if (agNormNombre(k) === target){
        const n = Number(v);
        if (n >= 5) return n;
      }
    }
  }
  return cfg.duracion_cita;
}

function agFinDesdeInicio(startStr, minutos){
  const s = agParse(startStr);
  if (isNaN(s)) return "";
  return agLocalInput(new Date(s.getTime() + minutos * 60000));
}



function agSlotDuration(){
  return { minutes: Math.min(60, Math.max(5, agCfg().duracion_cita)) };
}

/* ---------- 2. Horario de atención ---------- */
/*
function agTramosDelDia(date){
  const code = Object.keys(AG_DIA_IDX).find(k => AG_DIA_IDX[k] === date.getDay());
  return agCfg().horarios_atencion.filter(r => (r.dias || []).includes(code));
}
function agDentroDeHorario(startStr, endStr){
  const s = agParse(startStr), e = agParse(endStr);
  if (isNaN(s) || isNaN(e)) return true;
  if (!agCfg().horarios_atencion.length) return true;      // sin horario definido: no restringe
  if (s.toDateString() !== e.toDateString()) return false;
  const a = s.getHours() * 60 + s.getMinutes();
  const b = e.getHours() * 60 + e.getMinutes();
  return agTramosDelDia(s).some(t => a >= agMin(t.abre) && b <= agMin(t.cierra));
}

*/

function agTramosDelDia(date){
  const p = tzParts(date instanceof Date ? date : agParse(date));
  if (!p) return [];
  const code = Object.keys(AG_DIA_IDX).find(k => AG_DIA_IDX[k] === p.dow);
  return agCfg().horarios_atencion.filter(r => (r.dias || []).includes(code));
}
function agDentroDeHorario(startStr, endStr){
  const s = agParse(startStr), e = agParse(endStr);
  if (isNaN(s) || isNaN(e)) return true;
  if (!agCfg().horarios_atencion.length) return true;      // sin horario definido: no restringe
  const ps = tzParts(s), pe = tzParts(e);
  if (!ps || !pe) return true;
  if (`${ps.y}-${ps.m}-${ps.d}` !== `${pe.y}-${pe.m}-${pe.d}`) return false;
  const a = ps.H * 60 + ps.M;
  const b = pe.H * 60 + pe.M;
  return agTramosDelDia(s).some(t => a >= agMin(t.abre) && b <= agMin(t.cierra));
}



/* Formato que entiende FullCalendar (franjas sombreadas como horario hábil) */
function agBusinessHours(){
  const rows = agCfg().horarios_atencion.filter(r => (r.dias || []).length);
  return rows.length
    ? rows.map(r => ({ daysOfWeek: r.dias.map(d => AG_DIA_IDX[d]), startTime: r.abre, endTime: r.cierra }))
    : false;
}
/* Rango visible del calendario: una hora antes de abrir y una hora después de cerrar */
function agSlotRange(){
  const rows = agCfg().horarios_atencion.filter(r => (r.dias || []).length);
  if (!rows.length) return { min: "07:00:00", max: "21:00:00" };
  const min = Math.max(0, Math.min(...rows.map(r => agMin(r.abre))) - 60);
  const max = Math.min(1440, Math.max(...rows.map(r => agMin(r.cierra))) + 60);
  const fmt = m => `${agPad(Math.floor(m / 60))}:${agPad(m % 60)}:00`;
  return { min: fmt(min), max: max >= 1440 ? "24:00:00" : fmt(max) };
}
/*
function agInicioPorDefecto(){
  const hoyLocal = new Date();
  const t = agTramosDelDia(hoyLocal)[0];
  return agLocalInput(hoyLocal).slice(0, 11) + (t?.abre || "09:00");
}
*/

function agInicioPorDefecto(){
  const ahora = new Date();
  const t = agTramosDelDia(ahora)[0];
  return `${toClinicDateISO(ahora)}T${t?.abre || "09:00"}`;
}

/* ---------- 3. Prevenir solapamientos ---------- */
/*function agBuscarSolapamiento({ start, end, veterinario, excludeId }){
  if (!agCfg().prevenir_solapamientos || !veterinario) return null;
  const s = agParse(start).getTime(), e = agParse(end).getTime();
  return state.citas.find(c => {
    if (excludeId && String(c.id) === String(excludeId)) return false;
    if (AG_ESTADOS_LIBRES.includes(c.estado)) return false;
    if (c.veterinario !== veterinario) return false;
    const cs = agParse(c.fecha_inicio).getTime();
    const ce = cs + agDuracionMin(c.tipo_servicio) * 60000;
    return s < ce && cs < e;
  }) || null;
}*/
function agBuscarSolapamiento({ start, end, veterinario, excludeId }){
  if (!agCfg().prevenir_solapamientos || !veterinario) return null;
  const s = agParse(start).getTime(), e = agParse(end).getTime();
  if (isNaN(s) || isNaN(e)) return null;
  return state.citas.find(c => {
    if (excludeId && String(c.id) === String(excludeId)) return false;
    if (AG_ESTADOS_LIBRES.includes(c.estado)) return false;
    if (c.veterinario !== veterinario) return false;
    const cs = agParse(c.fecha_inicio).getTime();
    if (isNaN(cs)) return false;
    const finGuardado = c.fecha_fin ? agParse(c.fecha_fin).getTime() : NaN;
    const ce = (!isNaN(finGuardado) && finGuardado > cs)
      ? finGuardado
      : cs + agDuracionMin(c.tipo_servicio) * 60000;
    return s < ce && cs < e;
  }) || null;
}

/* Regla fija de consultorios: no permite el mismo consultorio en el mismo día y hora, sin importar el servicio */
function agBuscarChoqueConsultorio({ start, end, consultorio, excludeId }){
  const key = agNormNombre(consultorio);
  if (!key) return null;
  const s = agParse(start).getTime(), e = agParse(end).getTime();
  if (isNaN(s) || isNaN(e)) return null;
  return state.citas.find(c => {
    if (excludeId && String(c.id) === String(excludeId)) return false;
    if (AG_ESTADOS_LIBRES.includes(c.estado)) return false;
    if (agNormNombre(c.consultorio) !== key) return false;
    const cs = agParse(c.fecha_inicio).getTime();
    if (isNaN(cs)) return false;
    const finGuardado = c.fecha_fin ? agParse(c.fecha_fin).getTime() : NaN;
    const ce = (!isNaN(finGuardado) && finGuardado > cs)
      ? finGuardado
      : cs + agDuracionMin(c.tipo_servicio) * 60000;
    return s < ce && cs < e;
  }) || null;
}

/* Devuelve otra cita que esté actualmente "En consulta" en ese consultorio */
function agBuscarCitaEnConsulta(consultorio, excludeId = null){
  const key = agNormNombre(consultorio);
  if (!key) return null;
  return state.citas.find(c => {
    if (excludeId && String(c.id) === String(excludeId)) return false;
    if (c.estado !== "En consulta") return false;
    return agNormNombre(c.consultorio) === key;
  }) || null;
}

/* ---------- 4. Usuarios y administradores de la agenda ---------- */
function agRestringido(){
  const cfg = agCfg();
  if (!cfg.agenda_admins.length) return false;              // sin administradores definidos: sin restricción
  if (isAdmin()) return false;
  return !cfg.agenda_admins.includes(String(perfil?.id));
}
function agPuedeEditarCita(c){
  return !agRestringido() || !c || c.veterinario === perfil?.nombre;
}
function agPerfilesAsignables(actual){
  const cfg = agCfg();
  const todos = state.perfiles || [];
  let list = todos;
  if (cfg.agenda_usuarios.length) list = todos.filter(p => cfg.agenda_usuarios.includes(String(p.id)));
  if (agRestringido()) list = todos.filter(p => String(p.id) === String(perfil?.id));
  if (actual && !list.some(p => p.nombre === actual)){
    const p = todos.find(x => x.nombre === actual);
    if (p) list = [p, ...list];
  }
  return list;
}
function agVeterinariosOptionsHTML(actual){
  return agPerfilesAsignables(actual)
    .map(p => `<option ${actual === p.nombre ? "selected" : ""}>${esc(p.nombre)}</option>`).join("");
}

/* Se llama al abrir el formulario de cita. Devuelve false si el usuario no puede abrirlo. */
function agAntesDeAbrirCita(c){
  window.agSolicitudEnCurso = null;
  if (c && !agPuedeEditarCita(c)){
    toast("Solo los administradores de la agenda pueden modificar citas de otros usuarios.", true);
    return false;
  }
  return true;
}

/* Texto informativo bajo el formulario de cita: duración, hora de fin y aviso de horario */
function agActualizarInfoCita(){
  const f = $("f-cita"), out = $("cita-info");
  if (!f || !out) return;
  const tipo = f.elements.tipo_servicio?.value;
  const ini = f.elements.fecha_inicio?.value;
  const dur = agDuracionMin(tipo);
  if (!ini){ out.innerHTML = `Duración: <strong>${dur} min</strong>`; return; }
  const fin = agFinDesdeInicio(ini, dur);
  const dentro = agDentroDeHorario(ini, fin);
  if (!fin){ out.innerHTML = `Duración: <strong>${dur} min</strong>`; return; }
  out.innerHTML = `Duración: <strong>${dur} min</strong> · termina a las ${fin.slice(11, 16)}`
    + (dentro ? "" : ` · <span style="color:#b45309;font-weight:600">fuera del horario de atención</span>`);
}

/* ---------- 5. Recordatorios de citas ---------- */
function agEnviadosGet(){
  try { return new Set(JSON.parse(localStorage.getItem("vx_recordatorios_enviados") || "[]")); }
  catch { return new Set(); }
}
function agMarcarEnviado(key){
  try {
    const s = agEnviadosGet(); s.add(key);
    localStorage.setItem("vx_recordatorios_enviados", JSON.stringify([...s].slice(-500)));
  } catch {}
  setTimeout(() => { if (typeof viewRecordatorios === "function" && $("workspace")) { viewRecordatorios(); icons(); } }, 400);
}
function agPropietarioDe(c){
  const key = (c.duenio_nombre || "").trim().toLowerCase();
  return (state.propietarios || []).find(p => (p.nombre || "").trim().toLowerCase() === key) || null;
}

function agRecordatoriosPendientes(){
  const cfg = agCfg();
  const ahora = Date.now();
  const enviados = agEnviadosGet();
  const salida = [];
  state.citas.forEach(c => {
    if (c.estado !== "Confirmada") return;
    const inicio = agParse(c.fecha_inicio).getTime();
    if (isNaN(inicio) || inicio <= ahora) return;
    const prop = agPropietarioDe(c);
    const email = prop?.email || "";
    const tel = (c.duenio_telefono || prop?.telefono || "").replace(/\D/g, "");
    cfg.recordatorios.forEach(r => {
      const envioDesde = inicio - r.valor * (AG_UNIDAD_MS[r.unidad] || AG_UNIDAD_MS["Horas"]);
      if (envioDesde > ahora) return;                       // todavía no toca enviarlo
      const msg = `Hola ${c.duenio_nombre || ""}, le recordamos la cita de ${c.mascota_nombre || "su mascota"} (${c.tipo_servicio}) el ${fechaHora(c.fecha_inicio)} en ${state.config.nombre_clinica || "la clínica"}.`;
      const botones = [];
      AGENDA_CANALES.forEach(ch => {
        if (!r.canales?.[ch.k]) return;
        const key = `${c.id}|${r.valor}${r.unidad}|${ch.k}`;
        if (enviados.has(key)) return;
        const click = `onclick="agMarcarEnviado('${key}')"`;
        if (ch.k === "whatsapp" && tel)
          botones.push(`<a class="btn sm pri" target="_blank" ${click} href="https://wa.me/${tel}?text=${encodeURIComponent(msg)}">WhatsApp</a>`);
        else if (ch.k === "sms" && tel)
          botones.push(`<a class="btn sm" ${click} href="sms:${tel}?body=${encodeURIComponent(msg)}">SMS</a>`);
        else if (ch.k === "email" && email)
          botones.push(`<a class="btn sm" ${click} href="mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Recordatorio de cita")}&body=${encodeURIComponent(msg)}">Email</a>`);
      });
      if (!botones.length) return;
      salida.push({
        type: "warn",
        cat: "Recordatorio de cita",
        title: `${c.mascota_nombre || "Paciente"} · ${c.tipo_servicio}`,
        desc: `${fechaHora(c.fecha_inicio)} · recordar ${r.valor} ${r.unidad.toLowerCase()} antes`,
        owner: c.duenio_nombre || "",
        phone: tel,
        actionsHTML: `<div class="fila">${botones.join("")}</div>`
      });
    });
  });
  return salida;
}

/* ---------- 6. Email de evento (invitación de calendario) ---------- */
/*function agEventoDatos(c){
  const ini = (c.fecha_inicio || "").slice(0, 16);
  const fin = agFinDesdeInicio(ini, agDuracionMin(c.tipo_servicio));
  const clinica = state.config.nombre_clinica || "Clínica veterinaria";
  return {
    ini, fin,
    titulo: `${c.tipo_servicio} · ${c.mascota_nombre || "Paciente"} · ${clinica}`,
    detalle: [`Paciente: ${c.mascota_nombre || ""}`, `Propietario: ${c.duenio_nombre || ""}`,
              `Veterinario: ${c.veterinario || ""}`, c.motivo ? `Motivo: ${c.motivo}` : ""].filter(Boolean).join("\n"),
    lugar: [clinica, c.consultorio].filter(Boolean).join(" · ")
  };
}
function agICSTexto(c){
  const d = agEventoDatos(c);
  const f = s => s.replace(/[-:]/g, "") + "00";
  const t = x => String(x || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Vexavet//Agenda//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${c.id}@vexavet`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART:${f(d.ini)}`, `DTEND:${f(d.fin)}`,
    `SUMMARY:${t(d.titulo)}`, `DESCRIPTION:${t(d.detalle)}`, `LOCATION:${t(d.lugar)}`,
    "END:VEVENT", "END:VCALENDAR"
  ].join("\r\n");
}
function agGoogleCalendarURL(c, invitados){
  const d = agEventoDatos(c);
  const f = s => s.replace(/[-:]/g, "") + "00";
  return "https://calendar.google.com/calendar/render?action=TEMPLATE"
    + `&text=${encodeURIComponent(d.titulo)}`
    + `&dates=${f(d.ini)}/${f(d.fin)}`
    + `&details=${encodeURIComponent(d.detalle)}`
    + `&location=${encodeURIComponent(d.lugar)}`
    + (invitados.length ? `&add=${encodeURIComponent(invitados.join(","))}` : "");
}
function agDescargarICS(id){
  const c = state.citas.find(x => String(x.id) === String(id));
  if (!c) return;
  const blob = new Blob([agICSTexto(c)], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `cita-${(c.mascota_nombre || "paciente").replace(/[^\w-]+/g, "_")}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}*/
function agEventoDatos(c){
  const dtIni = agParse(c.fecha_inicio);
  const ini = isNaN(dtIni) ? "" : agLocalInput(dtIni);
  const dtFinGuardado = c.fecha_fin ? agParse(c.fecha_fin) : new Date(NaN);
  const dtFin = (!isNaN(dtFinGuardado) && !isNaN(dtIni) && dtFinGuardado > dtIni)
    ? dtFinGuardado
    : (!isNaN(dtIni) ? new Date(dtIni.getTime() + agDuracionMin(c.tipo_servicio) * 60000) : new Date(NaN));
  const fin = isNaN(dtFin) ? "" : agLocalInput(dtFin);
  const clinica = state.config.nombre_clinica || "Clínica veterinaria";
  return {
    ini, fin,
    dtIni,
    dtFin,
    titulo: `${c.tipo_servicio} · ${c.mascota_nombre || "Paciente"} · ${clinica}`,
    detalle: [`Paciente: ${c.mascota_nombre || ""}`, `Propietario: ${c.duenio_nombre || ""}`,
              `Veterinario: ${c.veterinario || ""}`, c.motivo ? `Motivo: ${c.motivo}` : ""].filter(Boolean).join("\n"),
    lugar: [clinica, c.consultorio].filter(Boolean).join(" · ")
  };
}
function agICSTexto(c){
  const d = agEventoDatos(c);
  if (isNaN(d.dtIni) || isNaN(d.dtFin)) return "";
  const fUTC = dt => dt.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const t = x => String(x || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Vexavet//Agenda//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${c.id}@vexavet`,
    `DTSTAMP:${fUTC(new Date())}`,
    `DTSTART:${fUTC(d.dtIni)}`, `DTEND:${fUTC(d.dtFin)}`,
    `SUMMARY:${t(d.titulo)}`, `DESCRIPTION:${t(d.detalle)}`, `LOCATION:${t(d.lugar)}`,
    "END:VEVENT", "END:VCALENDAR"
  ].join("\r\n");
}
function agGoogleCalendarURL(c, invitados){
  const d = agEventoDatos(c);
  if (isNaN(d.dtIni) || isNaN(d.dtFin)) return "#";
  const fUTC = dt => dt.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return "https://calendar.google.com/calendar/render?action=TEMPLATE"
    + `&text=${encodeURIComponent(d.titulo)}`
    + `&dates=${fUTC(d.dtIni)}/${fUTC(d.dtFin)}`
    + `&ctz=${encodeURIComponent(clinicTZ())}`
    + `&details=${encodeURIComponent(d.detalle)}`
    + `&location=${encodeURIComponent(d.lugar)}`
    + (invitados.length ? `&add=${encodeURIComponent(invitados.join(","))}` : "");
}
function agDescargarICS(id){
  const c = state.citas.find(x => String(x.id) === String(id));
  if (!c) return;
  const ics = agICSTexto(c);
  if (!ics){ toast("Fecha de cita inválida para exportar.", true); return; }
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `cita-${(c.mascota_nombre || "paciente").replace(/[^\w-]+/g, "_")}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function agOfrecerEvento(c){
  if (!c || !agCfg().email_evento) return;
  const emailProp = agPropietarioDe(c)?.email || "";
  const emailVet = (state.perfiles || []).find(p => p.nombre === c.veterinario)?.email || "";
  const invitados = [emailProp, emailVet].filter(Boolean);
  if (!invitados.length) return;
  openModal({
    title: "Enviar evento de calendario",
    size: "wide",
    bodyHTML: `
      <p style="margin:0 0 10px">La cita de <strong>${esc(c.mascota_nombre || "paciente")}</strong> quedó agendada para el
        <strong>${esc(fechaHora(c.fecha_inicio))}</strong>.</p>
      <p style="margin:0;color:#64748b;font-size:.88rem">Puedes enviar la invitación a: ${invitados.map(esc).join(", ")}.
        Con Google Calendar se envía por correo al guardar; el archivo .ics sirve para Outlook, Apple y otros.</p>`,
    footHTML: `
      <button type="button" class="btn" onclick="closeModal()">Ahora no</button>
      <button type="button" class="btn" onclick="agDescargarICS('${c.id}')">Descargar .ics</button>
      <a class="btn pri" target="_blank" href="${agGoogleCalendarURL(c, invitados)}" onclick="closeModal()">Invitar con Google Calendar</a>`
  });
}

/* Se llama justo después de guardar una cita */
async function agDespuesDeGuardarCita(guardada){
  if (window.agSolicitudEnCurso && typeof agCerrarSolicitud === "function"){
    const id = window.agSolicitudEnCurso;
    window.agSolicitudEnCurso = null;
    await agCerrarSolicitud(id, "Agendada");
  }
  agOfrecerEvento(guardada);
}