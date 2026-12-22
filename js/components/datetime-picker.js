/* ============ SELECTOR FECHA/HORA EN ESPAÑOL CON "APLICAR" ============ */
(function(){
  const MESES = [
    "Enero","Febrero","Marzo","Abril","Mayo","Junio",
    "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"
  ];
  const DIAS_CORTO = ["Do","Lu","Ma","Mi","Ju","Vi","Sá"];

  let activeClose = null;

  const pad = n => (typeof tzPad === "function" ? tzPad(n) : String(n).padStart(2, "0"));
  const fmtKey = p => `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.H)}:${pad(p.M)}`;
  const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstDowOfMonth = (y, m) => new Date(Date.UTC(y, m - 1, 1)).getUTCDay();

  function parseLocalYMDHM(str, dateOnly = false){
    const txt = String(str || "").trim();
    const m = txt.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (m) return { y: +m[1], m: +m[2], d: +m[3], H: +m[4], M: +m[5] };
    if (dateOnly){
      const d = txt.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (d) return { y: +d[1], m: +d[2], d: +d[3], H: 0, M: 0 };
    }
    return null;
  }

  function resolveUse24h(opt){
    if (typeof opt === "boolean") return opt;
    const raw = typeof state !== "undefined" ? String(state?.config?.formato_hora || "") : "";
    return /24/.test(raw);
  }

  function resolveWeekStart(opt){
    if (typeof opt === "number" && opt >= 0 && opt <= 6) return opt;
    const raw = typeof state !== "undefined" ? String(state?.config?.inicio_semana || "") : "";
    if (/dom/i.test(raw)) return 0;
    if (/s[aá]b/i.test(raw)) return 6;
    return 1; // Lunes por defecto
  }

  function formatDisplay(val, use24h, dateOnly = false){
    const p = parseLocalYMDHM(val, dateOnly);
    if (!p) return "";
    const fechaTxt = `${pad(p.d)}/${pad(p.m)}/${p.y}`;
    if (dateOnly) return fechaTxt;
    if (use24h) return `${fechaTxt} ${pad(p.H)}:${pad(p.M)}`;
    const ampm = p.H >= 12 ? "PM" : "AM";
    const h12 = p.H % 12 || 12;
    return `${fechaTxt} ${pad(h12)}:${pad(p.M)} ${ampm}`;
  }

  function getNowParts(tz){
    if (typeof tzParts === "function"){
      const p = tzParts(new Date(), tz);
      if (p) return { y: p.y, m: p.m, d: p.d, H: p.H, M: p.M };
    }
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate(), H: n.getHours(), M: n.getMinutes() };
  }

  function attachFormRequiredGuard(form){
    if (!form || form.dataset.vxdtpGuard === "1") return;
    form.dataset.vxdtpGuard = "1";
    form.addEventListener("submit", e => {
      const reqInputs = form.querySelectorAll('input[data-vxdtp-required="1"]');
      for (const inp of reqInputs){
        if (!String(inp.value || "").trim()){
          e.preventDefault();
          e.stopImmediatePropagation();
          const trg = inp.nextElementSibling?.classList.contains("vxdtp-trigger")
            ? inp.nextElementSibling
            : null;
          if (trg){
            trg.classList.add("is-invalid");
            trg.focus();
          }
          if (typeof toast === "function"){
            toast(inp.dataset.vxdtpDate === "1"
              ? "Selecciona una fecha antes de continuar."
              : "Selecciona una fecha y hora antes de continuar.", true);
          }
          return;
        }
      }
    }, true);
  }

  function hasContainingBlock(el){
    let cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement){
      const cs = getComputedStyle(cur);
      if (
        (cs.transform && cs.transform !== "none") ||
        (cs.perspective && cs.perspective !== "none") ||
        (cs.filter && cs.filter !== "none")
      ){
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  /*function scrollColToSelected(col){
    const active = col?.querySelector(".is-selected");
    if (!active) return;
    col.scrollTop = Math.max(0, active.offsetTop - col.clientHeight / 2 + active.offsetHeight / 2);
  }*/

  function syncColTail(col){
    if (!col || !col.clientHeight) return;
    const last = col.querySelector(".vxdtp-tbtn:last-of-type");
    if (!last) return;
    const gap = parseFloat(getComputedStyle(col).rowGap) || 0;
    const tail = Math.ceil(Math.max(0, col.clientHeight - last.offsetHeight - gap));
    col.style.setProperty("--vxdtp-tail", `${tail}px`);
  }

  function scrollColToSelected(col){
    const active = col?.querySelector(".is-selected");
    if (!active) return;
    col.scrollTop = Math.max(0, active.offsetTop);
  }

  function attachDateTimePicker(input, opts = {}){
    if (!input || input.dataset.vxdtpReady === "1") return null;

    const tz = opts.tz
      ? (typeof resolveTZ === "function" ? resolveTZ(opts.tz) : opts.tz)
      : (typeof clinicTZ === "function" ? clinicTZ() : "America/Guayaquil");
    const dateOnly = opts.dateOnly ?? (input.type === "date");   // solo fecha (sin hora)
    const use24h = resolveUse24h(opts.use24h);
    const weekStartsOn = resolveWeekStart(opts.weekStartsOn);
    const isRequired = opts.required ?? input.hasAttribute("required");
    const minStr = String(opts.min ?? input.getAttribute("min") ?? "").trim().slice(0, 16);
    const minParts = parseLocalYMDHM(minStr, dateOnly);
    const placeholder = opts.placeholder || (dateOnly ? "Seleccionar fecha" : "Seleccionar fecha y hora");

    // Conserva id, name, value y listeners existentes; desactiva UI nativa
    input.dataset.vxdtpReady = "1";
    input.dataset.vxdtpOrigType = input.type || "datetime-local";
    if (dateOnly) input.dataset.vxdtpDate = "1";
    if (isRequired){
      input.dataset.vxdtpRequired = "1";
      input.removeAttribute("required");
    }
    input.type = "hidden";

    // Botón visible con formato legible y botón de calendario
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "vxdtp-trigger";
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");

    const textSpan = document.createElement("span");
    textSpan.className = "vxdtp-trigger-text";

    const icoSpan = document.createElement("span");
    icoSpan.className = "vxdtp-trigger-ico";
    icoSpan.setAttribute("aria-hidden", "true");
    icoSpan.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;

    trigger.append(textSpan, icoSpan);
    input.insertAdjacentElement("afterend", trigger);

    if (input.form) attachFormRequiredGuard(input.form);

    function syncDisplay(){
      const val = String(input.value || "").trim();
      const formatted = formatDisplay(val, use24h, dateOnly);
      if (formatted){
        textSpan.textContent = formatted;
        trigger.classList.remove("is-empty");
        trigger.classList.remove("is-invalid");
      } else {
        textSpan.textContent = placeholder;
        trigger.classList.add("is-empty");
      }
    }

    syncDisplay();

    // Si hay <label for="...">, que también abra el selector
    if (input.id){
      const lbl = document.querySelector(`label[for="${CSS.escape(input.id)}"]`);
      if (lbl){
        lbl.addEventListener("click", e => {
          e.preventDefault();
          trigger.click();
        });
      }
    }

    let pop = null;
    let draft = null;
    let viewY = 0;
    let viewM = 1;
    let hostDialog = null;

    function isBeforeMinDate(y, m, d){
      if (!minParts) return false;
      return `${y}-${pad(m)}-${pad(d)}` < `${minParts.y}-${pad(minParts.m)}-${pad(minParts.d)}`;
    }

    function positionPopover(){
      if (!pop || !trigger.isConnected){
        closePicker(false);
        return;
      }
      const gap = 6;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tr = trigger.getBoundingClientRect();

      // Mide tamaño real
      const pr = pop.getBoundingClientRect();
      const w = pr.width;
      const h = pr.height;

      let left = tr.left;
      if (left + w > vw - 12) left = vw - w - 12;
      if (left < 12) left = 12;

      const spaceBelow = vh - tr.bottom - gap - 12;
      const spaceAbove = tr.top - gap - 12;
      let top = tr.bottom + gap;
      if (h > spaceBelow && spaceAbove > spaceBelow){
        top = Math.max(12, tr.top - h - gap);
      } else if (top + h > vh - 12){
        top = Math.max(12, vh - h - 12);
      }

      const cb = hasContainingBlock(pop.parentElement);
      if (cb){
        const cr = cb.getBoundingClientRect();
        left -= cr.left;
        top -= cr.top;
      }

      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    }

    function renderPopover(scrollTimes = false){
      if (!pop || !draft) return;

      const now = getNowParts(tz);
      const todayKey = `${now.y}-${pad(now.m)}-${pad(now.d)}`;
      const selDateKey = `${draft.y}-${pad(draft.m)}-${pad(draft.d)}`;
      const minDateKey = minParts ? `${minParts.y}-${pad(minParts.m)}-${pad(minParts.d)}` : "";
      const onMinDate = Boolean(minDateKey && selDateKey === minDateKey);

      const firstDow = firstDowOfMonth(viewY, viewM);
      const lead = (firstDow - weekStartsOn + 7) % 7;
      const totalDays = daysInMonth(viewY, viewM);
      const prevM = viewM === 1 ? 12 : viewM - 1;
      const prevY = viewM === 1 ? viewY - 1 : viewY;
      const prevTotal = daysInMonth(prevY, prevM);
      const nextM = viewM === 12 ? 1 : viewM + 1;
      const nextY = viewM === 12 ? viewY + 1 : viewY;

      const cells = [];
      for (let i = lead - 1; i >= 0; i--){
        const d = prevTotal - i;
        cells.push({ y: prevY, m: prevM, d, muted: true });
      }
      for (let d = 1; d <= totalDays; d++){
        cells.push({ y: viewY, m: viewM, d, muted: false });
      }
      const rem = (7 - (cells.length % 7)) % 7;
      for (let d = 1; d <= rem; d++){
        cells.push({ y: nextY, m: nextM, d, muted: true });
      }

      const dayHeaders = Array.from({ length: 7 }, (_, i) => DIAS_CORTO[(weekStartsOn + i) % 7]);

      const curIsPM = draft.H >= 12;
      const curH12 = draft.H % 12 || 12;

      const hoursHTML = use24h
        ? Array.from({ length: 24 }, (_, h) => {
            const dis = onMinDate && h < minParts.H ? "disabled" : "";
            const cls = `vxdtp-tbtn${draft.H === h ? " is-selected" : ""}`;
            return `<button type="button" class="${cls}" data-h24="${h}" ${dis}>${pad(h)}</button>`;
          }).join("")
        : Array.from({ length: 12 }, (_, idx) => {
            const h12 = idx + 1;
            const h24 = (h12 % 12) + (curIsPM ? 12 : 0);
            const dis = onMinDate && h24 < minParts.H ? "disabled" : "";
            const cls = `vxdtp-tbtn${curH12 === h12 ? " is-selected" : ""}`;
            return `<button type="button" class="${cls}" data-h12="${h12}" ${dis}>${pad(h12)}</button>`;
          }).join("");

      const minutesHTML = Array.from({ length: 60 }, (_, m) => {
        const dis = onMinDate && draft.H === minParts.H && m < minParts.M ? "disabled" : "";
        const cls = `vxdtp-tbtn${draft.M === m ? " is-selected" : ""}`;
        return `<button type="button" class="${cls}" data-min="${m}" ${dis}>${pad(m)}</button>`;
      }).join("");

      const ampmHTML = use24h ? "" : `
        <div class="vxdtp-col vxdtp-col-ampm">
          <div class="vxdtp-col-lbl">Per.</div>
          <div class="vxdtp-col-list">
            <button type="button" class="vxdtp-tbtn${!curIsPM ? " is-selected" : ""}" data-ampm="AM" ${onMinDate && minParts.H >= 12 ? "disabled" : ""}>AM</button>
            <button type="button" class="vxdtp-tbtn${curIsPM ? " is-selected" : ""}" data-ampm="PM">PM</button>
          </div>
        </div>`;

      const prevHourScroll = pop.querySelector(".vxdtp-col-hour .vxdtp-col-list")?.scrollTop ?? null;
      const prevMinScroll = pop.querySelector(".vxdtp-col-min .vxdtp-col-list")?.scrollTop ?? null;

      pop.innerHTML = `
        <div class="vxdtp-main">
          <div class="vxdtp-cal">
            <div class="vxdtp-nav">
              <strong class="vxdtp-month">${MESES[viewM - 1]} ${viewY}</strong>
              <div class="vxdtp-nav-btns">
                <button type="button" class="vxdtp-nav-btn" data-nav="-1" aria-label="Mes anterior">‹</button>
                <button type="button" class="vxdtp-nav-btn" data-nav="1" aria-label="Mes siguiente">›</button>
              </div>
            </div>
            <div class="vxdtp-wds">${dayHeaders.map(w => `<span>${w}</span>`).join("")}</div>
            <div class="vxdtp-days">
              ${cells.map(c => {
                const key = `${c.y}-${pad(c.m)}-${pad(c.d)}`;
                const dis = isBeforeMinDate(c.y, c.m, c.d) ? "disabled" : "";
                const cls = [
                  "vxdtp-day",
                  c.muted ? "is-muted" : "",
                  key === todayKey ? "is-today" : "",
                  key === selDateKey ? "is-selected" : ""
                ].filter(Boolean).join(" ");
                return `<button type="button" class="${cls}" data-y="${c.y}" data-m="${c.m}" data-d="${c.d}" ${dis}>${c.d}</button>`;
              }).join("")}
            </div>
            <div class="vxdtp-cal-links">
              <button type="button" class="vxdtp-link" data-act="today">Hoy</button>
              ${!isRequired ? `<button type="button" class="vxdtp-link" data-act="clear">Limpiar</button>` : ""}
            </div>
          </div>

          ${dateOnly ? "" : `<div class="vxdtp-time${use24h ? " is-24h" : ""}">
            <div class="vxdtp-col vxdtp-col-hour">
              <div class="vxdtp-col-lbl">Hora</div>
              <div class="vxdtp-col-list">${hoursHTML}</div>
            </div>
            <div class="vxdtp-col vxdtp-col-min">
              <div class="vxdtp-col-lbl">Min</div>
              <div class="vxdtp-col-list">${minutesHTML}</div>
            </div>
            ${ampmHTML}
          </div>`}
        </div>

        <div class="vxdtp-err" hidden></div>

        <div class="vxdtp-foot">
          <div class="vxdtp-preview">
            <span>Por aplicar:</span>
            <strong>${formatDisplay(fmtKey(draft), use24h, dateOnly)}</strong>
          </div>
          <div class="vxdtp-actions">
            <button type="button" class="vxdtp-btn vxdtp-btn-cancel" data-act="cancel">Cancelar</button>
            <button type="button" class="vxdtp-btn vxdtp-btn-apply" data-act="apply">Aplicar</button>
          </div>
        </div>
      `;

      /*const hourList = pop.querySelector(".vxdtp-col-hour .vxdtp-col-list");
      const minList = pop.querySelector(".vxdtp-col-min .vxdtp-col-list");
      if (scrollTimes){
        scrollColToSelected(hourList);
        scrollColToSelected(minList);
      } else {
        if (hourList && prevHourScroll !== null) hourList.scrollTop = prevHourScroll;
        if (minList && prevMinScroll !== null) minList.scrollTop = prevMinScroll;
      }*/

      const hourList = pop.querySelector(".vxdtp-col-hour .vxdtp-col-list");
      const minList = pop.querySelector(".vxdtp-col-min .vxdtp-col-list");
      syncColTail(hourList);
      syncColTail(minList);
      if (scrollTimes){
        scrollColToSelected(hourList);
        scrollColToSelected(minList);
      } else {
        if (hourList && prevHourScroll !== null) hourList.scrollTop = prevHourScroll;
        if (minList && prevMinScroll !== null) minList.scrollTop = prevMinScroll;
      }

      positionPopover();
    }

    function showError(msg){
      const el = pop?.querySelector(".vxdtp-err");
      if (!el) return;
      el.textContent = msg;
      el.hidden = !msg;
      positionPopover();
    }

    function onDocPointerDown(e){
      if (!pop) return;
      if (!pop.contains(e.target) && !trigger.contains(e.target)){
        closePicker(false);
      }
    }

    function onDocKeyDown(e){
      if (!pop) return;
      if (e.key === "Escape"){
        e.preventDefault();
        e.stopPropagation();
        closePicker(false);
      }
    }

    function onDialogCancel(e){
      if (pop){
        e.preventDefault();
        closePicker(false);
      }
    }

    function onDialogClose(){
      closePicker(false, false);
    }

    function onScroll(e){
      if (!pop || pop.contains(e.target)) return;
      positionPopover();
    }

    /*function onResize(){
      if (!pop) return;
      positionPopover();
    }*/
    function onResize(){
      if (!pop) return;
      syncColTail(pop.querySelector(".vxdtp-col-hour .vxdtp-col-list"));
      syncColTail(pop.querySelector(".vxdtp-col-min .vxdtp-col-list"));
      positionPopover();
    }

    function onPopClick(e){
      const btn = e.target.closest("button");
      if (!btn || btn.disabled) return;
      e.stopPropagation();

      if (btn.dataset.nav){
        const delta = Number(btn.dataset.nav);
        viewM += delta;
        if (viewM < 1){ viewM = 12; viewY--; }
        if (viewM > 12){ viewM = 1; viewY++; }
        renderPopover(true);
        return;
      }

      if (btn.dataset.d){
        draft.y = +btn.dataset.y;
        draft.m = +btn.dataset.m;
        draft.d = +btn.dataset.d;
        viewY = draft.y;
        viewM = draft.m;
        // Si cae en minDate y la hora quedó atrás, ajústala al mínimo válido
        if (minParts && fmtKey(draft) < minStr){
          draft.H = minParts.H;
          draft.M = minParts.M;
        }
        renderPopover(true);
        return;
      }

      /*if (btn.dataset.h24 !== undefined){
        draft.H = +btn.dataset.h24;
        if (minParts && fmtKey(draft) < minStr) draft.M = minParts.M;
        renderPopover(false);
        return;
      }

      if (btn.dataset.h12 !== undefined){
        const h12 = +btn.dataset.h12;
        const isPM = draft.H >= 12;
        draft.H = (h12 % 12) + (isPM ? 12 : 0);
        if (minParts && fmtKey(draft) < minStr) draft.M = minParts.M;
        renderPopover(false);
        return;
      }

      if (btn.dataset.min !== undefined){
        draft.M = +btn.dataset.min;
        renderPopover(false);
        return;
      }*/

      if (btn.dataset.h24 !== undefined){
        draft.H = +btn.dataset.h24;
        if (minParts && fmtKey(draft) < minStr) draft.M = minParts.M;
        renderPopover(true);
        return;
      }

      if (btn.dataset.h12 !== undefined){
        const h12 = +btn.dataset.h12;
        const isPM = draft.H >= 12;
        draft.H = (h12 % 12) + (isPM ? 12 : 0);
        if (minParts && fmtKey(draft) < minStr) draft.M = minParts.M;
        renderPopover(true);
        return;
      }

      if (btn.dataset.min !== undefined){
        draft.M = +btn.dataset.min;
        renderPopover(true);
        return;
      }

      if (btn.dataset.ampm){
        const wantPM = btn.dataset.ampm === "PM";
        if (wantPM && draft.H < 12) draft.H += 12;
        if (!wantPM && draft.H >= 12) draft.H -= 12;
        if (minParts && fmtKey(draft) < minStr){
          draft.H = minParts.H;
          draft.M = minParts.M;
        }
        renderPopover(true);
        return;
      }

      const act = btn.dataset.act;
      if (act === "today"){
        const now = getNowParts(tz);
        draft = { y: now.y, m: now.m, d: now.d, H: draft.H, M: draft.M };
        if (minParts && fmtKey(draft) < minStr){
          draft.H = minParts.H;
          draft.M = minParts.M;
        }
        viewY = draft.y;
        viewM = draft.m;
        renderPopover(true);
        return;
      }

      if (act === "clear"){
        input.value = "";
        syncDisplay();
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        closePicker(false);
        return;
      }

      if (act === "cancel"){
        closePicker(false);
        return;
      }

      if (act === "apply"){
        const nextVal = dateOnly ? fmtKey(draft).slice(0, 10) : fmtKey(draft);
        if (minParts && nextVal < minStr){
          showError(dateOnly
            ? "La fecha no puede ser anterior al mínimo permitido."
            : "La fecha y hora no puede ser anterior al mínimo permitido.");
          return;
        }
        input.value = nextVal;
        syncDisplay();
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        closePicker(false);
      }
    }

    function closePicker(_commit, restoreFocus = true){
      if (!pop) return;
      pop.removeEventListener("click", onPopClick);
      pop.remove();
      pop = null;
      draft = null;

      document.removeEventListener("pointerdown", onDocPointerDown, true);
      document.removeEventListener("keydown", onDocKeyDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);

      if (hostDialog){
        hostDialog.removeEventListener("cancel", onDialogCancel);
        hostDialog.removeEventListener("close", onDialogClose);
        hostDialog = null;
      }

      trigger.setAttribute("aria-expanded", "false");
      if (activeClose === closePicker) activeClose = null;
      if (restoreFocus && trigger.isConnected) trigger.focus();
    }

    function openPicker(){
      if (pop){
        closePicker(false);
        return;
      }
      if (activeClose) activeClose(false, false);

      const cur = parseLocalYMDHM(input.value, dateOnly);
      if (cur){
        draft = { ...cur };
      } else {
        const now = getNowParts(tz);
        draft = minParts && fmtKey(now) < minStr ? { ...minParts } : { ...now };
      }
      viewY = draft.y;
      viewM = draft.m;

      // Si está dentro de un <dialog> (top layer), monta ahí para no quedar detrás
      hostDialog = input.closest("dialog") || null;
      const mount = hostDialog || document.body;

      pop = document.createElement("div");
      pop.className = "vxdtp-pop" + (dateOnly ? " is-date-only" : "");
      pop.setAttribute("role", "dialog");
      pop.setAttribute("aria-label", dateOnly ? "Selector de fecha" : "Selector de fecha y hora");
      mount.appendChild(pop);

      pop.addEventListener("click", onPopClick);
      document.addEventListener("pointerdown", onDocPointerDown, true);
      document.addEventListener("keydown", onDocKeyDown, true);
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", onResize);

      if (hostDialog){
        hostDialog.addEventListener("cancel", onDialogCancel);
        hostDialog.addEventListener("close", onDialogClose);
      }

      trigger.setAttribute("aria-expanded", "true");
      activeClose = closePicker;
      renderPopover(true);
    }

    trigger.addEventListener("click", openPicker);

    const api = { sync: syncDisplay, open: openPicker, close: () => closePicker(false, false) };
    input._vxdtp = api;
    return api;
  }

  function enhanceDateTimePickers(root = document, opts = {}){
    const scope = root || document;
    /* Los campos de solo fecha se mejoran únicamente si llevan el atributo data-vxdtp (opt-in) */
    scope.querySelectorAll('input[type="datetime-local"], input[type="date"][data-vxdtp]').forEach(inp => {
      attachDateTimePicker(inp, opts);
    });
  }

  window.attachDateTimePicker = attachDateTimePicker;
  window.enhanceDateTimePickers = enhanceDateTimePickers;
})();