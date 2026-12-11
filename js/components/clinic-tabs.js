/* ============ HELPER DE PESTAÑAS REUTILIZABLE PARA PERFIL / MODAL DE CLÍNICA ============ */
function renderClinicTabsBar(prefix, activeTab, includeSaasTab = false){
  const tabs = [
    { id: "general", label: "Información general", icon: "home" },
    { id: "localizacion", label: "Localización y servicios", icon: "signpost" },
    { id: "agenda", label: "Agenda y disponibilidad", icon: "calendar" },
    { id: "fiscal", label: "Perfil fiscal", icon: "banknote" },
    { id: "ventas", label: "Ventas e inventario", icon: "clipboard-list" },
    { id: "preferencias", label: "Preferencias", icon: "sliders-horizontal" },
    { id: "sala", label: "Sala de espera", icon: "monitor" },
    { id: "sedes", label: "Sedes vinculadas", icon: "link" },
    ...(includeSaasTab ? [{ id: "saas", label: "Suscripción y Cuotas SaaS", icon: "shield" }] : [])
  ];
  return `
    <div class="cl-tabs-wrap" id="${prefix}-tabs">
      ${tabs.map(t => `
        <button type="button" class="cl-tab-btn ${activeTab === t.id ? "active" : ""}" data-tab="${t.id}">
          <i data-lucide="${t.icon}"></i>
          <span>${t.label}</span>
        </button>
      `).join("")}
    </div>
  `;
}

function bindClinicTabsSwitching(prefix, onTabChange){
  const wrap = $(`${prefix}-tabs`);
  if (!wrap) return;
  wrap.querySelectorAll(".cl-tab-btn").forEach(btn => {
    btn.onclick = () => {
      const target = btn.dataset.tab;
      wrap.querySelectorAll(".cl-tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === target));
      document.querySelectorAll(`[data-${prefix}-panel]`).forEach(p => {
        p.hidden = p.getAttribute(`data-${prefix}-panel`) !== target;
      });
      if (target === "localizacion"){
        setTimeout(() => refreshClinicLocationMap(prefix), 40);
      }
      if (onTabChange) onTabChange(target);
    };
  });
}

function renderClinicTabPanelsHTML({ prefix, data, ov, logoUrl, dis = "", includeSaasTab = false, activeTab = "general" }){
  const show = tab => activeTab === tab ? "" : "hidden";
  const nombreVal = data?.nombre ?? data?.nombre_clinica ?? ov?.nombre_clinica ?? "";
  const rucVal = data?.nit_ruc ?? ov?.nit_ruc ?? "";
  const telVal = data?.telefono ?? ov?.telefono ?? "+593";
  const emailVal = data?.email ?? ov?.email ?? "";
  const emailRecVal = data?.email_recordatorios ?? ov?.email_recordatorios ?? "";
  const emailsRepVal = data?.emails_reportes ?? ov?.emails_reportes ?? "";

  /* Datos pestaña Localización y Servicios */
  const sinDirChecked = Boolean(data?.sin_direccion ?? ov?.sin_direccion ?? false);
  const dbCoords = (data?.latitud != null && data?.longitud != null) ? `${data.latitud},${data.longitud}` : "";
  const coordsVal = dbCoords || data?.coordenadas || ov?.coordenadas || "-1.2633707946509414,-80.36605690329509";
  const radioKmVal = Number(data?.radio_cobertura_km ?? ov?.radio_cobertura_km ?? 5);
  const ciudadVal = data?.ciudad ?? ov?.ciudad ?? "Santa Ana";
  const provinciaVal = data?.provincia ?? ov?.provincia ?? "Manabí";
  const paisVal = data?.pais ?? ov?.pais ?? "Ecuador";
  const dirVal = data?.direccion ?? ov?.direccion ?? "";

  const activeServices = Array.isArray(ov?.servicios_lista)
    ? ov.servicios_lista
    : (typeof ov?.servicios_activos === "string" && ov.servicios_activos.trim()
        ? ov.servicios_activos.split(",").map(s => s.trim()).filter(Boolean)
        : [...DEFAULT_VET_SERVICES]);
  const customServices = Array.isArray(ov?.servicios_custom) ? ov.servicios_custom : [];
  const allServiceChoices = Array.from(new Set([...DEFAULT_VET_SERVICES, ...customServices, ...activeServices]));

  const activeSpecies = Array.isArray(ov?.especies_lista) ? ov.especies_lista : ["Canino", "Felino"];
  const allSpeciesChoices = Array.from(new Set([...DEFAULT_VET_SPECIES, ...activeSpecies]));

  const precioConsultaVal = data?.precio_consulta ?? ov?.precio_consulta ?? 5;
  const atencion24hChecked = Boolean(data?.atencion_24h ?? ov?.atencion_24h ?? false);

  const regionalVal = data?.regional_idioma ?? ov?.regional_idioma ?? "es_EC";
  const monedaIsoVal = data?.moneda_iso ?? ov?.moneda_iso ?? "";
  const zonaHorariaVal = data?.zona_horaria ?? ov?.zona_horaria ?? "(GMT-05:00) America/Guayaquil";
  const inicioSemanaVal = data?.inicio_semana ?? ov?.inicio_semana ?? "Lunes";
  const formatoHoraVal = data?.formato_hora ?? ov?.formato_hora ?? "12 horas (am/pm)";

  /* Otras pestañas */
  const horarioVal = data?.horario ?? ov?.horario ?? "Lun - Sáb: 08:00 - 20:00";
  const durCitaVal = ov?.duracion_cita ?? 30;
  const diasLabVal = ov?.dias_laborales ?? "Lunes a Sábado";
  const monedaVal = data?.moneda ?? ov?.moneda ?? "$";
  const impNomVal = data?.impuesto_nombre ?? ov?.impuesto_nombre ?? "IVA";
  const impPctVal = data?.impuesto_porcentaje ?? ov?.impuesto_porcentaje ?? 15;
  const regFiscalVal = ov?.regimen_fiscal ?? "Régimen General";
  const metodosVal = data?.metodos_pago ?? ov?.metodos_pago ?? "Efectivo, Tarjeta, Transferencia";
  const prefijoFacVal = ov?.prefijo_factura ?? "FAC-";
  const alertaStockVal = ov?.alerta_stock_dias ?? 30;
  const salaMsgVal = ov?.sala_espera_mensaje ?? "Bienvenidos a nuestra clínica veterinaria.";
  const sedesVal = data?.sedes ?? ov?.sedes ?? "Matriz Central";

  return `
    <!-- PESTAÑA 1: INFORMACIÓN GENERAL -->
    <div data-${prefix}-panel="general" ${show("general")}>
      <div class="cl-logo-section">
        <div class="cl-logo-row">
          <span class="cl-logo-label">Logo</span>
          <div class="cl-logo-circle-wrap">
            <div class="cl-logo-circle" id="${prefix}-logo-preview">
              ${logoUrl ? `<img src="${esc(logoUrl)}" alt="Logo Veterinaria">` : vexavetSvgHTML(48)}
            </div>
            <button type="button" class="cl-logo-pencil" id="${prefix}-logo-btn" title="Cambiar logo de la veterinaria" ${dis}>
              <i data-lucide="pencil" style="width:14px;height:14px"></i>
            </button>
            <input type="file" id="${prefix}-logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden ${dis}>
          </div>
        </div>
      </div>

      <div class="cl-field-row">
        <label>Nombre o Razón social</label>
        <div>
          <input name="nombre" value="${esc(nombreVal)}" required placeholder="Ej. Clínica Veterinaria King Dog" ${dis}>
        </div>
      </div>

      <div class="cl-field-row">
        <label>Número de identificación tributaria o CC</label>
        <div>
          <input name="nit_ruc" value="${esc(rucVal)}" placeholder="Ej. 0990000000001" ${dis}>
        </div>
      </div>

      <div class="cl-field-row">
        <label>Teléfono</label>
        <div>
          ${buildPhoneIntlHTML(prefix, telVal, Boolean(dis))}
        </div>
      </div>

      <div class="cl-field-row">
        <label>Correo electrónico</label>
        <div>
          <div class="cl-at-group">
            <span class="cl-at-prefix">@</span>
            <input type="email" name="email" value="${esc(emailVal)}" placeholder="contacto@veterinaria.com" ${dis}>
          </div>
          <div class="cl-field-help">Email de contacto para comunicaciones</div>
        </div>
      </div>

      <div class="cl-field-row">
        <label>Correo para recordatorios</label>
        <div>
          <div class="cl-at-group">
            <span class="cl-at-prefix">@</span>
            <input type="email" name="email_recordatorios" value="${esc(emailRecVal)}" placeholder="recordatorios@veterinaria.com" ${dis}>
          </div>
          <div class="cl-field-help">Email para envío de recordatorios o remarketing</div>
        </div>
      </div>

      <div class="cl-field-row">
        <label>Correos para reportes mensuales</label>
        <div>
          <div class="cl-at-group">
            <span class="cl-at-prefix">@</span>
            <input type="text" name="emails_reportes" value="${esc(emailsRepVal)}" placeholder="gerencia@veterinaria.com, admin@veterinaria.com" ${dis}>
          </div>
          <div class="cl-field-help">Correos adicionales, separados por coma, que recibirán el reporte ejecutivo mensual. No necesitan ser usuarios del sistema.</div>
        </div>
      </div>
    </div>

    <!-- PESTAÑA 2: LOCALIZACIÓN Y SERVICIOS -->
    <div data-${prefix}-panel="localizacion" ${show("localizacion")}>
      <!-- BLOQUE 1: UBICACIÓN -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Ubicación:</h4></div>

        <div class="cl-field-row">
          <label>Sin dirección</label>
          <div>
            <label class="vx-switch-wrap ${dis ? "is-disabled" : ""}">
              <span class="vx-switch">
                <input type="checkbox" name="sin_direccion" id="${prefix}-sin-dir" ${sinDirChecked ? "checked" : ""} ${dis}>
                <span class="vx-switch-slider"></span>
              </span>
              <span class="vx-switch-text">Marca esta opción si la veterinaria no tiene una dirección física o sólo ofrece su servicios a domicilio</span>
            </label>
          </div>
        </div>

        <div class="cl-field-row">
          <label id="${prefix}-zona-lbl">${sinDirChecked ? "Zona de cobertura" : "Ubicación"}</label>
          <div>
            <div class="cl-coord-group">
              <button type="button" class="cl-coord-btn" id="${prefix}-set-loc-btn" aria-expanded="false" aria-controls="${prefix}-map-panel">
                <i data-lucide="map-pin" style="width:15px;height:15px;color:#6366f1"></i>
                <span>Clic aquí para establecer</span>
              </button>
              <input type="text" name="coordenadas" id="${prefix}-coords-input" class="cl-coord-input" value="${esc(coordsVal)}" placeholder="-1.263370,-80.366056" ${dis}>
              <input type="number" step="0.1" min="0.1" max="500" name="radio_cobertura_km" id="${prefix}-radio-input" class="cl-radius-input" value="${esc(radioKmVal)}" title="Radio de cobertura en kilómetros" ${sinDirChecked ? "" : "hidden"} ${dis}>
              <span class="cl-radius-badge" id="${prefix}-radio-badge" ${sinDirChecked ? "" : "hidden"}>Radio: ${formatRadiusLabel(radioKmVal)}</span>
            </div>
            <div class="cl-field-help">Coordenadas para la zona en la que prestas tus servicios</div>

            <!-- MAPA INTERACTIVO (LEAFLET + OPENSTREETMAP) -->
            <div class="cl-map-panel" id="${prefix}-map-panel" hidden>
              <div class="cl-map-toolbar">
                <span><i data-lucide="navigation" style="width:13px;height:13px;vertical-align:-2px;color:#2563eb;margin-right:4px"></i>Haz clic en el mapa o arrastra el logo de la veterinaria para fijar ubicación</span>
                <span id="${prefix}-map-status" style="font-weight:600;color:#4f46e5">${sinDirChecked ? `Cobertura a domicilio activa (${formatRadiusLabel(radioKmVal)})` : "Ubicación física"}</span>
              </div>
              <div class="cl-map-canvas" id="${prefix}-map"></div>
            </div>
          </div>
        </div>

        <div class="cl-field-row" id="${prefix}-dir-fisica-row" ${sinDirChecked ? "hidden" : ""}>
          <label>Dirección</label>
          <div>
            <div class="cl-at-group">
              <span class="cl-at-prefix"><i data-lucide="map" style="width:16px;height:16px"></i></span>
              <input type="text" name="direccion" id="${prefix}-dir-input" value="${esc(dirVal)}" placeholder="Se completa al elegir la ubicación en el mapa" ${dis}>
            </div>
            <div class="cl-field-help">Ubicación física de la veterinaria</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Ciudad o Municipio</label>
          <div>
            <div class="cl-triple-group">
              <input type="text" name="ciudad" value="${esc(ciudadVal)}" placeholder="Ciudad o Municipio" ${dis}>
              <input type="text" name="provincia" value="${esc(provinciaVal)}" placeholder="Provincia / Estado" ${dis}>
              <input type="text" name="pais" value="${esc(paisVal)}" placeholder="País" ${dis}>
            </div>
            <div class="cl-field-help">Donde se tiene cobertura para la prestación de servicios</div>
          </div>
        </div>
      </div>

      <!-- BLOQUE 2: SERVICIOS -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Servicios:</h4></div>

        <div class="cl-field-row">
          <label>Servicios ofertados</label>
          <div>
            <div class="cl-ms-wrap" id="${prefix}-serv-ms">
              <button type="button" class="cl-ms-trigger" id="${prefix}-serv-btn" ${dis}>
                <span id="${prefix}-serv-summary">${activeServices.length} servicios seleccionados</span>
                <i data-lucide="chevron-down" style="width:16px;height:16px;color:#64748b"></i>
              </button>
              <div class="cl-ms-dropdown" id="${prefix}-serv-dd" hidden>
                <div class="cl-ms-list" id="${prefix}-serv-list">
                  ${allServiceChoices.map(srv => `
                    <label class="cl-ms-item">
                      <input type="checkbox" name="servicios_item" value="${esc(srv)}" ${activeServices.includes(srv) ? "checked" : ""} ${dis}>
                      <span>${esc(srv)}</span>
                    </label>
                  `).join("")}
                </div>
                <div class="cl-ms-add">
                  <input type="text" id="${prefix}-serv-new" placeholder="Agregar servicio personalizado..." ${dis}>
                  <button type="button" class="btn sm pri" id="${prefix}-serv-add-btn" ${dis}>Agregar</button>
                </div>
              </div>
            </div>
            <div class="cl-field-help">Informativo para ser localizado por posibles clientes, no condiciona el funcionamiento del sistema</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Especies que atiende</label>
          <div>
            <div class="cl-ms-wrap" id="${prefix}-esp-ms">
              <button type="button" class="cl-ms-trigger" id="${prefix}-esp-btn" ${dis}>
                <span id="${prefix}-esp-summary">${activeSpecies.length ? esc(activeSpecies.join(", ")) : "Selecciona especies"}</span>
                <i data-lucide="chevron-down" style="width:16px;height:16px;color:#64748b"></i>
              </button>
              <div class="cl-ms-dropdown" id="${prefix}-esp-dd" hidden>
                <div class="cl-ms-list" id="${prefix}-esp-list">
                  ${allSpeciesChoices.map(sp => `
                    <label class="cl-ms-item">
                      <input type="checkbox" name="especies_item" value="${esc(sp)}" ${activeSpecies.includes(sp) ? "checked" : ""} ${dis}>
                      <span>${esc(sp)}</span>
                    </label>
                  `).join("")}
                </div>
              </div>
            </div>
            <div class="cl-field-help">Informativo para ser localizado por posibles clientes, no condiciona el funcionamiento del sistema</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Precio consulta</label>
          <div>
            <div class="cl-money-group">
              <span class="cl-money-prefix">${esc(monedaVal || "$")}</span>
              <input type="number" step="0.01" min="0" name="precio_consulta" value="${esc(precioConsultaVal)}" placeholder="5" ${dis}>
            </div>
            <div class="cl-field-help">Valor promedio de carácter informativo</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>24 horas</label>
          <div>
            <label class="vx-switch-wrap ${dis ? "is-disabled" : ""}">
              <span class="vx-switch">
                <input type="checkbox" name="atencion_24h" ${atencion24hChecked ? "checked" : ""} ${dis}>
                <span class="vx-switch-slider"></span>
              </span>
            </label>
          </div>
        </div>
      </div>

      <!-- BLOQUE 3: REGIÓN Y FORMATOS -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Región y formatos:</h4></div>

        <div class="cl-field-row">
          <label>Regional e idioma</label>
          <div>
            <select name="regional_idioma" ${dis}>
              ${REGIONAL_OPTIONS.map(r => `
                <option value="${esc(r.code)}" ${regionalVal === r.code ? "selected" : ""}>${esc(r.label)} · Moneda: ${esc(r.moneda)} · Código: ${esc(r.code)}</option>
              `).join("")}
            </select>
            <div class="cl-field-help">Establece los formatos de fechas e idioma para todo del sistema</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Moneda</label>
          <div>
            <select name="moneda_iso" ${dis}>
              ${CURRENCY_OPTIONS.map(m => `
                <option value="${esc(m.iso)}" ${monedaIsoVal === m.iso ? "selected" : ""}>${esc(m.label)}</option>
              `).join("")}
            </select>
            <div class="cl-field-help">Establece la moneda de uso en la veterinaria</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Zona horaria</label>
          <div>
            <select name="zona_horaria" ${dis}>
              ${TIMEZONE_OPTIONS.map(tz => `
                <option value="${esc(tz)}" ${zonaHorariaVal === tz ? "selected" : ""}>${esc(tz)}</option>
              `).join("")}
            </select>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Inicio de semana</label>
          <div>
            <select name="inicio_semana" ${dis}>
              ${["Lunes", "Domingo", "Sábado"].map(d => `
                <option value="${esc(d)}" ${inicioSemanaVal === d ? "selected" : ""}>${esc(d)}</option>
              `).join("")}
            </select>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Formato de hora</label>
          <div>
            <select name="formato_hora" ${dis}>
              ${["12 horas (am/pm)", "24 horas"].map(fh => `
                <option value="${esc(fh)}" ${formatoHoraVal === fh ? "selected" : ""}>${esc(fh)}</option>
              `).join("")}
            </select>
            <div class="cl-field-help">Se aplica a la agenda y a las horas que se muestran en el sistema</div>
          </div>
        </div>
      </div>
    </div>

    <!-- PESTAÑA 3: AGENDA Y DISPONIBILIDAD -->
    <div data-${prefix}-panel="agenda" ${show("agenda")}>
      ${renderAgendaTabHTML({ prefix, data, ov, dis })}
    </div>

    <!-- PESTAÑA 4: PERFIL FISCAL -->
    <div data-${prefix}-panel="fiscal" ${show("fiscal")}>
      ${renderFiscalTabHTML({ data, ov, dis, imp: { moneda: monedaVal, regimen: regFiscalVal, nombre: impNomVal, pct: impPctVal } })}
    </div>

      
    </div>

    <!-- PESTAÑA 5: VENTAS E INVENTARIO -->
    <div data-${prefix}-panel="ventas" ${show("ventas")}>
      <div class="form-grid">
        <div class="full"><label>Métodos de Pago Aceptados (separados por coma)</label><input name="metodos_pago" value="${esc(metodosVal)}" ${dis}></div>
        <div><label>Prefijo de Comprobantes</label><input name="prefijo_factura" value="${esc(prefijoFacVal)}" ${dis}></div>
        <div><label>Días de Antelación Alerta Vencimiento Stock</label><input type="number" min="1" name="alerta_stock_dias" value="${esc(alertaStockVal)}" ${dis}></div>
      </div>
    </div>

    <!-- PESTAÑA 6: PREFERENCIAS -->
    <div data-${prefix}-panel="preferencias" ${show("preferencias")}>
      <div class="form-grid">
        <div class="full">
          <p style="margin:0;font-size:.86rem;color:#475569">Preferencias operativas y notificaciones internas de la clínica veterinaria. El carnet digital público y las alertas preventivas automáticas están activados por defecto.</p>
        </div>
      </div>
    </div>

    <!-- PESTAÑA 7: SALA DE ESPERA -->
    <div data-${prefix}-panel="sala" ${show("sala")}>
      <div class="form-grid">
        <div class="full"><label>Mensaje de Bienvenida en Pantalla de Sala de Espera</label><textarea name="sala_espera_mensaje" ${dis}>${esc(salaMsgVal)}</textarea></div>
      </div>
    </div>

    <!-- PESTAÑA 8: SEDES VINCULADAS -->
    <div data-${prefix}-panel="sedes" ${show("sedes")}>
      <div class="form-grid">
        <div class="full"><label>Sedes / Sucursales Vinculadas</label><input name="sedes" value="${esc(sedesVal)}" placeholder="Matriz Central, Sucursal Norte" ${dis}></div>
      </div>
    </div>

    <!-- PESTAÑA EXCLUSIVA SUPER ADMIN: SUSCRIPCIÓN Y CUOTAS SAAS -->
    ${includeSaasTab ? `
      <div data-${prefix}-panel="saas" ${show("saas")}>
        <div class="form-grid">
          <div><label>Plan Contratado</label><select name="plan_nombre">${["Vexavet Start","Vexavet Pro","Vexavet Enterprise"].map(p => `<option ${data?.plan_nombre===p?"selected":""}>${p}</option>`).join("")}</select></div>
          <div><label>Estado de Suscripción</label><select name="plan_estado">${["Activa","Prueba","Vencida","Suspendida"].map(s => `<option ${data?.plan_estado===s?"selected":""}>${s}</option>`).join("")}</select></div>
          <div><label>Fecha Vencimiento Plan</label><input type="date" name="fecha_fin" value="${data?.fecha_fin || new Date(Date.now()+365*86400000).toISOString().slice(0,10)}"></div>
          <div><label>Cuota WhatsApp / mes</label><input type="number" name="cuota_whatsapp" value="${data?.cuota_whatsapp ?? 200}"></div>
          <div><label>Cuota SMS / mes</label><input type="number" name="cuota_sms" value="${data?.cuota_sms ?? 100}"></div>
          <div><label>Cuota Correos / mes</label><input type="number" name="cuota_emails" value="${data?.cuota_emails ?? 3000}"></div>
          <div><label>Cuota Tokens IA / mes</label><input type="number" name="cuota_tokens_ia" value="${data?.cuota_tokens_ia ?? 150000}"></div>
        </div>
      </div>
    ` : ""}
  `;
}
