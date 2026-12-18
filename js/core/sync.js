async function loadPublicBranding(){
  try {
    const { data } = await sb.from("configuracion_clinica").select("logo_url,favicon_url,custom_bg,login_bg").eq("id", 1).maybeSingle();
    if (data){
      state.globalBranding = {
        logo_url: data.logo_url || "",
        favicon_url: data.favicon_url || "",
        custom_bg: data.custom_bg || "",
        login_bg: data.login_bg || ""
      };
      localStorage.setItem("vx_global_logo_url", state.globalBranding.logo_url);
      localStorage.setItem("vx_global_favicon_url", state.globalBranding.favicon_url);
      localStorage.setItem("vx_global_custom_bg", state.globalBranding.custom_bg);
      localStorage.setItem("vx_global_login_bg", state.globalBranding.login_bg);
    }
  } catch {}
  applyCustomAppearance();
}

async function syncAllData(){
  const clinicas = await db.list("clinicas", "created_at", true);
  state.clinicas = clinicas;

  if (!state.activeClinicaId){
    state.activeClinicaId = perfil?.clinica_id || clinicas[0]?.id || DEFAULT_CLINICA_ID;
  }

  const activeClin = clinicas.find(c => String(c.id) === String(activeClinicaId()));
  const ov = getClinicOverride(activeClinicaId());

  if (activeClin){
    const ownLogo = activeClin.logo_url || getClinicLogoMap()[String(activeClin.id)] || "";
    if (activeClin.logo_url) setClinicLocalLogo(activeClin.id, activeClin.logo_url);
    const dbCoords = (activeClin.latitud != null && activeClin.longitud != null)
      ? `${activeClin.latitud},${activeClin.longitud}`
      : "";
    state.config = {
      id: activeClin.id,
      nombre_clinica: (activeClin.nombre !== undefined && activeClin.nombre !== null && activeClin.nombre !== "") ? activeClin.nombre : (ov.nombre_clinica || "Clínica Veterinaria"),
      nit_ruc: (activeClin.nit_ruc !== undefined && activeClin.nit_ruc !== null && activeClin.nit_ruc !== "") ? activeClin.nit_ruc : (ov.nit_ruc || ""),
      pais: activeClin.pais || ov.pais || "Ecuador",
      provincia: activeClin.provincia || ov.provincia || "Manabí",
      ciudad: activeClin.ciudad || ov.ciudad || "Santa Ana",
      moneda: activeClin.moneda || ov.moneda || "$",
      moneda_iso: activeClin.moneda_iso || ov.moneda_iso || "",
      regional_idioma: activeClin.regional_idioma || ov.regional_idioma || "es_EC",
      zona_horaria: resolveTZ(
        String(activeClin.zona_horaria || "").trim() ||
        String(ov.zona_horaria || "").trim() ||
        DEFAULT_TIMEZONE
      ),
      /*zona_horaria: activeClin.zona_horaria || ov.zona_horaria || "(GMT-05:00) America/Guayaquil",*/
      inicio_semana: activeClin.inicio_semana || ov.inicio_semana || "Lunes",
      formato_hora: activeClin.formato_hora || ov.formato_hora || "12 horas (am/pm)",
      impuesto_nombre: activeClin.impuesto_nombre || ov.impuesto_nombre || "IVA",
      impuesto_porcentaje: activeClin.impuesto_porcentaje ?? ov.impuesto_porcentaje ?? 15,
      telefono: activeClin.telefono || ov.telefono || "",
      email: activeClin.email || ov.email || "",
      email_recordatorios: activeClin.email_recordatorios || ov.email_recordatorios || "",
      emails_reportes: activeClin.emails_reportes || ov.emails_reportes || "",
      direccion: activeClin.direccion || ov.direccion || "",
      sin_direccion: activeClin.sin_direccion ?? ov.sin_direccion ?? false,
      coordenadas: dbCoords || activeClin.coordenadas || ov.coordenadas || "-1.2633707946509414,-80.36605690329509",
      radio_cobertura_km: Number(activeClin.radio_cobertura_km ?? ov.radio_cobertura_km ?? 5),
      servicios_lista: Array.isArray(ov.servicios_lista) ? ov.servicios_lista : [...DEFAULT_VET_SERVICES],
      servicios_custom: Array.isArray(ov.servicios_custom) ? ov.servicios_custom : [],
      especies_lista: (Array.isArray(activeClin.especies_lista) && activeClin.especies_lista.length)
        ? activeClin.especies_lista
        : (Array.isArray(ov.especies_lista) ? ov.especies_lista : ["Canino", "Felino"]),
      precio_consulta: Number(activeClin.precio_consulta ?? ov.precio_consulta ?? 5),
      atencion_24h: activeClin.atencion_24h ?? ov.atencion_24h ?? false,
      horario: activeClin.horario || ov.horario || "Lun - Sáb: 08:00 - 20:00",
      sedes: activeClin.sedes || ov.sedes || "Matriz Central",
      metodos_pago: activeClin.metodos_pago || ov.metodos_pago || "Efectivo, Tarjeta, Transferencia",
      logo_url: ownLogo,
      servicios_activos: ov.servicios_activos || DEFAULT_VET_SERVICES.join(", "),
      duracion_cita: activeClin.config_agenda?.duracion_cita || ov.duracion_cita || 30,
      dias_laborales: activeClin.config_agenda?.dias_laborales || ov.dias_laborales || "Lunes a Sábado",
      ...normalizeAgendaConfig({ ...ov, ...(activeClin.config_agenda || {}) }), //agenda
      perfil_fiscal: activeClin.perfil_fiscal || ov.perfil_fiscal || {}, //perfil fiscal
      regimen_fiscal: ov.regimen_fiscal || "Régimen General",
      prefijo_factura: ov.prefijo_factura || "FAC-",
      alerta_stock_dias: ov.alerta_stock_dias ?? 30,
      sala_espera_mensaje: ov.sala_espera_mensaje || "Bienvenidos a nuestra clínica veterinaria.",
      sala_espera_sonido: ov.sala_espera_sonido ?? true
    };
  } else {
    /*state.config = {
      ...state.config,
      ...ov,
      ...normalizeAgendaConfig(ov),
      id: activeClinicaId(),
      logo_url: getClinicLogoMap()[String(activeClinicaId())] || ""
    };*/
    state.config = {
      ...state.config,
      ...ov,
      ...normalizeAgendaConfig(ov),
      zona_horaria: resolveTZ(ov.zona_horaria || state.config?.zona_horaria || DEFAULT_TIMEZONE),
      regional_idioma: ov.regional_idioma || state.config?.regional_idioma || "es_EC",
      id: activeClinicaId(),
      logo_url: getClinicLogoMap()[String(activeClinicaId())] || ""
    };
  }
  applyCustomAppearance();

  /*const [
    mascotas, propietarios, consultas, vacunas, desparasitaciones,
    cirugias, examenes, medicacion, documentos, citas,
    consultorios, solicitudes, procedimientos, procMascota,
    hospitalizaciones, kardex, productos, proveedores,
    movimientos, movimientosCaja, planesAfiliados, ventas,
    notificaciones, campanas, perfiles, actividad
  ] = await Promise.all([
    db.list("mascotas", "nombre", true),
    db.list("propietarios", "nombre", true),
    db.list("consultas", "fecha", false),
    db.list("vacunas", "fecha", false),
    db.list("desparasitaciones", "fecha", false),
    db.list("cirugias", "fecha", false),
    db.list("examenes", "fecha", false),
    db.list("medicacion", "fecha_inicio", false),
    db.list("documentos_clinicos", "fecha", false),
    db.list("citas", "fecha_inicio", true),
    db.list("consultorios", "nombre", true),
    db.list("solicitudes_tareas", "creado_en", false),
    db.list("procedimientos", "nombre", true),
    db.list("procedimientos_mascota", "fecha", false),
    db.list("hospitalizaciones", "fecha_ingreso", false),
    db.list("kardex_hospitalizacion", "creado_en", false),
    db.list("productos", "nombre", true),
    db.list("proveedores", "nombre", true),
    db.list("movimientos_inventario", "creado_en", false),
    db.list("movimientos_caja", "creado_en", false),
    db.list("planes_afiliados", "fecha_vencimiento", true),
    db.list("ventas", "creado_en", false),
    db.list("notificaciones", "creado_en", false),
    db.list("campanas_marketing", "creado_en", false),
    (async () => {
      if (isSuperAdmin()){
        const { data, error } = await sb.from("perfiles").select("*").or(`clinica_id.eq.${activeClinicaId()},rol.eq.${ROL_SUPER}`).order("creado_en", {ascending: true});
        if (!error && data) return data;
      }
      return db.list("perfiles", "creado_en", true);
    })(),
    db.list("registro_actividad", "creado_en", false)
  ]);*/

  const [
    mascotas, propietarios, consultas, vacunas, desparasitaciones,
    cirugias, examenes, medicacion, documentos, citas,
    consultorios, solicitudes, procedimientos, procMascota,
    hospitalizaciones, jaulasHospitalizacion, kardex, productos, proveedores,
    movimientos, movimientosCaja, planesAfiliados, ventas,
    notificaciones, campanas, perfiles, actividad
  ] = await Promise.all([
    db.list("mascotas", "nombre", true),
    db.list("propietarios", "nombre", true),
    db.list("consultas", "fecha", false),
    db.list("vacunas", "fecha", false),
    db.list("desparasitaciones", "fecha", false),
    db.list("cirugias", "fecha", false),
    db.list("examenes", "fecha", false),
    db.list("medicacion", "fecha_inicio", false),
    db.list("documentos_clinicos", "fecha", false),
    db.list("citas", "fecha_inicio", true),
    db.list("consultorios", "nombre", true),
    db.list("solicitudes_tareas", "creado_en", false),
    db.list("procedimientos", "nombre", true),
    db.list("procedimientos_mascota", "fecha", false),
    db.list("hospitalizaciones", "fecha_ingreso", false),
    db.list("jaulas_hospitalizacion", "nombre", true),
    db.list("kardex_hospitalizacion", "creado_en", false),
    db.list("productos", "nombre", true),
    db.list("proveedores", "nombre", true),
    db.list("movimientos_inventario", "creado_en", false),
    db.list("movimientos_caja", "creado_en", false),
    db.list("planes_afiliados", "fecha_vencimiento", true),
    db.list("ventas", "creado_en", false),
    db.list("notificaciones", "creado_en", false),
    db.list("campanas_marketing", "creado_en", false),
    (async () => {
      if (isSuperAdmin()){
        const { data, error } = await sb.from("perfiles").select("*").or(`clinica_id.eq.${activeClinicaId()},rol.eq.${ROL_SUPER}`).order("creado_en", {ascending: true});
        if (!error && data) return data;
      }
      return db.list("perfiles", "creado_en", true);
    })(),
    db.list("registro_actividad", "creado_en", false)
  ]);

  state.mascotas = mascotas.map(m => ({ ...m, nfc_uid: getPetNfcUid(m) || null }));
  state.mascotas.forEach(m => { if (m.nfc_uid) saveLocalNfcMap(m.nfc_uid, m.id); });

  const propMap = new Map();
  propietarios.forEach(p => propMap.set((p.nombre || "").trim().toLowerCase(), p));
  mascotas.forEach(m => {
    const key = (m.duenio_nombre || "").trim().toLowerCase();
    if (key && !propMap.has(key)){
      propMap.set(key, {
        id: "legacy-" + key,
        nombre: m.duenio_nombre.trim(),
        identificacion: "",
        telefono: m.duenio_telefono || "",
        email: m.duenio_email || "",
        direccion: m.duenio_direccion || "",
        observaciones: "Sincronizado desde ficha de mascota",
        _legacy: true
      });
    }
  });
  state.propietarios = Array.from(propMap.values()).sort((a,b) => (a.nombre||"").localeCompare(b.nombre||""));
  state.consultas = consultas;
  state.vacunas = vacunas;
  state.desparasitaciones = desparasitaciones;
  state.cirugias = cirugias;
  state.examenes = examenes;
  state.medicacion = medicacion;
  state.documentos = documentos;
  state.citas = citas;
  state.consultorios = consultorios;
  state.solicitudes = solicitudes;
  state.procedimientos = procedimientos;
  state.procMascota = procMascota;
  state.hospitalizaciones = hospitalizaciones;
  state.jaulasHospitalizacion = jaulasHospitalizacion;
  state.kardex = kardex;
  state.productos = productos;
  state.proveedores = proveedores;
  state.movimientos = movimientos;
  state.movimientosCaja = movimientosCaja;
  state.planesAfiliados = planesAfiliados;
  state.ventas = ventas;
  state.notificaciones = notificaciones;
  state.campanas = campanas;
  state.perfiles = perfiles;
  state.actividad = actividad.slice(0, 200);

  if (!state.selectedPetId && state.mascotas.length) state.selectedPetId = state.mascotas[0].id;
}
