/* ============ 12. FACTURACIÓN Y CONTROL DE CAJA ============
   Archivo: js/modules/facturacion.js  (reemplaza al anterior)
   Usa las reglas de js/services/ventas-rules.js
*/
function viewFacturacion(){
  const cfg = vxCfg();
  const ingresos = state.movimientosCaja.filter(m => m.tipo === "Ingreso").reduce((s,m) => s + Number(m.monto||0), 0);
  const egresos = state.movimientosCaja.filter(m => m.tipo === "Egreso").reduce((s,m) => s + Number(m.monto||0), 0);
  const porCobrar = state.ventas.filter(v => vxEstadoVenta(v) === "Pendiente de pago").reduce((s,v) => s + Number(v.saldo || 0), 0);
  const turno = vxTurnoActivo();
  const turnos = (state.turnos || []).slice(0, 8);
  const puedeEntregar = vxUsuarioAutorizadoCaja();

  const estadoBadge = v => {
    const est = vxEstadoVenta(v);
    return est === "Pendiente de pago"
      ? `<span class="badge b-warn">Saldo ${money(v.saldo)}</span>`
      : est === "Devuelta" ? `<span class="badge b-err">Devuelta</span>`
      : `<span class="badge b-ok">Pagada</span>`;
  };
  
  const entregaCelda = v => {
    const e = v.entrega_estado || "No aplica";
    if (e === "Pendiente"){
      return `<span class="badge b-warn">Por entregar</span>`;
    }
    return e === "Entregada" ? `<span class="badge b-ok">Entregada</span>`
         : e === "Devuelta" ? `<span class="badge b-err">Devuelta</span>`
         : `<span style="color:#94a3b8">—</span>`;
  };

  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Facturación, Cuentas y Control de Caja</h1>
        <p class="page-sub">Historial de facturas emitidas, ingresos, egresos operativos y arqueo de caja</p>
      </div>
      <div class="fila">
        <button class="btn" onclick="openCajaModal('Egreso')"><i data-lucide="minus-circle"></i> Registrar Gasto / Egreso</button>
        ${vxPosActivo() ? `<button class="btn pri" onclick="navTo('pos')"><i data-lucide="plus"></i> Nueva Factura POS</button>` : ""}
      </div>
    </div>

    ${cfg.usar_turnos ? `
    <div class="vx-turno-bar ${turno ? "on" : ""}">
      <span>${turno
        ? `<strong>Turno abierto</strong> desde ${esc(fechaHora(turno.abierto_en || turno.creado_en))} · Efectivo inicial ${money(turno.monto_inicial)}`
        : !vxUsuarioAutorizadoCaja()
          ? `<strong>Sin autorización:</strong> tu usuario no está habilitado para usar turnos.`
          : `<strong>Sin turno abierto.</strong> Ábrelo para cobrar o registrar movimientos de caja.`}</span>
      ${turno
        ? `<button class="btn sm" onclick="openCerrarTurnoModal('${turno.id}')">Cerrar turno</button>`
        : vxUsuarioAutorizadoCaja() ? `<button class="btn sm pri" onclick="openTurnoModal()">Abrir turno</button>` : ""}
    </div>` : ""}

    <div class="kpi-grid">
      <div class="kpi-card"><div><div class="kpi-label">Total Ingresos Caja</div><div class="kpi-val" style="color:var(--ok)">${money(ingresos)}</div></div><div class="kpi-ico" style="background:#dcfce7;color:#16a34a"><i data-lucide="trending-up"></i></div></div>
      <div class="kpi-card"><div><div class="kpi-label">Total Egresos / Gastos</div><div class="kpi-val" style="color:var(--err)">${money(egresos)}</div></div><div class="kpi-ico" style="background:#fee2e2;color:#dc2626"><i data-lucide="trending-down"></i></div></div>
      <div class="kpi-card"><div><div class="kpi-label">Balance Neto en Caja</div><div class="kpi-val">${money(ingresos - egresos)}</div></div><div class="kpi-ico" style="background:#ccfbf1;color:#0d9488"><i data-lucide="wallet"></i></div></div>
      ${porCobrar > 0.004 ? `<div class="kpi-card"><div><div class="kpi-label">Saldos por Cobrar</div><div class="kpi-val" style="color:#b45309">${money(porCobrar)}</div></div><div class="kpi-ico" style="background:#fef3c7;color:#b45309"><i data-lucide="clock"></i></div></div>` : ""}
    </div>

    <div style="display:grid;gap:16px">
      <div class="card">
        <div class="card-head"><span class="card-title">Comprobantes y Facturas Emitidas (${state.ventas.length})</span></div>
        <div class="tbl-wrap"><table class="saas-tbl">
          <thead><tr><th>Nº Factura</th><th>Fecha</th><th>Cliente / Mascota</th><th>Pago</th><th>Total</th><th>Estado</th>${cfg.confirmacion_entrega ? "<th>Entrega</th>" : ""}<th></th></tr></thead>
          <tbody>
            ${state.ventas.map(v => {
              const items = vxItemsVenta(v);
              const est = vxEstadoVenta(v);
              const dg = vxDesgloseVenta(v);
              const pendiente = v.entrega_estado === "Pendiente";
              return `<tr>
              <td style="white-space:nowrap"><strong>${esc(vxNumeroDe(v))}</strong></td>
              <td style="white-space:nowrap">${fechaHora(v.creado_en)}</td>
              <td>${esc(v.cliente_nombre)} ${v.mascota_nombre ? `<span style="color:#64748b">(${esc(v.mascota_nombre)})</span>` : ""}</td>
              <td><span class="badge b-gray">${esc(v.metodo_pago)}</span></td>
              <td style="white-space:nowrap">
                <strong>${money(v.total)}</strong>
                <div style="font-size:.71rem;color:#64748b">0%: ${money(dg.subtotal0)} · Grav: ${money(dg.subtotalGrav)} · IVA: ${money(dg.ivaTotal)}</div>
              </td>
              <td>${estadoBadge(v)}</td>
              ${cfg.confirmacion_entrega ? `<td>${entregaCelda(v)}</td>` : ""}
              <td><div class="fila" style="gap:4px;flex-wrap:wrap">
                <button class="btn sm" title="Imprimir" onclick="vxImprimirRecibo('${v.id}')"><i data-lucide="printer"></i></button>
                ${est === "Pendiente de pago" ? `<button class="btn sm pri" onclick="openAbonoModal('${v.id}')">Abonar</button>` : ""}
                ${pendiente && puedeEntregar ? `<button class="btn sm pri" onclick="vxConfirmarEntrega('${v.id}')">Entregar</button>` : ""}
                ${est !== "Devuelta" && puedeEntregar && (pendiente || vxVentaTieneProductos(items)) ? `<button class="btn sm pel" onclick="vxDevolverVenta('${v.id}')">Devolver</button>` : ""}
              </div></td>
            </tr>`; }).join("") || `<tr><td colspan="${cfg.confirmacion_entrega ? 8 : 7}" style="text-align:center;color:#64748b;padding:22px">Sin facturas emitidas aún.</td></tr>`}
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">Movimientos de Caja (Ingresos y Egresos)</span></div>
        <div class="tbl-wrap"><table class="saas-tbl">
          <thead><tr><th>Fecha</th><th>Tipo</th><th>Concepto</th><th>Monto</th></tr></thead>
          <tbody>
            ${state.movimientosCaja.map(c => `<tr>
              <td>${fechaHora(c.creado_en)}</td>
              <td><span class="badge ${c.tipo==="Ingreso"?"b-ok":"b-err"}">${esc(c.tipo)}</span></td>
              <td>${esc(c.concepto)}</td>
              <td><strong>${c.tipo==="Egreso"?"-":""}${money(c.monto)}</strong></td>
            </tr>`).join("") || `<tr><td colspan="4" style="text-align:center;color:#64748b;padding:22px">Sin movimientos registrados.</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>

    ${cfg.usar_turnos ? `
    <div class="card" style="margin-top:16px">
      <div class="card-head"><span class="card-title">Turnos de Caja</span></div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Usuario</th><th>Abierto</th><th>Cerrado</th><th>Inicial</th><th>Esperado</th><th>Contado</th><th>Diferencia</th><th>Estado</th></tr></thead>
        <tbody>
          ${turnos.map(t => {
            const dif = Number(t.diferencia || 0);
            return `<tr>
              <td>${esc(t.usuario_nombre || "")}</td>
              <td>${fechaHora(t.abierto_en || t.creado_en)}</td>
              <td>${t.cerrado_en ? fechaHora(t.cerrado_en) : "—"}</td>
              <td>${money(t.monto_inicial)}</td>
              <td>${t.estado === "Cerrado" ? money(t.monto_esperado) : "—"}</td>
              <td>${t.estado === "Cerrado" ? money(t.monto_contado) : "—"}</td>
              <td>${t.estado === "Cerrado" ? `<strong style="color:${dif === 0 ? "#15803d" : dif < 0 ? "#b91c1c" : "#b45309"}">${dif > 0 ? "+" : ""}${money(dif)}</strong>` : "—"}</td>
              <td><span class="badge ${t.estado === "Abierto" ? "b-ok" : "b-gray"}">${esc(t.estado)}</span></td>
            </tr>`; }).join("") || `<tr><td colspan="8" style="text-align:center;color:#64748b;padding:22px">Aún no hay turnos registrados.</td></tr>`}
        </tbody>
      </table></div>
    </div>` : ""}
  `;
}

function openCajaModal(tipo){
  if (!vxPuedeOperarCaja()){
    if (vxRequisitoCaja().abrir) openTurnoModal();
    return;
  }
  openModal({
    title: `Registrar ${tipo} en Caja`,
    bodyHTML: `
      <form id="f-caja" class="form-grid">
        <div class="full"><label>Concepto / Descripción *</label><input name="concepto" required placeholder="Ej. Pago servicios básicos / Compra insumos limpieza"></div>
        <div><label>Monto (${state.config.moneda}) *</label><input type="number" step="0.01" name="monto" required></div>
        <div><label>Método</label><select name="metodo_pago">${vxMetodosPago().map(m => `<option>${esc(m)}</option>`).join("")}</select></div>
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-caja" class="btn pri">Guardar</button>`
  });
  $("f-caja").onsubmit = vxSub("registrar el movimiento de caja", async e => {
    const fd = new FormData(e.target);
    const monto = Number(fd.get("monto") || 0);
    if (monto <= 0){ toast("El monto debe ser mayor a 0.", true); return; }
    await vxRegistrarMovimiento({ tipo, concepto: fd.get("concepto"), monto, metodo_pago: fd.get("metodo_pago") });
    closeModal();
    await syncAllData();
    renderSaas();
    toast("Movimiento de caja registrado.");
  });
}
