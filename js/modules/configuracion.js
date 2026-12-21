/* ============ 18. CONFIGURACIÓN DE CLÍNICA + BRANDING EXCLUSIVO SUPER ADMIN ============ */
let cfgClinicLogoDraft = "";
function viewConfiguracion(){
  if (!isAdmin()){ viewDashboard(); return; }
  const c = state.config;
  const editing = Boolean(state.configEditMode);
  const dis = editing ? "" : "disabled";
  const currentClinicLogo = editing ? cfgClinicLogoDraft : getClinicOwnLogoUrl(activeClinicaId());
  const ov = getClinicOverride(activeClinicaId());

  const superAppearanceCard = isSuperAdmin() ? `
    <div class="card" style="margin-top:20px;border-color:#99f6e4">
      <div class="card-head" style="background:#f0fdfa">
        <div>
          <span class="card-title"><i data-lucide="palette" style="width:16px;height:16px;vertical-align:-3px;margin-right:6px;color:var(--saas-pri)"></i>Personalización Visual Global VEXAVET (Exclusivo Super Admin)</span>
          <div style="font-size:.78rem;color:#475569;margin-top:2px">Define el logo global de Vexavet, el ícono de pestaña y los fondos de pantalla.</div>
        </div>
        <span class="badge b-teal">Solo Super Admin</span>
      </div>
      <div class="card-body">
        <div class="grid-3">
          <div style="border:1px solid var(--saas-border);border-radius:10px;padding:14px;background:#f8fafc;display:grid;gap:10px">
            <strong style="font-size:.9rem">Logo Global VEXAVET (Portada y Login)</strong>
            <div style="display:flex;align-items:center;gap:12px">
              ${brandBadgeHTML(48)}
              <span style="font-size:.78rem;color:#64748b">Se muestra en la portada de bienvenida, diálogo de inicio de sesión y encabezado Super Admin.</span>
            </div>
            <input type="file" id="cfg-global-logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden>
            <div class="fila">
              <button type="button" class="btn sm pri" onclick="$('cfg-global-logo-file').click()"><i data-lucide="upload"></i> Subir Logo Global</button>
              ${getGlobalBrandLogoUrl() ? `<button type="button" class="btn sm pel" id="cfg-global-logo-del">Restaurar</button>` : ""}
            </div>
          </div>

          <div style="border:1px solid var(--saas-border);border-radius:10px;padding:14px;background:#f8fafc;display:grid;gap:10px">
            <strong style="font-size:.9rem">Ícono de la Página (Favicon)</strong>
            <div style="display:flex;align-items:center;gap:12px">
              <img src="${esc(getPageIconUrl() || DEFAULT_FAVICON)}" alt="Favicon" style="width:42px;height:42px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;padding:4px;object-fit:contain">
              <span style="font-size:.78rem;color:#64748b">Se muestra en la pestaña del navegador junto al título.</span>
            </div>
            <input type="file" id="cfg-fav-file" accept="image/png,image/jpeg,image/webp,image/x-icon,image/svg+xml" hidden>
            <div class="fila">
              <button type="button" class="btn sm pri" onclick="$('cfg-fav-file').click()"><i data-lucide="upload"></i> Subir Ícono</button>
              ${getPageIconUrl() ? `<button type="button" class="btn sm pel" id="cfg-fav-del">Restaurar</button>` : ""}
            </div>
          </div>

          <div style="border:1px solid var(--saas-border);border-radius:10px;padding:14px;background:#f8fafc;display:grid;gap:10px">
            <strong style="font-size:.9rem">Fondo del Panel Super Admin</strong>
            <div class="fila" style="gap:6px">
              ${[
                { label: "Gris Claro", val: "" },
                { label: "Verde Menta", val: "linear-gradient(135deg,#ecfdf5 0%,#e0f2fe 100%)" },
                { label: "Azul Cielo", val: "linear-gradient(135deg,#eff6ff 0%,#dbeafe 100%)" },
                { label: "Lavanda", val: "linear-gradient(135deg,#f5f3ff 0%,#ede9fe 100%)" },
                { label: "Arena", val: "linear-gradient(135deg,#fffbeb 0%,#fef3c7 100%)" }
              ].map(sw => `<button type="button" class="bg-swatch" title="${sw.label}" style="background:${sw.val || "#f3f6fa"}" data-bg-val="${esc(sw.val)}"></button>`).join("")}
            </div>
            <input type="file" id="cfg-bg-file" accept="image/jpeg,image/png,image/webp" hidden>
            <div class="fila">
              <button type="button" class="btn sm" onclick="$('cfg-bg-file').click()"><i data-lucide="image"></i> Imagen de Fondo</button>
              ${getCustomBg() ? `<button type="button" class="btn sm pel" id="cfg-bg-del">Restaurar</button>` : ""}
            </div>
          </div>
        </div>

        <div style="margin-top:14px;border:1px solid var(--saas-border);border-radius:10px;padding:14px;background:#f8fafc;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
          <div>
            <strong style="font-size:.9rem">Imagen de Fondo de la Portada / Login</strong>
            <div style="font-size:.78rem;color:#64748b">Personaliza la fotografía de fondo de la pantalla de bienvenida.</div>
          </div>
          <div class="fila">
            <input type="file" id="cfg-login-bg-file" accept="image/jpeg,image/png,image/webp" hidden>
            <button type="button" class="btn sm" onclick="$('cfg-login-bg-file').click()"><i data-lucide="image"></i> Cambiar Fondo de Portada</button>
            ${getLoginBg() ? `<button type="button" class="btn sm pel" id="cfg-login-bg-del">Restaurar Fondo Original</button>` : ""}
          </div>
        </div>
      </div>
    </div>
  ` : "";

  $("workspace").innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Configuración de la Clínica</h1>
        <p class="page-sub">Logo de tu veterinaria, datos fiscales, localización, servicios, agenda y preferencias operativas</p>
      </div>
      <div class="fila">
        ${!editing
          ? `<button type="button" class="btn pri" id="btn-cfg-edit"><i data-lucide="edit-3"></i> Editar configuración</button>`
          : `<button type="button" class="btn" id="btn-cfg-cancel">Cancelar</button>
             <button type="submit" form="f-cfg" class="btn pri"><i data-lucide="save"></i> Guardar configuración</button>`}
      </div>
    </div>

    <div class="card">
      <div class="card-body">
        ${renderClinicTabsBar("cfg", state.cfgTab, false)}

        <form id="f-cfg">
          ${renderClinicTabPanelsHTML({
            prefix: "cfg",
            data: c,
            ov,
            logoUrl: currentClinicLogo,
            dis,
            includeSaasTab: false,
            activeTab: state.cfgTab
          })}
        </form>
      </div>
    </div>

    ${superAppearanceCard}
  `;

  /*bindClinicTabsSwitching("cfg", newTab => {
    state.cfgTab = newTab;
  });*/
  bindClinicTabsSwitching("cfg", newTab => {
    state.cfgTab = newTab;
    if (newTab === "agenda" && state.configEditMode && $("f-cfg")){
      const liveLocSrv = extractLocationAndServicesFromForm($("f-cfg"));
      const liveServicios = getServiciosActivos({
        servicios_lista: liveLocSrv.servicios_lista,
        servicios_custom: liveLocSrv.servicios_custom,
        servicios_activos: liveLocSrv.servicios_activos
      });
      if (typeof refreshAgendaServiciosUI === "function"){
        refreshAgendaServiciosUI($("f-cfg"), liveServicios);
      }
      document.querySelectorAll("#f-cfg [data-servicios-select]").forEach(sel => {
        populateServiciosSelect(sel, { cfg: { servicios_activos: liveServicios } });
      });
    }
  });

  initPhoneIntlWidget("cfg");
  initClinicLocationAndServices("cfg", { logoUrl: currentClinicLogo, disabled: !editing });
  initClinicAgenda("cfg", { disabled: !editing });   // en configuracion.js
  initClinicVentas("cfg", { disabled: !editing });
  

  if (!editing){
    $("btn-cfg-edit").onclick = () => {
      cfgClinicLogoDraft = getClinicOwnLogoUrl(activeClinicaId());
      state.configEditMode = true;
      viewConfiguracion();
      icons();
    };
  } else {
    $("btn-cfg-cancel").onclick = () => {
      state.configEditMode = false;
      viewConfiguracion();
      icons();
    };
    $("cfg-logo-btn").onclick = () => $("cfg-logo-file").click();
    $("cfg-logo-file").onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        cfgClinicLogoDraft = await uploadBrandingOrAvatar(f, "clinicas", 400, true);
        $("cfg-logo-preview").innerHTML = `<img src="${esc(cfgClinicLogoDraft)}" alt="Logo Veterinaria">`;
        updateClinicMapLogo("cfg", cfgClinicLogoDraft);
        toast("Logo listo. Pulsa 'Guardar configuración' para confirmar.");
      } catch {
        toast("No se pudo procesar el logo.", true);
      }
      e.target.value = "";
    };
  }

  $("f-cfg").onsubmit = async e => {
    e.preventDefault();
    if (!state.configEditMode) return;
    const formEl = e.target;
    const fd = new FormData(formEl);
    const nombreVal = (fd.get("nombre") || "").trim();
    const rucVal = (fd.get("nit_ruc") || "").trim();

    if (!nombreVal){
      toast("El nombre o razón social no puede estar vacío.", true);
      return;
    }

    const dupMsg = checkClinicaDuplicada(nombreVal, rucVal, activeClinicaId());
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
      moneda_iso: locSrv.moneda_iso,
      /*zona_horaria: locSrv.zona_horaria,*/
      zona_horaria: zonaHorariaClean,
      inicio_semana: locSrv.inicio_semana,
      formato_hora: locSrv.formato_hora,
      horario: ag.horario,
      moneda: locSrv.moneda,
      impuesto_nombre: (fd.get("impuesto_nombre") || "IVA").trim(),
      impuesto_porcentaje: Number(fd.get("impuesto_porcentaje") || 15),
      metodos_pago: (fd.get("metodos_pago") || "").trim(),
      sedes: (fd.get("sedes") || "").trim(),
      logo_url: cfgClinicLogoDraft || null,
      sedes: (fd.get("sedes") || "").trim(),
      config_agenda: ag.config,
      especies_lista: locSrv.especies_lista,
      perfil_fiscal: fis.data,
      config_ventas: vx.config,
      logo_url: cfgClinicLogoDraft || null,
      sala_espera_mensaje: (fd.get("sala_espera_mensaje") || "").trim()
    };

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
      /*zona_horaria: locSrv.zona_horaria,*/
      zona_horaria: dbPayload.zona_horaria,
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
      await db.update("clinicas", activeClinicaId(), dbPayload);
      setClinicLocalLogo(activeClinicaId(), cfgClinicLogoDraft || "");
      saveClinicConfigOverride(activeClinicaId(), extraConfig);
      state.configEditMode = false;
      log("Actualizó configuración de clínica", "clinicas", nombreVal);
      await syncAllData();
      renderSaas();
      toast("Configuración guardada correctamente.");
    } catch (err) {
      toast("Error al guardar configuración: " + (err?.message || "Verifica los datos"), true);
    }
  };

  if (isSuperAdmin()){
    const saveGlobalBranding = async patch => {
      state.globalBranding = { ...state.globalBranding, ...patch };
      localStorage.setItem("vx_global_logo_url", state.globalBranding.logo_url || "");
      localStorage.setItem("vx_global_favicon_url", state.globalBranding.favicon_url || "");
      localStorage.setItem("vx_global_custom_bg", state.globalBranding.custom_bg || "");
      localStorage.setItem("vx_global_login_bg", state.globalBranding.login_bg || "");
      applyCustomAppearance();
      try {
        await sb.from("configuracion_clinica").upsert({ id: 1, ...state.globalBranding });
      } catch {}
    };

    if ($("cfg-global-logo-file")){
      $("cfg-global-logo-file").onchange = async e => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const url = await uploadBrandingOrAvatar(f, "branding", 400, true);
          await saveGlobalBranding({ logo_url: url });
          toast("Logo global VEXAVET actualizado.");
          renderSaas();
        } catch { toast("No se pudo subir el logo global.", true); }
        e.target.value = "";
      };
    }
    if ($("cfg-global-logo-del")){
      $("cfg-global-logo-del").onclick = async () => {
        await saveGlobalBranding({ logo_url: "" });
        toast("Logo global restaurado.");
        renderSaas();
      };
    }
    if ($("cfg-fav-file")){
      $("cfg-fav-file").onchange = async e => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const url = await uploadBrandingOrAvatar(f, "branding", 128, true);
          await saveGlobalBranding({ favicon_url: url });
          toast("Ícono de página actualizado.");
          renderSaas();
        } catch { toast("No se pudo subir el ícono.", true); }
        e.target.value = "";
      };
    }
    if ($("cfg-fav-del")){
      $("cfg-fav-del").onclick = async () => {
        await saveGlobalBranding({ favicon_url: "" });
        toast("Ícono restaurado.");
        renderSaas();
      };
    }
    document.querySelectorAll("[data-bg-val]").forEach(btn => {
      btn.onclick = async () => {
        await saveGlobalBranding({ custom_bg: btn.dataset.bgVal });
        toast("Fondo actualizado.");
        renderSaas();
      };
    });
    if ($("cfg-bg-file")){
      $("cfg-bg-file").onchange = async e => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const url = await uploadBrandingOrAvatar(f, "branding", 1600, false);
          await saveGlobalBranding({ custom_bg: url });
          toast("Imagen de fondo aplicada.");
          renderSaas();
        } catch { toast("No se pudo subir la imagen.", true); }
        e.target.value = "";
      };
    }
    if ($("cfg-bg-del")){
      $("cfg-bg-del").onclick = async () => {
        await saveGlobalBranding({ custom_bg: "" });
        toast("Fondo restaurado.");
        renderSaas();
      };
    }
    if ($("cfg-login-bg-file")){
      $("cfg-login-bg-file").onchange = async e => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const url = await uploadBrandingOrAvatar(f, "branding", 1600, false);
          await saveGlobalBranding({ login_bg: url });
          toast("Fondo de portada actualizado.");
          renderSaas();
        } catch { toast("No se pudo subir la imagen.", true); }
        e.target.value = "";
      };
    }
    if ($("cfg-login-bg-del")){
      $("cfg-login-bg-del").onclick = async () => {
        await saveGlobalBranding({ login_bg: "" });
        toast("Fondo de portada restaurado.");
        renderSaas();
      };
    }
  }
}
