/* ============ Confirmaciones propias de la app (reemplazan a window.confirm) ============
   Uso:
     if (await vxConfirm({ title: "Eliminar vacuna", message: "¿Eliminar…?", confirmText: "Eliminar", danger: true })) { … }
     const { ok, checked } = await vxConfirmCheck({ title, message, checkbox: "Texto de la casilla", confirmText });
   Se apila sobre cualquier ventana abierta. Esc, clic en el fondo o «Cancelar» devuelven false.
   El texto se inserta como texto plano (nunca como HTML), así que es seguro con nombres escritos por usuarios. */
(function(){
  let activa = null;

  function estilos(){
    if (document.getElementById("vx-confirm-styles")) return;
    const st = document.createElement("style");
    st.id = "vx-confirm-styles";
    st.textContent = `
      dialog#dlg-vx-confirm{margin:auto;padding:0;border:0;border-radius:14px;width:min(440px,calc(100% - 32px));background:#fff;color:#0f172a;box-shadow:0 24px 60px rgba(15,23,42,.28);overflow:hidden}
      dialog#dlg-vx-confirm::backdrop{background:rgba(15,23,42,.48)}
      dialog#dlg-vx-confirm .vx-cfm-head{display:flex;align-items:center;gap:12px;padding:18px 20px 8px;font-weight:700;font-size:1.02rem}
      dialog#dlg-vx-confirm .vx-cfm-ico{display:grid;place-items:center;flex-shrink:0;width:32px;height:32px;border-radius:50%;font-weight:800;font-size:1rem;background:#ccfbf1;color:#0f766e}
      dialog#dlg-vx-confirm.is-danger .vx-cfm-ico{background:#fee2e2;color:#dc2626}
      dialog#dlg-vx-confirm .vx-cfm-body{padding:0 20px 14px 64px;font-size:.9rem;line-height:1.5;color:var(--saas-muted,#475569);white-space:pre-line;overflow-wrap:anywhere}
      dialog#dlg-vx-confirm .vx-cfm-chk{display:flex;align-items:flex-start;gap:8px;margin:0 20px 14px 64px;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;font-size:.84rem;color:#334155;cursor:pointer}
      dialog#dlg-vx-confirm .vx-cfm-chk[hidden]{display:none}
      dialog#dlg-vx-confirm .vx-cfm-chk input{margin:2px 0 0;width:auto}
      dialog#dlg-vx-confirm .vx-cfm-foot{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:12px 20px 16px;background:#f8fafc;border-top:1px solid #e2e8f0}
    `;
    document.head.appendChild(st);
  }

  function dialogo(opts = {}){
    estilos();
    return new Promise(resolve => {
      if (activa) activa(false);                       // si había otra abierta, se cancela
      document.getElementById("dlg-vx-confirm")?.remove();

      const danger = Boolean(opts.danger);
      const d = document.createElement("dialog");
      d.id = "dlg-vx-confirm";
      d.className = danger ? "is-danger" : "";
      d.setAttribute("role", "alertdialog");
      d.setAttribute("aria-labelledby", "vx-cfm-title");
      d.innerHTML = `
        <div class="vx-cfm-head"><span class="vx-cfm-ico" aria-hidden="true"></span><span id="vx-cfm-title"></span></div>
        <div class="vx-cfm-body"></div>
        <label class="vx-cfm-chk" hidden><input type="checkbox"><span></span></label>
        <div class="vx-cfm-foot">
          <button type="button" class="btn" data-act="cancel"></button>
          <button type="button" data-act="ok"></button>
        </div>`;
      d.querySelector(".vx-cfm-ico").textContent = danger ? "!" : "?";
      d.querySelector("#vx-cfm-title").textContent = opts.title || "Confirmar acción";
      d.querySelector(".vx-cfm-body").textContent = opts.message || "";
      const chk = d.querySelector(".vx-cfm-chk input");
      if (opts.checkbox){
        const lbl = d.querySelector(".vx-cfm-chk");
        lbl.hidden = false;
        lbl.querySelector("span").textContent = opts.checkbox;
        chk.checked = Boolean(opts.checkboxChecked);
      }
      const btnCancel = d.querySelector('[data-act="cancel"]');
      const btnOk = d.querySelector('[data-act="ok"]');
      btnCancel.textContent = opts.cancelText || "Cancelar";
      btnOk.textContent = opts.confirmText || (danger ? "Eliminar" : "Aceptar");
      btnOk.className = danger ? "btn pel" : "btn pri";

      let fin = false;
      const cerrar = ok => {
        if (fin) return;
        fin = true;
        activa = null;
        const checked = chk.checked;
        try { d.close(); } catch (_) {}
        d.remove();
        resolve({ ok: Boolean(ok), checked: Boolean(ok) && checked });
      };
      activa = cerrar;
      btnOk.onclick = () => cerrar(true);
      btnCancel.onclick = () => cerrar(false);
      d.addEventListener("cancel", e => { e.preventDefault(); cerrar(false); });          // Esc
      d.addEventListener("click", e => { if (e.target === d) cerrar(false); });           // clic en el fondo

      document.body.appendChild(d);
      d.showModal();
      (danger ? btnCancel : btnOk).focus();    // en borrados, el foco inicial queda en «Cancelar»
    });
  }

  window.vxConfirm = opts => dialogo(opts).then(r => r.ok);
  window.vxConfirmCheck = opts => dialogo(opts);
})();
