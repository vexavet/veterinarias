/* ============ PESTAÑA "VENTAS E INVENTARIO" ============
   Archivo: js/components/clinic-ventas.js
   - normalizeVentasConfig(src)      → valores por defecto + lo guardado
   - renderVentasTabHTML(...)        → HTML de la pestaña
   - initClinicVentas(prefix, ...)   → eventos (desplegable de usuarios, vista previa de numeración)
   - extractVentasFromForm(formEl)   → lee y valida lo que se guarda en clinicas.config_ventas
   Depende de: agMultiSelectHTML / agSwitchHTML / agResumen (clinic-agenda.js)
*/

/* Formularios clínicos que pueden generar cargos en el recibo */
const VX_FORMULARIOS = [
  { k: "consultas",         n: "Consultas",                 d: "Cada consulta registrada se agrega como servicio al recibo (catálogo de Procedimientos, categoría Consulta)." },
  { k: "vacunaciones",      n: "Vacunaciones",              d: "La vacuna aplicada se agrega como producto o servicio al recibo." },
  { k: "formulas",          n: "Fórmulas médicas",          d: "Cada medicamento prescrito se agrega como producto al recibo." },
  { k: "desparasitaciones", n: "Desparasitaciones",         d: "El producto usado en la desparasitación se agrega como producto al recibo." },
  { k: "hospitalizaciones", n: "Hospitalizaciones",         d: "Al dar el alta médica se agrega al recibo; la cantidad se calcula en días." },
  { k: "cirugias",          n: "Cirugías",                  d: "Cada cirugía se agrega como servicio al recibo (catálogo, categoría Cirugía). Los insumos no se agregan solos." },
  { k: "laboratorio",       n: "Exámenes de laboratorio",   d: "Cada examen de laboratorio se agrega como servicio al recibo." },
  { k: "imagenologia",      n: "Imagenología",              d: "Cada estudio de imagen (ecografía, rayos X, etc.) se agrega como servicio al recibo." },
  { k: "procedimientos",    n: "Procedimientos del paciente", d: "Cada procedimiento registrado a un paciente (incluye peluquería y spa) se agrega como servicio al recibo." }
];

/* ---------- Valores por defecto ---------- */
function ventasDefaults(){
  return {
    ventas_habilitadas: true,
    pos_habilitado: true,
    establecimiento: "001",
    punto_emision: "001",
    secuencial_inicial: 1,
    usar_turnos: false,
    turnos_usuarios: [],
    prevenir_saldo_pendiente: false,
    impresion_ticket: true,
    notas_recibo: "",
    permitir_sobreventa: false,
    confirmacion_entrega: false,
    formularios_vinculados: {
      consultas: true, vacunaciones: true, formulas: true, desparasitaciones: true,
      hospitalizaciones: false, cirugias: true, laboratorio: true, imagenologia: false, procedimientos: true
    }
  };
}

function normalizeVentasConfig(src){
  const d = ventasDefaults();
  const o = (src && typeof src === "object") ? src : {};
  const pad3 = v => String(v ?? "").replace(/\D/g, "").slice(0, 3).padStart(3, "0");
  return {
    ventas_habilitadas: o.ventas_habilitadas ?? d.ventas_habilitadas,
    pos_habilitado: o.pos_habilitado ?? d.pos_habilitado,
    establecimiento: o.establecimiento ? pad3(o.establecimiento) : d.establecimiento,
    punto_emision: o.punto_emision ? pad3(o.punto_emision) : d.punto_emision,
    secuencial_inicial: Math.max(1, parseInt(o.secuencial_inicial, 10) || d.secuencial_inicial),
    usar_turnos: o.usar_turnos ?? d.usar_turnos,
    turnos_usuarios: Array.isArray(o.turnos_usuarios) ? o.turnos_usuarios.map(String) : d.turnos_usuarios,
    prevenir_saldo_pendiente: o.prevenir_saldo_pendiente ?? d.prevenir_saldo_pendiente,
    impresion_ticket: o.impresion_ticket ?? d.impresion_ticket,
    notas_recibo: typeof o.notas_recibo === "string" ? o.notas_recibo : d.notas_recibo,
    permitir_sobreventa: o.permitir_sobreventa ?? d.permitir_sobreventa,
    confirmacion_entrega: o.confirmacion_entrega ?? d.confirmacion_entrega,
    formularios_vinculados: { ...d.formularios_vinculados, ...(o.formularios_vinculados || {}) }
  };
}

/* Origen de los datos: la base de datos manda; lo local es respaldo */
function ventasSource(data, ov){
  return { ...(ov?.config_ventas || {}), ...((data && data.config_ventas) || {}) };
}

/* ---------- HTML ---------- */
function renderVentasTabHTML({ prefix, data, ov, dis = "", imp = {} }){
  const cfg = normalizeVentasConfig(ventasSource(data, ov));

  const cid = (data === undefined || data === null) ? activeClinicaId() : data.id;
  const staff = (state.perfiles || [])
    .filter(p => cid != null && String(p.clinica_id) === String(cid) && p.rol !== ROL_SUPER)
    .map(p => ({ value: String(p.id), label: p.nombre || p.usuario || p.email || "Usuario" }));
  const emptyStaff = cid == null
    ? "Guarda la clínica primero y luego asigna usuarios."
    : "Aún no hay usuarios en esta clínica.";

  const prefijo = imp.prefijo ?? "FAC-";
  const sw = (attr, on, texto) => agSwitchHTML(attr, on, dis, texto);

  return `
    <div data-vx-root>

      <!-- 1. VENTAS, RECIBOS Y FACTURA -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Ventas, recibos y factura:</h4></div>
        <div class="cl-field-row">
          <label>Habilitar</label>
          <div>${sw("data-vx-ventas", cfg.ventas_habilitadas,
            "Habilita los controles para emisión de recibos y facturas. Si se desactiva, se ocultan Punto de Venta y Facturación.")}</div>
        </div>
      </div>

      <!-- 2. PUNTO DE VENTA Y NUMERACIÓN -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Punto de venta y numeración:</h4></div>
        <div class="cl-field-row">
          <label>Habilitar POS</label>
          <div>
            ${sw("data-vx-pos", cfg.pos_habilitado, "Habilita el Punto de Venta (POS) para cobrar en mostrador.")}
            <div style="margin-top:10px">
              <button type="button" class="btn sm" onclick="vxIrA('pos')"><i data-lucide="shopping-cart" style="width:14px;height:14px"></i> Ir al POS</button>
            </div>
          </div>
        </div>
        <div class="cl-field-row">
          <label>Numeración de comprobantes</label>
          <div>
            <div class="vx-num">
              <label><span>Prefijo</span><input name="prefijo_factura" data-vx-prefijo maxlength="8" value="${esc(prefijo)}" ${dis}></label>
              <label><span>Establecimiento</span><input data-vx-est maxlength="3" inputmode="numeric" value="${esc(cfg.establecimiento)}" ${dis}></label>
              <label><span>Punto de emisión</span><input data-vx-punto maxlength="3" inputmode="numeric" value="${esc(cfg.punto_emision)}" ${dis}></label>
              <label><span>Secuencial inicial</span><input data-vx-sec type="number" min="1" step="1" value="${esc(cfg.secuencial_inicial)}" ${dis}></label>
            </div>
            <div class="cl-field-help">Próximo comprobante: <strong data-vx-preview></strong></div>
          </div>
        </div>
      </div>

      <!-- 3. TURNOS -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading">
          <h4>Turnos:</h4>
          <p class="cl-sec-sub">Un turno registra los ingresos y egresos de un usuario, y permite hacer el cierre de caja.</p>
        </div>
        <div class="cl-field-row">
          <label>Usar turnos</label>
          <div>${sw("data-vx-turnos", cfg.usar_turnos,
            "Al habilitarse, los usuarios deberán tener un turno abierto para cobrar, registrar ingresos y egresos.")}</div>
        </div>
        <div class="cl-field-row">
          <label>Usuarios autorizados</label>
          <div>
            ${agMultiSelectHTML({ items: staff, selected: cfg.turnos_usuarios, attr: "data-vx-user",
              placeholder: "Selecciona usuarios", dis, emptyMsg: emptyStaff })}
            <div class="cl-field-help">Solo los usuarios seleccionados podrán usar turnos, cobrar y registrar ingresos y egresos. Vacío = todos.</div>
          </div>
        </div>
      </div>

      <!-- 4. RECIBOS -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Recibos:</h4></div>
        <div class="cl-field-row">
          <label>Prevenir cierre con saldo pendiente</label>
          <div>${sw("data-vx-saldo", cfg.prevenir_saldo_pendiente,
            "Cuando está activo, no se podrán cerrar ventas con saldo pendiente: el cobro debe ser por el total. Si está inactivo, se permiten pagos parciales y abonos posteriores.")}</div>
        </div>
        <div class="cl-field-row">
          <label>Impresión ticket</label>
          <div>${sw("data-vx-ticket", cfg.impresion_ticket,
            "Usar formato compatible con impresoras térmicas (ticket de 80 mm). Si está inactivo, se imprime en hoja A4.")}</div>
        </div>
        <div class="cl-field-row">
          <label>Notas</label>
          <div>
            <textarea data-vx-notas maxlength="400" ${dis}>${esc(cfg.notas_recibo)}</textarea>
            <div class="cl-field-help">Texto a pie de página por defecto en los recibos impresos.</div>
          </div>
        </div>
      </div>

      <!-- 5. INVENTARIO -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Inventario:</h4></div>
        <div class="cl-field-row">
          <label>Permitir sobreventa</label>
          <div>${sw("data-vx-sobreventa", cfg.permitir_sobreventa,
            "Al habilitarse permite vender más unidades de las disponibles, generando existencias negativas en el inventario.")}</div>
        </div>
        <div class="cl-field-row">
          <label>Confirmación de entrega (Picking)</label>
          <div>${sw("data-vx-picking", cfg.confirmacion_entrega,
            "Mientras esté habilitado, las ventas con productos quedan pendientes de entrega: un usuario autorizado debe confirmar la entrega o registrar la devolución.")}</div>
        </div>
        <div class="cl-field-row">
          <label>Métodos de pago aceptados</label>
          <div>
            <input name="metodos_pago" value="${esc(imp.metodos ?? "Efectivo, Tarjeta, Transferencia")}" ${dis}>
            <div class="cl-field-help">Separados por coma.</div>
          </div>
        </div>
        <div class="cl-field-row">
          <label>Días de antelación de alerta de vencimiento</label>
          <div><input type="number" min="1" name="alerta_stock_dias" value="${esc(imp.alertaStock ?? 30)}" ${dis}></div>
        </div>
      </div>

      <!-- 6. FORMULARIOS VINCULADOS -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading">
          <h4>Formularios vinculados:</h4>
          <p class="cl-sec-sub">Al vincular un formulario, cada registro nuevo agrega sus elementos como cargos pendientes del propietario. En el POS se cobran con un clic.</p>
        </div>
        <div class="cl-field-row">
          <label></label>
          <div class="vx-forms">
            <div class="vx-forms-head"><span>Formulario</span><span>Vinculado</span></div>
            ${VX_FORMULARIOS.map(f => `
              <div class="vx-forms-row">
                <div><strong>${f.n}</strong><small>${f.d}</small></div>
                ${agSwitchHTML(`data-vx-form="${f.k}"`, Boolean(cfg.formularios_vinculados[f.k]), dis, "", "vx-form-sw")}
              </div>`).join("")}
          </div>
        </div>
        <div class="cl-field-row">
          <label></label>
          <div class="vx-info">
            <p>Los productos, servicios, cantidades en inventario y reglas de impuestos se gestionan en el menú “Comercial y Caja”.</p>
            <div class="fila">
              <button type="button" class="btn sm" onclick="vxIrA('facturacion')"><i data-lucide="receipt" style="width:14px;height:14px"></i> Ventas y facturas</button>
              <button type="button" class="btn sm" onclick="vxIrA('inventario')"><i data-lucide="package" style="width:14px;height:14px"></i> Productos y servicios</button>
            </div>
          </div>
        </div>
      </div>

    </div>`;
}

/* ---------- Eventos de la pestaña ---------- */
function vxNumeroEjemplo(prefijo, est, punto, sec){
  const p3 = v => String(v || "").replace(/\D/g, "").slice(0, 3).padStart(3, "0");
  return `${prefijo || ""}${p3(est)}-${p3(punto)}-${String(Math.max(1, parseInt(sec, 10) || 1)).padStart(9, "0")}`;
}

function initClinicVentas(prefix, { disabled = false } = {}){
  const panel = document.querySelector(`[data-${prefix}-panel="ventas"]`);
  if (!panel) return;

  /* Cierre de desplegables al hacer clic fuera (reutiliza la bandera de la pestaña Agenda) */
  if (typeof agDocBound !== "undefined" && !agDocBound){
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
    const tgl = e.target.closest("[data-ag-toggle]");
    if (!tgl || tgl.disabled) return;
    const dd = tgl.parentElement.querySelector("[data-ag-dd]");
    const abrir = dd.hidden;
    panel.querySelectorAll("[data-ag-dd]").forEach(x => { x.hidden = true; });
    dd.hidden = !abrir;
  });
  panel.addEventListener("change", e => {
    const wrap = e.target.closest(".cl-ms-wrap");
    if (wrap && e.target.matches("input[type=checkbox]")) refreshSummary(wrap);
  });

  /* Vista previa del próximo número */
  const prev = panel.querySelector("[data-vx-preview]");
  const pintar = () => {
    if (!prev) return;
    prev.textContent = vxNumeroEjemplo(
      panel.querySelector("[data-vx-prefijo]")?.value,
      panel.querySelector("[data-vx-est]")?.value,
      panel.querySelector("[data-vx-punto]")?.value,
      panel.querySelector("[data-vx-sec]")?.value);
  };
  panel.addEventListener("input", e => {
    if (e.target.matches("[data-vx-prefijo],[data-vx-est],[data-vx-punto],[data-vx-sec]")) pintar();
  });
  pintar();
  icons();
}

/* ---------- Lectura y validación al guardar ---------- */
function extractVentasFromForm(formEl){
  const root = formEl.querySelector("[data-vx-root]");
  if (!root) return { error: "", config: undefined };

  const val = s => (root.querySelector(s)?.value || "").trim();
  const chk = s => Boolean(root.querySelector(s)?.checked);

  let error = "";
  const est = val("[data-vx-est]").replace(/\D/g, "");
  const punto = val("[data-vx-punto]").replace(/\D/g, "");
  const sec = parseInt(val("[data-vx-sec]"), 10);

  if (!est || est.length > 3) error = "El establecimiento debe tener de 1 a 3 dígitos (por ejemplo 001).";
  else if (!punto || punto.length > 3) error = "El punto de emisión debe tener de 1 a 3 dígitos (por ejemplo 001).";
  else if (!sec || sec < 1) error = "El secuencial inicial debe ser un número mayor o igual a 1.";

  const formularios = {};
  VX_FORMULARIOS.forEach(f => { formularios[f.k] = chk(`[data-vx-form="${f.k}"]`); });

  return {
    error,
    config: {
      ventas_habilitadas: chk("[data-vx-ventas]"),
      pos_habilitado: chk("[data-vx-pos]"),
      establecimiento: est.padStart(3, "0"),
      punto_emision: punto.padStart(3, "0"),
      secuencial_inicial: sec || 1,
      usar_turnos: chk("[data-vx-turnos]"),
      turnos_usuarios: [...root.querySelectorAll("[data-vx-user]:checked")].map(c => c.value),
      prevenir_saldo_pendiente: chk("[data-vx-saldo]"),
      impresion_ticket: chk("[data-vx-ticket]"),
      notas_recibo: val("[data-vx-notas]"),
      permitir_sobreventa: chk("[data-vx-sobreventa]"),
      confirmacion_entrega: chk("[data-vx-picking]"),
      formularios_vinculados: formularios
    }
  };
}
