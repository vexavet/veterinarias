function renderModule(){
  const routes = {
    superadmin: viewSuperAdmin,
    dashboard: viewDashboard,
    agenda: viewAgenda,
    propietarios: viewPropietarios,
    mascotas: viewMascotas,
    historia: viewHistoriaClinica,
    procedimientos: viewProcedimientos,
    hospitalizacion: viewHospitalizacion,
    solicitudes: viewSolicitudes,
    planes: viewPlanesSalud,
    pos: viewPOS,
    inventario: viewInventario,
    facturacion: viewFacturacion,
    recordatorios: viewRecordatorios,
    marketing: viewMarketing,
    informes: viewInformes,
    importador: viewImportador,
    usuarios: viewUsuarios,
    configuracion: viewConfiguracion,
    auditoria: viewAuditoria
  };
  if (!vxRutaPermitida(state.route)) return vxVistaBloqueada();
  (routes[state.route] || viewDashboard)();
}
