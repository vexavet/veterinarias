/* ============ ALERTAS / NOTIFICACIONES EN TIEMPO REAL ============ */
function computeAlerts(){
  const alerts = [];
  const todayStr = hoy();
  /*const in15 = new Date(Date.now() + 15*86400000).toISOString().slice(0,10);*/
  const in15 = addDaysYMD(todayStr, 15);
  const petById = new Map(state.mascotas.map(m => [m.id, m]));

  state.vacunas.forEach(v => {
    if (v.proxima_dosis && v.proxima_dosis <= in15){
      const m = petById.get(v.mascota_id);
      alerts.push({
        type: v.proxima_dosis < todayStr ? "err" : "warn",
        cat: "Vacuna",
        title: `${m?.nombre || "Mascota"} · ${v.vacuna}`,
        desc: `${v.proxima_dosis < todayStr ? "Vencida el" : "Vence el"} ${fecha(v.proxima_dosis)}`,
        petId: v.mascota_id,
        owner: m?.duenio_nombre || "",
        phone: m?.duenio_telefono || ""
      });
    }
  });
  state.desparasitaciones.forEach(d => {
    if (d.proxima_dosis && d.proxima_dosis <= in15){
      const m = petById.get(d.mascota_id);
      alerts.push({
        type: d.proxima_dosis < todayStr ? "err" : "warn",
        cat: "Desparasitación",
        title: `${m?.nombre || "Mascota"} · ${d.producto}`,
        desc: `${d.proxima_dosis < todayStr ? "Vencida el" : "Próxima dosis"} ${fecha(d.proxima_dosis)}`,
        petId: d.mascota_id,
        owner: m?.duenio_nombre || "",
        phone: m?.duenio_telefono || ""
      });
    }
  });
  state.productos.forEach(p => {
    if (Number(p.existencias) <= Number(p.stock_minimo || 5)){
      alerts.push({
        type: "warn",
        cat: "Bajo Stock",
        title: p.nombre,
        desc: `Stock actual: ${p.existencias} (Mín: ${p.stock_minimo})`,
        route: "inventario"
      });
    }
  });
  state.citas.forEach(c => {
    /*if ((c.fecha_inicio || "").slice(0,10) === todayStr && c.estado !== "Cancelada" && c.estado !== "Completada"){*/
    if (c.fecha_inicio && toClinicDateISO(c.fecha_inicio) === todayStr && c.estado !== "Cancelada" && c.estado !== "Completada"){
      alerts.push({
        type: "info",
        cat: "Cita Hoy",
        title: `${c.mascota_nombre || "Paciente"} · ${typeof agTipoCanonico === "function" ? agTipoCanonico(c.tipo_servicio) : c.tipo_servicio}`,
        desc: `${fechaHora(c.fecha_inicio)} (${c.estado})`,
        route: "agenda"
      });
    }
  });
  if (typeof eaAlertasControl === "function") alerts.push(...eaAlertasControl(todayStr, in15, petById));   // próximos controles de consulta
  alerts.push(...agRecordatoriosPendientes());
  return alerts;
}
