/* ============ MENÚ DESPLEGABLE DEL USUARIO ============
   Archivo: js/core/user-menu.js
   Se abre al pulsar el avatar/nombre de la barra superior.
   Usa funciones que ya existen: abrirCuenta(), navTo(), cerrarSesion(),
   userAvatarHTML(), isAdmin(), isSuperAdmin(), computeAlerts().
*/

const UM_PUSH_KEY = "vx_push_enabled";
const UM_ROLES = { [ROL_SUPER]: "Super Admin", [ROL_ADMIN]: "Administrador", [ROL_VET]: "Veterinario" };

/* ---------- Datos que muestra el menú ---------- */
function umRolLabel(rol){
  return UM_ROLES[rol] || (rol ? rol.charAt(0).toUpperCase() + rol.slice(1).replace(/_/g, " ") : "Usuario");
}
function umClinica(){
  const c = (state.clinicas || []).find(x => String(x.id) === String(activeClinicaId()));
  return {
    nombre: c?.nombre || state.config?.nombre_clinica || "Mi clínica",
    plan: c?.plan_nombre || "",
    estado: c?.plan_estado || ""
  };
}

/* ---------- HTML ---------- */
function userMenuHTML(){
  const cli = umClinica();
  const estadoCls = cli.estado === "Activa" ? "ok" : cli.estado === "Prueba" ? "warn" : "err";
  const planTxt = cli.plan
    ? `${esc(cli.plan)} · <span class="um-state ${estadoCls}">${esc(cli.estado || "Activa")}</span>`
    : `<span class="um-state err">Sin licencia</span>`;
  const push = umPushOn();

  const chev = `<i data-lucide="chevron-right" class="um-chev"></i>`;
  return `
    <div class="user-menu" id="user-menu" role="menu" aria-labelledby="btn-user">
      <div class="um-head">
        <div class="um-ava">${userAvatarHTML(perfil)}</div>
        <div class="um-id">
          <strong title="${esc(perfil.nombre)}">${esc(perfil.nombre)}</strong>
          <span class="um-rol">${esc(umRolLabel(perfil.rol))}</span>
        </div>
      </div>

      <div class="um-push">
        <span id="um-push-lbl">Notificaciones del navegador</span>
        <button type="button" class="um-switch ${push ? "on" : ""}" id="um-push" role="switch"
                aria-checked="${push}" aria-labelledby="um-push-lbl">
          <span class="um-switch-txt">${push ? "Sí" : "No"}</span><span class="um-knob"></span>
        </button>
      </div>

      <div class="um-list">
        <button type="button" class="um-item" role="menuitem" data-um="cuenta">
          <span class="um-ico"><i data-lucide="user-round"></i></span>
          <span class="um-txt"><b>Mi perfil</b><small>Configura tu cuenta</small></span>${chev}
        </button>

        ${isAdmin() ? `
        <button type="button" class="um-item" role="menuitem" data-um="config">
          <span class="um-ico"><i data-lucide="home"></i></span>
          <span class="um-txt"><b>${esc(cli.nombre)}</b><small>Configuración de la veterinaria</small></span>${chev}
        </button>

        ${isSuperAdmin() ? `
        <button type="button" class="um-item" role="menuitem" data-um="superadmin">
          <span class="um-ico um-ico-plan"><i data-lucide="shield-check"></i></span>
          <span class="um-txt"><b>Planes y suscripciones</b><small>${planTxt}</small></span>${chev}
        </button>` : `
        <div class="um-item um-static">
          <span class="um-ico um-ico-plan"><i data-lucide="shield-check"></i></span>
          <span class="um-txt"><b>Planes y suscripciones</b><small>${planTxt}</small></span>
        </div>`}` : ""}
      </div>

      <div class="um-foot">
        <button type="button" class="um-logout" role="menuitem" data-um="salir">
          <i data-lucide="log-out"></i> Cerrar sesión
        </button>
      </div>
    </div>`;
}

/* ---------- Abrir / cerrar ---------- */
function umIsOpen(){ return $("user-menu")?.classList.contains("open"); }

function umClose(volverFoco = false){
  const m = $("user-menu"), b = $("btn-user");
  if (!m) return;
  m.classList.remove("open");
  b?.setAttribute("aria-expanded", "false");
  if (volverFoco) b?.focus();
}
function umOpen(){
  const m = $("user-menu"), b = $("btn-user");
  if (!m) return;
  if ($("notif-pop")) $("notif-pop").hidden = true;       // solo un panel abierto a la vez
  m.classList.add("open");
  b?.setAttribute("aria-expanded", "true");
}
function umToggle(){ umIsOpen() ? umClose() : umOpen(); }

const umFocusables = () =>
  [...document.querySelectorAll("#user-menu button:not([disabled])")];

/* ---------- Notificaciones del navegador ---------- */
function umPushOn(){
  try {
    return localStorage.getItem(UM_PUSH_KEY) === "1"
      && typeof Notification !== "undefined" && Notification.permission === "granted";
  } catch { return false; }
}
function umPushPaint(){
  const sw = $("um-push");
  if (!sw) return;
  const on = umPushOn();
  sw.classList.toggle("on", on);
  sw.setAttribute("aria-checked", String(on));
  sw.querySelector(".um-switch-txt").textContent = on ? "Sí" : "No";
}
async function umPushToggle(){
  const set = v => { try { localStorage.setItem(UM_PUSH_KEY, v ? "1" : "0"); } catch {} };
  if (typeof Notification === "undefined"){
    toast("Tu navegador no admite notificaciones.", true);
    return;
  }
  if (umPushOn()){
    set(false);
  } else {
    let perm = Notification.permission;
    if (perm === "default") perm = await Notification.requestPermission();
    if (perm === "granted"){
      set(true);
      toast("Notificaciones activadas mientras Vexavet esté abierto.");
      umPushCheck();
    } else {
      set(false);
      toast(perm === "denied"
        ? "Las notificaciones están bloqueadas. Permítelas desde el candado de la barra de direcciones."
        : "No se activaron las notificaciones.", true);
    }
  }
  umPushPaint();
}
/* Avisa de alertas nuevas (máx. 3 por vez, una sola vez por sesión cada una) */
function umPushCheck(){
  if (!umPushOn() || typeof computeAlerts !== "function") return;
  let vistas;
  try { vistas = new Set(JSON.parse(sessionStorage.getItem("vx_push_vistas") || "[]")); }
  catch { vistas = new Set(); }
  const key = a => `${a.cat}|${a.title}|${a.desc}`;
  const nuevas = computeAlerts().filter(a => !vistas.has(key(a)));
  nuevas.slice(0, 3).forEach(a => {
    try { new Notification(a.title, { body: `${a.cat} · ${a.desc}`, tag: key(a) }); } catch {}
  });
  nuevas.forEach(a => vistas.add(key(a)));
  try { sessionStorage.setItem("vx_push_vistas", JSON.stringify([...vistas].slice(-200))); } catch {}
}

/* ---------- Eventos (se llama en cada renderSaas) ---------- */
function initUserMenu(){
  const btn = $("btn-user"), menu = $("user-menu");
  if (!btn || !menu) return;

  btn.onclick = e => { e.stopPropagation(); umToggle(); };

  /* Si se pulsa la campana, este menú se cierra (la campana detiene la propagación) */
  $("btn-notif")?.addEventListener("click", () => umClose(), true);

  menu.onclick = e => {
    e.stopPropagation();
    if (e.target.closest("#um-push")){ umPushToggle(); return; }
    const it = e.target.closest("[data-um]");
    if (!it) return;
    umClose();
    const accion = it.dataset.um;
    if (accion === "cuenta") abrirCuenta();
    else if (accion === "config") navTo("configuracion");
    else if (accion === "superadmin") navTo("superadmin");
    else if (accion === "salir") cerrarSesion();
  };

  /* Navegación con teclado dentro del menú */
  menu.onkeydown = e => {
    const items = umFocusables();
    const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown"){ e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowUp"){ e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === "Home"){ e.preventDefault(); items[0]?.focus(); }
    else if (e.key === "End"){ e.preventDefault(); items.at(-1)?.focus(); }
    else if (e.key === "Tab") umClose();
  };
  btn.onkeydown = e => {
    if (e.key === "ArrowDown"){
      e.preventDefault();
      if (!umIsOpen()) umOpen();
      umFocusables()[0]?.focus();
    }
  };

  /* Cierre global: se registra una sola vez */
  if (!window._umBound){
    window._umBound = true;
    document.addEventListener("click", e => {
      if (umIsOpen() && !e.target.closest("#user-menu") && !e.target.closest("#btn-user")) umClose();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && umIsOpen()) umClose(true);
    });
  }

  umPushCheck();
}
