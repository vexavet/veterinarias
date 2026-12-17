/* ============ 1. DASHBOARD PRINCIPAL ============ */
let dashChart = null;
function viewDashboard(){
  const todayStr = hoy();
  /*const citasHoy = state.citas.filter(c => (c.fecha_inicio || "").slice(0,10) === todayStr);
  const hospActivos = state.hospitalizaciones.filter(h => h.estado !== "Alta médica");
  const stockBajo = state.productos.filter(p => Number(p.existencias) <= Number(p.stock_minimo || 5));
  const ventasHoy = state.ventas.filter(v => (v.creado_en || "").slice(0,10) === todayStr);*/

  const citasHoy = state.citas.filter(c => c.fecha_inicio && toClinicDateISO(c.fecha_inicio) === todayStr);
  const hospActivos = state.hospitalizaciones.filter(h => h.estado !== "Alta médica");
  const stockBajo = state.productos.filter(p => Number(p.existencias) <= Number(p.stock_minimo || 5));
  const ventasHoy = state.ventas.filter(v => v.creado_en && toClinicDateISO(v.creado_en) === todayStr);

  const ingresoHoy = ventasHoy.reduce((s, v) => s + Number(v.total || 0), 0);
  const alertas = computeAlerts();

  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Panel Ejecutivo · ${esc(state.config.nombre_clinica)}</h1>
        <p class="page-sub">Resumen clínico, agenda del día, hospitalización y rendimiento financiero</p>
      </div>
      <div class="fila">
        <select id="dash-range" style="min-height:36px">
          <option value="7" ${state.dashRange==="7"?"selected":""}>Últimos 7 días</option>
          <option value="30" ${state.dashRange==="30"?"selected":""}>Últimos 30 días</option>
          <option value="90" ${state.dashRange==="90"?"selected":""}>Últimos 90 días</option>
        </select>
        <button class="btn pri" onclick="openConsultaModal()"><i data-lucide="stethoscope"></i> Registrar Consulta</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Citas Hoy (${fecha(todayStr)})</div>
          <div class="kpi-val">${citasHoy.length}</div>
          <div class="kpi-foot">${citasHoy.filter(c=>c.estado==="En sala de espera").length} en sala · ${citasHoy.filter(c=>c.estado==="Confirmada").length} confirmadas</div>
        </div>
        <div class="kpi-ico" style="background:#dbeafe;color:#2563eb"><i data-lucide="calendar"></i></div>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Pacientes Registrados</div>
          <div class="kpi-val">${state.mascotas.length}</div>
          <div class="kpi-foot">${state.propietarios.length} propietarios activos</div>
        </div>
        <div class="kpi-ico" style="background:#ccfbf1;color:#0d9488"><i data-lucide="paw-print"></i></div>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Hospitalizados Activos</div>
          <div class="kpi-val">${hospActivos.length}</div>
          <div class="kpi-foot">${hospActivos.filter(h=>h.estado==="Crítico").length} en estado crítico</div>
        </div>
        <div class="kpi-ico" style="background:#fee2e2;color:#dc2626"><i data-lucide="bed-double"></i></div>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Ingresos Hoy (POS)</div>
          <div class="kpi-val">${money(ingresoHoy)}</div>
          <div class="kpi-foot">${ventasHoy.length} tickets emitidos hoy</div>
        </div>
        <div class="kpi-ico" style="background:#dcfce7;color:#16a34a"><i data-lucide="wallet"></i></div>
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Alertas Preventivas y Stock</div>
          <div class="kpi-val">${alertas.length}</div>
          <div class="kpi-foot">${stockBajo.length} productos bajo mínimo</div>
        </div>
        <div class="kpi-ico" style="background:#fef3c7;color:#d97706"><i data-lucide="alert-triangle"></i></div>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:18px">
      <div class="card">
        <div class="card-head">
          <span class="card-title">Ingresos y Consultas Clínicas</span>
          <span class="badge b-teal">Últimos ${state.dashRange} días</span>
        </div>
        <div class="card-body"><canvas id="dash-chart" height="190"></canvas></div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">Agenda del Día y Sala de Espera</span>
          <button class="btn sm" onclick="navTo('agenda')">Ir a Agenda</button>
        </div>
        <div class="tbl-wrap">
          <table class="saas-tbl">
            <thead><tr><th>Hora</th><th>Paciente / Servicio</th><th>Veterinario</th><th>Estado</th></tr></thead>
            <tbody>
              ${citasHoy.length ? citasHoy.map(c => `
                <tr>
                  <td><strong>${c.fecha_inicio ? (toClinicDateTimeLocal(c.fecha_inicio).slice(11,16) || "—") : "—"}</strong></td>
                  <td>
                    <div><strong>${esc(c.mascota_nombre || "Paciente")}</strong></div>
                    <div style="font-size:.78rem;color:#64748b">${esc(c.tipo_servicio)} · ${esc(c.duenio_nombre || "")}</div>
                  </td>
                  <td>${esc(c.veterinario || "Por asignar")}</td>
                  <td><span class="badge ${c.estado==="Completada"?"b-ok":c.estado==="En sala de espera"?"b-warn":c.estado==="Cancelada"?"b-err":"b-info"}">${esc(c.estado)}</span></td>
                </tr>
              `).join("") : `<tr><td colspan="4" style="text-align:center;color:#64748b;padding:22px">No hay citas programadas para hoy. <a href="#" onclick="event.preventDefault();openCitaModal()">Agendar cita</a></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <span class="card-title">Pacientes Hospitalizados</span>
          <button class="btn sm" onclick="navTo('hospitalizacion')">Ver Kardex</button>
        </div>
        <div class="tbl-wrap">
          <table class="saas-tbl">
            <thead><tr><th>Paciente</th><th>Jaula</th><th>Diagnóstico</th><th>Estado</th></tr></thead>
            <tbody>
              ${hospActivos.length ? hospActivos.slice(0,5).map(h => `
                <tr style="cursor:pointer" onclick="navTo('hospitalizacion')">
                  <td><strong>${esc(h.mascota_nombre)}</strong></td>
                  <td><span class="badge b-gray">${esc(h.jaula || "Box 1")}</span></td>
                  <td>${esc(h.motivo_diagnostico)}</td>
                  <td><span class="badge ${h.estado==="Crítico"?"b-err":h.estado==="Observación"?"b-warn":"b-ok"}">${esc(h.estado)}</span></td>
                </tr>
              `).join("") : `<tr><td colspan="4" style="text-align:center;color:#64748b;padding:18px">Sin pacientes hospitalizados actualmente.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">Recordatorios Próximos (Vacunas / Stock)</span>
          <button class="btn sm" onclick="navTo('recordatorios')">Centro de Alertas</button>
        </div>
        <div class="tbl-wrap">
          <table class="saas-tbl">
            <thead><tr><th>Tipo</th><th>Detalle</th><th>Aviso</th></tr></thead>
            <tbody>
              ${alertas.length ? alertas.slice(0,5).map(a => `
                <tr>
                  <td><span class="badge b-${a.type==="err"?"err":a.type==="warn"?"warn":"info"}">${a.cat}</span></td>
                  <td><strong>${esc(a.title)}</strong><div style="font-size:.76rem;color:#64748b">${esc(a.desc)}</div></td>
                  <td>${a.phone ? `<a class="btn sm" target="_blank" href="https://wa.me/${a.phone.replace(/\D/g,"")}?text=${encodeURIComponent("Hola "+a.owner+", le recordamos desde "+state.config.nombre_clinica+": "+a.title+" ("+a.desc+")")}">WhatsApp</a>` : "—"}</td>
                </tr>
              `).join("") : `<tr><td colspan="3" style="text-align:center;color:#64748b;padding:18px">Todo al día. Sin vencimientos próximos.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  $("dash-range").onchange = e => { state.dashRange = e.target.value; viewDashboard(); };

  /*const days = Number(state.dashRange);
  const labels = [], revData = [], consData = [];
  for (let i = days - 1; i >= 0; i--){
    const dStr = new Date(Date.now() - i*86400000).toISOString().slice(0,10);
    labels.push(dStr.slice(5));
    revData.push(state.ventas.filter(v => (v.creado_en||"").slice(0,10) === dStr).reduce((s,v)=>s+Number(v.total||0),0));
    consData.push(state.consultas.filter(c => (c.fecha||"").slice(0,10) === dStr).length);
  }
  */
  
  const days = Number(state.dashRange);
  const labels = [], revData = [], consData = [];
  const ymdLocal = f => {
    const s = String(f || "").trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : (s ? toClinicDateISO(s) : "");
  };

  for (let i = days - 1; i >= 0; i--){
    const dStr = addDaysYMD(todayStr, -i);
    labels.push(dStr.slice(5));
    revData.push(state.ventas.filter(v => v.creado_en && toClinicDateISO(v.creado_en) === dStr).reduce((s,v)=>s+Number(v.total||0),0));
    consData.push(state.consultas.filter(c => ymdLocal(c.fecha) === dStr).length);
  }


  const ctx = $("dash-chart");
  if (ctx && window.Chart){
    if (dashChart) dashChart.destroy();
    dashChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: `Ingresos (${state.config.moneda})`, data: revData, backgroundColor: "rgba(13,148,136,0.75)", borderRadius: 4, yAxisID: "y" },
          { label: "Consultas", data: consData, type: "line", borderColor: "#2563eb", backgroundColor: "#2563eb", tension: .3, yAxisID: "y1" }
        ]
      },
      options: {
        responsive: true,
        interaction: { mode: "index", intersect: false },
        scales: {
          y: { beginAtZero: true, position: "left" },
          y1: { beginAtZero: true, position: "right", grid: { drawOnChartArea: false }, ticks: { stepSize: 1 } }
        }
      }
    });
  }
}
