/* ============ UTILIDADES ============ */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ============ ZONA HORARIA Y FECHAS (FUENTE ÚNICA: CLÍNICA ACTIVA) ============ */
const DEFAULT_TIMEZONE = "America/Guayaquil";

function normalizeTimeZone(raw){
  return String(raw || "")
    .trim()
    .replace(/^\((?:GMT|UTC)[+-]\d{1,2}(?::\d{2})?\)\s*/i, "")
    .trim();
}

function resolveTZ(raw){
  const clean = normalizeTimeZone(raw);
  if (clean){
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: clean });
      return clean;
    } catch {}
  }
  return DEFAULT_TIMEZONE;
}

function clinicTZ(){
  return resolveTZ(typeof state !== "undefined" ? state?.config?.zona_horaria : "");
}

function clinicLocale(){
  // clinic-tabs.js guarda el campo como "regional_idioma" (ej. "es_EC"); Intl exige guion ("es-EC")
  const raw = String(
    (typeof state !== "undefined" ? (state?.config?.regional_idioma || state?.config?.formato_regional) : "") || "es-EC"
  ).replace(/_/g, "-").trim();
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([raw])[0] || "es-EC";
  } catch {
    return "es-EC";
  }
}

const tzPad = n => String(n).padStart(2, "0");

function tzParts(dt, tz = clinicTZ()){
  if (!(dt instanceof Date) || isNaN(dt)) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(dt);
  const map = {};
  for (const p of parts) if (p.type !== "literal") map[p.type] = +p.value;
  return {
    y: map.year, m: map.month, d: map.day,
    H: map.hour, M: map.minute, S: map.second,
    dow: new Date(Date.UTC(map.year, map.month - 1, map.day)).getUTCDay()
  };
}

function tzOffsetMinutes(dt, tz = clinicTZ()){
  const p = tzParts(dt, tz);
  if (!p) return 0;
  const asUTC = Date.UTC(p.y, p.m - 1, p.d, p.H, p.M, p.S);
  const truncated = Math.floor(dt.getTime() / 1000) * 1000;
  return Math.round((asUTC - truncated) / 60000);
}

/* Convierte:
   - cadenas con zona horaria (Z, +00:00, +00, +0000, -05:00) -> instante exacto
   - cadenas sin zona horaria (ej. input datetime-local) -> hora de pared EN tz
   - fechas puras YYYY-MM-DD -> medianoche EN tz */
function parseInClinicTZ(str, tz = clinicTZ()){
  if (str instanceof Date) return new Date(str.getTime());
  const s = String(str || "").trim();
  if (!s) return new Date(NaN);

  if (/(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(s)){
    let iso = s.replace(" ", "T");
    if (/[+-]\d{2}$/.test(iso)) iso += ":00";
    else if (/[+-]\d{4}$/.test(iso)) iso = iso.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    return new Date(iso);
  }

  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return new Date(NaN);
  const naiveUTC = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  const off1 = tzOffsetMinutes(new Date(naiveUTC), tz);
  const guess1 = new Date(naiveUTC - off1 * 60000);
  const off2 = tzOffsetMinutes(guess1, tz);
  return new Date(naiveUTC - off2 * 60000);
}

const toClinicDateISO = (d = new Date(), tz = clinicTZ()) => {
  const dt = d instanceof Date ? d : parseInClinicTZ(d, tz);
  const p = tzParts(dt, tz);
  return p ? `${p.y}-${tzPad(p.m)}-${tzPad(p.d)}` : "";
};

const toClinicDateTimeLocal = (d = new Date(), tz = clinicTZ()) => {
  const dt = d instanceof Date ? d : parseInClinicTZ(d, tz);
  const p = tzParts(dt, tz);
  return p ? `${p.y}-${tzPad(p.m)}-${tzPad(p.d)}T${tzPad(p.H)}:${tzPad(p.M)}` : "";
};

/* Para guardar en columnas timestamptz de Supabase */
const toDBISO = (str, tz = clinicTZ()) => {
  const dt = parseInClinicTZ(str, tz);
  return isNaN(dt) ? null : dt.toISOString();
};

/* Suma días sobre una fecha pura YYYY-MM-DD sin pasar por UTC del navegador */
const addDaysYMD = (ymd, days) => {
  const m = String(ymd || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + Number(days || 0)));
  return `${dt.getUTCFullYear()}-${tzPad(dt.getUTCMonth() + 1)}-${tzPad(dt.getUTCDate())}`;
};

const hoy = () => toClinicDateISO(new Date());
const fecha = d => {
  if (!d) return "—";
  if (d instanceof Date){
    return isNaN(d) ? "—" : d.toLocaleDateString(clinicLocale(), { timeZone: clinicTZ() });
  }
  const s = String(d).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)){
    const [y, m, day] = s.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, day));
    return dt.toLocaleDateString(clinicLocale(), { timeZone: "UTC" });
  }
  const dt = parseInClinicTZ(s);
  return isNaN(dt) ? s : dt.toLocaleDateString(clinicLocale(), { timeZone: clinicTZ() });
};
const fechaHora = d => {
  if (!d) return "—";
  const dt = parseInClinicTZ(d);
  return isNaN(dt) ? String(d) : dt.toLocaleString(clinicLocale(), {
    dateStyle: "short", timeStyle: "short", timeZone: clinicTZ()
  });
};
const money = n => (state.config?.moneda || "$") + Number(n || 0).toFixed(2);
const edad = f => {
  if (!f) return "—";
  const m0 = String(f).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m0) return "—";
  const dy = +m0[1], dm = +m0[2], dd = +m0[3];
  const n = tzParts(new Date());
  if (!n) return "—";
  let m = (n.y - dy) * 12 + (n.m - dm);
  if (n.d < dd) m--;
  if (m < 0) return "Recién nacido";
  return m >= 12 ? Math.floor(m / 12) + " años" + (m % 12 ? " " + (m % 12) + " m" : "") : m + " meses";
};
const avatarHTML = (url, nombre) => url ? `<img src="${esc(url)}" alt="${esc(nombre)}">` : esc((nombre || "?")[0].toUpperCase());
const params = new URLSearchParams(location.search);
let publicId = params.get("m"), forzarPublico = params.get("vista") === "publica";
const enlace = id => location.origin + location.pathname + "?m=" + id;
const isSuperAdmin = () => perfil?.rol === ROL_SUPER;
const isAdmin = () => perfil?.rol === ROL_ADMIN || perfil?.rol === ROL_SUPER;
const activeClinicaId = () => state.activeClinicaId || perfil?.clinica_id || DEFAULT_CLINICA_ID;


/* ============ VALIDACIÓN DE UNICIDAD (RUC Y NOMBRE DE CLÍNICA) ============ */
function checkClinicaDuplicada(nombre, ruc, excludeId = null){
  const normNombre = String(nombre || "").trim().toLowerCase();
  const normRuc = String(ruc || "").trim().toLowerCase();
  const overrides = getClinicConfigOverrides();

  for (const cl of state.clinicas){
    if (excludeId && String(cl.id) === String(excludeId)) continue;
    const ov = overrides[String(cl.id)] || {};
    const clNombre = String(cl.nombre || ov.nombre_clinica || "").trim().toLowerCase();
    const clRuc = String(cl.nit_ruc || ov.nit_ruc || "").trim().toLowerCase();

    if (normNombre && clNombre && normNombre === clNombre){
      return `El nombre de veterinaria "${nombre.trim()}" ya está registrado en otra clínica.`;
    }
    if (normRuc && clRuc && normRuc === clRuc){
      return `El RUC "${ruc.trim()}" ya está registrado en otra veterinaria.`;
    }
  }
  return null;
}


/* ============ NUEVOS AJUSTES ============ */