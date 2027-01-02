/* ============ LÓGICA INTERACTIVA DE LOCALIZACIÓN, MAPA Y SERVICIOS ============ */
const clinicMapInstances = {};

let clLocDocBound = false;

/* Plus Code (Open Location Code) de 10 dígitos a partir de coordenadas */
function plusCodeFull(lat, lng){
  const A = "23456789CFGHJMPQRVWX";
  lat = Math.min(Math.max(lat, -90), 90 - 0.000125);
  lng = ((lng + 180) % 360 + 360) % 360 - 180;
  let la = Math.floor(Math.round((lat + 90) * 8000 * 1e6) / 1e6);
  let ln = Math.floor(Math.round((lng + 180) * 8000 * 1e6) / 1e6);
  const L = [], G = [];
  for (let i = 0; i < 5; i++){ L.unshift(la % 20); la = Math.floor(la / 20); G.unshift(ln % 20); ln = Math.floor(ln / 20); }
  let c = "";
  for (let i = 0; i < 5; i++){ c += A[L[i]] + A[G[i]]; if (i === 3) c += "+"; }
  return c;
}

/* Texto de dirección tipo Google: "PJPM+MH Jaboncillo" (código corto + localidad más cercana) */
async function buildLocationLabel(lat, lng){
  const full = plusCodeFull(lat, lng);
  let place = "";
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}`);
    if (!r.ok) throw new Error("photon " + r.status);
    const f = (await r.json()).features?.[0]?.properties || {};
    place = f.locality || f.district || f.city || f.county || f.state || "";
  } catch (_) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=es&lat=${lat}&lon=${lng}`);
      if (r.ok){
        const a = (await r.json()).address || {};
        place = a.hamlet || a.village || a.suburb || a.town || a.city || a.municipality || a.county || a.state || "";
      }
    } catch (_) {}
  }
  return place ? `${full.slice(4)} ${place}` : full;
}

/* Aplica el logo (o el ícono VEXAVET) al marcador circular. El logo va como imagen de fondo
   (cover + centrado) para que siempre se recorte y ajuste al círculo sin deformarse. */
function applyPinLogo(el, url){
  if (!el) return;
  el.classList.toggle("vx-map-logo-pin-fallback", !url);
  if (url){
    el.innerHTML = "";
    el.style.backgroundImage = 'url("' + String(url).replace(/["\\\n\r]/g, encodeURIComponent) + '")';
  } else {
    el.style.backgroundImage = "";
    el.innerHTML = vexavetSvgHTML(26);
  }
}

function refreshClinicLocationMap(prefix){
  const inst = clinicMapInstances[prefix];
  if (inst && inst.panel && inst.panel.hidden) return;
  if (inst && inst.map){
    inst.map.invalidateSize();
    inst.markerEl = inst.marker?.getElement()?.querySelector(".vx-map-logo-pin") || inst.markerEl;
    applyPinLogo(inst.markerEl, inst.logoUrl);
    if (inst.center) inst.map.setView([inst.center.lat, inst.center.lng], inst.map.getZoom(), { animate: false });
  }
}

function updateClinicMapLogo(prefix, newLogoUrl){
  const inst = clinicMapInstances[prefix];
  if (!inst) return;
  inst.logoUrl = newLogoUrl || "";
  applyPinLogo(inst.markerEl, inst.logoUrl);
}

async function initClinicLocationAndServices(prefix, { logoUrl = "", disabled = false } = {}){
  const sinDirCb = $(`${prefix}-sin-dir`);
  const zonaLbl = $(`${prefix}-zona-lbl`);
  const setLocBtn = $(`${prefix}-set-loc-btn`);
  const coordsInput = $(`${prefix}-coords-input`);
  const radioInput = $(`${prefix}-radio-input`);
  const radioBadge = $(`${prefix}-radio-badge`);
  const dirFisicaRow = $(`${prefix}-dir-fisica-row`);
  const mapPanel = $(`${prefix}-map-panel`);
  const mapCanvas = $(`${prefix}-map`);
  const mapStatus = $(`${prefix}-map-status`);
  const dirInput = $(`${prefix}-dir-input`);

  if (!coordsInput || !mapCanvas) return;

  let currentCenter = parseCoordsStr(coordsInput.value);
  let currentRadiusKm = Math.max(0.1, Number(radioInput?.value || 5));
  let isHomeService = Boolean(sinDirCb?.checked);

  if (clinicMapInstances[prefix]?.map){
    try { clinicMapInstances[prefix].map.remove(); } catch {}
  }

  const inst = {
    map: null,
    circle: null,
    marker: null,
    handle: null,
    panel: mapPanel,
    markerEl: null,
    center: currentCenter,
    logoUrl: logoUrl || ""
  };
  clinicMapInstances[prefix] = inst;

  const syncCoordsUI = (lat, lng) => {
    currentCenter = { lat, lng };
    inst.center = currentCenter;
    coordsInput.value = `${lat},${lng}`;
    scheduleAddress(lat, lng);
  };

  /* La dirección se actualiza sola al elegir un punto (con una pequeña espera mientras se arrastra) */
  let addrTimer = null, addrSeq = 0;
  function scheduleAddress(lat, lng){
    if (!dirInput || disabled || isHomeService) return;
    clearTimeout(addrTimer);
    const my = ++addrSeq;
    addrTimer = setTimeout(async () => {
      const txt = await buildLocationLabel(lat, lng);
      if (my === addrSeq && !isHomeService) dirInput.value = txt;
    }, 700);
  }

  const syncRadiusUI = (km) => {
    currentRadiusKm = Math.max(0.05, Number(km || 5));
    if (radioInput) radioInput.value = Number(currentRadiusKm.toFixed(2));
    const lbl = formatRadiusLabel(currentRadiusKm);
    if (radioBadge) radioBadge.textContent = `Radio: ${lbl}`;
    if (mapStatus && isHomeService){
      mapStatus.textContent = `Cobertura a domicilio activa (${lbl})`;
    }
  };

  const syncHomeServiceVisibility = () => {
    isHomeService = Boolean(sinDirCb?.checked);
    if (zonaLbl) zonaLbl.textContent = isHomeService ? "Zona de cobertura" : "Ubicación";
    if (radioInput) radioInput.hidden = !isHomeService;
    if (radioBadge) radioBadge.hidden = !isHomeService;
    if (dirFisicaRow) dirFisicaRow.hidden = isHomeService;
    if (mapStatus){
      mapStatus.textContent = isHomeService
        ? `Cobertura a domicilio activa (${formatRadiusLabel(currentRadiusKm)})`
        : "Ubicación física";
    }
    applyCoverage();
    renderFallbackMap();
  };

  if (sinDirCb){
    sinDirCb.onchange = syncHomeServiceVisibility;
  }

  /* El mapa permanece oculto hasta presionar el botón; al volver a presionarlo se oculta */
  const setMapVisible = vis => {
    mapPanel.hidden = !vis;
    if (setLocBtn){
      setLocBtn.classList.toggle("is-on", vis);
      setLocBtn.setAttribute("aria-expanded", String(vis));
    }
    if (vis) setTimeout(() => refreshClinicLocationMap(prefix), 30);
  };
  if (setLocBtn){
    setLocBtn.onclick = () => setMapVisible(mapPanel.hidden);
  }

  coordsInput.onchange = () => {
    const parsed = parseCoordsStr(coordsInput.value);
    syncCoordsUI(parsed.lat, parsed.lng);
    updateMapPosition(parsed.lat, parsed.lng, true);
  };

  if (radioInput){
    radioInput.oninput = () => {
      const km = Math.max(0.05, Number(radioInput.value || 0.1));
      currentRadiusKm = km;
      if (radioBadge) radioBadge.textContent = `Radio: ${formatRadiusLabel(km)}`;
      if (mapStatus && isHomeService) mapStatus.textContent = `Cobertura a domicilio activa (${formatRadiusLabel(km)})`;
      applyCoverage();
      renderFallbackMap();
    };
  }

  /* Respaldo visual si no se pudo cargar Leaflet / OpenStreetMap (por ejemplo, sin conexión) */
  let fallbackNorm = { x: 50, y: 50 };
  function renderFallbackMap(){
    if (inst.map) return;
    const radiusPx = Math.min(230, Math.max(36, currentRadiusKm * 12));
    mapCanvas.innerHTML = `
      <div id="${prefix}-fb-stage" style="width:100%;height:100%;position:relative;overflow:hidden;cursor:${disabled?"default":"crosshair"};background:
        radial-gradient(circle at 20% 30%, #dbeafe 0%, transparent 45%),
        linear-gradient(90deg, rgba(148,163,184,.18) 1px, transparent 1px),
        linear-gradient(rgba(148,163,184,.18) 1px, transparent 1px),
        #eef2f6;background-size:100% 100%, 28px 28px, 28px 28px;">
        <div style="position:absolute;top:10px;left:10px;background:rgba(255,255,255,.92);border:1px solid #cbd5e1;border-radius:8px;padding:5px 9px;font-size:.74rem;color:#334155;pointer-events:none;z-index:3">
          <strong>Vista previa interactiva</strong> · No se pudo cargar el mapa de OpenStreetMap; revisa tu conexión
        </div>
        ${isHomeService ? `
          <div id="${prefix}-fb-circle" style="position:absolute;left:${fallbackNorm.x}%;top:${fallbackNorm.y}%;width:${radiusPx*2}px;height:${radiusPx*2}px;transform:translate(-50%,-50%);border-radius:50%;background:rgba(239,68,68,0.22);border:2px solid #dc2626;transition:width .1s,height .1s;pointer-events:none;z-index:1">
            <span style="position:absolute;bottom:6px;left:50%;transform:translateX(-50%);background:#dc2626;color:#fff;font-size:.7rem;font-weight:700;padding:1px 7px;border-radius:99px;white-space:nowrap">${formatRadiusLabel(currentRadiusKm)}</span>
          </div>
        ` : ""}
        <div id="${prefix}-fb-pin" class="vx-map-logo-pin" style="position:absolute;left:${fallbackNorm.x}%;top:${fallbackNorm.y}%;z-index:2"></div>
      </div>
    `;
    inst.markerEl = $(`${prefix}-fb-pin`);
    applyPinLogo(inst.markerEl, inst.logoUrl);
    const stage = $(`${prefix}-fb-stage`);
    if (stage && !disabled){
      stage.onclick = e => {
        const rect = stage.getBoundingClientRect();
        const nx = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
        const ny = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
        fallbackNorm = { x: nx, y: ny };
        const lat = Number((currentCenter.lat + (50 - ny) * 0.0008).toFixed(14));
        const lng = Number((currentCenter.lng + (nx - 50) * 0.0008).toFixed(14));
        syncCoordsUI(lat, lng);
        renderFallbackMap();
      };
    }
  }

  /* Posición del tirador de radio: punto al este del centro, a la distancia del radio */
  function radiusHandleLatLng(){
    const dLng = (currentRadiusKm * 1000) / (111320 * Math.max(0.01, Math.cos(currentCenter.lat * Math.PI / 180)));
    return L.latLng(currentCenter.lat, currentCenter.lng + dLng);
  }

  /* Muestra u oculta el círculo de cobertura y su tirador según el modo a domicilio */
  function applyCoverage(){
    if (!inst.map || !inst.circle) return;
    const ll = L.latLng(currentCenter.lat, currentCenter.lng);
    inst.circle.setLatLng(ll);
    inst.circle.setRadius(currentRadiusKm * 1000);
    if (isHomeService){
      if (!inst.map.hasLayer(inst.circle)) inst.circle.addTo(inst.map);
      if (inst.handle){
        inst.handle.setLatLng(radiusHandleLatLng());
        if (!inst.map.hasLayer(inst.handle)) inst.handle.addTo(inst.map);
      }
    } else {
      if (inst.map.hasLayer(inst.circle)) inst.map.removeLayer(inst.circle);
      if (inst.handle && inst.map.hasLayer(inst.handle)) inst.map.removeLayer(inst.handle);
    }
  }

  function updateMapPosition(lat, lng, pan = false){
    if (inst.map && inst.marker){
      inst.marker.setLatLng([lat, lng]);
      applyCoverage();
      if (pan) inst.map.panTo([lat, lng]);
    } else {
      renderFallbackMap();
    }
  }

  const round7 = n => Number(Number(n).toFixed(7));

  const hasLeaflet = await loadLeafletSDK();
  if (hasLeaflet){
    const map = L.map(mapCanvas, {
      center: [currentCenter.lat, currentCenter.lng],
      zoom: 14,
      scrollWheelZoom: true,
      zoomControl: false
    });
    inst.map = map;
    L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(map);

    /* Si el proveedor requiere clave y no se ha configurado, se usa Esri para que el mapa siempre cargue */
    const needsKey = (MAP_TILE_PROVIDER === "maptiler" && !MAP_MAPTILER_API_KEY) || (MAP_TILE_PROVIDER === "carto" && !MAP_CARTO_API_KEY);
    const tileCfg = (!needsKey && MAP_TILE_PROVIDERS[MAP_TILE_PROVIDER]) || MAP_TILE_PROVIDERS.esri;
    const streetLayer = L.tileLayer(tileCfg.url, {
      maxZoom: tileCfg.maxZoom,
      referrerPolicy: "strict-origin-when-cross-origin",
      attribution: tileCfg.attribution
    }).addTo(map);
    const satLayer = L.layerGroup([
      L.tileLayer(MAP_SATELLITE.imagery, { maxZoom: 19, referrerPolicy: "strict-origin-when-cross-origin", attribution: MAP_SATELLITE.attribution }),
      L.tileLayer(MAP_SATELLITE.labels, { maxZoom: 19, referrerPolicy: "strict-origin-when-cross-origin" })
    ]);

    /* Selector Mapa / Satélite estilo Google Maps (esquina inferior izquierda) */
    const MapTypeCtl = L.Control.extend({
      options: { position: "bottomleft" },
      onAdd(){
        const box = L.DomUtil.create("div", "vx-map-type");
        box.innerHTML = '<button type="button" data-t="street" class="on">Mapa</button><button type="button" data-t="sat">Satélite</button>';
        L.DomEvent.disableClickPropagation(box);
        box.addEventListener("click", e => {
          const btn = e.target.closest("button[data-t]");
          if (!btn) return;
          const sat = btn.dataset.t === "sat";
          if (sat){ map.removeLayer(streetLayer); satLayer.addTo(map); }
          else { map.removeLayer(satLayer); streetLayer.addTo(map); }
          box.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === btn));
        });
        return box;
      }
    });
    new MapTypeCtl().addTo(map);

    /* Círculo de cobertura a domicilio */
    inst.circle = L.circle([currentCenter.lat, currentCenter.lng], {
      radius: currentRadiusKm * 1000,
      color: "#dc2626",
      weight: 2,
      opacity: 0.85,
      fillColor: "#ef4444",
      fillOpacity: 0.22,
      interactive: false
    });

    /* Marcador circular con el logo de la veterinaria (arrastrable) */
    const pinHtml = () => '<div class="vx-map-logo-pin"></div>';
    inst.marker = L.marker([currentCenter.lat, currentCenter.lng], {
      draggable: !disabled,
      keyboard: false,
      icon: L.divIcon({ className: "vx-leaflet-pin", html: pinHtml(), iconSize: [46, 46], iconAnchor: [23, 23] })
    }).addTo(map);
    inst.markerEl = inst.marker.getElement()?.querySelector(".vx-map-logo-pin") || null;
    applyPinLogo(inst.markerEl, inst.logoUrl);

    if (!disabled){
      inst.marker.on("drag", ev => {
        const ll = ev.target.getLatLng();
        syncCoordsUI(round7(ll.lat), round7(ll.lng));
        applyCoverage();
      });

      /* Tirador para ajustar el radio arrastrándolo (equivale al círculo editable) */
      inst.handle = L.marker(radiusHandleLatLng(), {
        draggable: true,
        keyboard: false,
        title: "Arrastra para cambiar el radio",
        icon: L.divIcon({
          className: "vx-leaflet-handle",
          html: '<div style="width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid #dc2626;box-shadow:0 2px 6px rgba(15,23,42,.35);cursor:ew-resize"></div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        })
      });
      inst.handle.on("drag", ev => {
        const km = Math.max(0.05, map.distance([currentCenter.lat, currentCenter.lng], ev.target.getLatLng()) / 1000);
        currentRadiusKm = km;
        if (radioInput) radioInput.value = Number(km.toFixed(2));
        const lbl = formatRadiusLabel(km);
        if (radioBadge) radioBadge.textContent = `Radio: ${lbl}`;
        if (mapStatus && isHomeService) mapStatus.textContent = `Cobertura a domicilio activa (${lbl})`;
        inst.circle.setRadius(km * 1000);
      });
      inst.handle.on("dragend", () => inst.handle.setLatLng(radiusHandleLatLng()));

      map.on("click", ev => {
        const lat = round7(ev.latlng.lat);
        const lng = round7(ev.latlng.lng);
        syncCoordsUI(lat, lng);
        inst.marker.setLatLng([lat, lng]);
        applyCoverage();
      });
    }

    /* Barra de búsqueda (solo cuando se puede editar la ubicación) */
    if (!disabled){
      const SEARCH_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
      const dedupe = arr => arr.filter((v, i) => v && arr.indexOf(v) === i);

      async function geocodeSearch(q){
        const c = map.getCenter();
        try {
          const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lat=${c.lat}&lon=${c.lng}`);
          if (!r.ok) throw new Error("photon " + r.status);
          const j = await r.json();
          return (j.features || []).map(f => {
            const pr = f.properties || {};
            const street = [pr.street, pr.housenumber].filter(Boolean).join(" ");
            const title = pr.name || street || pr.city || pr.state || pr.country || "Resultado";
            const sub = dedupe([pr.name && street ? street : "", pr.district, pr.city, pr.state, pr.country].filter(x => x && x !== title)).join(", ");
            return { title, sub, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
          });
        } catch (_) {
          const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=es&q=${encodeURIComponent(q)}`);
          if (!r.ok) throw new Error("nominatim " + r.status);
          const j = await r.json();
          return j.map(it => {
            const parts = String(it.display_name || "").split(", ");
            return { title: parts[0] || "Resultado", sub: parts.slice(1).join(", "), lat: Number(it.lat), lng: Number(it.lon) };
          });
        }
      }

      const SearchCtl = L.Control.extend({
        options: { position: "topleft" },
        onAdd(){
          const wrap = L.DomUtil.create("div", "vx-map-search");
          wrap.innerHTML = `
            <div class="vx-ms-box">
              <span class="vx-ms-ico">${SEARCH_ICON}</span>
              <input type="text" placeholder="Buscar dirección o lugar" autocomplete="off" aria-label="Buscar en el mapa">
              <button type="button" class="vx-ms-clear" title="Borrar" hidden>&times;</button>
              <button type="button" class="vx-ms-go" title="Buscar">${SEARCH_ICON}</button>
            </div>
            <ul class="vx-ms-results" hidden></ul>`;
          L.DomEvent.disableClickPropagation(wrap);
          L.DomEvent.disableScrollPropagation(wrap);

          const input = wrap.querySelector("input");
          const clearBtn = wrap.querySelector(".vx-ms-clear");
          const goBtn = wrap.querySelector(".vx-ms-go");
          const list = wrap.querySelector(".vx-ms-results");
          let timer = null, seq = 0, current = [];

          const hide = () => { list.hidden = true; };
          const show = html => { list.innerHTML = html; list.hidden = false; };

          const choose = r => {
            const lat = round7(r.lat), lng = round7(r.lng);
            syncCoordsUI(lat, lng);
            updateMapPosition(lat, lng, false);
            map.setView([lat, lng], Math.max(map.getZoom(), 17));
            input.value = r.sub ? `${r.title}, ${r.sub}` : r.title;
            clearBtn.hidden = !input.value;
            hide();
            toast("Ubicación establecida desde la búsqueda.");
          };

          const run = async (pickFirst = false) => {
            const q = input.value.trim();
            if (q.length < 3){ hide(); return; }
            const my = ++seq;
            show('<li class="vx-ms-info">Buscando…</li>');
            try {
              const res = await geocodeSearch(q);
              if (my !== seq) return;
              current = res.filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng));
              if (!current.length){ show('<li class="vx-ms-info">Sin resultados para esa búsqueda.</li>'); return; }
              if (pickFirst){ choose(current[0]); return; }
              show(current.map((r, i) => `<li data-i="${i}"><b>${esc(r.title)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ""}</li>`).join(""));
            } catch (_) {
              if (my !== seq) return;
              show('<li class="vx-ms-info">No se pudo buscar. Revisa tu conexión e inténtalo de nuevo.</li>');
            }
          };

          input.addEventListener("input", () => {
            clearBtn.hidden = !input.value;
            clearTimeout(timer);
            timer = setTimeout(() => run(false), 500);
          });
          input.addEventListener("keydown", e => {
            if (e.key === "Enter"){ e.preventDefault(); clearTimeout(timer); run(true); }
            else if (e.key === "Escape"){ hide(); }
          });
          input.addEventListener("focus", () => { if (list.children.length) list.hidden = false; });
          goBtn.addEventListener("click", () => { clearTimeout(timer); run(true); });
          clearBtn.addEventListener("click", () => { input.value = ""; clearBtn.hidden = true; seq++; hide(); input.focus(); });
          list.addEventListener("click", e => {
            const li = e.target.closest("li[data-i]");
            if (li) choose(current[Number(li.dataset.i)]);
          });
          map.on("click", hide);
          return wrap;
        }
      });
      new SearchCtl().addTo(map);

      /* Botón "Mi ubicación" (GPS), arriba del zoom */
      const LocateCtl = L.Control.extend({
        options: { position: "bottomright" },
        onAdd(){
          const box = L.DomUtil.create("div", "leaflet-bar vx-locate");
          box.innerHTML = '<a href="#" role="button" title="Usar mi ubicación actual" aria-label="Usar mi ubicación actual"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></a>';
          L.DomEvent.disableClickPropagation(box);
          box.querySelector("a").addEventListener("click", e => {
            e.preventDefault();
            if (!navigator.geolocation){ toast("Tu navegador no permite obtener la ubicación.", true); return; }
            navigator.geolocation.getCurrentPosition(
              pos => {
                const lat = round7(pos.coords.latitude), lng = round7(pos.coords.longitude);
                syncCoordsUI(lat, lng);
                updateMapPosition(lat, lng, false);
                map.setView([lat, lng], Math.max(map.getZoom(), 17));
                toast("Ubicación GPS actual establecida.");
              },
              () => toast("No se pudo obtener tu ubicación. Haz clic en el mapa o usa el buscador.", true),
              { timeout: 8000 }
            );
          });
          return box;
        }
      });
      new LocateCtl().addTo(map);
    }

    applyCoverage();
    setTimeout(() => map.invalidateSize(), 60);
  } else {
    renderFallbackMap();
  }

  /* Multiselect Servicios Ofertados + Agregar Personalizado */
  const servBtn = $(`${prefix}-serv-btn`);
  const servDd = $(`${prefix}-serv-dd`);
  const servList = $(`${prefix}-serv-list`);
  const servSummary = $(`${prefix}-serv-summary`);
  const servNewInput = $(`${prefix}-serv-new`);
  const servAddBtn = $(`${prefix}-serv-add-btn`);

  const updateServSummary = () => {
    if (!servList || !servSummary) return;
    const count = servList.querySelectorAll('input[type="checkbox"]:checked').length;
    servSummary.textContent = `${count} ${count === 1 ? "servicio seleccionado" : "servicios seleccionados"}`;
  };

  if (servBtn && servDd && servList){
    servBtn.onclick = e => {
      e.stopPropagation();
      if (servBtn.disabled) return;
      servDd.hidden = !servDd.hidden;
    };
    servDd.onclick = e => e.stopPropagation();
    servList.onchange = updateServSummary;

    if (servAddBtn && servNewInput){
      /* Compara sin distinguir mayúsculas, tildes ni espacios repetidos («Consulta general» = «consulta  General») */
      const svcKey = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
      const addCustomService = () => {
        const val = servNewInput.value.trim().replace(/\s+/g, " ");
        if (!val) return;
        const existente = Array.from(servList.querySelectorAll('input[type="checkbox"]'))
          .find(cb => svcKey(cb.value) === svcKey(val));
        if (existente){
          /* Ya existe: no se duplica; si estaba desmarcado, se marca y se lleva a la vista */
          const yaMarcado = existente.checked;
          existente.checked = true;
          updateServSummary();
          existente.closest("label")?.scrollIntoView({ block: "nearest" });
          servNewInput.value = "";
          toast(yaMarcado
            ? `«${existente.value}» ya estaba en la lista y marcado.`
            : `«${existente.value}» ya existía en la lista: quedó marcado.`, yaMarcado);
          return;
        }
        const lbl = document.createElement("label");
        lbl.className = "cl-ms-item";
        lbl.innerHTML = `<input type="checkbox" name="servicios_item" value="${esc(val)}" data-custom="1" checked><span>${esc(val)}</span>`;
        servList.appendChild(lbl);
        servNewInput.value = "";
        updateServSummary();
        toast(`Servicio "${val}" agregado.`);
      };
      servAddBtn.onclick = addCustomService;
      servNewInput.onkeydown = e => {
        if (e.key === "Enter"){
          e.preventDefault();
          addCustomService();
        }
      };
    }
  }

  /* Multiselect Especies que Atiende */
  const espBtn = $(`${prefix}-esp-btn`);
  const espDd = $(`${prefix}-esp-dd`);
  const espList = $(`${prefix}-esp-list`);
  const espSummary = $(`${prefix}-esp-summary`);

  const updateEspSummary = () => {
    if (!espList || !espSummary) return;
    const selected = Array.from(espList.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value);
    espSummary.textContent = selected.length ? selected.join(", ") : "Selecciona especies";
  };

  if (espBtn && espDd && espList){
    espBtn.onclick = e => {
      e.stopPropagation();
      if (espBtn.disabled) return;
      espDd.hidden = !espDd.hidden;
    };
    espDd.onclick = e => e.stopPropagation();
    espList.onchange = updateEspSummary;
  }

  /*document.addEventListener("click", e => {
    if (servDd && !servDd.hidden && !e.target.closest(`#${prefix}-serv-ms`)) servDd.hidden = true;
    if (espDd && !espDd.hidden && !e.target.closest(`#${prefix}-esp-ms`)) espDd.hidden = true;
  });*/

  if (!clLocDocBound){
    clLocDocBound = true;
    document.addEventListener("click", e => {
      document.querySelectorAll('[id$="-serv-dd"]:not([hidden]), [id$="-esp-dd"]:not([hidden])').forEach(dd => {
        const wrap = dd.closest(".cl-ms-wrap");
        if (!wrap || !wrap.contains(e.target)) dd.hidden = true;
      });
    });
  }
}

function extractLocationAndServicesFromForm(formEl){
  const fd = new FormData(formEl);
  const coordsStr = (fd.get("coordenadas") || "").trim();
  const parsedCoords = parseCoordsStr(coordsStr);
  const sinDireccion = formEl.querySelector('[name="sin_direccion"]')?.checked || false;
  const radioKm = Math.max(0.05, Number(fd.get("radio_cobertura_km") || 5));

  const serviciosLista = Array.from(formEl.querySelectorAll('input[name="servicios_item"]:checked')).map(cb => cb.value);
  const serviciosCustom = Array.from(formEl.querySelectorAll('input[name="servicios_item"][data-custom="1"]')).map(cb => cb.value);
  const especiesLista = Array.from(formEl.querySelectorAll('input[name="especies_item"]:checked')).map(cb => cb.value);
  const atencion24h = formEl.querySelector('[name="atencion_24h"]')?.checked || false;

  const monedaIso = (fd.get("moneda_iso") || "").trim();
  const foundCurr = CURRENCY_OPTIONS.find(c => c.iso === monedaIso);
  const manualMoneda = (fd.get("moneda") || "").trim();

  return {
    sin_direccion: sinDireccion,
    coordenadas: `${parsedCoords.lat},${parsedCoords.lng}`,
    latitud: parsedCoords.lat,
    longitud: parsedCoords.lng,
    radio_cobertura_km: radioKm,
    direccion: (fd.get("direccion") || "").trim(),
    ciudad: (fd.get("ciudad") || "").trim(),
    provincia: (fd.get("provincia") || "").trim(),
    pais: (fd.get("pais") || "").trim(),
    servicios_lista: serviciosLista,
    servicios_custom: serviciosCustom,
    servicios_activos: serviciosLista.join(", "),
    especies_lista: especiesLista,
    precio_consulta: Number(fd.get("precio_consulta") || 0),
    atencion_24h: atencion24h,
    regional_idioma: (fd.get("regional_idioma") || "es_EC").trim(),
    moneda_iso: monedaIso,
    moneda: manualMoneda || foundCurr?.symbol || "$",
    zona_horaria: (fd.get("zona_horaria") || "(GMT-05:00) America/Guayaquil").trim(),
    inicio_semana: (fd.get("inicio_semana") || "Lunes").trim(),
    formato_hora: (fd.get("formato_hora") || "12 horas (am/pm)").trim()
  };
}
