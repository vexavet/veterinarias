/* ============ 10. PUNTO DE VENTA (POS) ============
   Archivo: js/modules/pos.js  (reemplaza al anterior)
   Usa las reglas de js/services/ventas-rules.js
*/

state.posDraft = state.posDraft || { cliente: "", ident: "", pet: "", pago: "", pagado: "" };

function posGuardarBorrador(){
  const g = id => $(id)?.value;
  state.posDraft = {
    cliente: g("pos-cliente") ?? state.posDraft.cliente,
    ident: g("pos-ident") ?? state.posDraft.ident,
    pet: g("pos-pet") ?? state.posDraft.pet,
    pago: g("pos-pago") ?? state.posDraft.pago,
    pagado: state.posDraft.pagado          // solo cambia cuando el usuario escribe el monto
  };
}

function addToCart(item){
  if (item.type === "producto" && !vxCfg().permitir_sobreventa){
    const prod = state.productos.find(p => String(p.id) === String(item.id));
    const enCarro = state.cart.find(c => c.key === item.key)?.qty || 0;
    if (prod && enCarro + 1 > Number(prod.existencias || 0)){
      toast(`Stock insuficiente de ${prod.nombre} (disponible: ${prod.existencias}).`, true);
      return;
    }
  }
  posGuardarBorrador();
  state.posDraft.pagado = "";
  const ex = state.cart.find(c => c.key === item.key);
  if (ex) ex.qty += 1;
  else state.cart.push({ ...item, qty: 1 });
  renderSaas();
}
function addProcToPOS(procId){
  const p = state.procedimientos.find(x => String(x.id) === String(procId));
  if (!p) return;
  /*addToCart({ key: "proc-" + p.id, type: "servicio", id: p.id, name: p.nombre, price: Number(p.precio || 0) });*/
  addToCart({
    key: "proc-" + p.id, type: "servicio", id: p.id, name: p.nombre,
    price: Number(p.precio || 0), iva_tarifa: vxTarifaClinica(), iva_incluido: false
  });
  navTo("pos");
  toast(`Añadido al POS: ${p.nombre}`);
}

/* Cambia la cantidad de una línea respetando el stock (salvo que se permita sobreventa) */
function posCambiarCantidad(idx, delta){
  const it = state.cart[idx];
  if (!it) return;
  const nueva = Math.max(1, it.qty + delta);
  if (delta > 0 && it.type === "producto" && !vxCfg().permitir_sobreventa){
    const prod = state.productos.find(p => String(p.id) === String(it.id));
    if (prod && nueva > Number(prod.existencias || 0)){
      toast(`Stock insuficiente de ${prod.nombre} (disponible: ${prod.existencias}).`, true);
      return;
    }
  }
  posGuardarBorrador();
  state.posDraft.pagado = "";
  it.qty = nueva;
  renderSaas();
}
function posQuitar(idx){ posGuardarBorrador(); state.posDraft.pagado = ""; state.cart.splice(idx, 1); renderSaas(); }
function posVaciar(){ state.cart = []; posGuardarBorrador(); state.posDraft.pagado = ""; renderSaas(); }
function posCambiarPrecio(idx, valor){
  const it = state.cart[idx];
  if (!it) return;
  it.price = Math.max(0, Number(valor) || 0);
  posGuardarBorrador();
  state.posDraft.pagado = "";
  renderSaas();
}

/* Carga al ticket todos los cargos pendientes de un propietario */
function posCargarCliente(indice){
  const g = vxCargosAgrupados()[indice];
  if (!g) return;
  g.items.forEach(c => {
    const key = "cargo-" + c.id;
    if (state.cart.some(x => x.key === key)) return;
    /*state.cart.push({
      key, type: c.tipo || "servicio", id: c.ref_id || "", name: c.descripcion,
      price: vxPrecioCargo(c), qty: Number(c.cantidad || 1), cargoId: c.id
    });*/

    const prod = (c.tipo === "producto" && c.ref_id)
      ? state.productos.find(p => String(p.id) === String(c.ref_id))
      : null;
    const iva = prod ? vxProdIVA(prod) : { tarifa: vxTarifaClinica(), incluido: false };
    state.cart.push({
      key, type: c.tipo || "servicio", id: c.ref_id || "", name: c.descripcion,
      price: vxPrecioCargo(c), qty: Number(c.cantidad || 1), cargoId: c.id,
      iva_tarifa: iva.tarifa, iva_incluido: iva.incluido
    });

  });
  const pet = g.items.find(c => c.mascota_nombre)?.mascota_nombre || "";
  state.posDraft = { ...state.posDraft, pagado: "", cliente: g.propietario === "Sin propietario" ? "" : g.propietario, pet };
  const prop = state.propietarios.find(p => vxNorm(p.nombre) === vxNorm(g.propietario));
  if (prop?.identificacion) state.posDraft.ident = prop.identificacion;
  renderSaas();
}

function viewPOS(){
  /*
  const cfg = vxCfg();
  const d = state.posDraft;
  const subtotal = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  const taxRate = Number(state.config.impuesto_porcentaje || 0) / 100;
  const tax = subtotal * taxRate;
  const total = subtotal + tax;
  const req = vxRequisitoCaja();
  const turno = vxTurnoActivo();
  const grupos = vxCargosAgrupados();
  const pagadoVal = d.pagado !== "" ? d.pagado : total.toFixed(2);
  */

  const cfg = vxCfg();
  const d = state.posDraft;
  const resIva = vxResumenIVA(state.cart);
  const impNombre = state.config.impuesto_nombre || "IVA";
  const pctCfg = vxTarifaClinica();
  const labelGrav = resIva.tarifaUnica > 0 ? resIva.tarifaUnica : pctCfg;
  const labelIva = resIva.tarifaUnica === null ? "mixto" : (resIva.subtotalGrav > 0 ? resIva.tarifaUnica : 0);
  const total = resIva.total;
  const req = vxRequisitoCaja();
  const turno = vxTurnoActivo();
  const grupos = vxCargosAgrupados();
  const pagadoVal = d.pagado !== "" ? d.pagado : total.toFixed(2);
  const serviciosPOS = state.procedimientos.length ? state.procedimientos : [
    { id: "s1", nombre: "Consulta Médica General", precio: 20, categoria: "Consulta" },
    { id: "s2", nombre: "Vacunación Anual", precio: 25, categoria: "Preventivo" },
    { id: "s3", nombre: "Baño y Corte Estético", precio: 18, categoria: "Grooming" }
  ];

  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Punto de Venta (POS) y Caja Rápida</h1>
        <p class="page-sub">Facturación de productos de farmacia, petshop y servicios veterinarios con descuento automático de stock</p>
      </div>
      <button class="btn" onclick="navTo('facturacion')"><i data-lucide="receipt"></i> Ver Ventas y Caja</button>
    </div>

    ${cfg.usar_turnos ? `
    <div class="vx-turno-bar ${turno ? "on" : ""}">
      <span>${turno
        ? `<strong>Turno abierto</strong> desde ${esc(fechaHora(turno.abierto_en || turno.creado_en))} · Efectivo inicial ${money(turno.monto_inicial)}`
        : req.ok === false && !vxUsuarioAutorizadoCaja()
          ? `<strong>Sin autorización:</strong> tu usuario no está habilitado para usar turnos.`
          : `<strong>Sin turno abierto.</strong> Ábrelo para poder cobrar.`}</span>
      ${turno
        ? `<button class="btn sm" onclick="openCerrarTurnoModal('${turno.id}')">Cerrar turno</button>`
        : vxUsuarioAutorizadoCaja() ? `<button class="btn sm pri" onclick="openTurnoModal()">Abrir turno</button>` : ""}
    </div>` : ""}

    <div class="pos-layout">
      <div class="card">
        <div class="card-head">
          <input id="pos-q" type="search" placeholder="Filtrar productos o servicios por nombre o código…" style="max-width:340px">
          <span class="badge b-teal">${state.productos.length + state.procedimientos.length} ítems</span>
        </div>
        <div class="card-body">
          ${grupos.length ? `
          <div class="vx-cargos">
            <h4>CARGOS PENDIENTES POR COBRAR (${grupos.reduce((n, g) => n + g.items.length, 0)})</h4>
            ${grupos.map((g, i) => `
              <div class="vx-cargo-grupo">
                <div>
                  <strong>${esc(g.propietario)}</strong>
                  <small>${g.items.map(c => esc(c.descripcion)).join(" · ")}</small>
                </div>
                <button type="button" class="btn sm pri" onclick="posCargarCliente(${i})">Cargar al ticket · ${money(g.items.reduce((s, c) => s + vxPrecioCargo(c) * Number(c.cantidad), 0))}</button>
              </div>`).join("")}
          </div>` : ""}

          <h4 style="margin-bottom:10px;font-size:.9rem;color:#64748b">SERVICIOS Y PROCEDIMIENTOS</h4>
          <div class="prod-grid" style="margin-bottom:18px" id="pos-serv-grid">
            ${serviciosPOS.map(s => `
              <button type="button" class="prod-tile" data-pos-id="${esc(s.id)}">
                <span class="badge b-info" style="width:fit-content">${esc(s.categoria||"Servicio")}</span>
                <strong style="font-size:.9rem">${esc(s.nombre)}</strong>
                <span style="font-weight:700;color:var(--saas-pri)">${money(s.precio)}</span>
              </button>
            `).join("")}
          </div>
          </div>

          <h4 style="margin-bottom:10px;font-size:.9rem;color:#64748b">FARMACIA Y PRODUCTOS EN INVENTARIO</h4>
          <div class="prod-grid" id="pos-prod-grid">
            ${state.productos.map(p => {
              const iva = vxProdIVA(p);
              const calc = vxCalcIVA(p.precio_venta, iva.tarifa, iva.incluido, 1);
              const minS = (p.stock_minimo === null || p.stock_minimo === undefined || p.stock_minimo === "") ? 5 : Number(p.stock_minimo);
              const ivaTxt = iva.tarifa > 0 ? (iva.incluido ? `IVA ${iva.tarifa}% inc.` : `+ IVA ${iva.tarifa}%`) : "0%";
              return `
              <button type="button" class="prod-tile" data-pos-id="${esc(p.id)}" ${Number(p.existencias)<=0 && !cfg.permitir_sobreventa ? "disabled" : ""}>
                <div style="display:flex;justify-content:space-between;gap:4px;width:100%;flex-wrap:wrap">
                  <span class="badge ${Number(p.existencias)<=minS?"b-warn":"b-gray"}">Stock: ${p.existencias}</span>
                  <span class="badge ${iva.tarifa>0 ? (iva.incluido?"b-ok":"b-warn") : "b-gray"}">${ivaTxt}</span>
                </div>
                <strong style="font-size:.9rem">${esc(p.nombre)}</strong>
                ${p.codigo ? `<small style="color:#64748b;font-size:.72rem">${esc(p.codigo)}</small>` : ""}
                <span style="font-weight:700;color:var(--saas-ink)">${money(calc.unitFinal)}</span>
              </button>`;
            }).join("") || `<p style="color:#64748b;font-size:.86rem">Agrega productos en Inventario para venderlos aquí.</p>`}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">Ticket de Venta Actual</span>
          ${state.cart.length ? `<button class="btn sm pel" onclick="posVaciar()">Vaciar</button>` : ""}
        </div>
        <div class="card-body">
          <div class="form-grid" style="margin-bottom:12px">
            <div>
              <label>Cliente / Propietario</label>
              <input id="pos-cliente" list="dl-pos-cli" placeholder="Consumidor Final" value="${esc(d.cliente)}">
              <datalist id="dl-pos-cli">${state.propietarios.map(p=>`<option value="${esc(p.nombre)}">`).join("")}</datalist>
            </div>
            <div>
              <label>Cédula / RUC (opcional)</label>
              <input id="pos-ident" inputmode="numeric" maxlength="20" placeholder="9999999999999" value="${esc(d.ident)}">
            </div>
            <div class="full">
              <label>Paciente (Opcional)</label>
              <select id="pos-pet">
                <option value="">Ninguno</option>
                ${state.mascotas.map(m=>`<option value="${esc(m.nombre)}" ${m.nombre===d.pet?"selected":""}>${esc(m.nombre)}</option>`).join("")}
              </select>
            </div>
          </div>

          <div style="border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;padding:10px 0;margin-bottom:12px;display:grid;gap:8px;max-height:260px;overflow-y:auto">
            ${state.cart.length ? state.cart.map((it, idx) => {
              const hasT = it.iva_tarifa !== undefined && it.iva_tarifa !== null && it.iva_tarifa !== "";
              const tIt = hasT ? Math.max(0, Number(it.iva_tarifa) || 0) : pctCfg;
              const incIt = hasT ? (tIt > 0 && Boolean(it.iva_incluido)) : false;
              const r = vxCalcIVA(it.price, tIt, incIt, it.qty);
              const tagIva = r.tarifa > 0 ? (incIt ? `${impNombre} ${r.tarifa}% inc.` : `+ ${impNombre} ${r.tarifa}%`) : "Tarifa 0%";
              return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:.86rem">
                <div style="min-width:0;flex:1">
                  <strong>${esc(it.name)}</strong>
                  <div style="font-size:.75rem;color:#64748b">${it.cargoId
                    ? `Precio c/u <input type="number" step="0.01" min="0" value="${it.price}" style="width:78px;min-height:26px;padding:2px 6px" onchange="posCambiarPrecio(${idx}, this.value)"> · ${tagIva}`
                    : `${money(it.price)} c/u · ${tagIva}`}</div>
                </div>
                <div class="fila" style="gap:4px">
                  <button class="btn sm" onclick="posCambiarCantidad(${idx}, -1)">-</button>
                  <span style="min-width:22px;text-align:center;font-weight:700">${it.qty}</span>
                  <button class="btn sm" onclick="posCambiarCantidad(${idx}, 1)">+</button>
                  <button class="btn sm pel" onclick="posQuitar(${idx})">✕</button>
                </div>
                <strong style="min-width:65px;text-align:right">${money(r.total)}</strong>
              </div>`;
            }).join("") : `<div style="text-align:center;padding:24px;color:#64748b;font-size:.86rem">Selecciona servicios o productos a la izquierda para armar la factura.</div>`}
          </div>

          <div style="display:grid;gap:4px;font-size:.88rem;margin-bottom:14px">
            <div style="display:flex;justify-content:space-between"><span>Subtotal 0%:</span><strong>${money(resIva.subtotal0)}</strong></div>
            <div style="display:flex;justify-content:space-between"><span>Subtotal ${esc(impNombre)} (${labelGrav}%):</span><strong>${money(resIva.subtotalGrav)}</strong></div>
            <div style="display:flex;justify-content:space-between"><span>${esc(impNombre)} (${labelIva}${typeof labelIva === "number" ? "%" : ""}):</span><strong>${money(resIva.ivaTotal)}</strong></div>
            <div style="display:flex;justify-content:space-between;font-size:1.15rem;padding-top:6px;border-top:1px dashed #cbd5e1"><span>TOTAL A COBRAR:</span><strong style="color:var(--saas-pri)">${money(total)}</strong></div>
          </div>

          <div class="form-grid" style="margin-bottom:12px">
            <div>
              <label>Método de Pago</label>
              <select id="pos-pago">
                ${vxMetodosPago().map(m => `<option ${m===d.pago?"selected":""}>${esc(m)}</option>`).join("")}
              </select>
            </div>
            <!--
            <div>
              <label>Monto pagado</label>
              <input id="pos-pagado" type="number" step="0.01" min="0" max="${total.toFixed(2)}" value="${esc(pagadoVal)}" ${cfg.prevenir_saldo_pendiente ? "readonly" : ""}>
            </div>
            -->

            <div>
              <label id="pos-pagado-lbl">Efectivo recibido</label>
              <input id="pos-pagado" type="number" step="0.01" min="0" value="${esc(pagadoVal)}">
            </div>

            <div class="full"><div id="pos-saldo" class="cl-field-help"></div></div>
          </div>

          ${!req.ok ? `<div class="vx-aviso">${esc(req.msg)}</div>` : ""}

          <button class="btn pri" style="width:100%;min-height:44px;font-size:.98rem" ${!state.cart.length || !req.ok ? "disabled" : ""} id="pos-cobrar">
            <i data-lucide="check-circle-2"></i> Procesar Cobro y Emitir Comprobante
          </button>
        </div>
      </div>
    </div>
  `;

  $("pos-q").oninput = e => {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll(".prod-tile").forEach(btn => {
      btn.hidden = !btn.textContent.toLowerCase().includes(q);
    });
  };

  $("pos-serv-grid")?.addEventListener("click", e => {
    const btn = e.target.closest("[data-pos-id]");
    if (!btn) return;
    const s = serviciosPOS.find(x => String(x.id) === btn.dataset.posId);
    if (!s) return;
    addToCart({
      key: "srv-" + s.id, type: "servicio", id: s.id, name: s.nombre,
      price: Number(s.precio || 0), iva_tarifa: pctCfg, iva_incluido: false
    });
  });

  $("pos-prod-grid")?.addEventListener("click", e => {
    const btn = e.target.closest("[data-pos-id]");
    if (!btn || btn.disabled) return;
    const p = state.productos.find(x => String(x.id) === btn.dataset.posId);
    if (!p) return;
    const iva = vxProdIVA(p);
    addToCart({
      key: "prd-" + p.id, type: "producto", id: p.id, name: p.nombre,
      price: Number(p.precio_venta || 0), iva_tarifa: iva.tarifa, iva_incluido: iva.incluido
    });
  });

  /* Guarda el borrador de datos del cliente para que no se pierdan al volver a dibujar */
  ["pos-cliente", "pos-ident", "pos-pet", "pos-pago"].forEach(id => {
    $(id).addEventListener("input", posGuardarBorrador);
    $(id).addEventListener("change", posGuardarBorrador);
  });
  /* Al elegir un propietario conocido se completa su identificación */
  $("pos-cliente").addEventListener("change", e => {
    const prop = state.propietarios.find(p => vxNorm(p.nombre) === vxNorm(e.target.value));
    if (prop?.identificacion && !$("pos-ident").value) $("pos-ident").value = prop.identificacion;
    posGuardarBorrador();
  });

  /*
  const pintarSaldo = () => {
    const pagado = Number($("pos-pagado").value) || 0;
    const saldo = vxRound(total - pagado);
    $("pos-saldo").innerHTML = !state.cart.length ? "" :
      saldo > 0.004 ? `Saldo pendiente: <strong style="color:#b45309">${money(saldo)}</strong>`
      : cfg.prevenir_saldo_pendiente ? "Se cobra el total (los pagos parciales están desactivados)." : "Pago completo.";
  };
  $("pos-pagado").addEventListener("input", () => { state.posDraft.pagado = $("pos-pagado").value; pintarSaldo(); });
  pintarSaldo();
  */

  const pintarSaldo = () => {
    const esEf = vxNorm($("pos-pago").value) === "efectivo";
    const raw = $("pos-pagado").value;
    const recibido = raw === "" ? total : Math.max(0, Number(raw) || 0);
    const saldo = vxRound(total - Math.min(total, recibido));
    const cambio = esEf ? vxRound(Math.max(0, recibido - total)) : 0;
    $("pos-saldo").innerHTML = !state.cart.length ? "" :
      saldo > 0.004 ? `Saldo pendiente: <strong style="color:#b45309">${money(saldo)}</strong>`
      : cambio > 0.004 ? `Cambio a devolver: <strong style="color:#15803d">${money(cambio)}</strong>`
      : cfg.prevenir_saldo_pendiente && !esEf ? "Se cobra el total (los pagos parciales están desactivados)." : "Pago completo.";
  };
  const actualizarPagoUI = () => {
    const esEf = vxNorm($("pos-pago").value) === "efectivo";
    const inp = $("pos-pagado");
    $("pos-pagado-lbl").textContent = esEf ? "Efectivo recibido" : "Monto pagado";
    inp.readOnly = !esEf && Boolean(cfg.prevenir_saldo_pendiente);
    if (esEf){
      inp.removeAttribute("max");
    } else {
      inp.setAttribute("max", total.toFixed(2));
      if (Number(inp.value) > total){
        inp.value = total.toFixed(2);
        state.posDraft.pagado = "";
      }
    }
    pintarSaldo();
  };
  $("pos-pago").addEventListener("change", actualizarPagoUI);
  $("pos-pagado").addEventListener("input", () => { state.posDraft.pagado = $("pos-pagado").value; pintarSaldo(); });
  actualizarPagoUI();


  $("pos-cobrar").onclick = posProcesarCobro;
}

/* Guarda la venta. La tabla puede exigir "numero_venta": se envía con el mismo número del comprobante
   (si esa columna no existe, db.insert la omite sola; si es numérica, se reintenta con el secuencial) */
async function posInsertarVenta(datos, numero){
  try {
    return await db.insert("ventas", { ...datos, numero_venta: numero });
  } catch (e){
    if (e?.code === "22P02" || /invalid input syntax/i.test(e?.message || "")){
      const secuencial = parseInt(numero.slice(numero.lastIndexOf("-") + 1), 10);
      return await db.insert("ventas", { ...datos, numero_venta: secuencial });
    }
    throw e;
  }
}

async function posProcesarCobro(){
  if (!state.cart.length) return;
  const cfg = vxCfg();
  const req = vxRequisitoCaja();
  if (!req.ok){ toast(req.msg, true); if (req.abrir) openTurnoModal(); return; }
  if (!vxPosActivo()){ toast("El punto de venta está deshabilitado.", true); return; }

/*  const subtotal = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  const tax = subtotal * (Number(state.config.impuesto_porcentaje || 0) / 100);
  const total = vxRound(subtotal + tax);
*/
  const resIva = vxResumenIVA(state.cart);
  const subtotal = resIva.subtotal;
  const tax = resIva.ivaTotal;
  const total = resIva.total;

  const cliente = $("pos-cliente").value.trim();
  /*
  const pagadoIn = $("pos-pagado").value === "" ? total : Number($("pos-pagado").value);
  const pagado = vxRound(Math.min(total, Math.max(0, pagadoIn)));
  const saldo = vxRound(total - pagado);
  */

  const metodoPago = $("pos-pago").value;
  const esEfectivo = vxNorm(metodoPago) === "efectivo";
  const recibidoIn = $("pos-pagado").value === "" ? total : Math.max(0, Number($("pos-pagado").value) || 0);
  const pagado = vxRound(Math.min(total, recibidoIn));
  const saldo = vxRound(total - pagado);
  const efectivoRecibido = esEfectivo ? vxRound(recibidoIn) : pagado;
  const cambio = esEfectivo ? vxRound(Math.max(0, recibidoIn - total)) : 0;

  /* Stock: sin sobreventa no se puede vender más de lo disponible */
  if (!cfg.permitir_sobreventa){
    for (const it of state.cart){
      if (it.type !== "producto") continue;
      const prod = state.productos.find(p => String(p.id) === String(it.id));
      if (prod && it.qty > Number(prod.existencias || 0)){
        toast(`Stock insuficiente de ${prod.nombre} (disponible: ${prod.existencias}).`, true);
        return;
      }
    }
  }
  /* Saldo pendiente */
  if (saldo > 0.004){
    if (cfg.prevenir_saldo_pendiente){ toast("No se permite cerrar la venta con saldo pendiente. Cobra el total.", true); return; }
    if (!cliente){ toast("Para dejar un saldo pendiente indica el cliente.", true); return; }
  }

  const btn = $("pos-cobrar");
  btn.disabled = true;

  /* 1) La venta: si falla, no se toca nada más y el botón vuelve a quedar activo */
  const numero = vxSiguienteNumero();
  const conProductos = vxVentaTieneProductos(state.cart);
  const turno = cfg.usar_turnos ? vxTurnoActivo() : null;
  let venta;
  try {
    /*
    venta = await posInsertarVenta({
      numero_factura: numero,
      cliente_nombre: cliente || "Consumidor Final",
      cliente_identificacion: $("pos-ident").value.trim(),
      mascota_nombre: $("pos-pet").value || "",
      items_json: JSON.stringify(state.cart),
      subtotal, impuesto: tax, total,
      metodo_pago: $("pos-pago").value,
      pagado, saldo,
      estado: saldo > 0.004 ? "Pendiente de pago" : "Pagada",
      entrega_estado: cfg.confirmacion_entrega && conProductos ? "Pendiente" : "No aplica",
      turno_id: turno ? String(turno.id) : null,
      emisor_json: JSON.stringify(vxEmisor())
    }, numero);

    */

    const estadoVenta = saldo > 0.004 ? "Pendiente de pago" : "Pagada";
    venta = await posInsertarVenta({
      numero_factura: numero,
      cliente_nombre: cliente || "Consumidor Final",
      cliente_identificacion: $("pos-ident").value.trim(),
      mascota_nombre: $("pos-pet").value || "",
      items: state.cart,
      items_json: JSON.stringify(state.cart),
      subtotal,
      subtotal_0: resIva.subtotal0,
      subtotal_gravado: resIva.subtotalGrav,
      impuesto: tax,
      iva_total: tax,
      total,
      metodo_pago: metodoPago,
      pagado, saldo,
      efectivo_recibido: efectivoRecibido,
      cambio,
      estado_pago: estadoVenta,
      estado: estadoVenta,
      entrega_estado: cfg.confirmacion_entrega && conProductos ? "Pendiente" : "No aplica",
      turno_id: turno ? String(turno.id) : null,
      emisor_json: JSON.stringify(vxEmisor())
    }, numero);
    if (!venta) throw new Error("La base de datos no devolvió el registro de la venta.");
  } catch (e){
    console.error("[POS] No se pudo guardar la venta:", e);
    toast(`No se pudo registrar la venta: ${vxErrorLegible(e)}`, true);
    btn.disabled = false;
    return;
  }

  /* 2) Lo que sigue (stock, cargos, caja): si algo falla, la venta ya existe y se avisa */
  const fallas = [];
  const paso = async (nombre, fn) => { try { await fn(); } catch (e){ console.error(`[POS] ${nombre}:`, e); fallas.push(`${nombre}: ${vxErrorLegible(e)}`); } };

  for (const it of state.cart){
    if (it.type === "producto"){
      const prod = state.productos.find(p => String(p.id) === String(it.id));
      if (prod){
        await paso(`descontar el stock de ${prod.nombre}`, async () => {
          const stock = Number(prod.existencias || 0) - it.qty;
          const nuevoStock = cfg.permitir_sobreventa ? stock : Math.max(0, stock);
          await db.update("productos", prod.id, { existencias: nuevoStock });
          prod.existencias = nuevoStock;
          await db.insert("movimientos_inventario", {
            producto_id: prod.id, producto_nombre: prod.nombre, tipo: "Salida Venta",
            cantidad: it.qty, motivo: `Venta ${numero}`
          });
        });
      }
    }
    if (it.cargoId) await paso("marcar el cargo como facturado", () =>
      db.update("recibo_items", it.cargoId, { estado: "Facturado", venta_id: String(venta?.id ?? "") }));
  }
  if (pagado > 0){
    await paso("registrar el ingreso en caja", () => vxRegistrarMovimiento({
      tipo: "Ingreso", concepto: `Venta POS ${numero} (${venta.cliente_nombre})`, monto: pagado, metodo_pago: venta.metodo_pago
    }));
  }
  log("Emitió venta POS", "ventas", `${numero} - ${money(total)}`);

  /*const copia = { ...venta, creado_en: venta.creado_en || new Date().toISOString() }; */
  const copia = {
    ...venta,
    efectivo_recibido: venta.efectivo_recibido ?? efectivoRecibido,
    cambio: venta.cambio ?? cambio,
    creado_en: venta.creado_en || new Date().toISOString()
  };

  state.cart = [];
  state.posDraft = { cliente: "", ident: "", pet: "", pago: "", pagado: "" };
  await vxEjecutar("actualizar los datos", () => syncAllData());
  renderSaas();
  posMostrarComprobante(state.ventas.find(v => String(v.id) === String(venta.id)) || copia);
  if (fallas.length) toast(`La venta ${numero} se guardó, pero hubo problemas: ${fallas.join(" | ")}`, true);
}

function posMostrarComprobante(v){
  const ticket = vxCfg().impresion_ticket;
  /*const saldo = Number(v.saldo || 0);*/

  const saldo = Number(v.saldo || 0);
  const cambio = Number(v.cambio || 0);

  openModal({
    title: "Venta registrada",
    bodyHTML: `
      <p style="margin:0 0 6px"><strong>${esc(vxNumeroDe(v))}</strong> · ${esc(v.cliente_nombre)}</p>
      <p style="margin:0 0 6px;font-size:1.3rem;font-weight:800;color:var(--saas-pri)">${money(v.total)}</p>
      ${saldo > 0.004 ? `<p style="margin:0;color:#b45309">Saldo pendiente: <strong>${money(saldo)}</strong>. Regístralo como abono en Ventas y Caja.</p>` : `<p style="margin:0;color:#15803d">Pagada por completo.${cambio > 0.004 ? ` Cambio: <strong>${money(cambio)}</strong>.` : ""}</p>`}

      ${v.entrega_estado === "Pendiente" ? `<p style="margin:8px 0 0;color:#64748b;font-size:.86rem">La entrega de los productos queda pendiente de confirmación.</p>` : ""}`,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cerrar</button>
               <button type="button" class="btn pri" onclick="vxImprimirRecibo('${v.id}')"><i data-lucide="printer"></i> Imprimir ${ticket ? "ticket" : "comprobante"}</button>`
  });
}
