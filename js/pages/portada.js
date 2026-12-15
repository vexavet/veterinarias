/* ============ PORTADA DE BIENVENIDA & PERFIL PÚBLICO ============ */
function nfcPillHTML(){
  return `<button type="button" class="nfc-pill ${nfcState.connected?"on":""}" data-nfc-status onclick="openNfcSetupModal()" title="Estado del lector NFC ACR122U-A9">
    <span class="nfc-dot"></span>
    <span data-nfc-label>${nfcState.connected ? "NFC Activo" : "Conectar NFC"}</span>
  </button>`;
}

function pintarPortada(){
  document.body.className = "login-mode";
  applyCustomAppearance();
  $("root").innerHTML = `
  <div class="vx-backdrop-blur" aria-hidden="true"></div>

  <main class="vx-welcome-card" id="vxWelcomeWindow">
    <div class="vx-welcome-content">
      <div>
        <div class="vx-brand-header">
          <div class="vx-brand-badge">
            ${welcomeLogoInnerHTML(32)}
          </div>

          <span class="vx-system-pill">
            <span class="vx-status-dot"></span>
            Sistema de Gestión Veterinaria
          </span>

          <h1 class="vx-welcome-title">Bienvenido a Vexavet</h1>
          <p class="vx-welcome-desc">
            Plataforma integral diseñada para optimizar la atención clínica, el seguimiento de pacientes y la administración operativa de tu centro veterinario.
          </p>
        </div>

        <section class="vx-modules-grid" aria-label="Características del sistema Vexavet">
          <div class="vx-module-item">
            <div class="vx-module-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="12" y1="18" x2="12" y2="12"></line>
                <line x1="9" y1="15" x2="15" y2="15"></line>
              </svg>
            </div>
            <div class="vx-module-info">
              <h3>Historial Clínico</h3>
              <p>Expedientes digitales, vacunas, diagnósticos y evolución por mascota.</p>
            </div>
          </div>

          <div class="vx-module-item">
            <div class="vx-module-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
            </div>
            <div class="vx-module-info">
              <h3>Agenda y Citas</h3>
              <p>Programación de consultas, cirugías y controles preventivos.</p>
            </div>
          </div>

          <div class="vx-module-item">
            <div class="vx-module-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                <line x1="12" y1="22.08" x2="12" y2="12"></line>
              </svg>
            </div>
            <div class="vx-module-info">
              <h3>Farmacia e Inventario</h3>
              <p>Control de insumos médicos, stock disponible y vencimientos.</p>
            </div>
          </div>

          <div class="vx-module-item">
            <div class="vx-module-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
              </svg>
            </div>
            <div class="vx-module-info">
              <h3>Gestión y Reportes</h3>
              <p>Facturación, control de caja y métricas operativas en tiempo real.</p>
            </div>
          </div>
        </section>
      </div>

      <div>
        <button type="button" class="vx-btn-primary" id="vxOpenLoginBtn">
          <span>Iniciar sesión en Vexavet</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
          </svg>
        </button>

        <footer class="vx-card-footer">
          <span class="vx-footer-badge">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            Acceso protegido y cifrado
          </span>
          ${nfcPillHTML()}
        </footer>
      </div>
    </div>

    <aside class="vx-welcome-media" aria-label="Atención clínica Vexavet">
      <img
        src="https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?auto=format&fit=crop&w=900&q=85"
        alt="Médico veterinario examinando a un paciente en clínica"
      >
      <div class="vx-media-overlay">
        <span class="vx-media-tag">Cuidado &amp; Tecnología</span>
        <p class="vx-media-caption">
          Control clínico centralizado para médicos veterinarios y personal administrativo.
        </p>
      </div>
    </aside>
  </main>`;

  $("vxOpenLoginBtn").onclick = abrirDialogLogin;
  icons();
}

async function pintarPublico(){
  document.body.className = "saas-mode";
  applyCustomAppearance();
  $("root").innerHTML = `<div class="app">
    <header class="top">
      <a class="marca" href="./">
        ${brandBadgeHTML(34)}
        <span>VEXAVET</span>
        <small>Carnet Digital Público</small>
      </a>
      <div id="sesion">
        ${nfcPillHTML()}
         ${perfil
          ? `<button class="btn sm" id="b-copiar"><i data-lucide="link"></i> Copiar enlace</button>
             <button class="btn pri sm" id="b-volver"><i data-lucide="arrow-left"></i> Volver</button>`
          : `<button class="btn sm" id="b-login"><i data-lucide="log-in"></i> Acceso Clínico</button>`}

      </div>
    </header>
    ${perfil ? `<div class="pub-preview"><i data-lucide="eye"></i> Vista previa del carnet público · así lo ve el propietario</div>` : ""}
    <main id="pub-main"><div class="panel pad" style="max-width:700px;margin:0 auto;text-align:center;color:var(--saas-muted)">Cargando carnet digital…</div></main>
  </div>`;
  if ($("b-login")) $("b-login").onclick = abrirDialogLogin;
  if ($("b-volver")) $("b-volver").onclick = volverDelCarnet;
  if ($("b-copiar")) $("b-copiar").onclick = copiarEnlaceCarnet;

  icons();

  const { data, error } = await sb.rpc("mascota_publica", {p_id: publicId});
  if (error || !data){
    $("pub-main").innerHTML = `<div class="panel pad" style="max-width:700px;margin:0 auto;text-align:center">
      <h2 style="margin-bottom:8px">Perfil no encontrado</h2>
      <p style="color:var(--saas-muted);margin:0">El enlace o tarjeta NFC no corresponde a ninguna mascota registrada.</p>
    </div>`;
    return;
  }

  const m = data.mascota, hoyS = hoy();
  $("pub-main").innerHTML = `<article class="panel pub">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-bottom:14px;margin-bottom:18px;border-bottom:1px solid var(--saas-border)">
      <span class="badge b-teal"><i data-lucide="nfc" style="width:13px;height:13px"></i> Carnet Público Verificado</span>
      <span style="font-size:.78rem;color:var(--saas-muted)">Vista pública · Datos privados protegidos</span>
    </div>

    <div class="cab">
      <div class="avatar">${avatarHTML(m.foto_url, m.nombre)}</div>
      <div class="cab-t">
        <h1 style="font-size:1.75rem">${esc(m.nombre)}</h1>
        <span class="chip">${esc([m.especie, m.raza].filter(Boolean).join(" · ") || "Mascota")}</span>
        <div>
          <span class="badge ${m.vacunas_al_dia ? "b-ok" : "b-warn"}">
            <i data-lucide="${m.vacunas_al_dia ? "check-circle-2" : "alert-circle"}" style="width:13px;height:13px"></i>
            ${m.vacunas_al_dia ? "Vacunas al día" : "Vacunas pendientes"}
          </span>
        </div>
      </div>
    </div>

    <dl class="pub-grid">
      <div class="pub-stat"><dt>Sexo</dt><dd>${esc(m.sexo || "—")}</dd></div>
      <div class="pub-stat"><dt>Edad</dt><dd>${edad(m.fecha_nacimiento)}</dd></div>
      <div class="pub-stat"><dt>Color</dt><dd>${esc(m.color || "—")}</dd></div>
      <div class="pub-stat"><dt>Peso</dt><dd>${m.peso_kg ? esc(m.peso_kg) + " kg" : "—"}</dd></div>
      <div class="pub-stat"><dt>Esterilizado</dt><dd>${m.esterilizado ? "Sí" : "No"}</dd></div>
      <div class="pub-stat"><dt>Microchip</dt><dd>${esc(m.microchip || "—")}</dd></div>
    </dl>

    <div style="display:flex;align-items:center;justify-content:space-between;margin:20px 0 10px">
      <h3 style="font-size:1.08rem">Esquema de Vacunación</h3>
      <span class="badge b-gray">${(data.vacunas || []).length} registros</span>
    </div>
    <div class="card">
      <div class="tbl-wrap">
        <table class="saas-tbl">
          <thead><tr><th>Vacuna</th><th>Fecha Aplicación</th><th>Próxima Dosis</th></tr></thead>
          <tbody>
            ${(data.vacunas || []).map(v => {
              const vencida = v.proxima_dosis && v.proxima_dosis < hoyS;
              return `<tr>
                <td><strong>${esc(v.vacuna)}</strong></td>
                <td>${fecha(v.fecha)}</td>
                <td>${v.proxima_dosis
                  ? `<span class="badge ${vencida ? "b-err" : "b-ok"}">${fecha(v.proxima_dosis)}${vencida ? " · vencida" : ""}</span>`
                  : "—"}</td>
              </tr>`;
            }).join("") || `<tr><td colspan="3" style="text-align:center;color:var(--saas-muted);padding:18px">Sin vacunas registradas.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  </article>`;
  icons();
  agMontarSolicitudPublica(publicId);
}
