/* ============ REGLAS DE VENTAS E INVENTARIO ============
   Archivo: js/services/ventas-rules.js
   IMPORTANTE: cargar DESPUÉS de los scripts de core/ (sync.js, ui.js, auth.js...),
   porque envuelve a syncAllData() para cargar la configuración y las tablas nuevas.
   Convierte los ajustes de la pestaña "Ventas e inventario" en comportamiento real:
     - Habilitar ventas / POS
     - Numeración de comprobantes
     - Datos del emisor desde el Perfil fiscal + impresión (ticket 80 mm o A4)
     - Turnos de caja
     - Saldo pendiente y abonos
     - Confirmación de entrega (Picking) y devoluciones
     - Cargos pendientes generados por los formularios vinculados
   Depende de: normalizeVentasConfig (clinic-ventas.js), fiscalFuente (clinic-fiscal.js)
*/

state.turnos = state.turnos || [];
state.cargos = state.cargos || [];

const vxNorm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/*const vxRound = n => Math.round((Number(n) || 0) * 100) / 100;*/

/* MEJORA PARA EL INGRESO DE PRODUCTOS EN INVENTARIO*/
const vxRound = n => {
  const num = Number(n) || 0;
  return Math.round((num + Math.sign(num) * Number.EPSILON) * 100) / 100;
};

/* ---------- Cálculo de IVA por línea (compartido entre Inventario, POS y Facturación) ---------- */
function vxTarifaClinica(){
  const raw = state.config?.impuesto_porcentaje;
  if (raw === undefined || raw === null || raw === "") return 15;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function vxProdIVA(p){
  const hasT = p && p.iva_tarifa !== undefined && p.iva_tarifa !== null && p.iva_tarifa !== "";
  const tarifa = hasT ? Math.max(0, Number(p.iva_tarifa) || 0) : vxTarifaClinica();
  const hasInc = p && p.iva_incluido !== undefined && p.iva_incluido !== null;
  const incluido = tarifa > 0 ? (hasInc ? Boolean(p.iva_incluido) : false) : false;
  return { tarifa, incluido };
}

function vxCalcIVA(precio, tarifa, incluido, qty = 1){
  const p = Math.max(0, Number(precio) || 0);
  const c = Math.max(0, Number(qty) || 0);
  const importe = p * c;
  const t = Math.max(0, Number(tarifa) || 0);
  if (t <= 0 || importe <= 0){
    const base = vxRound(importe);
    return { base, iva: 0, total: base, tarifa: 0, incluido: false, unitBase: vxRound(p), unitFinal: vxRound(p) };
  }
  const factor = 1 + (t / 100);
  if (incluido){
    const total = vxRound(importe);
    const base = vxRound(total / factor);
    const iva = vxRound(total - base);
    return { base, iva, total, tarifa: t, incluido: true, unitBase: vxRound(p / factor), unitFinal: vxRound(p) };
  }
  const base = vxRound(importe);
  const iva = vxRound(base * (t / 100));
  const total = vxRound(base + iva);
  return { base, iva, total, tarifa: t, incluido: false, unitBase: vxRound(p), unitFinal: vxRound(p * factor) };
}

function vxResumenIVA(items, fallbackPct = null){
  const pctDef = fallbackPct !== null ? Math.max(0, Number(fallbackPct) || 0) : vxTarifaClinica();
  let subtotal0 = 0, subtotalGrav = 0, ivaTotal = 0, total = 0;
  const tarifas = new Set();

  (items || []).forEach(it => {
    const precio = Number(it.price ?? it.precio ?? 0);
    const qty = Number(it.qty ?? it.cantidad ?? 1);
    const hasT = it.iva_tarifa !== undefined && it.iva_tarifa !== null && it.iva_tarifa !== "";
    const tarifa = hasT ? Math.max(0, Number(it.iva_tarifa) || 0) : pctDef;
    const incluido = hasT ? (tarifa > 0 && Boolean(it.iva_incluido)) : false;
    const r = vxCalcIVA(precio, tarifa, incluido, qty);
    if (r.tarifa > 0){
      subtotalGrav = vxRound(subtotalGrav + r.base);
      ivaTotal = vxRound(ivaTotal + r.iva);
      tarifas.add(r.tarifa);
    } else {
      subtotal0 = vxRound(subtotal0 + r.base);
    }
    total = vxRound(total + r.total);
  });

  const subtotal = vxRound(subtotal0 + subtotalGrav);
  const tarifaUnica = tarifas.size === 1 ? [...tarifas][0] : (tarifas.size === 0 ? 0 : null);
  return { subtotal0, subtotalGrav, subtotal, ivaTotal, total, tarifaUnica };
}

/* Obtiene el desglose fiscal real de una venta guardada (soporta ventas nuevas y heredadas) */
function vxDesgloseVenta(v){
  const items = vxItemsVenta(v);
  const subLegacy = Number(v?.subtotal || 0);
  const impLegacy = Number(v?.impuesto || 0);
  const pctLegacy = subLegacy > 0 ? vxRound(impLegacy / subLegacy * 100) : vxTarifaClinica();
  const tieneBD = v && v.subtotal_0 !== undefined && v.subtotal_0 !== null
    && v.subtotal_gravado !== undefined && v.subtotal_gravado !== null
    && (Number(v.subtotal_0) > 0 || Number(v.subtotal_gravado) > 0 || Number(v.total || 0) === 0);

  if (tieneBD){
    const subtotal0 = Number(v.subtotal_0 || 0);
    const subtotalGrav = Number(v.subtotal_gravado || 0);
    const ivaTotal = Number(v.iva_total ?? v.impuesto ?? 0);
    const subtotal = vxRound(subtotal0 + subtotalGrav);
    const total = Number(v.total ?? vxRound(subtotal + ivaTotal));
    const calc = vxResumenIVA(items, pctLegacy);
    const tarifaUnica = calc.tarifaUnica !== null
      ? calc.tarifaUnica
      : (subtotalGrav > 0 && ivaTotal > 0 ? vxRound(ivaTotal / subtotalGrav * 100) : null);
    return { subtotal0, subtotalGrav, subtotal, ivaTotal, total, tarifaUnica };
  }

  const sinTarifasEnItems = items.every(it => it.iva_tarifa === undefined || it.iva_tarifa === null || it.iva_tarifa === "");
  if (sinTarifasEnItems && v && (v.subtotal !== undefined || v.impuesto !== undefined)){
    return {
      subtotal0: impLegacy > 0 ? 0 : subLegacy,
      subtotalGrav: impLegacy > 0 ? subLegacy : 0,
      subtotal: subLegacy,
      ivaTotal: impLegacy,
      total: Number(v.total ?? vxRound(subLegacy + impLegacy)),
      tarifaUnica: impLegacy > 0 ? pctLegacy : 0
    };
  }
  return vxResumenIVA(items, pctLegacy);
}


/* Traduce un error de Supabase a un mensaje entendible */
function vxErrorLegible(e){
  const msg = String(e?.message || e?.details || e || "Error desconocido");
  const code = e?.code;
  const col = (msg.match(/column "([^"]+)"/) || [])[1];
  const tabla = (msg.match(/relation "([^"]+)"/) || msg.match(/table "([^"]+)"/) || [])[1];
  if (code === "23502") return `falta un dato obligatorio${col ? ` («${col}»${tabla ? ` de la tabla ${tabla}` : ""})` : ""}.`;
  if (code === "23505") return "ya existe un registro con ese número o valor único.";
  if (code === "42501" || /row-level security/i.test(msg)) return `Supabase no permite esta operación${tabla ? ` en ${tabla}` : ""} (revisa las políticas de seguridad).`;
  if (code === "22P02") return `un valor tiene un formato no válido (${msg}).`;
  return msg;
}
/* Ejecuta una acción asíncrona; si falla, avisa con el motivo en lugar de quedarse en silencio */
async function vxEjecutar(accion, fn){
  try { return await fn(); }
  catch (e){
    console.error(`[ventas] ${accion}:`, e);
    toast(`No se pudo ${accion}: ${vxErrorLegible(e)}`, true);
    return undefined;
  }
}
/* Convierte un manejador de formulario en uno que captura errores */
const vxSub = (accion, fn) => async e => { e.preventDefault(); await vxEjecutar(accion, () => fn(e)); };

/* ---------- Configuración vigente ---------- */
const vxCfg = () => state.config?.vx || normalizeVentasConfig({});
const vxVentasActivas = () => vxCfg().ventas_habilitadas;
const vxPosActivo = () => vxCfg().ventas_habilitadas && vxCfg().pos_habilitado;

/* Carga la configuración de ventas y las tablas nuevas cada vez que se sincroniza */
async function vxCargarExtras(){
  const id = activeClinicaId();
  if (!id) return;
  const clin = (state.clinicas || []).find(c => String(c.id) === String(id));
  state.config = state.config || {};
  state.config.vx = normalizeVentasConfig(ventasSource(clin, getClinicOverride(id)));
  try { state.turnos = await db.list("turnos_caja", "creado_en", false); } catch { state.turnos = []; }
  try { state.cargos = await db.list("recibo_items", "creado_en", false); } catch { state.cargos = []; }
}
const _vxSyncOriginal = syncAllData;
syncAllData = async function(...args){
  const r = await _vxSyncOriginal.apply(this, args);
  try { await vxCargarExtras(); } catch (e) { console.warn("vxCargarExtras:", e); }
  return r;
};

/* ---------- Habilitar / ocultar módulos ---------- */
function vxFiltrarMenu(groups){
  const cfg = vxCfg();
  groups.forEach(g => {
    g.items = g.items.filter(it =>
      !(it.id === "pos" && !vxPosActivo()) && !(it.id === "facturacion" && !cfg.ventas_habilitadas));
  });
}
function vxRutaPermitida(route){
  if (route === "pos") return vxPosActivo();
  if (route === "facturacion") return vxVentasActivas();
  return true;
}
function vxVistaBloqueada(){
  $("workspace").innerHTML = `
    <div class="card"><div class="card-body" style="text-align:center;padding:40px 20px">
      <h2 style="margin:0 0 8px">Este módulo está desactivado</h2>
      <p style="color:#64748b;margin:0 0 16px">Las ventas y facturación están deshabilitadas en la configuración de la clínica.</p>
      ${isAdmin() ? `<button class="btn pri" onclick="navTo('configuracion')">Ir a Configuración</button>` : ""}
    </div></div>`;
}
function vxIrA(route){ try { closeModal(); } catch {} navTo(route); }

/* ---------- Numeración de comprobantes ---------- */
/* Número de comprobante de una venta. Si la tabla solo guarda "numero_venta", se usa ese valor */
function vxNumeroDe(v){
  if (v?.numero_factura) return String(v.numero_factura);
  const nv = v?.numero_venta;
  if (nv === null || nv === undefined || nv === "") return "";
  if (typeof nv === "number" || /^\d+$/.test(String(nv))){
    const cfg = vxCfg();
    return `${state.config?.prefijo_factura ?? "FAC-"}${cfg.establecimiento}-${cfg.punto_emision}-${String(nv).padStart(9, "0")}`;
  }
  return String(nv);
}


function vxSiguienteNumero(){
  const cfg = vxCfg();
  const pref = state.config?.prefijo_factura ?? "FAC-";
  const base = `${pref}${cfg.establecimiento}-${cfg.punto_emision}-`;
  let max = cfg.secuencial_inicial - 1;
  (state.ventas || []).forEach(v => {
    const n = vxNumeroDe(v);
    if (n.startsWith(base)){
      const s = parseInt(n.slice(base.length), 10);
      if (s > max) max = s;
    }
  });
  return base + String(max + 1).padStart(9, "0");
}

/* ---------- Datos del emisor (Perfil fiscal) ---------- */
function vxEmisor(){
  const c = state.config || {};
  const base = {
    razon: c.nombre_clinica || "Clínica veterinaria", identificacion: c.nit_ruc || "",
    tipo: "", telefono: "", email: "", direccion: "", ciudad: ""
  };
  try {
    const id = activeClinicaId();
    const clin = (state.clinicas || []).find(x => String(x.id) === String(id)) || {};
    const f = fiscalFuente(clin, getClinicOverride(id));
    return {
      razon: f.razon_social || base.razon,
      identificacion: f.identificacion || base.identificacion,
      tipo: f.tipo_persona || "", telefono: f.telefono || "", email: f.email || "",
      direccion: f.direccion || "", ciudad: f.ciudad || ""
    };
  } catch (e){
    console.warn("vxEmisor: se usan los datos de Información general", e);   // el cobro nunca debe fallar por esto
    return base;
  }
}

function vxParseJSON(raw, fallback){
  if (raw == null || raw === "") return fallback;
  if (typeof raw === "object") return raw;
  try { return JSON.parse(raw); } catch { return fallback; }
}
function vxItemsVenta(v){
  const raw = vxParseJSON(v?.items ?? v?.items_json, []);
  return Array.isArray(raw) ? raw : [];
}
const vxEstadoVenta = v => v?.estado_pago || v?.estado || "Pagada";

/* ---------- Utilidades de impresión (moneda $, fecha dd/mm/aaaa, código de barras Code 39) ---------- */
function vxDinero(n, dec = 2){
  const num = Number(n);
  const val = Number.isFinite(num) ? num : 0;
  return (val < 0 ? "-$" : "$") + Math.abs(val).toFixed(dec);
}
function vxFechaSolo(iso){
  const d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) return "";
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}
function vxBarcodeSVG(texto, { height = 44, maxWidth = "72mm" } = {}){
  const limpio = String(texto || "").replace(/\D/g, "");
  if (!limpio) return "";
  const map = {
    "0": "NNNWWNWNN", "1": "WNNWNNNNW", "2": "NNWWNNNNW", "3": "WNWWNNNNN",
    "4": "NNNWWNNNW", "5": "WNNWWNNNN", "6": "NNWWWNNNN", "7": "NNNWNNWNW",
    "8": "WNNWNNWNN", "9": "NNWWNNWNN", "*": "NWNNWNWNN"
  };
  const seq = `*${limpio}*`;
  const qz = 10;
  let x = qz;
  let rects = "";
  for (let i = 0; i < seq.length; i++){
    const pat = map[seq[i]];
    for (let j = 0; j < pat.length; j++){
      const w = pat[j] === "W" ? 2 : 1;
      if (j % 2 === 0) rects += `<rect x="${x}" y="0" width="${w}" height="${height}" fill="#000"/>`;
      x += w;
    }
    if (i < seq.length - 1) x += 1;
  }
  const totalW = x + qz;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${height}" shape-rendering="crispEdges" style="width:100%;max-width:${maxWidth};height:${height}px;display:block;margin:4px auto 2px;background:#fff"><rect width="${totalW}" height="${height}" fill="#fff"/>${rects}</svg>`;
}

/* ---------- Impresión del comprobante ---------- */
/*function vxReciboHTML(v, { ticket = true } = {}){
  const emisorRaw = vxParseJSON(v.emisor_json, null);
  const emisor = (emisorRaw && typeof emisorRaw === "object" && !Array.isArray(emisorRaw))
    ? emisorRaw
    : vxEmisor();
  const items = vxItemsVenta(v);
  const cfg = vxCfg();
  const total = Number(v.total || 0), pagado = Number(v.pagado ?? total), saldo = Number(v.saldo ?? 0);
  const impNombre = state.config?.impuesto_nombre || "IVA";
  const pct = Number(v.subtotal) ? vxRound(Number(v.impuesto) / Number(v.subtotal) * 100) : Number(state.config?.impuesto_porcentaje || 0);
  const notas = cfg.notas_recibo || "";
  const idTxt = emisor.tipo === "Persona natural" ? "Identificación" : "RUC";

  const css = ticket
    ? `@page{size:80mm auto;margin:3mm}body{width:72mm;font:12px/1.35 "Courier New",monospace;color:#000;margin:0}
       .c{text-align:center}.r{text-align:right}h1{font-size:14px;margin:0 0 2px}table{width:100%;border-collapse:collapse}
       td{padding:1px 0;vertical-align:top}hr{border:0;border-top:1px dashed #000;margin:6px 0}`
    : `@page{size:A4;margin:16mm}body{font:13px/1.45 Arial,sans-serif;color:#111;margin:0}
       .c{text-align:center}.r{text-align:right}h1{font-size:20px;margin:0 0 2px}table{width:100%;border-collapse:collapse}
       td,th{padding:6px 4px;border-bottom:1px solid #ddd;text-align:left}th{background:#f3f4f6}hr{border:0;border-top:1px solid #ccc;margin:12px 0}`;

  const filas = items.map(it => ticket
    ? `<tr><td colspan="3">${esc(it.name)}</td></tr><tr><td>${it.qty} x ${money(it.price)}</td><td></td><td class="r">${money(it.price * it.qty)}</td></tr>`
    : `<tr><td>${esc(it.name)}</td><td class="r">${it.qty}</td><td class="r">${money(it.price)}</td><td class="r">${money(it.price * it.qty)}</td></tr>`).join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(vxNumeroDe(v))}</title><style>${css}</style></head><body>
    <div class="c">
      <h1>${esc(emisor.razon)}</h1>
      ${emisor.identificacion ? `<div>${idTxt}: ${esc(emisor.identificacion)}</div>` : ""}
      ${emisor.direccion ? `<div>${esc(emisor.direccion)}</div>` : ""}
      ${emisor.ciudad ? `<div>${esc(emisor.ciudad)}</div>` : ""}
      ${emisor.telefono ? `<div>Tel: ${esc(emisor.telefono)}</div>` : ""}
      ${emisor.email ? `<div>${esc(emisor.email)}</div>` : ""}
    </div>
    <hr>
    <div><strong>COMPROBANTE DE VENTA</strong></div>
    <div>Nº: ${esc(vxNumeroDe(v))}</div>
    <div>Fecha: ${esc(fechaHora(v.creado_en || new Date().toISOString()))}</div>
    <div>Cliente: ${esc(v.cliente_nombre || "Consumidor Final")}</div>
    ${v.cliente_identificacion ? `<div>Identificación: ${esc(v.cliente_identificacion)}</div>` : ""}
    ${v.mascota_nombre ? `<div>Paciente: ${esc(v.mascota_nombre)}</div>` : ""}
    <hr>
    <table>${ticket ? "" : `<thead><tr><th>Descripción</th><th class="r">Cant.</th><th class="r">P. unit.</th><th class="r">Total</th></tr></thead>`}
      <tbody>${filas}</tbody></table>
    <hr>
    <table>
      <tr><td>Subtotal</td><td class="r">${money(v.subtotal)}</td></tr>
      <tr><td>${esc(impNombre)} (${pct}%)</td><td class="r">${money(v.impuesto)}</td></tr>
      <tr><td><strong>TOTAL</strong></td><td class="r"><strong>${money(total)}</strong></td></tr>
      <tr><td>Forma de pago</td><td class="r">${esc(v.metodo_pago || "")}</td></tr>
      <tr><td>Pagado</td><td class="r">${money(pagado)}</td></tr>
      ${saldo > 0.004 ? `<tr><td><strong>Saldo pendiente</strong></td><td class="r"><strong>${money(saldo)}</strong></td></tr>` : ""}
    </table>
    <hr>
    ${notas ? `<div class="c">${esc(notas).replace(/\n/g, "<br>")}</div>` : ""}
    <div class="c" style="margin-top:6px;font-size:${ticket ? "10px" : "11px"};color:#555">Comprobante interno de venta, sin validez tributaria.</div>
  </body></html>`;
}
*/

function vxReciboHTML(v, { ticket = true } = {}){
  const emisorRaw = vxParseJSON(v.emisor_json, null);
  const emisor = (emisorRaw && typeof emisorRaw === "object" && !Array.isArray(emisorRaw))
    ? emisorRaw
    : vxEmisor();
  const items = vxItemsVenta(v);
/*
  const subtotal = Number(v.subtotal || 0);
  const impuesto = Number(v.impuesto || 0);
  const total = Number(v.total || 0);
  const pagado = Number(v.pagado ?? total);
  const saldo = Number(v.saldo ?? 0);
  const impNombre = state.config?.impuesto_nombre || "IVA";
  const pctCfg = Number(state.config?.impuesto_porcentaje ?? 15);
  const pct = subtotal > 0 ? vxRound(impuesto / subtotal * 100) : pctCfg;
  const etiquetaTarifaGrav = pct > 0 ? pct : (pctCfg > 0 ? pctCfg : 15);
  const tarifa0 = pct > 0 ? 0 : subtotal;
  const tarifaGravada = pct > 0 ? subtotal : 0;
*/
  const desglose = vxDesgloseVenta(v);
  const tarifa0 = desglose.subtotal0;
  const tarifaGravada = desglose.subtotalGrav;
  const subtotal = desglose.subtotal;
  const impuesto = desglose.ivaTotal;
  const total = desglose.total;
  const pagado = Number(v.pagado ?? total);
  const saldo = Number(v.saldo ?? 0);

  const impNombre = state.config?.impuesto_nombre || "IVA";
  const pctCfg = vxTarifaClinica();
  const etiquetaTarifaGrav = desglose.tarifaUnica > 0
    ? desglose.tarifaUnica
    : (desglose.tarifaUnica === null ? "grav." : pctCfg);
  const pctLabel = desglose.tarifaUnica === null
    ? "mixto"
    : (tarifaGravada > 0 ? desglose.tarifaUnica : 0);






  const metodoPago = String(v.metodo_pago || "Efectivo");
  const esEfectivo = vxNorm(metodoPago) === "efectivo";
  const rawRecibido = v.efectivo_recibido;
  const efectivoRecibido = (rawRecibido !== null && rawRecibido !== undefined && rawRecibido !== "")
    ? Number(rawRecibido)
    : pagado;
  const rawCambio = v.cambio;
  const cambio = (rawCambio !== null && rawCambio !== undefined && rawCambio !== "")
    ? Number(rawCambio)
    : (esEfectivo ? Math.max(0, efectivoRecibido - total) : 0);

  const clienteNombre = v.cliente_nombre || "Consumidor Final";
  const esCF = vxNorm(clienteNombre) === "consumidor final";
  const cedRuc = v.cliente_identificacion
    ? String(v.cliente_identificacion).trim()
    : (esCF ? "*".repeat(13) : "");

  const numero = vxNumeroDe(v);
  const fechaIso = v.creado_en || new Date().toISOString();
  const codigoInterno = numero.replace(/\D/g, "");
  const atendidoPor = (typeof perfil !== "undefined" && perfil?.nombre) ? perfil.nombre : "";

  const totalArticulos = items.reduce((s, it) => s + (Number(it.qty ?? it.cantidad ?? 1) || 0), 0);
  const totalArtFmt = Number.isInteger(totalArticulos) ? totalArticulos : vxRound(totalArticulos);

  const css = ticket
    ? `@page{size:80mm auto;margin:3mm}
       body{width:72mm;font:10.5px/1.35 "Courier New",monospace;color:#000;margin:0}
       .doc{width:100%}
       .c{text-align:center}.r{text-align:right}.b{font-weight:bold}
       h1{font-size:13px;margin:0 0 3px;text-transform:uppercase}
       table{width:100%;border-collapse:collapse}
       td,th{padding:2px 0;vertical-align:top}
       .items{table-layout:fixed;font-size:9px}
       .items th{border-bottom:1px dashed #000;padding:3px 0;text-align:left;font-weight:bold}
       .items th.r,.items td.r{text-align:right}
       .items th.c,.items td.c{text-align:center}
       .items td{padding:3px 1px;word-break:break-word}
       hr{border:0;border-top:1px dashed #000;margin:6px 0}`
    : `@page{size:A4;margin:16mm}
       body{font:12px/1.45 Arial,sans-serif;color:#111;margin:0}
       .doc{max-width:175mm;margin:0 auto}
       .c{text-align:center}.r{text-align:right}.b{font-weight:bold}
       h1{font-size:19px;margin:0 0 4px;text-transform:uppercase}
       table{width:100%;border-collapse:collapse}
       td,th{padding:4px 4px;vertical-align:top}
       .items th{border-top:1px solid #bbb;border-bottom:1px solid #bbb;background:#f3f4f6;text-align:left;padding:6px 4px}
       .items th.r,.items td.r{text-align:right}
       .items th.c,.items td.c{text-align:center}
       .items td{border-bottom:1px solid #eee;padding:6px 4px}
       hr{border:0;border-top:1px dashed #999;margin:10px 0}`;

  /*const filas = items.map(it => {
    const nombre = it.name ?? it.nombre ?? it.descripcion ?? "Ítem";
    const cant = Number(it.qty ?? it.cantidad ?? 1);
    const precio = Number(it.price ?? it.precio ?? 0);
    return `<tr>
      <td>${esc(nombre)}</td>
      <td class="c">${cant}</td>
      <td class="r">${vxDinero(precio, 4)}</td>
      <td class="r">${vxDinero(precio * cant, 3)}</td>
    </tr>`;
  }).join("");
  */
  const fallbackPctItem = desglose.tarifaUnica ?? pctCfg;
  const filas = items.map(it => {
    const nombre = it.name ?? it.nombre ?? it.descripcion ?? "Ítem";
    const cant = Number(it.qty ?? it.cantidad ?? 1);
    const precio = Number(it.price ?? it.precio ?? 0);
    const hasT = it.iva_tarifa !== undefined && it.iva_tarifa !== null && it.iva_tarifa !== "";
    const tarifaIt = hasT ? Math.max(0, Number(it.iva_tarifa) || 0) : fallbackPctItem;
    const incIt = hasT ? (tarifaIt > 0 && Boolean(it.iva_incluido)) : false;
    const calcIt = vxCalcIVA(precio, tarifaIt, incIt, cant);
    const tag = calcIt.tarifa === 0 && tarifaGravada > 0 ? " (0%)" : "";
    return `<tr>
      <td>${esc(nombre)}${tag}</td>
      <td class="c">${cant}</td>
      <td class="r">${vxDinero(calcIt.unitBase, 2)}</td>
      <td class="r">${vxDinero(calcIt.base, 2)}</td>
    </tr>`;
  }).join("");


  const labelPago = esEfectivo ? "EFECTIVO DOLARES:" : `PAGO ${esc(metodoPago.toUpperCase())}:`;

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(numero)}</title><style>${css}</style></head><body><div class="doc">
    <div class="c">
      <h1>* ${esc(emisor.razon)} *</h1>
      <div>DIRECCION SUCURSAL:</div>
      ${emisor.direccion ? `<div>${esc(emisor.direccion)}</div>` : ""}
      ${emisor.ciudad ? `<div>${esc(emisor.ciudad)}</div>` : ""}
      <div>RUC: ${esc(emisor.identificacion || "")}</div>
    </div>
    <hr>
    <table class="items">
      <colgroup>
        <col style="width:38%">
        <col style="width:16%">
        <col style="width:23%">
        <col style="width:23%">
      </colgroup>
      <thead>
        <tr>
          <th>DESCRIPCIÓN</th>
          <th class="c">CANTIDAD</th>
          <th class="r">PRE.UNI.</th>
          <th class="r">PRE.TOT</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>
    </table>
    <hr>
    <table>
      <tr><td>Tarifa 0:</td><td class="r">${vxDinero(tarifa0, 2)}</td></tr>
      <tr><td>Tarifa ${etiquetaTarifaGrav}:</td><td class="r">${vxDinero(tarifaGravada, 2)}</td></tr>
      <tr><td>Subtotal sin IVA</td><td class="r">${vxDinero(subtotal, 2)}</td></tr>
      <tr><td>${esc(impNombre)} (${pctLabel}${typeof pctLabel === "number" ? "%" : ""}):</td><td class="r">${vxDinero(impuesto, 2)}</td></tr>
      <tr class="b"><td>TOTAL:</td><td class="r">${vxDinero(total, 2)}</td></tr>
    </table>
    <hr>
    <table class="b">
      <tr><td>${labelPago}</td><td class="r">${vxDinero(efectivoRecibido, 2)}</td></tr>
      <tr><td>CAMBIO USD:</td><td class="r">${vxDinero(cambio, 2)}</td></tr>
      <tr><td>FORMA DE PAGO:</td><td class="r">${esc(metodoPago)}</td></tr>
      ${saldo > 0.004 ? `<tr><td>SALDO PENDIENTE:</td><td class="r">${vxDinero(saldo, 2)}</td></tr>` : ""}
    </table>
    <hr>
    <div>CLIENTE: ${esc(clienteNombre)}</div>
    <div>CED/RUC: ${esc(cedRuc)}</div>
    <hr>
    <div class="b">DETALLE DE FACTURA ELECTRONICA</div>
    <div>Nro: ${esc(numero)}</div>
    <div>Fecha Emisión: ${esc(vxFechaSolo(fechaIso))}</div>
    <div>Gran Contribuyente: </div>
    <div style="margin-top:6px">CLAVE DE ACCESO DOCUMENTO ELECTRONICO:</div>
    <div style="min-height:14px;word-break:break-all"></div>
    <hr>
    <div>ATENDIDO POR: ${esc(atendidoPor)}</div>
    <div>NUM. TOTAL ART. VENDIDOS: ${totalArtFmt}</div>
    <div>${esc(fechaHora(fechaIso))}</div>
    <div class="c" style="margin-top:8px">
      <div class="b">CODIGO INTERNO</div>
      ${vxBarcodeSVG(codigoInterno, { height: ticket ? 44 : 52, maxWidth: ticket ? "72mm" : "260px" })}
      <div style="letter-spacing:1px">${esc(codigoInterno)}</div>
    </div>
    <div class="c b" style="margin-top:8px">*** GRACIAS POR PREFERIRNOS ***</div>
  </div></body></html>`;
}

function vxImprimirHTML(html){
  document.getElementById("vx-print-frame")?.remove();
  const f = document.createElement("iframe");
  f.id = "vx-print-frame";
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open(); d.write(html); d.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch {} }, 250);
}
function vxImprimirRecibo(ventaId){
  const v = (state.ventas || []).find(x => String(x.id) === String(ventaId));
  if (!v) return;
  vxImprimirHTML(vxReciboHTML(v, { ticket: vxCfg().impresion_ticket }));
}

/* ---------- Turnos de caja ---------- */
const vxTurnoActivo = () =>
  (state.turnos || []).find(t => t.estado === "Abierto" && String(t.usuario_id) === String(perfil?.id)) || null;

function vxUsuarioAutorizadoCaja(){
  const cfg = vxCfg();
  if (!cfg.usar_turnos || !cfg.turnos_usuarios.length) return true;
  return cfg.turnos_usuarios.includes(String(perfil?.id)) || isSuperAdmin();
}
function vxRequisitoCaja(){
  if (!vxCfg().usar_turnos) return { ok: true };
  if (!vxUsuarioAutorizadoCaja())
    return { ok: false, msg: "No estás autorizado para usar turnos, cobrar ni registrar movimientos de caja." };
  if (!vxTurnoActivo())
    return { ok: false, abrir: true, msg: "Debes abrir un turno antes de cobrar o registrar movimientos de caja." };
  return { ok: true };
}
/* Valida y avisa; devuelve true si se puede operar */
function vxPuedeOperarCaja(){
  const r = vxRequisitoCaja();
  if (!r.ok) toast(r.msg, true);
  return r.ok;
}

async function vxRegistrarMovimiento({ tipo, concepto, monto, metodo_pago }){
  const t = vxCfg().usar_turnos ? vxTurnoActivo() : null;
  return db.insert("movimientos_caja", {
    tipo, concepto, monto: vxRound(monto), metodo_pago,
    ...(t ? { turno_id: String(t.id) } : {})
  });
}

function vxResumenTurno(t){
  const movs = (state.movimientosCaja || []).filter(m => String(m.turno_id) === String(t.id));
  const esEfectivo = m => vxNorm(m.metodo_pago) === "efectivo";
  const suma = (tipo, soloEf) => movs.filter(m => m.tipo === tipo && (!soloEf || esEfectivo(m)))
    .reduce((s, m) => s + Number(m.monto || 0), 0);
  const ingEf = suma("Ingreso", true), egrEf = suma("Egreso", true);
  return {
    ingEf, egrEf,
    ingTot: suma("Ingreso", false), egrTot: suma("Egreso", false),
    ventas: (state.ventas || []).filter(v => String(v.turno_id) === String(t.id)).length,
    esperado: vxRound(Number(t.monto_inicial || 0) + ingEf - egrEf)
  };
}

function openTurnoModal(){
  if (vxTurnoActivo()){ toast("Ya tienes un turno abierto.", true); return; }
  if (!vxUsuarioAutorizadoCaja()){ toast("No estás autorizado para usar turnos.", true); return; }
  openModal({
    title: "Abrir turno de caja",
    bodyHTML: `
      <form id="f-turno" class="form-grid">
        <div class="full"><label>Efectivo inicial en caja (${esc(state.config.moneda || "$")}) *</label>
          <input type="number" step="0.01" min="0" name="monto_inicial" value="0" required></div>
        <div class="full"><label>Notas (opcional)</label><input name="notas" maxlength="200"></div>
      </form>`,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button>
               <button type="submit" form="f-turno" class="btn pri">Abrir turno</button>`
  });
  $("f-turno").onsubmit = vxSub("abrir el turno", async e => {
    const fd = new FormData(e.target);
    await db.insert("turnos_caja", {
      usuario_id: String(perfil.id), usuario_nombre: perfil.nombre, estado: "Abierto",
      monto_inicial: vxRound(fd.get("monto_inicial")), notas: fd.get("notas") || "",
      abierto_en: new Date().toISOString()
    });
    log("Abrió turno de caja", "turnos_caja", `Inicial ${money(fd.get("monto_inicial"))}`);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Turno abierto.");
  });
}

function openCerrarTurnoModal(id){
  const t = (state.turnos || []).find(x => String(x.id) === String(id)) || vxTurnoActivo();
  if (!t) return;
  const r = vxResumenTurno(t);
  openModal({
    title: "Cerrar turno de caja",
    bodyHTML: `
      <div class="vx-turno-res">
        <div><span>Efectivo inicial</span><strong>${money(t.monto_inicial)}</strong></div>
        <div><span>Ingresos en efectivo</span><strong>${money(r.ingEf)}</strong></div>
        <div><span>Egresos en efectivo</span><strong>-${money(r.egrEf)}</strong></div>
        <div class="tot"><span>Efectivo esperado</span><strong>${money(r.esperado)}</strong></div>
        <div><span>Ventas del turno</span><strong>${r.ventas}</strong></div>
        <div><span>Total cobrado (todos los métodos)</span><strong>${money(r.ingTot)}</strong></div>
      </div>
      <form id="f-cierre" class="form-grid" style="margin-top:14px">
        <div class="full"><label>Efectivo contado en caja (${esc(state.config.moneda || "$")}) *</label>
          <input type="number" step="0.01" min="0" name="monto_contado" id="cierre-contado" required></div>
        <div class="full"><div id="cierre-dif" class="cl-field-help"></div></div>
        <div class="full"><label>Notas (opcional)</label><input name="notas" maxlength="200"></div>
      </form>`,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button>
               <button type="submit" form="f-cierre" class="btn pri">Cerrar turno</button>`
  });
  const pintarDif = () => {
    const v = $("cierre-contado").value;
    const d = vxRound(Number(v) - r.esperado);
    $("cierre-dif").innerHTML = v === "" ? "" :
      d === 0 ? "Caja cuadrada." :
      `Diferencia: <strong style="color:${d < 0 ? "#b91c1c" : "#b45309"}">${d > 0 ? "+" : ""}${money(d)}</strong> (${d < 0 ? "faltante" : "sobrante"})`;
  };
  $("cierre-contado").oninput = pintarDif;
  $("f-cierre").onsubmit = vxSub("cerrar el turno", async e => {
    const fd = new FormData(e.target);
    const contado = vxRound(fd.get("monto_contado"));
    await db.update("turnos_caja", t.id, {
      estado: "Cerrado", cerrado_en: new Date().toISOString(),
      monto_esperado: r.esperado, monto_contado: contado, diferencia: vxRound(contado - r.esperado),
      notas: [t.notas, fd.get("notas")].filter(Boolean).join(" · ")
    });
    log("Cerró turno de caja", "turnos_caja", `Esperado ${money(r.esperado)} · contado ${money(contado)}`);
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Turno cerrado.");
  });
}

/* ---------- Abonos a ventas con saldo pendiente ---------- */
function openAbonoModal(ventaId){
  const v = (state.ventas || []).find(x => String(x.id) === String(ventaId));
  if (!v) return;
  if (!vxPuedeOperarCaja()) return;
  const saldo = vxRound(v.saldo ?? Math.max(0, Number(v.total) - Number(v.pagado ?? v.total)));
  openModal({
    title: `Registrar abono · ${vxNumeroDe(v)}`,
    bodyHTML: `
      <p style="margin:0 0 12px">Cliente: <strong>${esc(v.cliente_nombre)}</strong> · Saldo pendiente: <strong>${money(saldo)}</strong></p>
      <form id="f-abono" class="form-grid">
        <div><label>Monto (${esc(state.config.moneda || "$")}) *</label>
          <input type="number" step="0.01" min="0.01" max="${saldo}" name="monto" value="${saldo}" required></div>
        <div><label>Método</label><select name="metodo_pago">${vxMetodosPago().map(m => `<option>${esc(m)}</option>`).join("")}</select></div>
      </form>`,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button>
               <button type="submit" form="f-abono" class="btn pri">Registrar abono</button>`
  });
  $("f-abono").onsubmit = vxSub("registrar el abono", async e => {
    const fd = new FormData(e.target);
    const monto = vxRound(fd.get("monto"));
    if (monto <= 0 || monto > saldo + 0.004){ toast(`El abono debe ser mayor a 0 y no superar ${money(saldo)}.`, true); return; }
    const pagado = vxRound(Number(v.pagado ?? 0) + monto);
    const nuevoSaldo = vxRound(Number(v.total) - pagado);
    const estadoNuevo = nuevoSaldo <= 0.004 ? "Pagada" : "Pendiente de pago";
    await db.update("ventas", v.id, {
      pagado, saldo: Math.max(0, nuevoSaldo), estado_pago: estadoNuevo, estado: estadoNuevo
    });
    await vxRegistrarMovimiento({ tipo: "Ingreso", concepto: `Abono ${vxNumeroDe(v)} (${v.cliente_nombre})`, monto, metodo_pago: fd.get("metodo_pago") });
    log("Registró abono", "ventas", `${vxNumeroDe(v)} - ${money(monto)}`);
    closeModal();
    await syncAllData();
    renderSaas();
    toast(nuevoSaldo <= 0.004 ? "Venta saldada por completo." : `Abono registrado. Saldo: ${money(nuevoSaldo)}`);
  });
}
const vxMetodosPago = () =>
  (state.config?.metodos_pago || "Efectivo,Tarjeta,Transferencia").split(",").map(m => m.trim()).filter(Boolean);

/* ---------- Confirmación de entrega (Picking) y devoluciones ---------- */
function vxVentaTieneProductos(items){ return (items || []).some(i => i.type === "producto"); }

async function vxConfirmarEntrega(ventaId){
  if (!vxUsuarioAutorizadoCaja()){ toast("No estás autorizado para confirmar entregas.", true); return; }
  await vxEjecutar("confirmar la entrega", async () => {
    await db.update("ventas", ventaId, { entrega_estado: "Entregada" });
    log("Confirmó entrega", "ventas", String(ventaId));
    await syncAllData();
    renderSaas();
    toast("Entrega confirmada.");
  });
}

async function vxDevolverVenta(ventaId){
  const v = (state.ventas || []).find(x => String(x.id) === String(ventaId));
  if (!v || vxEstadoVenta(v) === "Devuelta") return;
  if (!vxUsuarioAutorizadoCaja()){ toast("No estás autorizado para registrar devoluciones.", true); return; }
  const pagado = Number(v.pagado ?? v.total ?? 0);
  if (pagado > 0 && !vxPuedeOperarCaja()) return;
  if (!confirm(`¿Registrar la devolución de ${vxNumeroDe(v)}? Se restituirá el stock${pagado > 0 ? ` y se registrará un egreso de ${money(pagado)}` : ""}.`)) return;

  await vxEjecutar("registrar la devolución", async () => {
  const items = vxItemsVenta(v);
  for (const it of items){
    if (it.type !== "producto") continue;
    const prod = (state.productos || []).find(p => String(p.id) === String(it.id));
    if (!prod) continue;
    await db.update("productos", prod.id, { existencias: Number(prod.existencias || 0) + Number(it.qty || 0) });
    await db.insert("movimientos_inventario", {
      producto_id: prod.id, producto_nombre: prod.nombre, tipo: "Entrada Devolución",
      cantidad: it.qty, motivo: `Devolución ${vxNumeroDe(v)}`
    });
  }
  if (pagado > 0){
    await vxRegistrarMovimiento({ tipo: "Egreso", concepto: `Devolución ${vxNumeroDe(v)} (${v.cliente_nombre})`, monto: pagado, metodo_pago: v.metodo_pago || "Efectivo" });
  }
  await db.update("ventas", v.id, { estado_pago: "Devuelta", estado: "Devuelta", entrega_estado: "Devuelta", saldo: 0 });
  log("Registró devolución", "ventas", vxNumeroDe(v));
  await syncAllData();
  renderSaas();
  toast("Devolución registrada.");
  });
}

/* ---------- Formularios vinculados: cargos pendientes por cobrar ---------- */
const vxCargosPendientes = () => (state.cargos || []).filter(c => c.estado === "Pendiente");

function vxBuscarProducto(nombre){
  const n = vxNorm(nombre);
  if (n.length < 2) return null;
  return (state.productos || []).find(p => {
    const pn = vxNorm(p.nombre);
    return pn === n || (n.length >= 3 && pn.includes(n)) || (pn.length >= 3 && n.includes(pn));
  }) || null;
}
function vxBuscarProc(nombre, catRe){
  const n = vxNorm(nombre);
  const lista = state.procedimientos || [];
  let p = n.length >= 2 ? lista.find(x => {
    const pn = vxNorm(x.nombre);
    return pn === n || (n.length >= 3 && pn.includes(n)) || (pn.length >= 3 && n.includes(pn));
  }) : null;
  if (!p && catRe) p = lista.find(x => catRe.test(vxNorm(x.categoria)));
  return p || null;
}
function vxFormExamen(reg){
  return /eco|rayos|\brx\b|radiograf|tomograf|resonanc|ultraso|imagen/.test(vxNorm(reg?.tipo_examen))
    ? "imagenologia" : "laboratorio";
}

const vxPrecioConsulta = () => Number(state.config?.precio_consulta) || 0;

/* Precio vigente de un cargo: los de consulta que quedaron en $0 toman el precio actual de la configuración */
function vxPrecioCargo(c){
  const p = Number(c.precio) || 0;
  return (p <= 0 && c.origen === "consultas" && vxPrecioConsulta() > 0) ? vxPrecioConsulta() : p;
}

/* Convierte un registro clínico en un cargo (descripción, tipo, precio, cantidad) */
function vxResolverItem(form, reg){
  const prod = n => { const p = vxBuscarProducto(n); return p && { tipo: "producto", ref_id: p.id, precio: Number(p.precio_venta || 0) }; };
  const proc = (n, re) => { const p = vxBuscarProc(n, re); return p && Number(p.precio) > 0 && { tipo: "servicio", ref_id: p.id, precio: Number(p.precio), nombreCat: p.nombre }; };
  let desc = "", hit = null, cantidad = 1;

  switch (form){
    case "consultas":
      desc = `Consulta: ${reg.motivo || "médica"}`;
      /* Manda el "Precio de consulta" de la configuración; el catálogo solo si ese precio está vacío */
      hit = vxPrecioConsulta() > 0
        ? { tipo: "servicio", ref_id: "", precio: vxPrecioConsulta() }
        : proc("", /consulta/);
      break;
    case "vacunaciones":
      desc = `Vacuna: ${reg.vacuna || ""}`;
      hit = prod(reg.vacuna) || proc(reg.vacuna, /vacun|preventiv/); break;
    case "formulas":
      desc = `Medicamento: ${reg.medicamento || ""}`;
      hit = prod(reg.medicamento); break;
    case "desparasitaciones":
      desc = `Desparasitación: ${reg.producto || ""}`;
      hit = prod(reg.producto); break;
    case "cirugias":
      desc = `Cirugía: ${reg.procedimiento || ""}`;
      hit = proc(reg.procedimiento, /cirug/); break;
    case "laboratorio":
      desc = `Examen: ${reg.tipo_examen || ""}`;
      hit = proc(reg.tipo_examen, /laborat/); break;
    case "imagenologia":
      desc = `Imagenología: ${reg.tipo_examen || ""}`;
      hit = proc(reg.tipo_examen, /imagen/); break;
    case "procedimientos":
      desc = `Procedimiento: ${reg.nombre_procedimiento || ""}`;
      hit = proc(reg.nombre_procedimiento, null); break;
    case "hospitalizaciones":
      cantidad = Math.max(1, Number(reg.dias) || 1);
      desc = `Hospitalización (${cantidad} día${cantidad > 1 ? "s" : ""})`;
      hit = proc("hospital", /hospital/); break;
  }
  return {
    descripcion: desc.trim(),
    tipo: hit?.tipo || "servicio",
    ref_id: hit?.ref_id ? String(hit.ref_id) : "",
    cantidad,
    precio: hit ? hit.precio : 0,
    sinPrecio: !hit
  };
}

async function vxVincularARecibo(form, reg, mascotaId, sufijo = "", forzar = false){
  try {
    const cfg = vxCfg();
    if (!cfg.ventas_habilitadas || (!forzar && !cfg.formularios_vinculados?.[form])) return;
    const m = (state.mascotas || []).find(x => String(x.id) === String(mascotaId));
    if (!m) return;
    const it = vxResolverItem(form, reg || {});
    await db.insert("recibo_items", {
      mascota_id: String(m.id), mascota_nombre: m.nombre, propietario_nombre: m.duenio_nombre || "",
      origen: form, descripcion: it.descripcion + sufijo, tipo: it.tipo, ref_id: it.ref_id,
      cantidad: it.cantidad, precio: vxRound(it.precio), estado: "Pendiente"
    });
    setTimeout(() => toast(it.sinPrecio
      ? `Cargo pendiente creado para ${m.duenio_nombre || m.nombre} (sin precio en el catálogo; defínelo en el POS).`
      : `Cargo pendiente agregado para ${m.duenio_nombre || m.nombre}.`), 1500);
  } catch (e) { console.warn("vxVincularARecibo:", e); }
}

async function vxVincularHospitalizacion(hospId){
  try {
    const cfg = vxCfg();
    if (!cfg.ventas_habilitadas || !cfg.formularios_vinculados?.hospitalizaciones) return;
    const h = (state.hospitalizaciones || []).find(x => String(x.id) === String(hospId));
    if (!h) return;
    if ((state.cargos || []).some(c => c.origen === "hospitalizaciones" && String(c.descripcion).includes(`#${h.id}`))) return;
    const dias = Math.max(1, Math.ceil((Date.now() - new Date(h.fecha_ingreso).getTime()) / 86400000));
    await vxVincularARecibo("hospitalizaciones", { dias }, h.mascota_id, ` #${h.id}`);
  } catch (e) { console.warn("vxVincularHospitalizacion:", e); }
}

/* Cargos agrupados por propietario (para el panel del POS) */
function vxCargosAgrupados(){
  const grupos = new Map();
  vxCargosPendientes().forEach(c => {
    const k = vxNorm(c.propietario_nombre) || "(sin propietario)";
    if (!grupos.has(k)) grupos.set(k, { propietario: c.propietario_nombre || "Sin propietario", items: [] });
    grupos.get(k).items.push(c);
  });
  return [...grupos.values()];
}
