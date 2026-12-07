/* ============ 13. RECORDATORIOS AUTOMÁTICOS ============ */

function viewRecordatorios(){
  const alerts = computeAlerts();
  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Centro de Recordatorios y Alertas Preventivas</h1>
        <p class="page-sub">Notificaciones de refuerzos de vacunas, desparasitaciones, citas y reposición de stock</p>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="card-title">Alertas Activas (${alerts.length})</span>
        <span class="badge b-teal">Envío directo por WhatsApp en 1 clic</span>
      </div>
      <div class="tbl-wrap"><table class="saas-tbl">
        <thead><tr><th>Categoría</th><th>Detalle</th><th>Propietario</th><th>Vencimiento / Estado</th><th>Notificar</th></tr></thead>
        <tbody>
          ${alerts.map(a => `<tr>
            <td><span class="badge b-${a.type==="err"?"err":a.type==="warn"?"warn":"info"}">${a.cat}</span></td>
            <td><strong>${esc(a.title)}</strong></td>
            <td>${esc(a.owner || "Interno Clínica")}</td>
            <td>${esc(a.desc)}</td>
            <td>
              ${a.actionsHTML ? a.actionsHTML : a.phone
                ? `<a class="btn sm pri" target="_blank" href="https://wa.me/${a.phone.replace(/\D/g,"")}?text=${encodeURIComponent(`Hola ${a.owner}, le saludamos de ${state.config.nombre_clinica}. Le recordamos el control de ${a.title} (${a.desc}). ¿Desea agendar su cita?`)}"><i data-lucide="message-circle"></i> Enviar WhatsApp</a>`
                : `<button class="btn sm" onclick="navTo('${a.route || "dashboard"}')">Revisar</button>`}
            </td>
          </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:28px">¡Excelente! No hay recordatorios vencidos ni próximos a vencer.</td></tr>`}
        </tbody>
      </table></div>
    </div>
  `;
}
