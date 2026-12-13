/* ============ SHELL PRINCIPAL SAAS ============ */
function toggleSidebar(force){
  state.sidebarOpen = typeof force === "boolean" ? force : !state.sidebarOpen;
  const sbEl = $("sidebar"), bkEl = $("sb-back");
  if (sbEl) sbEl.classList.toggle("open", state.sidebarOpen);
  if (bkEl) bkEl.classList.toggle("open", state.sidebarOpen);
}

function navTo(route, petId = null){
  state.route = route;
  state.sidebarOpen = false;
  state.configEditMode = false;
  if (petId) state.selectedPetId = petId;
  renderSaas();
}

async function switchTenantClinica(clinicaId){
  state.activeClinicaId = clinicaId;
  state.selectedPetId = null;
  state.cart = [];
  state.configEditMode = false;
  await syncAllData();
  renderSaas();
  toast(`Cambiado a: ${state.config.nombre_clinica}`);
}

async function deleteClinica(id, nombre) {
  if (String(id) === "11111111-1111-1111-1111-111111111111") {
    alert("No puedes eliminar la clínica principal del sistema.");
    return;
  }
  if (!confirm(`¿Seguro que deseas eliminar permanentemente la clínica "${nombre}"? Esta acción no se puede deshacer.`)) {
    return;
  }
  try {
    await db.remove("clinicas", id);
    if (String(activeClinicaId()) === String(id)) {
      await switchTenantClinica("11111111-1111-1111-1111-111111111111");
    } else {
      await syncAllData();
      render();
    }
  } catch (err) {
    console.error("Error al eliminar clínica:", err);
    alert("No se pudo eliminar la clínica. Verifica que no tenga pacientes o registros vinculados.");
  }
}

function renderSaas(){
  document.body.className = "saas-mode";
  applyCustomAppearance();
  const alerts = computeAlerts();
  const hospCount = state.hospitalizaciones.filter(h => h.estado !== "Alta médica").length;
  const pendTareas = state.solicitudes.filter(s => s.estado === "Pendiente").length;

  const userCode = perfil?.usuario || String(perfil?.id || "").slice(0, 8);
  const clinicRuc = (state.config?.nit_ruc || "").trim() || "Sin RUC";
  const topBrandTitle = isSuperAdmin()
    ? `VEXAVET · ${state.config?.nombre_clinica || "Plataforma"}`
    : (state.config?.nombre_clinica || "Clínica Veterinaria");
  const topBrandMeta = isSuperAdmin()
    ? `RUC: ${esc(clinicRuc)}`
    : `ID: ${esc(userCode)} · RUC: ${esc(clinicRuc)}`;
  const sbBrandTitle = isSuperAdmin() ? "VEXAVET" : (state.config?.nombre_clinica || "Clínica Veterinaria");

  const menuGroups = [
    ...(isSuperAdmin() ? [{ group: "Plataforma SaaS (Super Admin)", items: [
      { id: "superadmin", label: "Clínicas y Suscripciones", icon: "building-2" }
    ]}] : []),
    { group: "Principal", items: [
      { id: "dashboard", label: "Dashboard", icon: "layout-dashboard" }
    ]},
    { group: "Gestión Clínica", items: [
      { id: "agenda", label: "Agenda, Sala y Citas", icon: "calendar-days" },
      { id: "propietarios", label: "Propietarios", icon: "users" },
      { id: "mascotas", label: "Mascotas / Pacientes", icon: "paw-print" },
      { id: "historia", label: "Historia Clínica", icon: "stethoscope" },
      { id: "procedimientos", label: "Procedimientos", icon: "syringe" },
      { id: "hospitalizacion", label: "Hospitalización y Kardex", icon: "bed-double", badge: hospCount || "" },
      { id: "solicitudes", label: "Solicitudes y Tareas", icon: "clipboard-check", badge: pendTareas || "" },
      { id: "planes", label: "Planes de Salud", icon: "heart-handshake" }
    ]},
    { group: "Comercial y Caja", items: [
      { id: "pos", label: "Punto de Venta (POS)", icon: "shopping-cart" },
      { id: "inventario", label: "Inventario y Proveedores", icon: "package" },
      { id: "facturacion", label: "Facturación y Caja", icon: "receipt" }
    ]},
    { group: "Crecimiento y Análisis", items: [
      { id: "recordatorios", label: "Recordatorios", icon: "bell-ring", badge: alerts.length || "" },
      { id: "marketing", label: "Marketing", icon: "megaphone" },
      { id: "informes", label: "Informes y Estadísticas", icon: "bar-chart-3" }
    ]},
    ...(isAdmin() ? [{ group: "Administración", items: [
      { id: "importador", label: "Importar Excel / CSV", icon: "file-spreadsheet" },
      { id: "usuarios", label: "Usuarios y Roles", icon: "shield-check" },
      { id: "configuracion", label: "Configuración", icon: "settings" },
      { id: "auditoria", label: "Registro de Actividad", icon: "history" }
    ]}] : [])
  ];

  vxFiltrarMenu(menuGroups);

  const superBanner = isSuperAdmin()
    ? `<div class="sync-banner no-print">
        <span><strong>Modo Super Admin Vexavet:</strong> Visualizando clínica activa <strong>${esc(state.config.nombre_clinica)}</strong> (RUC: <strong>${esc(clinicRuc)}</strong>)</span>
        <div class="fila">
          <select style="min-height:30px;padding:2px 8px;font-size:.8rem" onchange="switchTenantClinica(this.value)">
            ${state.clinicas.map(c => `<option value="${c.id}" ${String(c.id)===String(activeClinicaId())?"selected":""}>${esc(c.nombre)} (${esc(c.plan_nombre || "Pro")})</option>`).join("")}
          </select>
          <button class="btn sm pri" onclick="navTo('superadmin')">Panel Clínicas</button>
        </div>
      </div>`
    : "";

  $("root").innerHTML = `
  <div class="saas-shell">
    <div class="sb-backdrop ${state.sidebarOpen ? "open" : ""}" id="sb-back"></div>
    <aside class="sidebar no-print ${state.sidebarOpen ? "open" : ""}" id="sidebar">
      <div class="sb-brand">
        <a href="#" class="sb-logo" onclick="event.preventDefault();navTo('dashboard')" title="${esc(sbBrandTitle)}">
          ${workspaceBrandBadgeHTML(34)}
          <span class="sb-logo-text">${esc(sbBrandTitle)}</span>
        </a>
        <button type="button" class="sb-close" id="sb-close" title="Ocultar menú" aria-label="Ocultar menú">
          <i data-lucide="x" style="width:17px;height:17px"></i>
        </button>
      </div>
      <div class="sb-clinic" title="${esc(state.config.nombre_clinica)}">
        <i data-lucide="building-2" style="width:13px;height:13px;vertical-align:-2px;margin-right:4px"></i>
        ${isSuperAdmin() ? `${esc(state.config.nombre_clinica)} · RUC: ${esc(clinicRuc)}` : `RUC: ${esc(clinicRuc)} · ID: ${esc(userCode)}`}
      </div>
      <nav class="sb-nav">
        ${menuGroups.map(g => `
          <div class="sb-group">${g.group}</div>
          ${g.items.map(it => `
            <button type="button" class="sb-item ${state.route === it.id ? "active" : ""}" data-nav="${it.id}">
              <i data-lucide="${it.icon}"></i>
              <span>${it.label}</span>
              ${it.badge ? `<span class="sb-badge">${it.badge}</span>` : ""}
            </button>
          `).join("")}
        `).join("")}
      </nav>
      <div class="sb-footer">
        <span class="user-ava" style="width:32px;height:32px">${userAvatarHTML(perfil)}</span>
        <div style="min-width:0">
          <div style="font-weight:600;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(perfil.nombre)}</div>
          <div style="text-transform:capitalize;font-size:.74rem">${esc(perfil.rol.replace("_"," "))} · ${esc(state.config.ciudad || "Ecuador")}</div>
        </div>
      </div>
    </aside>

    <div class="saas-main">
      <header class="topbar no-print">
        <div class="tb-left">
          <button type="button" class="tb-burger" id="tb-burger" title="Mostrar / ocultar menú" aria-label="Abrir menú"><i data-lucide="menu"></i></button>
          <a href="#" class="tb-brand-mini" onclick="event.preventDefault();navTo('dashboard')" title="${esc(topBrandTitle)}">
            ${workspaceBrandBadgeHTML(32)}
            <div class="tb-brand-info">
              <span class="tb-brand-name">${esc(topBrandTitle)}</span>
              <span class="tb-brand-meta">${topBrandMeta}</span>
            </div>
          </a>
          <div class="global-search">
            <span class="gs-ico"><i data-lucide="search" style="width:16px;height:16px"></i></span>
            <input id="gs-input" type="search" placeholder="Buscar mascota, propietario, NFC o producto…" autocomplete="off">
            <div class="gs-results" id="gs-results" hidden></div>
          </div>
        </div>
        <div class="tb-right">
          ${nfcPillHTML()}
          <button type="button" class="btn sm pri" title="Nueva Consulta" onclick="openConsultaModal()"><i data-lucide="plus"></i><span class="btn-lbl">Consulta</span></button>
          <button type="button" class="btn sm" title="Nueva Cita" onclick="openCitaModal()"><i data-lucide="calendar-plus"></i><span class="btn-lbl">Cita</span></button>
          <button type="button" class="btn sm" title="Nuevo Paciente" onclick="openMascotaModal()"><i data-lucide="paw-print"></i><span class="btn-lbl">Paciente</span></button>
          <button type="button" class="icon-btn" id="btn-notif" title="Alertas y Recordatorios">
            <i data-lucide="bell" style="width:18px;height:18px"></i>
            ${alerts.length ? `<span class="notif-dot"></span>` : ""}
          </button>
          <button type="button" class="user-pill" id="btn-user" aria-haspopup="menu" aria-expanded="false" aria-controls="user-menu">
            <span class="user-ava">${userAvatarHTML(perfil)}</span>
            <span class="hide-sm">${esc(perfil.nombre)}</span>
            <i data-lucide="chevron-down" class="um-caret"></i>
          </button>
        </div>
        <div class="notif-pop" id="notif-pop" hidden>
          <div class="card-head">
            <strong style="font-size:.9rem">Alertas Clínicas (${alerts.length})</strong>
            <button type="button" class="btn sm" onclick="navTo('recordatorios')">Ver todo</button>
          </div>
          <div style="max-height:300px;overflow-y:auto">
            ${alerts.length ? alerts.slice(0,8).map(a => `
              <div class="gs-item" onclick="${a.petId ? `navTo('historia','${a.petId}')` : `navTo('${a.route || "recordatorios"}')`}">
                <div>
                  <div style="font-weight:600">${esc(a.title)}</div>
                  <div style="font-size:.78rem;color:#64748b">${esc(a.desc)}</div>
                </div>
                <span class="badge b-${a.type === "err" ? "err" : a.type === "warn" ? "warn" : "info"}">${a.cat}</span>
              </div>
            `).join("") : `<div style="padding:18px;text-align:center;color:#64748b;font-size:.86rem">Sin alertas pendientes hoy.</div>`}
          </div>
        </div>
        ${userMenuHTML()}
      </header>
      ${superBanner}
      <main class="workspace" id="workspace"></main>
    </div>
  </div>`;

  document.querySelectorAll("[data-nav]").forEach(b => {
    b.onclick = () => navTo(b.dataset.nav);
  });
  $("tb-burger").onclick = () => toggleSidebar();
  $("sb-close").onclick = () => toggleSidebar(false);
  $("sb-back").onclick = () => toggleSidebar(false);

  $("btn-notif").onclick = e => {
    e.stopPropagation();
    $("notif-pop").hidden = !$("notif-pop").hidden;
  };
  initUserMenu();
  if (!window._saasOutsideBound){
    window._saasOutsideBound = true;
    document.addEventListener("click", e => {
      if ($("notif-pop") && !e.target.closest("#notif-pop") && !e.target.closest("#btn-notif")) $("notif-pop").hidden = true;
      if ($("gs-results") && !e.target.closest(".global-search")) $("gs-results").hidden = true;
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && state.sidebarOpen) toggleSidebar(false);
    });
  }

  $("gs-input").oninput = e => {
    const q = e.target.value.trim().toLowerCase();
    const box = $("gs-results");
    if (!q){ box.hidden = true; return; }
    const hits = [];
    state.mascotas.filter(m => (m.nombre + " " + (m.duenio_nombre||"") + " " + (m.microchip||"") + " " + (m.nfc_uid||"")).toLowerCase().includes(q)).slice(0,5)
      .forEach(m => hits.push({ label: m.nombre, sub: `Mascota · ${m.especie} · Dueño: ${m.duenio_nombre || "—"}`, badge: m.nfc_uid ? "NFC" : "Paciente", action: () => navTo("historia", m.id) }));
    state.propietarios.filter(p => (p.nombre + " " + (p.telefono||"") + " " + (p.identificacion||"")).toLowerCase().includes(q)).slice(0,4)
      .forEach(p => hits.push({ label: p.nombre, sub: `Propietario · ${p.telefono || p.email || ""}`, badge: "Cliente", action: () => navTo("propietarios") }));
    state.productos.filter(p => (p.nombre + " " + (p.codigo||"")).toLowerCase().includes(q)).slice(0,3)
      .forEach(p => hits.push({ label: p.nombre, sub: `Stock: ${p.existencias} · ${money(p.precio_venta)}`, badge: "Producto", action: () => navTo("inventario") }));
    box.innerHTML = hits.length
      ? hits.map((h, idx) => `<div class="gs-item" data-gs="${idx}"><div><div style="font-weight:600">${esc(h.label)}</div><div style="font-size:.76rem;color:#64748b">${esc(h.sub)}</div></div><span class="badge b-teal">${h.badge}</span></div>`).join("")
      : `<div style="padding:12px;color:#64748b;font-size:.84rem">Sin coincidencias para "${esc(q)}"</div>`;
    box.hidden = false;
    box.querySelectorAll("[data-gs]").forEach(el => el.onclick = () => { box.hidden = true; hits[Number(el.dataset.gs)].action(); });
  };

  renderModule();
  icons();
}
