/* ============ CATÁLOGOS DE SERVICIOS, ESPECIES Y REGIÓN ============ */
const DEFAULT_VET_SERVICES = [
  "Consulta general",
  "Vacunación",
  "Cirugía",
  "Peluquería/Grooming",
  "Urgencias 24h",
  "Atención a domicilio",
  "Laboratorio",
  "Desparasitación",
  "Imagenología / Ecografía"
];

const DEFAULT_VET_SPECIES = [
  "Canino",
  "Felino",
  "Ave",
  "Conejo",
  "Roedor",
  "Reptil",
  "Exótico"
];

const REGIONAL_OPTIONS = [
  { code: "es_EC", label: "Español (Ecuador)", moneda: "USD" },
  { code: "es_CO", label: "Español (Colombia)", moneda: "COP" },
  { code: "es_PE", label: "Español (Perú)", moneda: "PEN" },
  { code: "es_MX", label: "Español (México)", moneda: "MXN" },
  { code: "es_CL", label: "Español (Chile)", moneda: "CLP" },
  { code: "es_AR", label: "Español (Argentina)", moneda: "ARS" },
  { code: "es_ES", label: "Español (España)", moneda: "EUR" },
  { code: "en_US", label: "English (United States)", moneda: "USD" }
];

const CURRENCY_OPTIONS = [
  { iso: "", label: "Selecciona un código ISO 4217", symbol: "$" },
  { iso: "USD", label: "USD - Dólar estadounidense ($)", symbol: "$" },
  { iso: "COP", label: "COP - Peso colombiano ($)", symbol: "$" },
  { iso: "PEN", label: "PEN - Sol peruano (S/)", symbol: "S/" },
  { iso: "MXN", label: "MXN - Peso mexicano ($)", symbol: "$" },
  { iso: "CLP", label: "CLP - Peso chileno ($)", symbol: "$" },
  { iso: "ARS", label: "ARS - Peso argentino ($)", symbol: "$" },
  { iso: "EUR", label: "EUR - Euro (€)", symbol: "€" }
];

const TIMEZONE_OPTIONS = [
  "(GMT-05:00) America/Guayaquil",
  "(GMT-05:00) America/Bogota",
  "(GMT-05:00) America/Lima",
  "(GMT-06:00) America/Mexico_City",
  "(GMT-04:00) America/Santiago",
  "(GMT-03:00) America/Argentina/Buenos_Aires",
  "(GMT+01:00) Europe/Madrid"
];

/* ---------- Fuente única de verdad: servicios de la clínica ---------- */
function _srvEscHTML(str){
  if (typeof esc === "function") return esc(str);
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function _srvNormKey(s){
  return String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
}

/*function _srvToList(raw){
  if (!raw) return [];
  if (Array.isArray(raw)){
    return raw
      .map(item => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object"){
          if (item.activo === false || item.active === false || item.enabled === false) return "";
          return item.nombre || item.label || item.name || item.value || "";
        }
        return "";
      })
      .map(s => String(s || "").trim().replace(/\s+/g, " "))
      .filter(Boolean);
  }
  if (typeof raw === "string"){
    return raw
      .split(/[,;\n]+/)
      .map(s => s.trim().replace(/\s+/g, " "))
      .filter(Boolean);
  }
  if (typeof raw === "object"){
    return Object.entries(raw)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([name]) => String(name || "").trim().replace(/\s+/g, " "))
      .filter(Boolean);
  }
  return [];
}*/
function _srvToList(raw){
  if (!raw) return [];
  if (Array.isArray(raw)){
    return raw
      .filter(item => typeof item === "string")
      .map(s => s.trim().replace(/\s+/g, " "))
      .filter(Boolean);
  }
  if (typeof raw === "string"){
    return raw
      .split(/[,;\n]+/)
      .map(s => s.trim().replace(/\s+/g, " "))
      .filter(Boolean);
  }
  return [];
}

function _srvDedupe(list){
  const seen = new Set();
  const out = [];
  for (const item of list){
    const k = _srvNormKey(item);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

/**
 * Devuelve los servicios vigentes configurados en "Localización y servicios".
 * - Prioriza cfg.servicios_activos (respetando un [] explícito si desactivaron todos).
 * - Si no existe servicios_activos, usa servicios_lista + servicios_custom.
 * - Solo usa DEFAULT_VET_SERVICES cuando nunca se ha configurado ninguno.
 */
/*function getServiciosActivos(cfg){
  const source = cfg || (typeof state !== "undefined" ? state.config : null) || {};
  const hasActivos = Object.prototype.hasOwnProperty.call(source, "servicios_activos")
    && source.servicios_activos !== null
    && source.servicios_activos !== undefined;

  if (hasActivos){
    const activos = _srvDedupe(_srvToList(source.servicios_activos));
    if (activos.length) return activos;
    if (Array.isArray(source.servicios_activos) || typeof source.servicios_activos === "object"){
      return [];
    }
  }

  const configurados = _srvDedupe([
    ..._srvToList(source.servicios_lista),
    ..._srvToList(source.servicios_custom)
  ]);
  if (configurados.length) return configurados;

  return [...DEFAULT_VET_SERVICES];
}*/

function getServiciosActivos(cfg){
  const source = cfg || (typeof state !== "undefined" ? state.config : null) || {};

  if (Array.isArray(source.servicios_lista)){
    return _srvDedupe(_srvToList(source.servicios_lista));
  }

  const hasActivos = Object.prototype.hasOwnProperty.call(source, "servicios_activos")
    && source.servicios_activos !== null
    && source.servicios_activos !== undefined;

  if (hasActivos){
    return _srvDedupe(_srvToList(source.servicios_activos));
  }

  return [...DEFAULT_VET_SERVICES];
}

/**
 * Genera <option> para ambos desplegables y cualquier otro que se agregue.
 * Preserva `actual` aunque haya sido desactivado para no alterar registros antiguos al editarlos.
 */
function getServiciosOptionsHTML({
  actual = "",
  cfg = null,
  includeEmpty = false,
  emptyLabel = "Selecciona un servicio",
  markLegacy = true,
  fallbackIfEmpty = false
} = {}){
  const base = getServiciosActivos(cfg);
  const list = (base.length || !fallbackIfEmpty) ? base : [...DEFAULT_VET_SERVICES];
  const actualClean = String(actual || "").trim().replace(/\s+/g, " ");
  const actualKey = _srvNormKey(actualClean);
  const existe = actualKey && list.some(s => _srvNormKey(s) === actualKey);

  const parts = [];
  if (includeEmpty){
    parts.push(`<option value="" ${!actualKey ? "selected" : ""}>${_srvEscHTML(emptyLabel)}</option>`);
  }
  if (actualClean && !existe){
    const label = markLegacy ? `${actualClean} (no activo)` : actualClean;
    parts.push(`<option value="${_srvEscHTML(actualClean)}" selected>${_srvEscHTML(label)}</option>`);
  }
  for (const s of list){
    const sel = actualKey && _srvNormKey(s) === actualKey ? " selected" : "";
    parts.push(`<option value="${_srvEscHTML(s)}"${sel}>${_srvEscHTML(s)}</option>`);
  }
  if (!parts.length){
    parts.push(`<option value="" disabled selected>Configura servicios en Localización y servicios</option>`);
  }
  return parts.join("");
}

/**
 * Repuebla un <select> existente en el DOM manteniendo su selección actual.
 */
function populateServiciosSelect(selectEl, opts = {}){
  if (!selectEl) return;
  const current = opts.actual !== undefined ? opts.actual : selectEl.value;
  selectEl.innerHTML = getServiciosOptionsHTML({ ...opts, actual: current });
}