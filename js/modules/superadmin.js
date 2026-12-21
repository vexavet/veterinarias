/* ============ 0. PANEL MAESTRO SUPER ADMIN SAAS ============ */
function viewSuperAdmin(){
  if (!isSuperAdmin()){ viewDashboard(); return; }
  const activas = state.clinicas.filter(c => c.plan_estado === "Activa").length;
  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Gestión Multi-Tenant · Clínicas Suscriptoras</h1>
        <p class="page-sub">Control maestro de clínicas veterinarias, planes, vigencia y cuotas de consumo</p>
      </div>
      <button class="btn pri" onclick="openClinicaModal()"><i data-lucide="plus"></i> Nueva Clínica Cliente</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card"><div><div class="kpi-label">Clínicas Registradas</div><div class="kpi-val">${state.clinicas.length}</div></div><div class="kpi-ico" style="background:#ccfbf1;color:#0f766e"><i data-lucide="building-2"></i></div></div>
      <div class="kpi-card"><div><div class="kpi-label">Suscripciones Activas</div><div class="kpi-val">${activas}</div></div><div class="kpi-ico" style="background:#dcfce7;color:#15803d"><i data-lucide="check-circle-2"></i></div></div>
      <div class="kpi-card"><div><div class="kpi-label">Clínica Activa en Sesión</div><div class="kpi-val" style="font-size:1.1rem">${esc(state.config.nombre_clinica)}</div></div><div class="kpi-ico" style="background:#dbeafe;color:#1d4ed8"><i data-lucide="layers"></i></div></div>
    </div>

    <div class="card">
      <div class="card-head"><span class="card-title">Directorio de Clínicas Veterinarias</span></div>
      <div class="tbl-wrap">
        <table class="saas-tbl">
          <thead><tr><th>Clínica</th><th>Ciudad / RUC</th><th>Plan</th><th>Vigencia</th><th>Cuotas (WA / SMS / IA)</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            ${state.clinicas.map(c => {
              const cLogo = getClinicOwnLogoUrl(c.id);
              const ov = getClinicOverride(c.id);
              const displayNombre = c.nombre || ov.nombre_clinica || "Clínica";
              const displayRuc = c.nit_ruc || ov.nit_ruc || "Sin RUC";
              return `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px">
                    <div class="sb-logo-badge" style="width:32px;height:32px">${cLogo ? `<img src="${esc(cLogo)}" alt="${esc(displayNombre)}">` : vexavetSvgHTML(22)}</div>
                    <div><strong>${esc(displayNombre)}</strong><div style="font-size:.76rem;color:#64748b">${esc(c.email || c.telefono || "—")}</div></div>
                  </div>
                </td>
                <td>${esc(c.ciudad || ov.ciudad || "—")}<div style="font-size:.76rem;color:#64748b">RUC: ${esc(displayRuc)}</div></td>
                <td><span class="badge b-info">${esc(c.plan_nombre || "Pro")}</span></td>
                <td>${fecha(c.fecha_inicio)} → ${fecha(c.fecha_fin)}</td>
                <td style="font-size:.8rem">${c.cuota_whatsapp||0} WA · ${c.cuota_sms||0} SMS · ${Number(c.cuota_tokens_ia||0).toLocaleString()} IA</td>
                <td><span class="badge ${c.plan_estado==="Activa"?"b-ok":c.plan_estado==="Prueba"?"b-warn":"b-err"}">${esc(c.plan_estado || "Activa")}</span></td>
                <td>
                  <div class="fila">
                    <button class="btn sm pri" onclick="switchTenantClinica('${c.id}');navTo('dashboard')">Entrar</button>
                    <button class="btn sm" onclick="openClinicaModal('${c.id}')">Plan / Editar</button>
                    <button class="btn sm" style="background:#dc2626;color:#fff;border-color:#dc2626" onclick="deleteClinica('${c.id}', '${esc(displayNombre)}')" ${String(c.id) === "11111111-1111-1111-1111-111111111111" ? "disabled title='Clínica principal protegida'" : ""}>Eliminar</button>
                  </div>
                </td>
              </tr>
            `;}).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

let modalClinicLogoDataUrl = "";
function openClinicaModal(id = null){
  const c = id ? state.clinicas.find(x => String(x.id) === String(id)) : null;
  const ov = id ? getClinicOverride(id) : {};
  const isEdit = Boolean(c);
  modalClinicLogoDataUrl = isEdit ? getClinicOwnLogoUrl(c.id) : "";

  openModal({
    title: isEdit ? `Editar Clínica · ${c.nombre || ov.nombre_clinica || ""}` : "Registrar Nueva Clínica Veterinaria",
    size: "xl",
    bodyHTML: `
      ${renderClinicTabsBar("mcl", "general", isSuperAdmin())}
      <form id="f-clinica">
        ${renderClinicTabPanelsHTML({
          prefix: "mcl",
          data: c,
          ov,
          logoUrl: modalClinicLogoDataUrl,
          dis: "",
          includeSaasTab: isSuperAdmin(),
          activeTab: "general"
        })}
      </form>
    `,
    footHTML: `<button type="button" class="btn" onclick="closeModal()">Cancelar</button><button type="submit" form="f-clinica" class="btn pri">Guardar Clínica</button>`
  });

  /*bindClinicTabsSwitching("mcl");*/
  bindClinicTabsSwitching("mcl", newTab => {
    if (newTab === "agenda" && $("f-clinica")){
      const formEl = $("f-clinica");
      const liveLocSrv = extractLocationAndServicesFromForm(formEl);
      const liveCfg = {
        servicios_lista: liveLocSrv.servicios_lista,
        servicios_custom: liveLocSrv.servicios_custom,
        servicios_activos: liveLocSrv.servicios_activos
      };
      const liveServicios = getServiciosActivos(liveCfg);
      formEl.querySelectorAll("[data-servicios-select]").forEach(sel => {
        populateServiciosSelect(sel, { cfg: liveCfg });
      });
      if (typeof refreshAgendaServiciosUI === "function"){
        refreshAgendaServiciosUI(formEl, liveServicios);
      }
    }
  });

  initPhoneIntlWidget("mcl");
  initClinicLocationAndServices("mcl", { logoUrl: modalClinicLogoDataUrl, disabled: false });
  initClinicAgenda("mcl", { disabled: false });
  initClinicVentas("mcl", { disabled: false });

  $("mcl-logo-btn").onclick = () => $("mcl-logo-file").click();
  $("mcl-logo-file").onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      modalClinicLogoDataUrl = await uploadBrandingOrAvatar(f, "clinicas", 400, true);
      $("mcl-logo-preview").innerHTML = `<img src="${esc(modalClinicLogoDataUrl)}" alt="Logo Veterinaria">`;
      updateClinicMapLogo("mcl", modalClinicLogoDataUrl);
      toast("Logo cargado correctamente.");
    } catch {
      toast("No se pudo procesar el logo.", true);
    }
    e.target.value = "";
  };

  $("f-clinica").onsubmit = async e => {
    e.preventDefault();
    const formEl = e.target;
    const fd = new FormData(formEl);
    const nombreVal = (fd.get("nombre") || "").trim();
    const rucVal = (fd.get("nit_ruc") || "").trim();

    if (!nombreVal){
      toast("El nombre o razón social es obligatorio.", true);
      return;
    }

    const dupMsg = checkClinicaDuplicada(nombreVal, rucVal, isEdit ? c.id : null);
    if (dupMsg){
      toast(dupMsg, true);
      return;
    }

    const locSrv = extractLocationAndServicesFromForm(formEl);
    const ag = extractAgendaFromForm(formEl);
    if (ag.error){ toast(ag.error, true); return; }

    const fis = extractFiscalFromForm(formEl);
    if (fis.error){ toast(fis.error, true); return; }

    const vx = extractVentasFromForm(formEl);
    if (vx.error){ toast(vx.error, true); return; }

    const zonaHorariaClean = normalizeTimeZone(locSrv.zona_horaria || fd.get("zona_horaria"));
    if (!zonaHorariaClean){
      toast("Selecciona una zona horaria válida.", true);
      return;
    }
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zonaHorariaClean });
    } catch {
      toast(`La zona horaria "${zonaHorariaClean}" no es válida.`, true);
      return;
    }

    const dbPayload = {
      nombre: nombreVal,
      nit_ruc: rucVal,
      telefono: (fd.get("telefono") || "").trim(),
      email: (fd.get("email") || "").trim(),
      email_recordatorios: (fd.get("email_recordatorios") || "").trim(),
      emails_reportes: (fd.get("emails_reportes") || "").trim(),
      pais: locSrv.pais,
      provincia: locSrv.provincia,
      ciudad: locSrv.ciudad,
      direccion: locSrv.direccion,
      sin_direccion: locSrv.sin_direccion,
      coordenadas: locSrv.coordenadas,
      latitud: locSrv.latitud,
      longitud: locSrv.longitud,
      radio_cobertura_km: locSrv.radio_cobertura_km,
      precio_consulta: locSrv.precio_consulta,
      atencion_24h: locSrv.atencion_24h,
      regional_idioma: locSrv.regional_idioma,
      especies_lista: locSrv.especies_lista,
      moneda_iso: locSrv.moneda_iso,
      zona_horaria: zonaHorariaClean,
      /*zona_horaria: locSrv.zona_horaria,*/
      inicio_semana: locSrv.inicio_semana,
      formato_hora: locSrv.formato_hora,
      horario: ag.horario,
      moneda: locSrv.moneda,
      impuesto_nombre: (fd.get("impuesto_nombre") || "IVA").trim(),
      impuesto_porcentaje: Number(fd.get("impuesto_porcentaje") || 15),
      metodos_pago: (fd.get("metodos_pago") || "").trim(),
      sedes: (fd.get("sedes") || "").trim(),
      config_agenda: ag.config,
      perfil_fiscal: fis.data,
      config_ventas: vx.config,
      logo_url: modalClinicLogoDataUrl || null,
      sala_espera_mensaje: (fd.get("sala_espera_mensaje") || "").trim()
    };

    if (isSuperAdmin()){
      dbPayload.plan_nombre = fd.get("plan_nombre") || "Vexavet Pro";
      dbPayload.plan_estado = fd.get("plan_estado") || "Activa";
      dbPayload.fecha_fin = fd.get("fecha_fin") || null;
      dbPayload.cuota_whatsapp = Number(fd.get("cuota_whatsapp") || 200);
      dbPayload.cuota_sms = Number(fd.get("cuota_sms") || 100);
      dbPayload.cuota_emails = Number(fd.get("cuota_emails") || 3000);
      dbPayload.cuota_tokens_ia = Number(fd.get("cuota_tokens_ia") || 150000);
    }

    const extraConfig = {
      nombre_clinica: nombreVal,
      nit_ruc: rucVal,
      telefono: dbPayload.telefono,
      email: dbPayload.email,
      email_recordatorios: dbPayload.email_recordatorios,
      emails_reportes: dbPayload.emails_reportes,
      pais: dbPayload.pais,
      provincia: dbPayload.provincia,
      ciudad: dbPayload.ciudad,
      direccion: dbPayload.direccion,
      sin_direccion: locSrv.sin_direccion,
      coordenadas: locSrv.coordenadas,
      radio_cobertura_km: locSrv.radio_cobertura_km,
      servicios_lista: locSrv.servicios_lista,
      servicios_custom: locSrv.servicios_custom,
      servicios_activos: locSrv.servicios_activos,
      especies_lista: locSrv.especies_lista,
      precio_consulta: locSrv.precio_consulta,
      atencion_24h: locSrv.atencion_24h,
      regional_idioma: locSrv.regional_idioma,
      moneda_iso: locSrv.moneda_iso,
      zona_horaria: zonaHorariaClean,
      /*zona_horaria: locSrv.zona_horaria,*/
      inicio_semana: locSrv.inicio_semana,
      formato_hora: locSrv.formato_hora,
      horario: dbPayload.horario,
      ...ag.config,
      perfil_fiscal: fis.data,
      config_ventas: vx.config,
      moneda: dbPayload.moneda,
      regimen_fiscal: (fd.get("regimen_fiscal") || "").trim(),
      impuesto_nombre: dbPayload.impuesto_nombre,
      impuesto_porcentaje: dbPayload.impuesto_porcentaje,
      metodos_pago: dbPayload.metodos_pago,
      prefijo_factura: (fd.get("prefijo_factura") || "FAC-").trim(),
      alerta_stock_dias: Number(fd.get("alerta_stock_dias") || 30),
      sala_espera_mensaje: (fd.get("sala_espera_mensaje") || "").trim(),
      sedes: dbPayload.sedes
    };

    try {
      let targetClinicaId = isEdit ? c.id : null;
      if (isEdit){
        await db.update("clinicas", c.id, dbPayload);
        log("Actualizó clínica", "clinicas", nombreVal);
      } else {
        const created = await db.insert("clinicas", dbPayload);
        targetClinicaId = created?.id;
        log("Creó clínica SaaS", "clinicas", nombreVal);
      }
      if (targetClinicaId){
        setClinicLocalLogo(targetClinicaId, modalClinicLogoDataUrl || "");
        saveClinicConfigOverride(targetClinicaId, extraConfig);
      }
      closeModal();
      await syncAllData();
      renderSaas();
      toast(isEdit ? "Datos de la clínica actualizados." : "Nueva clínica creada.");
    } catch (err) {
      toast("Error al guardar clínica: " + (err?.message || "Verifica los datos"), true);
    }
  };
}
