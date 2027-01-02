/* ============ Atención de consulta: ventana «Editar Registro de Consulta» ============
   Se abre desde el botón «Atender» de la agenda (citas de tipo Consulta).
   Depende de: agenda.js (cambiarEstadoCita, agVeterinariosOptionsHTML, sincronizarEstadoConsultorios),
               consulta-modal.js (cqAhoraLocal), datetime-picker.js (enhanceDateTimePickers).               */

(function(){
const EA_BUCKET = "consultas-adjuntos";
const EA_ADJ_MAX_MB = 25;
const EA_ADJ_EXT = ["pdf", "jpg", "jpeg", "png", "dcm"];
const EA_ETIQUETAS = ["Manejo delicado", "Sospecha de tóxico", "Pendiente control"];

const EA_CATS = {
  alimentacion: { n: "Alimentación", t: "Dieta especial", e: "🍽️" },
  hidratacion:  { n: "Hidratación", t: "Líquidos", e: "💧" },
  reposo:       { n: "Reposo y Actividad", t: "Movilidad", e: "🛏️" },
  alerta:       { n: "Signos de Alerta", t: "Urgencia", e: "🚨" },
  curacion:     { n: "Curación / Herida", t: "Post-operatorio", e: "🩹" },
  otra:         { n: "Otra indicación", t: "Personalizada", e: "📝" }
};
const EA_FREC = ["Cada 4-6 horas", "Cada 8 horas", "Cada 12 horas", "Cada 24 horas", "1 vez al día", "Frecuente / ad libitum", "Continuo / Todo el día", "Monitoreo continuo", "Según necesidad", "Única vez"];
const EA_DUR = ["Por 1 día", "Por 2 días", "Por 3 días", "Por 5 días", "Por 7 días", "Por 10 días", "Por 14 días", "Mientras dure", "Permanente"];
const EA_PRIO = ["Obligatorio", "Cuidado", "Importante", "Crítico"];
const EA_MED_DUR = ["1 día", "2 días", "3 días", "5 días", "7 días", "10 días", "14 días", "21 días", "30 días", "Continuo"];
const EA_MOTIVOS_CONTROL = ["Control de evolución / Reevaluación", "Revisión de herida / retiro de puntos", "Resultados de exámenes", "Vacunación / refuerzo", "Otro"];
const EA_MUCOSAS = ["Rosadas", "Pálidas", "Cianóticas", "Ictéricas", "Congestivas"];
const EA_HIDRATACION = ["Normal", "Leve", "Moderada", "Severa"];
const EA_TIPO_DX = ["Presuntivo", "Definitivo", "Diferencial"];
const EA_PRONOSTICO = ["Favorable", "Reservado", "Grave", "Desfavorable"];

const EA_PLANTILLAS = {
  "Post-Vómitos / Gastroenteritis": [
    ["alimentacion", "Dieta blanda (pollo hervido y arroz sin sal, porciones pequeñas)", "Cada 4-6 horas", "Por 2 días", "Obligatorio"],
    ["hidratacion", "Agua fresca a libre demanda y suero oral según indicación", "Frecuente / ad libitum", "Por 2 días", "Obligatorio"],
    ["reposo", "Reposo en casa, abrigado, sin esfuerzo físico", "Continuo / Todo el día", "Mientras dure", "Cuidado"],
    ["alerta", "Acudir de urgencia si hay nuevos vómitos, letargo o sangre en heces", "Monitoreo continuo", "Permanente", "Crítico"]
  ],
  "Post-operatorio": [
    ["curacion", "Limpiar la herida con la solución antiséptica indicada por el veterinario", "1 vez al día", "Por 7 días", "Importante"],
    ["reposo", "Reposo, evitar saltos y esfuerzo; mantener el collar isabelino si se indicó", "Continuo / Todo el día", "Por 10 días", "Cuidado"],
    ["alerta", "Acudir si la herida sangra, supura o se abre, o si hay fiebre o decaimiento", "Monitoreo continuo", "Permanente", "Crítico"]
  ],
  "Control general": [
    ["alimentacion", "Mantener la alimentación habitual", "Según necesidad", "Mientras dure", "Cuidado"],
    ["hidratacion", "Agua fresca disponible en todo momento", "Frecuente / ad libitum", "Permanente", "Cuidado"],
    ["alerta", "Acudir si hay decaimiento, vómitos o pérdida de apetito", "Monitoreo continuo", "Permanente", "Importante"]
  ]
};

let ea = null;   // estado de la ventana abierta

/* Confirmaciones propias de la app (si confirm.js no está cargado, usa las del navegador) */
const eaAsk = o => typeof vxConfirm === "function" ? vxConfirm(o) : Promise.resolve(confirm(o.message));
const eaAskCheck = async o => {
  if (typeof vxConfirmCheck === "function") return vxConfirmCheck(o);
  const ok = confirm(o.message);
  return { ok, checked: ok && o.checkbox ? confirm(o.checkbox + "\n\nAceptar: sí · Cancelar: no") : false };
};
const eaEsConsulta = tipo => /^consulta/i.test(String(tipo || "").trim());
const eaIcons = () => { if (typeof icons === "function") icons(); else window.lucide?.createIcons?.(); };
const eaJSON = (v, vacio) => {
  if (v == null || v === "") return vacio;
  if (typeof v === "string"){ try { return JSON.parse(v); } catch { return vacio; } }
  return v;
};
const eaNum = id => { const v = $(id)?.value; return v === "" || v == null ? null : Number(v); };
const eaOpts = (lista, sel, vacio) =>
  (vacio ? `<option value="">${esc(vacio)}</option>` : "") +
  (sel && !lista.includes(sel) ? `<option selected>${esc(sel)}</option>` : "") +
  lista.map(x => `<option ${x === sel ? "selected" : ""}>${esc(x)}</option>`).join("");
const eaUsuario = () => (typeof perfil !== "undefined" && perfil?.nombre) || "";
const eaTam = b => b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
const eaFechaCorta = iso => {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};

/* ---------- Punto de entrada: botón «Atender» ---------- */
function eaIrAHistoria(petId){
  state.selectedPetId = petId;
  state.route = "historia";
  renderSaas();
}

async function atenderCita(id){
  try {
    let cita = (state.citas || []).find(x => String(x.id) === String(id));
    if (!cita) return;
    const esConsulta = eaEsConsulta(cita.tipo_servicio);
    if (cita.estado !== "En consulta"){
      const ok = await cambiarEstadoCita(id, "En consulta");
      if (ok === false) return;                       // no pasó la validación (consultorio ocupado, etc.)
      cita = (state.citas || []).find(x => String(x.id) === String(id)) || cita;
      if (ok !== true && cita.estado !== "En consulta") return;
    }
    if (!esConsulta) return;                           // otros servicios: solo cambia de estado, como hasta ahora
    eaIrAHistoria(cita.mascota_id);                    // igual que al registrar una consulta con el botón «Consulta»
    openConsultaAtencion({ citaId: id });
  } catch (err){
    console.error("atenderCita:", err);
    toast("No se pudo abrir la consulta: " + (err?.message || "error"), true);
  }
}

/* ---------- Secciones ---------- */
function eaAcc(n, titulo, cuerpo, abierta){
  return `
    <div class="ea-acc" data-ea-sec="${n}">
      <button type="button" class="ea-acc-h" data-ea-acc="${n}" aria-expanded="${abierta}">
        <span class="ea-acc-t">${esc(titulo)}</span>
        <span class="ea-acc-s" id="ea-sum-${n}"></span>
        <span class="cs-tg"><i data-lucide="${abierta ? "minus" : "plus"}"></i></span>
      </button>
      <div class="cs-collapse${abierta ? " is-open" : ""}"><div><div class="ea-acc-b">${cuerpo}</div></div></div>
    </div>`;
}

function eaSeccionDatos(c){
  return `
    <h5 class="ea-h5">Signos vitales y triaje</h5>
    <div class="ea-grid6">
      <div><label>Peso (kg)</label><input id="ea-peso" type="number" step="0.01" min="0" value="${esc(c.peso_kg ?? "")}"></div>
      <div><label>Temp. (°C)</label><input id="ea-temp" type="number" step="0.1" min="0" value="${esc(c.temperatura ?? "")}" placeholder="38.5"></div>
      <div><label>FC (lpm)</label><input id="ea-fc" type="number" min="0" value="${esc(c.frecuencia_cardiaca ?? "")}" placeholder="90"></div>
      <div><label>FR (rpm)</label><input id="ea-fr" type="number" min="0" value="${esc(c.frecuencia_respiratoria ?? "")}"></div>
      <div><label>Mucosas</label><select id="ea-mucosas">${eaOpts(EA_MUCOSAS, c.mucosas, "—")}</select></div>
      <div><label>Hidratación</label><select id="ea-hidr">${eaOpts(EA_HIDRATACION, c.hidratacion, "—")}</select></div>
    </div>
    <div class="ea-mt"><label>Anamnesis y examen físico</label>
      <textarea id="ea-anam" rows="3">${esc(c.anamnesis || "")}</textarea></div>
    <h5 class="ea-h5 ea-mt">Evaluación y diagnóstico</h5>
    <div class="ea-grid3">
      <div><label>Diagnóstico (Dx)</label><input id="ea-dx" value="${esc(c.diagnostico || "")}"></div>
      <div><label>Tipo de Dx</label><select id="ea-tipodx">${eaOpts(EA_TIPO_DX, c.tipo_dx || "Presuntivo")}</select></div>
      <div><label>Pronóstico</label><select id="ea-pron">${eaOpts(EA_PRONOSTICO, c.pronostico, "—")}</select></div>
    </div>
    <div class="ea-mt"><label>Notas / Observaciones de evolución</label>
      <textarea id="ea-notas" rows="3">${esc(c.notas_evolucion || "")}</textarea></div>`;
}

function eaSeccionTratamiento(c, sg){
  return `
    <label>Tratamiento general / Indicaciones</label>
    <textarea id="ea-trat" rows="2">${esc(c.tratamiento || "")}</textarea>
    <label class="ea-mt">Medicamentos recetados / Prescripciones</label>
    <div class="ea-tbl-wrap"><table class="ea-tbl">
      <thead><tr><th>Medicamento</th><th>Dosis / Vía</th><th>Frecuencia</th><th>Duración</th><th class="ea-th-a">Acciones</th></tr></thead>
      <tbody id="ea-meds-body"></tbody>
      <tfoot><tr class="ea-addrow">
        <td><input id="ea-m-n" placeholder="Medicamento…" maxlength="80"></td>
        <td><input id="ea-m-d" placeholder="Dosis / Vía" maxlength="80"></td>
        <td><select id="ea-m-f">${eaOpts(EA_FREC, "", "Frecuencia")}</select></td>
        <td><select id="ea-m-u">${eaOpts(EA_MED_DUR, "", "Días")}</select></td>
        <td class="ea-th-a"><button type="button" class="ea-add" id="ea-m-add"><i data-lucide="plus"></i> Añadir</button></td>
      </tr></tfoot>
    </table></div>
    <label class="ea-chk ea-mt"><input type="checkbox" id="ea-agenda-med" ${sg.agenda_med ?? true ? "checked" : ""}> Registrar en la agenda de medicación del paciente (pestaña Medicación)</label>
    <div class="ea-mt"><button type="button" class="cs-b ed" id="ea-receta"><i data-lucide="file-text"></i> Generar Receta Médica / Imprimir Receta</button></div>`;
}

function eaSeccionSeguimiento(s, vetCita){
  return `
    <h5 class="ea-h5">Próximo control / Cita de seguimiento</h5>
    <div class="ea-grid4">
      <div><label>Fecha de control</label><input type="date" id="ea-sg-fecha" data-vxdtp value="${esc(s.fecha || "")}"></div>
      <div><label>Hora estimada</label><input type="time" id="ea-sg-hora" value="${esc(s.hora || "")}"></div>
      <div><label>Motivo del control</label><select id="ea-sg-motivo">${eaOpts(EA_MOTIVOS_CONTROL, s.motivo, "—")}</select></div>
      <div><label>Veterinario asignado</label><select id="ea-sg-vet">${agVeterinariosOptionsHTML(s.veterinario || vetCita)}</select></div>
    </div>
    <div class="ea-checks">
      <label class="ea-chk"><input type="checkbox" id="ea-sg-agendar" ${s.agendar ? "checked" : ""}> Agendar cita automáticamente en calendario${s.cita_id ? ` <em class="ea-hecho">(ya agendada)</em>` : ""}</label>
      <label class="ea-chk" title="Cuando se acerque la fecha de control, aparecerá en el Centro de Recordatorios con envío por WhatsApp o Email en 1 clic"><input type="checkbox" id="ea-sg-recordatorio" ${s.recordatorio ?? true ? "checked" : ""}> Incluir en el Centro de Recordatorios (WhatsApp / Email en 1 clic)</label>
    </div>
    <h5 class="ea-h5 ea-mt">Indicaciones para el propietario (cuidados en casa)</h5>
    <div class="ea-bar">
      <select id="ea-plantilla" aria-label="Cargar plantilla">
        <option value="">⚡ Cargar plantilla…</option>
        ${Object.keys(EA_PLANTILLAS).map(k => `<option>${esc(k)}</option>`).join("")}
      </select>
      <button type="button" class="cs-b gu" id="ea-vp-open"><i data-lucide="eye"></i> Ver Vista Previa</button>
    </div>
    <div class="ea-tbl-wrap"><table class="ea-tbl ea-tbl-ind">
      <thead><tr><th>Categoría y tipo</th><th>Indicación / Detalle</th><th>Frecuencia</th><th>Duración</th><th>Prioridad</th><th class="ea-th-a">Acciones</th></tr></thead>
      <tbody id="ea-ind-body"></tbody>
    </table></div>
    <button type="button" class="cs-dashed ea-mt" id="ea-ind-add"><i data-lucide="plus"></i> Agregar Nueva Indicación</button>`;
}

function eaSeccionArchivos(c){
  return `
    <div class="ea-cols2">
      <div>
        <h5 class="ea-h5">Archivos adjuntos</h5>
        <p class="ea-muted">Documentos, recetas, radiografías y resultados de laboratorio</p>
        <input type="file" id="ea-file" multiple accept=".pdf,.jpg,.jpeg,.png,.dcm" hidden>
        <div class="vx-pdf-drop ea-drop" id="ea-drop" tabindex="0" role="button" aria-label="Adjuntar archivos">
          <i data-lucide="upload-cloud"></i>
          <div><strong>Arrastra y suelta tus archivos aquí o haz clic para examinar</strong><span>PDF, JPG, PNG, DICOM (máx. ${EA_ADJ_MAX_MB} MB por archivo)</span></div>
        </div>
        <div class="ea-files" id="ea-files"></div>
        <p class="ea-muted" id="ea-files-tot"></p>
      </div>
      <div>
        <h5 class="ea-h5">Notas internas</h5>
        <p class="ea-lock"><i data-lucide="lock"></i> Uso exclusivo del personal clínico — No visible para el propietario</p>
        <textarea id="ea-nint" rows="8">${esc(c.notas_internas || "")}</textarea>
        <div class="ea-tags" id="ea-tags"></div>
        <button type="button" class="cs-b ed ea-mt" id="ea-nota-add"><i data-lucide="plus"></i> Agregar nota interna adicional</button>
      </div>
    </div>`;
}

/* ---------- Render de tablas y listas ---------- */
function eaRenderMeds(){
  const tb = $("ea-meds-body");
  if (!tb) return;
  tb.innerHTML = ea.meds.length ? ea.meds.map((m, i) => `
    <tr><td>${esc(m.nombre)}</td><td>${esc(m.dosis || "—")}</td><td>${esc(m.frecuencia || "—")}</td><td>${esc(m.duracion || "—")}</td>
    <td class="ea-th-a"><button type="button" class="ea-del" data-med-del="${i}" aria-label="Quitar medicamento"><i data-lucide="trash-2"></i></button></td></tr>`).join("")
    : `<tr><td colspan="5" class="ea-vacio">Sin medicamentos recetados.</td></tr>`;
  eaIcons();
  eaResumen();
}

function eaRenderInd(){
  const tb = $("ea-ind-body");
  if (!tb) return;
  tb.innerHTML = ea.indic.length ? ea.indic.map((r, i) => {
    const cat = EA_CATS[r.cat] || EA_CATS.otra;
    return `<tr data-i="${i}">
      <td><select data-f="cat" aria-label="Categoría">${Object.entries(EA_CATS).map(([k, v]) => `<option value="${k}" ${k === r.cat ? "selected" : ""}>${v.e} ${esc(v.n)}</option>`).join("")}</select>
          <small class="ea-sub-t">${esc(cat.t)}</small></td>
      <td><input data-f="detalle" value="${esc(r.detalle || "")}" maxlength="220" placeholder="Escribe la indicación…"></td>
      <td><select data-f="frecuencia">${eaOpts(EA_FREC, r.frecuencia, "Frecuencia…")}</select></td>
      <td><select data-f="duracion">${eaOpts(EA_DUR, r.duracion, "Duración…")}</select></td>
      <td><select data-f="prioridad" class="ea-prio p-${esc((r.prioridad || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))}">${eaOpts(EA_PRIO, r.prioridad, "Prioridad…")}</select></td>
      <td class="ea-th-a"><button type="button" class="ea-del" data-ind-del="${i}" aria-label="Quitar indicación"><i data-lucide="trash-2"></i></button></td></tr>`;
  }).join("") : `<tr><td colspan="6" class="ea-vacio">Sin indicaciones. Carga una plantilla o agrega una nueva.</td></tr>`;
  eaIcons();
  eaResumen();
}

function eaRenderTags(){
  const el = $("ea-tags");
  if (!el) return;
  el.innerHTML = EA_ETIQUETAS.map(t =>
    `<button type="button" class="ea-tag${ea.etiquetas.has(t) ? " on" : ""}" data-tag="${esc(t)}"><i data-lucide="tag"></i> ${esc(t)}</button>`).join("");
  eaIcons();
}

function eaRenderArchivos(){
  const el = $("ea-files");
  if (!el) return;
  const filas = [
    ...ea.adj.map((a, i) => ({ k: "adj", i, nombre: a.nombre, size: a.size, meta: [eaFechaCorta(a.fecha), a.autor].filter(Boolean).join(" · "), pdf: /pdf$/i.test(a.nombre) })),
    ...ea.pend.map((p, i) => ({ k: "pend", i, nombre: p.file.name, size: p.file.size, meta: "Se subirá al guardar", pdf: /\.pdf$/i.test(p.file.name), pend: true }))
  ];
  el.innerHTML = filas.map(f => `
    <div class="ea-file${f.pend ? " is-pend" : ""}">
      <span class="ea-file-i"><i data-lucide="${/\.(jpe?g|png)$/i.test(f.nombre) ? "image" : "file-text"}"></i></span>
      <div class="ea-file-n"><strong>${esc(f.nombre)}</strong><span>${esc(eaTam(f.size || 0))}${f.meta ? " · " + esc(f.meta) : ""}</span></div>
      <button type="button" class="cs-b ed" data-file-ver="${f.k}:${f.i}"><i data-lucide="eye"></i> Ver</button>
      <button type="button" class="ea-del" data-file-del="${f.k}:${f.i}" aria-label="Quitar archivo"><i data-lucide="trash-2"></i></button>
    </div>`).join("");
  const total = filas.reduce((s, f) => s + (f.size || 0), 0);
  $("ea-files-tot").textContent = filas.length ? `${filas.length} archivo${filas.length === 1 ? "" : "s"} adjunto${filas.length === 1 ? "" : "s"} (${eaTam(total)} en total)` : "";
  eaIcons();
  eaResumen();
}

function eaResumen(){
  if (!ea || !$("ea-sum-1")) return;
  const v = id => ($(id)?.value || "").trim();
  const s1 = [v("ea-peso") && `${v("ea-peso")} kg`, v("ea-temp") && `${v("ea-temp")} °C`, v("ea-dx") && `Dx: ${v("ea-dx")}`, v("ea-pron") && `Pronóstico: ${v("ea-pron")}`].filter(Boolean).join(" · ");
  const s2 = ea.meds.length ? ea.meds.slice(0, 3).map(m => m.nombre.replace(/\s*\(.*$/, "")).join(" · ") + (ea.meds.length > 3 ? " …" : "") : (v("ea-trat") ? "Tx: " + v("ea-trat").slice(0, 40) : "");
  const f = $("ea-sg-fecha")?.value;
  const s3 = [f && `Próximo control: ${eaFechaCorta(f)}`, ea.indic.length && `${ea.indic.length} indicacion${ea.indic.length === 1 ? "" : "es"} cargada${ea.indic.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
  const n = ea.adj.length + ea.pend.length;
  const set = (i, t) => { const el = $("ea-sum-" + i); el.textContent = t; el.hidden = !t; };
  set(1, s1); set(2, s2); set(3, s3); set(4, `${n} archivo${n === 1 ? "" : "s"}`);
}

/* ---------- Archivos adjuntos ---------- */
async function eaValidarArchivo(file){
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!EA_ADJ_EXT.includes(ext)) return "Formato no permitido. Usa PDF, JPG, PNG o DICOM (.dcm).";
  if (file.size > EA_ADJ_MAX_MB * 1048576) return `Pesa ${eaTam(file.size)}; el máximo es ${EA_ADJ_MAX_MB} MB por archivo.`;
  if (!file.size) return "El archivo está vacío.";
  try {
    const b = new Uint8Array(await file.slice(0, 132).arrayBuffer());
    const txt = (i, n) => String.fromCharCode(...b.slice(i, i + n));
    const ok = ext === "pdf" ? txt(0, 4) === "%PDF"
      : ext === "png" ? b[0] === 0x89 && txt(1, 3) === "PNG"
      : ext === "dcm" ? txt(128, 4) === "DICM"
      : b[0] === 0xFF && b[1] === 0xD8;
    if (!ok) return "El contenido no corresponde a un archivo ." + ext + " válido.";
  } catch (_) { return "No se pudo leer el archivo."; }
  return "";
}

async function eaAgregarArchivos(files){
  for (const file of files){
    if (ea.pend.some(p => p.file.name === file.name && p.file.size === file.size)) continue;
    const err = await eaValidarArchivo(file);
    if (err){ toast(`«${file.name}»: ${err}`, true); continue; }
    ea.pend.push({ file });
  }
  eaRenderArchivos();
}

async function eaVerArchivo(k, i){
  if (k === "pend"){
    const f = ea.pend[i]?.file;
    if (!f) return;
    const url = URL.createObjectURL(f);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }
  const a = ea.adj[i];
  if (!a) return;
  const w = window.open("", "_blank");
  try {
    const { data, error } = await sb.storage.from(EA_BUCKET).createSignedUrl(a.path, 300);
    if (error || !data?.signedUrl) throw error || new Error("no se generó el enlace");
    if (w) w.location.href = data.signedUrl; else window.open(data.signedUrl, "_blank");
  } catch (err){
    if (w) w.close();
    toast("No se pudo abrir el archivo: " + (err?.message || "error"), true);
  }
}

/* ---------- Ventana ---------- */
function openConsultaAtencion(arg){
  const o = arg && typeof arg === "object" ? arg : { citaId: arg };
  const cita = o.citaId ? (state.citas || []).find(x => String(x.id) === String(o.citaId)) || null : null;
  let prev = null;
  if (o.consultaId){
    prev = (state.consultas || []).find(x => String(x.id) === String(o.consultaId)) || null;
    if (!prev){ toast("No se encontró la consulta registrada.", true); return; }
  }
  const mascota = (state.mascotas || []).find(m => String(m.id) === String(o.petId || prev?.mascota_id || cita?.mascota_id));
  if (!mascota){ toast("No se encontró el paciente de esta consulta.", true); return; }

  const ahora = cqAhoraLocal();
  if (!prev && cita) prev = (state.consultas || []).find(c => String(c.cita_id) === String(cita.id)) || null;
  let adoptada = false;
  if (!prev && cita){
    /* Consulta ya registrada hoy para este paciente con el botón «Consulta» de la barra superior (sin cita enlazada):
       se reutiliza para no duplicarla y se enlaza a esta cita al guardar. */
    const hoyL = ahora.slice(0, 10);
    prev = (state.consultas || [])
      .filter(x => String(x.mascota_id) === String(mascota.id) && String(x.fecha || "").slice(0, 10) === hoyL && !x.cita_id)
      .sort((a, b) => String(b.creado_en || "").localeCompare(String(a.creado_en || "")))[0] || null;
    adoptada = Boolean(prev);
  }
  const c = prev || {};
  const sg = eaJSON(c.seguimiento, {});

  ea = {
    citaId: cita?.id || prev?.cita_id || null, petId: mascota.id, consultaId: prev?.id || null, adoptada,
    mascota, segPrev: sg, medsQuitadas: [],
    meds: eaJSON(c.medicamentos, []).map(m => ({ ...m })),
    indic: eaJSON(c.indicaciones, []).map(r => ({ ...r })),
    adj: eaJSON(c.adjuntos, []).map(a => ({ ...a })),
    pend: [], quitados: [],
    etiquetas: new Set(eaJSON(c.etiquetas, [])),
    abiertas: new Set(["1"])
  };

  const vet = c.veterinario || cita?.veterinario || eaUsuario();
  const consultorioSel = c.consultorio || cita?.consultorio || "";
  const consultorios = (state.consultorios || []).map(r => r.nombre);
  const ultima = prev?.actualizado_en
    ? `Última edición: ${prev.actualizado_por || "—"} · ${fechaHora(prev.actualizado_en)}`
    : adoptada ? "Consulta registrada hoy para este paciente · se enlazará a esta cita al guardar"
    : (prev ? "Registro existente sin ediciones previas" : "Nuevo registro · se guarda al pulsar Guardar Cambios");

  openModal({
    title: "Editar Registro de Consulta",
    size: "xl",
    bodyHTML: `
      <div class="ea-sub">
        <span>Modifica la información del evento registrado para <strong>${esc(mascota.nombre)}</strong></span>
        ${mascota.notas ? `<span class="ea-alerta"><i data-lucide="alert-triangle"></i> Alerta: ${esc(mascota.notas)}</span>` : ""}
      </div>
      <form id="f-ea" novalidate>
        <div class="ea-grid4">
          <div><label>Tipo de registro</label><select id="ea-tipo" disabled><option>Consulta</option></select></div>
          <div><label>Fecha</label><input type="date" id="ea-fecha" data-vxdtp value="${esc(c.fecha ? String(c.fecha).slice(0, 10) : ahora.slice(0, 10))}"></div>
          <div><label>Hora</label><input type="time" id="ea-hora" value="${esc(c.hora ? String(c.hora).slice(0, 5) : ahora.slice(11, 16))}"></div>
          <div><label>Estado</label><select id="ea-estado">${eaOpts(["En curso", "Finalizada"], (adoptada ? "En curso" : prev?.estado) || "En curso")}</select></div>
          <div><label>Veterinario responsable</label><select id="ea-vet">${agVeterinariosOptionsHTML(vet)}</select></div>
          <div><label>Consultorio / Sala</label><select id="ea-cons">${eaOpts(consultorios, consultorioSel, "Sin asignar")}</select></div>
          <div class="ea-span2"><label>Motivo / Título</label><input id="ea-motivo" maxlength="200" value="${esc(c.motivo ?? cita?.motivo ?? "")}"></div>
        </div>
        ${eaAcc(1, "Datos Clínicos y Diagnóstico", eaSeccionDatos(c), true)}
        ${eaAcc(2, "Tratamiento y Medicación", eaSeccionTratamiento(c, sg), false)}
        ${eaAcc(3, "Seguimiento, Próximo Control e Indicaciones", eaSeccionSeguimiento(sg, vet), false)}
        ${eaAcc(4, "Archivos Adjuntos y Notas Internas", eaSeccionArchivos(c), false)}
      </form>`,
    footHTML: `
      <div class="ea-foot">
        <span class="ea-last"><i data-lucide="info"></i> ${esc(ultima)}</span>
        <div class="ea-foot-btns">
          <button type="button" class="btn" onclick="closeModal()">Cancelar</button>
          <button type="submit" form="f-ea" class="btn pri" id="ea-guardar">Guardar Cambios</button>
        </div>
      </div>`
  });
  $("ds-title").innerHTML = `Editar Registro de Consulta <span class="ea-badge">Cronología</span>`;
  if (typeof enhanceDateTimePickers === "function") enhanceDateTimePickers($("f-ea"));
  eaRenderMeds(); eaRenderInd(); eaRenderTags(); eaRenderArchivos();
  eaEnlazar();
  eaIcons();
}

function eaEnlazar(){
  const form = $("f-ea");

  form.addEventListener("click", e => {
    const h = e.target.closest("[data-ea-acc]");
    if (h){
      const n = h.dataset.eaAcc;
      const abrir = !ea.abiertas.has(n);
      abrir ? ea.abiertas.add(n) : ea.abiertas.delete(n);
      h.setAttribute("aria-expanded", String(abrir));
      h.parentElement.querySelector(".cs-collapse").classList.toggle("is-open", abrir);
      h.querySelector(".cs-tg").innerHTML = `<i data-lucide="${abrir ? "minus" : "plus"}"></i>`;
      eaIcons();
      return;
    }
    const md = e.target.closest("[data-med-del]");
    if (md){
      const [quitado] = ea.meds.splice(Number(md.dataset.medDel), 1);
      if (quitado?.medicacion_id) ea.medsQuitadas.push(quitado.medicacion_id);
      eaRenderMeds();
      return;
    }
    const id = e.target.closest("[data-ind-del]");
    if (id){ ea.indic.splice(Number(id.dataset.indDel), 1); eaRenderInd(); return; }
    const tag = e.target.closest("[data-tag]");
    if (tag){ const t = tag.dataset.tag; ea.etiquetas.has(t) ? ea.etiquetas.delete(t) : ea.etiquetas.add(t); eaRenderTags(); return; }
    const ver = e.target.closest("[data-file-ver]");
    if (ver){ const [k, i] = ver.dataset.fileVer.split(":"); eaVerArchivo(k, Number(i)); return; }
    const del = e.target.closest("[data-file-del]");
    if (del){
      const [k, i] = del.dataset.fileDel.split(":");
      if (k === "adj"){ const [q] = ea.adj.splice(Number(i), 1); if (q?.path) ea.quitados.push(q.path); }
      else ea.pend.splice(Number(i), 1);
      eaRenderArchivos();
      return;
    }
    if (e.target.closest("#ea-m-add")) eaAnadirMed();
    if (e.target.closest("#ea-receta")) eaGenerarReceta();
    if (e.target.closest("#ea-vp-open")) eaAbrirVistaPrevia();
    if (e.target.closest("#ea-ind-add")){
      ea.indic.push({ cat: "otra", detalle: "", frecuencia: "", duracion: "", prioridad: "Cuidado" });
      eaRenderInd();
      $("ea-ind-body").querySelector("tr:last-child [data-f='detalle']")?.focus();
    }
    if (e.target.closest("#ea-nota-add")){
      const t = $("ea-nint");
      const vetN = eaUsuario() || $("ea-vet").value || "";
      const d = new Date(), p = n => String(n).padStart(2, "0");
      t.value = (t.value.trim() ? t.value.replace(/\s+$/, "") + "\n\n" : "") + `— ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())} · ${vetN}\n`;
      t.focus(); t.setSelectionRange(t.value.length, t.value.length);
    }
  });

  form.addEventListener("input", e => {
    const row = e.target.closest("#ea-ind-body tr");
    if (row && e.target.dataset.f){ ea.indic[Number(row.dataset.i)][e.target.dataset.f] = e.target.value; }
    eaResumen();
  });
  form.addEventListener("change", async e => {
    const row = e.target.closest("#ea-ind-body tr");
    if (row && e.target.dataset.f){
      ea.indic[Number(row.dataset.i)][e.target.dataset.f] = e.target.value;
      if (e.target.dataset.f === "cat" || e.target.dataset.f === "prioridad") eaRenderInd();
      return;
    }
    if (e.target.id === "ea-plantilla"){
      const plantilla = EA_PLANTILLAS[e.target.value];
      if (plantilla){
        const seguir = !ea.indic.length || await eaAsk({
          title: "Reemplazar indicaciones",
          message: `Se reemplazarán las indicaciones actuales por la plantilla «${e.target.value}».\n\n¿Continuar?`,
          confirmText: "Reemplazar"
        });
        if (seguir){
          ea.indic = plantilla.map(([cat, detalle, frecuencia, duracion, prioridad]) => ({ cat, detalle, frecuencia, duracion, prioridad }));
          eaRenderInd();
        }
      }
      e.target.value = "";
    }
    eaResumen();
  });
  form.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.matches("#ea-m-n, #ea-m-d")){ e.preventDefault(); eaAnadirMed(); }
    else if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault();   // Enter no envía el formulario
  });

  const drop = $("ea-drop"), input = $("ea-file");
  drop.onclick = () => input.click();
  drop.onkeydown = e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); input.click(); } };
  input.onchange = () => { eaAgregarArchivos([...input.files]); input.value = ""; };
  drop.ondragover = e => { e.preventDefault(); drop.classList.add("on"); };
  drop.ondragleave = () => drop.classList.remove("on");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("on"); eaAgregarArchivos([...e.dataTransfer.files]); };

  form.onsubmit = e => { e.preventDefault(); eaGuardar(); };
}

function eaAnadirMed(){
  const nombre = ($("ea-m-n").value || "").trim();
  if (!nombre){ toast("Escribe el nombre del medicamento.", true); $("ea-m-n").focus(); return; }
  ea.meds.push({ nombre, dosis: $("ea-m-d").value.trim(), frecuencia: $("ea-m-f").value, duracion: $("ea-m-u").value });
  ["ea-m-n", "ea-m-d"].forEach(i => $(i).value = "");
  $("ea-m-f").value = ""; $("ea-m-u").value = "";
  eaRenderMeds();
  $("ea-m-n").focus();
}

/* ---------- Guardado ---------- */
async function eaGuardar(){
  if (ea.guardando) return;
  const aviso = (m, foco, sec) => {
    toast(m, true);
    if (sec && !ea.abiertas.has(sec)) document.querySelector(`[data-ea-acc="${sec}"]`)?.click();
    if (foco) $(foco)?.focus();
  };
  const fecha = $("ea-fecha").value, hora = $("ea-hora").value;
  const motivo = $("ea-motivo").value.trim();
  if (!fecha) return aviso("Indica la fecha de la consulta.", "ea-fecha");
  if (!hora) return aviso("Indica la hora de la consulta.", "ea-hora");
  if (!motivo) return aviso("El motivo de la consulta es obligatorio.", "ea-motivo");
  if ($("ea-sg-agendar").checked && !$("ea-sg-fecha").value) return aviso("Indica la fecha del próximo control para agendar la cita.", "ea-sg-fecha", "3");

  const cita = ea.citaId ? (state.citas || []).find(x => String(x.id) === String(ea.citaId)) || null : null;
  const btn = $("ea-guardar");
  const textoBtn = btn.textContent;
  btn.disabled = true;
  ea.guardando = true;
  const subidos = [];
  let filaNueva = null;

  try {
    /* 1) Subir archivos nuevos */
    const adjuntos = ea.adj.map(a => ({ ...a }));
    const autor = eaUsuario() || $("ea-vet").value;
    const hoyISO = new Date().toISOString();
    for (let i = 0; i < ea.pend.length; i++){
      const f = ea.pend[i].file;
      btn.textContent = `Subiendo archivo ${i + 1} de ${ea.pend.length}…`;
      const seguro = f.name.replace(/[^\w.\-]+/g, "_").slice(-80);
      const ruta = `${activeClinicaId() || "sin-clinica"}/${ea.petId}/${crypto.randomUUID()}-${seguro}`;
      const { error } = await sb.storage.from(EA_BUCKET).upload(ruta, f, { contentType: f.type || "application/octet-stream", upsert: false });
      if (error){
        throw new Error(/not found/i.test(error.message || "")
          ? `Falta crear el bucket «${EA_BUCKET}» en Supabase (ejecuta el SQL indicado).`
          : error.message);
      }
      subidos.push(ruta);
      adjuntos.push({ path: ruta, nombre: f.name, size: f.size, tipo: f.type || "", fecha: hoyISO, autor, ...(ea.pend[i].gen ? { gen: ea.pend[i].gen } : {}) });
    }

    /* 2) Registro de la consulta */
    btn.textContent = "Guardando…";
    const peso = eaNum("ea-peso");
    const payload = {
      mascota_id: ea.petId,
      cita_id: ea.citaId,
      fecha, hora,
      tipo_registro: "Consulta",
      estado: $("ea-estado").value,
      veterinario: $("ea-vet").value,
      consultorio: $("ea-cons").value,
      motivo,
      peso_kg: peso,
      temperatura: eaNum("ea-temp"),
      frecuencia_cardiaca: eaNum("ea-fc"),
      frecuencia_respiratoria: eaNum("ea-fr"),
      mucosas: $("ea-mucosas").value,
      hidratacion: $("ea-hidr").value,
      anamnesis: $("ea-anam").value.trim(),
      diagnostico: $("ea-dx").value.trim(),
      tipo_dx: $("ea-tipodx").value,
      pronostico: $("ea-pron").value,
      notas_evolucion: $("ea-notas").value.trim(),
      tratamiento: $("ea-trat").value.trim(),
      medicamentos: ea.meds,
      indicaciones: ea.indic,
      seguimiento: {
        fecha: $("ea-sg-fecha").value, hora: $("ea-sg-hora").value,
        motivo: $("ea-sg-motivo").value, veterinario: $("ea-sg-vet").value,
        agendar: $("ea-sg-agendar").checked, cita_id: ea.segPrev?.cita_id || null,
        recordatorio: $("ea-sg-recordatorio").checked, agenda_med: $("ea-agenda-med").checked
      },
      adjuntos,
      notas_internas: $("ea-nint").value.trim(),
      etiquetas: [...ea.etiquetas],
      actualizado_en: hoyISO,
      actualizado_por: autor
    };

    const esNueva = !ea.consultaId;
    const fila = esNueva ? await db.insert("consultas", payload) : await db.update("consultas", ea.consultaId, payload);
    if (esNueva) filaNueva = fila;
    const faltan = ["medicamentos", "indicaciones", "adjuntos", "seguimiento", "cita_id"].filter(k => fila && !(k in fila));
    if (faltan.length){
      throw new Error("La tabla «consultas» no tiene las columnas nuevas (" + faltan.join(", ") + "). Ejecuta el SQL consulta-atencion.sql.");
    }

    /* 3) Efectos secundarios (la consulta ya está guardada) */
    ea.consultaId = fila?.id || ea.consultaId;
    const avisos = [];
    try { if (peso) await db.update("mascotas", ea.petId, { peso_kg: peso }); } catch (_) { avisos.push("el peso del paciente"); }
    try {
      if (await eaSincronizarMedicacion(payload)) await db.update("consultas", ea.consultaId, { medicamentos: payload.medicamentos });
    } catch (err){ console.error(err); avisos.push("la agenda de medicación"); }
    if (esNueva && typeof vxVincularARecibo === "function"){
      try { await vxVincularARecibo("consultas", payload, ea.petId, "", true); } catch (_) { avisos.push("el cargo al punto de venta"); }
    }
    if (payload.estado === "Finalizada" && cita && cita.estado !== "Completada"){
      try {
        await db.update("citas", cita.id, { estado: "Completada" });
        await sincronizarEstadoConsultorios();
      } catch (_) { avisos.push("el cierre de la cita"); }
    }
    let controlOk = "";
    if (payload.seguimiento.agendar && payload.seguimiento.fecha){
      try {
        const r = await eaAgendarControl(payload, ea.consultaId);
        if (r.ok) controlOk = ` Cita de control ${r.creada ? "agendada" : "actualizada"} para el ${eaFechaCorta(r.fecha)}.`;
        else avisos.push(`la cita de control (${r.motivo})`);
      } catch (err){ console.error(err); avisos.push("la cita de control"); }
    }
    if (typeof log === "function") log(esNueva ? "Registró consulta" : "Editó consulta", "consultas", motivo);

    /* 4) Eliminar archivos que el usuario quitó */
    if (ea.quitados.length){ try { await sb.storage.from(EA_BUCKET).remove(ea.quitados); } catch (_) {} }

    closeModal();
    try { await syncAllData(); renderSaas(); } catch (_) {}
    toast(avisos.length ? `Consulta guardada, pero no se pudo actualizar: ${avisos.join(", ")}.${controlOk}` : "Consulta guardada." + controlOk, avisos.length > 0);
  } catch (err){
    /* Revertir lo que se creó en esta operación */
    if (subidos.length){ try { await sb.storage.from(EA_BUCKET).remove(subidos); } catch (_) {} }
    if (filaNueva?.id){ try { await db.remove("consultas", filaNueva.id); } catch (_) {} }
    toast("No se pudo guardar la consulta: " + (err?.message || "error"), true);
    ea.guardando = false;
    btn.disabled = false;
    btn.textContent = textoBtn;
  }
}

/* ====================== FASE 2: documentos, vista previa y cita de control ====================== */
const EA_JSPDF_URL = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
const EA_LINK_DIAS = 30;
const EA_LINK_DAYS_TXT = EA_LINK_DIAS + " días";

/* ---------- Datos para los documentos ---------- */
function eaClinica(){
  const cand = [
    state.clinica, state.clinicaActual, state.configClinica, state.config,
    (state.clinicas || []).find(c => String(c.id) === String(activeClinicaId()))
  ].filter(Boolean);
  for (const c of cand){
    const nombre = c.nombre || c.nombre_comercial || c.razon_social || c.nombre_clinica;
    if (nombre) return { nombre, telefono: c.telefono || c.celular || "", direccion: c.direccion || "", email: c.email || "" };
  }
  return { nombre: "Clínica Veterinaria", telefono: "", direccion: "", email: "" };
}

/* Logo de la clínica (state.config.logo_url) para el encabezado de los PDF; si no se puede leer, el PDF sale sin logo */
async function eaAdjuntarLogo(d){
  if (d.clinica.logo || d.clinica._logoProbado) return d;
  d.clinica._logoProbado = true;
  const url = state.config?.logo_url || "";
  if (!url) return d;
  try {
    let data = url;
    if (!/^data:/i.test(url)){
      const r = await fetch(url, { mode: "cors" });
      if (!r.ok) throw new Error("logo no disponible");
      const b = await r.blob();
      data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
    }
    const m = /^data:image\/(png|jpe?g)/i.exec(data);
    if (m) d.clinica.logo = { data, fmt: /png/i.test(m[1]) ? "PNG" : "JPEG" };
  } catch (_) { /* sin logo */ }
  return d;
}

function eaEdadTexto(iso){
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const n = new Date();
  let meses = (n.getFullYear() - Number(m[1])) * 12 + (n.getMonth() + 1 - Number(m[2]));
  if (n.getDate() < Number(m[3])) meses--;
  if (meses < 0) return "";
  const a = Math.floor(meses / 12), r = meses % 12;
  const partes = [a && `${a} ${a === 1 ? "año" : "años"}`, r && `${r} ${r === 1 ? "mes" : "meses"}`].filter(Boolean);
  return partes.join(" y ") || "Menos de 1 mes";
}

function eaDatosDoc(){
  const m = ea.mascota || {};
  const v = id => ($(id)?.value || "").trim();
  const prop = (state.propietarios || []).find(p => agNormNombre(p.nombre) === agNormNombre(m.duenio_nombre)) || {};
  return {
    clinica: eaClinica(),
    pet: { nombre: m.nombre || "", especie: m.especie || "", raza: m.raza || "", sexo: m.sexo || "",
           edad: eaEdadTexto(m.fecha_nacimiento), peso: v("ea-peso") || (m.peso_kg ?? "") },
    owner: { nombre: m.duenio_nombre || "", telefono: m.duenio_telefono || prop.telefono || "", email: m.duenio_email || prop.email || "" },
    fecha: v("ea-fecha"), hora: v("ea-hora"), vet: v("ea-vet"),
    dx: v("ea-dx"), tipoDx: v("ea-tipodx"), pron: v("ea-pron"), tratamiento: v("ea-trat"),
    meds: ea.meds.map(x => ({ ...x })),
    indic: ea.indic.filter(r => (r.detalle || "").trim()).map(r => ({ ...r })),
    control: { fecha: v("ea-sg-fecha"), hora: v("ea-sg-hora"), motivo: v("ea-sg-motivo"), vet: v("ea-sg-vet") || v("ea-vet") }
  };
}

const eaSlug = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "_").replace(/^_+|_+$/g, "") || "Paciente";

/* ---------- Mensajes (WhatsApp / correo) ---------- */
function eaTelefonoWA(tel){
  const t = String(tel || "").trim();
  let d = t.replace(/\D/g, "");
  if (!d) return "";
  if (t.startsWith("+")) return d;
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("593") && d.length >= 11) return d;
  if (d.startsWith("0")) return "593" + d.slice(1);
  if (d.length === 9) return "593" + d;
  return d;
}

function eaFilasMensaje(d){
  return d.indic.map(r => {
    const c = EA_CATS[r.cat] || EA_CATS.otra;
    const meta = [r.frecuencia, r.duracion].filter(Boolean).join(" · ");
    return { emoji: c.e, categoria: c.n, detalle: r.detalle.trim(), meta, critico: r.prioridad === "Crítico" };
  });
}

function eaLineaControl(d){
  if (!d.control.fecha) return "";
  const hora = d.control.hora ? ` a las ${d.control.hora}` : "";
  const vet = d.control.vet ? ` (${d.control.vet})` : "";
  return `${eaFechaCorta(d.control.fecha)}${hora}${vet}`;
}

function eaTextoMensaje(d, fmt, extras = []){
  const wa = fmt === "wa";
  const b = t => wa ? `*${t}*` : t;
  const nombre = (d.owner.nombre || "").trim().split(/\s+/)[0] || "";
  const fecha = eaFechaCorta(d.fecha);
  const L = [];
  L.push(wa
    ? `Hola ${nombre} 👋 Te compartimos los cuidados para ${d.pet.nombre} (${fecha}):`
    : `Hola ${nombre}, te compartimos las indicaciones para cuidar a ${d.pet.nombre} en casa (${fecha}):`);
  L.push("");
  eaFilasMensaje(d).forEach(f => {
    L.push(`${wa ? f.emoji + " " : "• "}${b(f.categoria + ":")} ${f.detalle}${f.meta ? ` (${f.meta})` : ""}${f.critico ? (wa ? " ⚠️" : " [IMPORTANTE]") : ""}`);
  });
  const ctrl = eaLineaControl(d);
  if (ctrl){ L.push(""); L.push(`${wa ? "📅 " : ""}${b("Próximo control:")} ${ctrl}`); }
  extras.forEach(x => { L.push(""); L.push(x); });
  L.push(""); L.push(wa ? `Atentamente, ${d.clinica.nombre}` : `Atentamente,\n${d.clinica.nombre}`);
  return L.join("\n");
}

/* ---------- PDF ---------- */
let eaJsPdfPromesa = null;
function eaCargarJsPDF(){
  if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
  if (eaJsPdfPromesa) return eaJsPdfPromesa;
  eaJsPdfPromesa = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = EA_JSPDF_URL;
    s.onload = () => window.jspdf?.jsPDF ? res(window.jspdf.jsPDF) : rej(new Error("la librería de PDF no se inicializó"));
    s.onerror = () => rej(new Error("no se pudo cargar la librería de PDF (revisa tu conexión)"));
    document.head.appendChild(s);
  }).catch(err => { eaJsPdfPromesa = null; throw err; });
  return eaJsPdfPromesa;
}

function eaPdfBase(JsPDF, titulo, d){
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const M = 15, W = 210, H = 297;
  const ctx = { doc, M, W, H, y: 0, limite: H - 20, ancho: W - 2 * M };
  ctx.nuevaPagina = () => { doc.addPage(); ctx.y = 20; };
  ctx.ensure = h => { if (ctx.y + h > ctx.limite) ctx.nuevaPagina(); };

  doc.setFillColor(13, 148, 136); doc.rect(0, 0, W, 26, "F");
  let xTxt = M;
  if (d.clinica.logo){
    try {
      const pr = doc.getImageProperties(d.clinica.logo.data);
      const k = Math.min(15 / pr.width, 15 / pr.height), w = pr.width * k, h = pr.height * k;
      doc.setFillColor(255, 255, 255); doc.roundedRect(M, 4, 18, 18, 2, 2, "F");
      doc.addImage(d.clinica.logo.data, d.clinica.logo.fmt, M + (18 - w) / 2, 4 + (18 - h) / 2, w, h);
      xTxt = M + 22;
    } catch (_) { xTxt = M; }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold"); doc.setFontSize(15);
  doc.text(d.clinica.nombre, xTxt, 11);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
  doc.text([d.clinica.telefono, d.clinica.direccion, d.clinica.email].filter(Boolean).join("   ·   "), xTxt, 17.5, { maxWidth: 100 });
  doc.setFont("helvetica", "bold"); doc.setFontSize(12);
  doc.text(titulo, W - M, 12, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(`Fecha: ${eaFechaCorta(d.fecha)}${d.hora ? "  " + d.hora : ""}`, W - M, 18, { align: "right" });
  ctx.y = 34;

  /* Ficha del paciente */
  const campos = [
    ["Paciente", d.pet.nombre], ["Propietario", d.owner.nombre],
    ["Especie / Raza", [d.pet.especie, d.pet.raza].filter(Boolean).join(" · ")], ["Teléfono", d.owner.telefono],
    ["Sexo / Edad", [d.pet.sexo, d.pet.edad].filter(Boolean).join(" · ")], ["Peso", d.pet.peso ? `${d.pet.peso} kg` : ""]
  ];
  doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240);
  doc.roundedRect(M, ctx.y, ctx.ancho, 24, 2, 2, "FD");
  campos.forEach(([k, v], i) => {
    const col = i % 2, fila = Math.floor(i / 2);
    const x = M + 4 + col * (ctx.ancho / 2), y = ctx.y + 7 + fila * 7;
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(100, 116, 139);
    doc.text(k + ":", x, y);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(15, 23, 42);
    doc.text(String(v || "—"), x + 27, y, { maxWidth: ctx.ancho / 2 - 33 });
  });
  ctx.y += 31;
  return ctx;
}

function eaPdfTitulo(ctx, texto){
  ctx.ensure(14);
  ctx.doc.setFont("helvetica", "bold"); ctx.doc.setFontSize(11); ctx.doc.setTextColor(13, 148, 136);
  ctx.doc.text(texto, ctx.M, ctx.y);
  ctx.doc.setDrawColor(13, 148, 136); ctx.doc.setLineWidth(0.4);
  ctx.doc.line(ctx.M, ctx.y + 1.8, ctx.M + ctx.ancho, ctx.y + 1.8);
  ctx.doc.setLineWidth(0.2);
  ctx.y += 7;
}

function eaPdfParrafo(ctx, texto){
  const { doc } = ctx;
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(15, 23, 42);
  doc.splitTextToSize(String(texto), ctx.ancho).forEach(l => { ctx.ensure(5); doc.text(l, ctx.M, ctx.y); ctx.y += 4.8; });
  ctx.y += 3;
}

function eaPdfTabla(ctx, cols, filas){
  const { doc, M } = ctx;
  const pad = 2, lh = 4.4, total = cols.reduce((s, c) => s + c.w, 0);
  const encabezado = () => {
    ctx.ensure(8);
    doc.setFillColor(241, 245, 249); doc.rect(M, ctx.y, total, 7, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(71, 85, 105);
    let x = M; cols.forEach(c => { doc.text(c.t, x + pad, ctx.y + 4.8); x += c.w; });
    ctx.y += 7;
  };
  encabezado();
  for (const fila of filas){
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
    const lineas = fila.map((v, i) => doc.splitTextToSize(String(v || "—"), cols[i].w - 2 * pad));
    const h = Math.max(...lineas.map(l => l.length)) * lh + 3;
    if (ctx.y + h > ctx.limite){ ctx.nuevaPagina(); encabezado(); }
    doc.setTextColor(15, 23, 42);
    let x = M;
    lineas.forEach((l, i) => {
      if (cols[i].bold) doc.setFont("helvetica", "bold"); else doc.setFont("helvetica", "normal");
      doc.text(l, x + pad, ctx.y + 4.2); x += cols[i].w;
    });
    doc.setDrawColor(226, 232, 240); doc.line(M, ctx.y + h, M + total, ctx.y + h);
    ctx.y += h;
  }
  ctx.y += 5;
}

function eaPdfCerrar(ctx, d){
  const { doc } = ctx;
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++){
    doc.setPage(i);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text(`${d.clinica.nombre} · Documento generado el ${eaFechaCorta(new Date().toISOString())}`, ctx.M, ctx.H - 10);
    doc.text(`Página ${i} de ${n}`, ctx.W - ctx.M, ctx.H - 10, { align: "right" });
  }
  return doc;
}

function eaPdfReceta(JsPDF, d){
  const ctx = eaPdfBase(JsPDF, "RECETA MÉDICA", d);
  if (d.dx){ eaPdfTitulo(ctx, "Diagnóstico"); eaPdfParrafo(ctx, d.dx + (d.tipoDx ? ` (${d.tipoDx.toLowerCase()})` : "")); }
  eaPdfTitulo(ctx, "Prescripción");
  if (d.meds.length){
    eaPdfTabla(ctx, [{ t: "MEDICAMENTO", w: 62, bold: true }, { t: "DOSIS / VÍA", w: 44 }, { t: "FRECUENCIA", w: 42 }, { t: "DURACIÓN", w: 32 }],
      d.meds.map(m => [m.nombre, m.dosis, m.frecuencia, m.duracion]));
  } else {
    eaPdfParrafo(ctx, "Sin medicamentos prescritos.");
  }
  if (d.tratamiento){ eaPdfTitulo(ctx, "Indicaciones generales"); eaPdfParrafo(ctx, d.tratamiento); }
  const ctrl = eaLineaControl(d);
  if (ctrl){ eaPdfTitulo(ctx, "Próximo control"); eaPdfParrafo(ctx, ctrl + (d.control.motivo ? ` — ${d.control.motivo}` : "")); }
  ctx.ensure(34);
  ctx.y += 18;
  ctx.doc.setDrawColor(100, 116, 139); ctx.doc.line(ctx.M, ctx.y, ctx.M + 70, ctx.y);
  ctx.doc.setFont("helvetica", "bold"); ctx.doc.setFontSize(10); ctx.doc.setTextColor(15, 23, 42);
  ctx.doc.text(d.vet || "Médico veterinario", ctx.M, ctx.y + 5);
  ctx.doc.setFont("helvetica", "normal"); ctx.doc.setFontSize(8.5); ctx.doc.setTextColor(100, 116, 139);
  ctx.doc.text("Firma y sello", ctx.M, ctx.y + 9.5);
  return eaPdfCerrar(ctx, d);
}

function eaPdfIndicaciones(JsPDF, d){
  const ctx = eaPdfBase(JsPDF, "INDICACIONES DE CUIDADO EN CASA", d);
  eaPdfTitulo(ctx, "Cuidados para " + (d.pet.nombre || "su mascota"));
  if (d.indic.length){
    eaPdfTabla(ctx, [{ t: "CATEGORÍA", w: 34, bold: true }, { t: "INDICACIÓN", w: 70 }, { t: "FRECUENCIA", w: 30 }, { t: "DURACIÓN", w: 24 }, { t: "PRIORIDAD", w: 22 }],
      d.indic.map(r => [(EA_CATS[r.cat] || EA_CATS.otra).n, r.detalle, r.frecuencia, r.duracion, r.prioridad]));
  } else {
    eaPdfParrafo(ctx, "Sin indicaciones registradas.");
  }
  const ctrl = eaLineaControl(d);
  if (ctrl){ eaPdfTitulo(ctx, "Próximo control"); eaPdfParrafo(ctx, ctrl + (d.control.motivo ? ` — ${d.control.motivo}` : "")); }
  ctx.ensure(16);
  eaPdfParrafo(ctx, `Atendido por: ${d.vet || "—"}${d.clinica.telefono ? ` · Contacto: ${d.clinica.telefono}` : ""}`);
  return eaPdfCerrar(ctx, d);
}

/* Abre un PDF en una pestaña ya abierta (evita el bloqueo de ventanas emergentes) */
function eaMostrarBlob(ventana, blob){
  const url = URL.createObjectURL(blob);
  if (ventana && !ventana.closed) ventana.location.href = url; else window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}

async function eaGenerarReceta(){
  const d = eaDatosDoc();
  if (!d.meds.length && !d.tratamiento){ toast("Agrega al menos un medicamento o el tratamiento para generar la receta.", true); return; }
  const w = window.open("", "_blank");
  try {
    const JsPDF = await eaCargarJsPDF();
    await eaAdjuntarLogo(d);
    const blob = eaPdfReceta(JsPDF, d).output("blob");
    const file = new File([blob], `Receta_${eaSlug(d.pet.nombre)}_${d.fecha || "sin-fecha"}.pdf`, { type: "application/pdf" });
    /* Una sola receta generada por consulta: la nueva reemplaza a la anterior */
    ea.pend = ea.pend.filter(p => p.gen !== "receta");
    ea.adj = ea.adj.filter(a => { if (a.gen === "receta"){ ea.quitados.push(a.path); return false; } return true; });
    ea.pend.push({ file, gen: "receta" });
    eaRenderArchivos();
    eaMostrarBlob(w, blob);
    toast("Receta generada. Quedó en «Archivos adjuntos» y se guardará con la consulta.");
  } catch (err){
    if (w) w.close();
    console.error(err);
    toast("No se pudo generar la receta: " + (err?.message || "error"), true);
  }
}

/* Sube el PDF de indicaciones y devuelve un enlace temporal para el propietario */
async function eaSubirIndicaciones(d){
  const JsPDF = await eaCargarJsPDF();
  await eaAdjuntarLogo(d);
  const blob = eaPdfIndicaciones(JsPDF, d).output("blob");
  const nombre = `Indicaciones_${eaSlug(d.pet.nombre)}_${d.fecha || "sin-fecha"}.pdf`;
  const ruta = `${activeClinicaId() || "sin-clinica"}/${ea.petId}/${crypto.randomUUID()}-${nombre}`;
  const { error } = await sb.storage.from(EA_BUCKET).upload(ruta, blob, { contentType: "application/pdf", upsert: false });
  if (error) throw new Error(/not found/i.test(error.message || "") ? `falta crear el bucket «${EA_BUCKET}» (ejecuta el SQL)` : error.message);
  const { data, error: e2 } = await sb.storage.from(EA_BUCKET).createSignedUrl(ruta, EA_LINK_DIAS * 86400);
  if (e2 || !data?.signedUrl) throw e2 || new Error("no se generó el enlace");
  ea.adj.push({ path: ruta, nombre, size: blob.size, tipo: "application/pdf", fecha: new Date().toISOString(), autor: eaUsuario() || d.vet, gen: "indicaciones" });
  eaRenderArchivos();
  return data.signedUrl;
}

/* ---------- Panel «Vista Previa para el Propietario» ---------- */
function eaAbrirVistaPrevia(){
  const d = eaDatosDoc();
  if (!d.indic.length && !d.control.fecha){ toast("Agrega indicaciones o un próximo control para generar la vista previa.", true); return; }
  if (document.getElementById("dlg-ea-vp")) return;

  const vp = {
    d, tab: "whatsapp", extras: [], prov: "gmail", pdf: true, busy: false,
    tel: eaTelefonoWA(d.owner.telefono), to: d.owner.email || "",
    asunto: `Indicaciones de cuidado en casa para ${d.pet.nombre} (${eaFechaCorta(d.fecha)})`,
    cuerpo: eaTextoMensaje(d, "mail")
  };
  const dlg = document.createElement("dialog");
  dlg.id = "dlg-ea-vp";
  dlg.className = "ea-vp";
  document.body.appendChild(dlg);

  const filasWA = () => eaFilasMensaje(d).map(f => `
      <div class="vp-wa-row"><span>${f.emoji}</span><p><strong>${esc(f.categoria)}:</strong> ${esc(f.detalle)}${f.meta ? ` <em>(${esc(f.meta)})</em>` : ""}${f.critico ? " ⚠️" : ""}</p><i data-lucide="chevron-right"></i></div>`).join("");

  const vistaWA = () => `
    <div class="vp-wa">
      <div class="vp-wa-head">
        <span class="vp-wa-ava"><i data-lucide="heart-pulse"></i></span>
        <div><strong>${esc(d.clinica.nombre)} - ${esc(d.pet.nombre)}</strong><small>Indicaciones de cuidado en casa</small></div>
      </div>
      <div class="vp-wa-chat">
        <div class="vp-wa-bub">Hola ${esc((d.owner.nombre || "").split(/\s+/)[0])} 👋 Te compartimos los cuidados para ${esc(d.pet.nombre)} (${esc(eaFechaCorta(d.fecha))}):</div>
        ${filasWA()}
        ${eaLineaControl(d) ? `<div class="vp-wa-row"><span>📅</span><p><strong>Próximo control:</strong> ${esc(eaLineaControl(d))}</p><i data-lucide="chevron-right"></i></div>` : ""}
        ${vp.extras.map(x => `<div class="vp-wa-bub out">${esc(x)}</div>`).join("")}
      </div>
      <div class="vp-wa-comp">
        <input id="vp-extra" placeholder="Mensaje de indicaciones…" maxlength="300" autocomplete="off">
        <button type="button" id="vp-extra-add" aria-label="Agregar mensaje"><i data-lucide="send"></i></button>
      </div>
    </div>
    <label class="vp-lbl">Número de WhatsApp del propietario</label>
    <input id="vp-tel" class="vp-in" inputmode="tel" value="${esc(vp.tel)}" placeholder="593999999999">
    <p class="vp-help">${vp.tel ? "Se abrirá WhatsApp con el mensaje listo; tú pulsas «enviar» dentro de WhatsApp." : "Sin número guardado: elegirás el contacto dentro de WhatsApp."}</p>
    <button type="button" class="vp-send wa" id="vp-enviar-wa"><i data-lucide="message-circle"></i> Enviar por WhatsApp</button>`;

  const vistaMail = () => `
    <div class="vp-mail">
      <div class="vp-main">
        <label class="vp-lbl">Para:</label><input id="vp-to" class="vp-in" type="email" value="${esc(vp.to)}" placeholder="correo@ejemplo.com">
        <label class="vp-lbl">Asunto:</label><input id="vp-asunto" class="vp-in" value="${esc(vp.asunto)}">
        <label class="vp-lbl">Mensaje / Vista previa:</label><textarea id="vp-cuerpo" class="vp-in" rows="11">${esc(vp.cuerpo)}</textarea>
        <label class="vp-chk"><input type="checkbox" id="vp-pdf" ${vp.pdf ? "checked" : ""}> Adjuntar archivo PDF de indicaciones</label>
        <p class="vp-help">${vp.pdf ? `Se agrega al correo un enlace de descarga del PDF (válido ${EA_LINK_DAYS_TXT}).` : "El correo se enviará solo con el texto."}</p>
        <button type="button" class="vp-send mail" id="vp-enviar-mail"><i data-lucide="mail"></i> Enviar con ${vp.prov === "gmail" ? "Gmail" : vp.prov === "outlook" ? "Outlook" : "el correo predeterminado"}</button>
      </div>
      <div class="vp-prov" role="radiogroup" aria-label="Servicio de correo">
        <button type="button" class="${vp.prov === "gmail" ? "on" : ""}" data-prov="gmail" title="Gmail"><b>G</b><small>Gmail</small></button>
        <button type="button" class="${vp.prov === "outlook" ? "on" : ""}" data-prov="outlook" title="Outlook"><b>O</b><small>Outlook</small></button>
        <button type="button" class="${vp.prov === "mailto" ? "on" : ""}" data-prov="mailto" title="Programa de correo predeterminado"><i data-lucide="at-sign"></i><small>Otro</small></button>
      </div>
    </div>`;

  const pintar = () => {
    dlg.innerHTML = `
      <div class="vp-head">
        <div><h3>Vista Previa para el Propietario</h3><p>Formato para enviar o imprimir</p></div>
        <button type="button" class="btn sm" id="vp-x" aria-label="Cerrar">✕</button>
      </div>
      <div class="vp-tabs">
        <button type="button" data-vp-act="print"><i data-lucide="printer"></i> Imprimir</button>
        <button type="button" data-vp-tab="whatsapp" class="${vp.tab === "whatsapp" ? "on" : ""}"><i data-lucide="message-circle"></i> WhatsApp</button>
        <button type="button" data-vp-tab="email" class="${vp.tab === "email" ? "on" : ""}"><i data-lucide="mail"></i> Email</button>
      </div>
      <div class="vp-body">${vp.tab === "whatsapp" ? vistaWA() : vistaMail()}</div>`;
    eaIcons();
  };

  const msgWA = () => eaTextoMensaje(d, "wa", vp.extras);
  const abrir = (w, url) => { if (w && !w.closed) w.location.href = url; else window.open(url, "_blank"); };

  dlg.addEventListener("click", async e => {
    if (e.target.closest("#vp-x")){ dlg.close(); return; }
    const tab = e.target.closest("[data-vp-tab]");
    if (tab){ vp.tab = tab.dataset.vpTab; pintar(); return; }
    const prov = e.target.closest("[data-prov]");
    if (prov){ vp.prov = prov.dataset.prov; pintar(); return; }
    if (e.target.closest("#vp-extra-add")){
      const inp = $("vp-extra"), t = inp.value.trim();
      if (t){ vp.extras.push(t); pintar(); $("vp-extra").focus(); }
      return;
    }
    if (e.target.closest("[data-vp-act='print']")){
      if (vp.busy) return; vp.busy = true;
      const w = window.open("", "_blank");
      try {
        const JsPDF = await eaCargarJsPDF();
        await eaAdjuntarLogo(d);
        eaMostrarBlob(w, eaPdfIndicaciones(JsPDF, d).output("blob"));
      } catch (err){ if (w) w.close(); toast("No se pudo generar el PDF: " + (err?.message || "error"), true); }
      vp.busy = false;
      return;
    }
    if (e.target.closest("#vp-enviar-wa")){
      const num = eaTelefonoWA($("vp-tel").value);
      window.open(`https://wa.me/${num}?text=${encodeURIComponent(msgWA())}`, "_blank");
      return;
    }
    if (e.target.closest("#vp-enviar-mail")){
      if (vp.busy) return;
      const to = $("vp-to").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)){ toast("Escribe un correo válido para el propietario.", true); $("vp-to").focus(); return; }
      vp.busy = true;
      const btn = $("vp-enviar-mail"); const txt = btn.innerHTML; btn.disabled = true; btn.textContent = "Preparando…";
      const w = window.open("", "_blank");
      let cuerpo = vp.cuerpo;
      try {
        if (vp.pdf){
          try {
            const url = await eaSubirIndicaciones(d);
            cuerpo += `\n\nPDF de indicaciones (enlace válido por ${EA_LINK_DAYS_TXT}):\n${url}`;
          } catch (err){
            console.error(err);
            const sinPdf = await eaAsk({
              title: "No se pudo generar el PDF",
              message: `${err?.message || "Error desconocido"}\n\n¿Enviar el correo solo con el texto?`,
              confirmText: "Enviar sin PDF"
            });
            if (!sinPdf){ if (w) w.close(); return; }
          }
        }
        const q = encodeURIComponent;
        let url;
        if (vp.prov === "gmail") url = `https://mail.google.com/mail/?view=cm&fs=1&to=${q(to)}&su=${q(vp.asunto)}&body=${q(cuerpo)}`;
        else if (vp.prov === "outlook") url = `https://outlook.live.com/mail/0/deeplink/compose?to=${q(to)}&subject=${q(vp.asunto)}&body=${q(cuerpo)}`;
        else url = `mailto:${to}?subject=${q(vp.asunto)}&body=${q(cuerpo)}`;
        if (url.length > 7500){
          try { await navigator.clipboard.writeText(cuerpo); } catch (_) {}
          const corto = "(El mensaje es largo: ya está copiado. Pégalo aquí con Ctrl+V.)";
          url = url.replace(/body=[^&]*$/, "body=" + q(corto));
          toast("El mensaje es largo: se copió al portapapeles para pegarlo en el correo.");
        }
        abrir(w, url);
      } finally {
        vp.busy = false;
        if (btn.isConnected){ btn.disabled = false; btn.innerHTML = txt; }
      }
    }
  });
  dlg.addEventListener("input", e => {
    if (e.target.id === "vp-tel") vp.tel = e.target.value;
    else if (e.target.id === "vp-to") vp.to = e.target.value;
    else if (e.target.id === "vp-asunto") vp.asunto = e.target.value;
    else if (e.target.id === "vp-cuerpo") vp.cuerpo = e.target.value;
  });
  dlg.addEventListener("change", e => {
    if (e.target.id === "vp-pdf"){ vp.pdf = e.target.checked; pintar(); }
  });
  dlg.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.id === "vp-extra"){ e.preventDefault(); $("vp-extra-add").click(); }
  });
  dlg.addEventListener("close", () => dlg.remove());

  pintar();
  dlg.showModal();
}

/* ---------- Cita de control automática ---------- */
async function eaAgendarControl(payload, consultaId){
  const sg = payload.seguimiento;
  if (sg.fecha < cqAhoraLocal().slice(0, 10)) return { ok: false, motivo: "la fecha de control ya pasó" };
  const tipos = typeof agTiposCita === "function" ? agTiposCita() : (typeof AGENDA_TIPOS_CITA !== "undefined" ? AGENDA_TIPOS_CITA : []);
  const tipo = tipos.find(t => /^control/i.test(t)) || tipos.find(t => /^consulta/i.test(t)) || tipos[0] || "Consulta";
  const start = `${sg.fecha}T${sg.hora || "09:00"}`;
  const end = agFinDesdeInicio(start, typeof agDuracionMin === "function" ? agDuracionMin(tipo) : 30);
  const vet = sg.veterinario || payload.veterinario;
  const previaId = sg.cita_id && (state.citas || []).some(c => String(c.id) === String(sg.cita_id)) ? sg.cita_id : null;

  const choqueVet = agBuscarSolapamiento({ start, end, veterinario: vet, excludeId: previaId });
  if (choqueVet) return { ok: false, motivo: `${vet} ya tiene una cita a las ${toClinicDateTimeLocal(choqueVet.fecha_inicio).slice(11, 16)}` };
  if (payload.consultorio){
    const choqueCons = agBuscarChoqueConsultorio({ start, end, consultorio: payload.consultorio, excludeId: previaId });
    if (choqueCons) return { ok: false, motivo: `el consultorio «${payload.consultorio}» está ocupado a esa hora` };
  }
  const inicioISO = toDBISO(start), finISO = toDBISO(end);
  if (!inicioISO || !finISO) return { ok: false, motivo: "fecha u hora de control inválida" };

  const m = ea.mascota || {};
  const datos = {
    mascota_id: ea.petId, mascota_nombre: m.nombre || "", duenio_nombre: m.duenio_nombre || "", duenio_telefono: m.duenio_telefono || "",
    tipo_servicio: tipo, fecha_inicio: inicioISO, fecha_fin: finISO, estado: "Confirmada",
    veterinario: vet, consultorio: payload.consultorio || "", motivo: sg.motivo || "Control de seguimiento"
  };
  const fila = previaId ? await db.update("citas", previaId, datos) : await db.insert("citas", datos);
  if (fila?.id && String(fila.id) !== String(sg.cita_id)){
    await db.update("consultas", consultaId, { seguimiento: { ...sg, cita_id: fila.id } });
  }
  return { ok: true, creada: !previaId, fecha: sg.fecha };
}

/* ---------- Agenda de medicación: medicamentos de la consulta -> tabla «medicacion» ---------- */
function eaFilaMedicacion(m, payload){
  const txt = String(m.dosis || "").trim();
  const mm = txt.match(/^(.*?)\s+[-–\/]\s+(SC|IM|IV|VO|PO|SL|Oral|V[ií]a oral|T[óo]pic[ao]|Oft[áa]lmic[ao]|[ÓO]tica|Rectal|Intranasal)\s*$/i);
  const dias = parseInt((String(m.duracion || "").match(/\d+/) || [])[0], 10);
  return {
    mascota_id: ea.petId,
    medicamento: m.nombre,
    dosis: mm ? mm[1].trim() : txt,
    via_administracion: mm ? mm[2].trim() : "",
    frecuencia: m.frecuencia || "",
    duracion: m.duracion || "",
    fecha_inicio: payload.fecha,
    fecha_fin: dias && typeof addDaysYMD === "function" ? addDaysYMD(payload.fecha, dias) : null,
    indicaciones: `Receta de la consulta del ${eaFechaCorta(payload.fecha)}${payload.motivo ? " — " + payload.motivo : ""}`
  };
}

/* Devuelve true si cambió algún id y hay que volver a guardar la lista de medicamentos en la consulta */
async function eaSincronizarMedicacion(payload){
  const existentes = new Set((state.medicacion || []).map(x => String(x.id)));
  let cambio = false;
  for (const id of ea.medsQuitadas){
    if (existentes.has(String(id))) await db.remove("medicacion", id);
  }
  ea.medsQuitadas = [];
  for (const m of payload.medicamentos){
    if (m.sin_agenda) continue;   // el usuario lo quitó de la pestaña Medicación: no se vuelve a registrar
    const registrado = m.medicacion_id && existentes.has(String(m.medicacion_id));
    if (!payload.seguimiento.agenda_med){
      if (registrado) await db.remove("medicacion", m.medicacion_id);
      if (m.medicacion_id){ delete m.medicacion_id; cambio = true; }
      continue;
    }
    const fila = eaFilaMedicacion(m, payload);
    if (registrado){
      await db.update("medicacion", m.medicacion_id, fila);
    } else {
      const nueva = await db.insert("medicacion", fila);
      if (nueva?.id){ m.medicacion_id = nueva.id; cambio = true; }
    }
  }
  return cambio;
}

/* ---------- Centro de Recordatorios: próximos controles (lo llama computeAlerts) ---------- */
function eaAlertasControl(todayStr, in15, petById){
  const out = [];
  const desde = typeof addDaysYMD === "function" ? addDaysYMD(todayStr, -14) : "0000-00-00";
  const consultas = state.consultas || [];
  consultas.forEach(c => {
    const sg = eaJSON(c.seguimiento, {});
    if (!sg || sg.recordatorio !== true || !sg.fecha) return;
    if (sg.fecha > in15 || sg.fecha < desde) return;
    /* ya atendido: hay otra consulta del paciente en la fecha del control o después */
    if (consultas.some(x => String(x.mascota_id) === String(c.mascota_id) && String(x.id) !== String(c.id) && String(x.fecha || "").slice(0, 10) >= sg.fecha)) return;
    const cita = sg.cita_id ? (state.citas || []).find(x => String(x.id) === String(sg.cita_id)) : null;
    if (cita && cita.estado === "Completada") return;
    const citaActiva = cita && cita.estado !== "Cancelada";
    const m = petById.get(c.mascota_id) || (state.mascotas || []).find(x => String(x.id) === String(c.mascota_id));
    if (!m) return;

    const vencido = sg.fecha < todayStr;
    const cuando = `${eaFechaCorta(sg.fecha)}${sg.hora ? " a las " + sg.hora : ""}`;
    const nom = (m.duenio_nombre || "").trim().split(/\s+/)[0];
    const clinica = state.config?.nombre_clinica || "la clínica";
    const texto = citaActiva
      ? `Hola ${nom}, le saludamos de ${clinica}. Le recordamos la cita de control de ${m.nombre} el ${cuando}. ¡Le esperamos!`
      : `Hola ${nom}, le saludamos de ${clinica}. Le recordamos que ${m.nombre} tiene control el ${cuando}. ¿Desea agendar su cita?`;
    const num = eaTelefonoWA(m.duenio_telefono);
    const botones =
      (num ? `<a class="btn sm pri" target="_blank" rel="noopener" href="https://wa.me/${num}?text=${encodeURIComponent(texto)}"><i data-lucide="message-circle"></i> Enviar WhatsApp</a>` : "") +
      (m.duenio_email ? ` <a class="btn sm" href="mailto:${esc(m.duenio_email)}?subject=${encodeURIComponent("Recordatorio de control de " + m.nombre)}&body=${encodeURIComponent(texto)}"><i data-lucide="mail"></i> Email</a>` : "");
    out.push({
      type: vencido ? "err" : "warn",
      cat: "Control",
      title: `${m.nombre} · ${sg.motivo || "Control de seguimiento"}`,
      desc: `${vencido ? "Control vencido el" : "Control el"} ${eaFechaCorta(sg.fecha)}${sg.hora ? " " + sg.hora : ""}${citaActiva ? " · cita agendada" : ""}`,
      petId: c.mascota_id,
      owner: m.duenio_nombre || "",
      phone: m.duenio_telefono || "",
      actionsHTML: botones || `<button class="btn sm" onclick="state.selectedPetId='${esc(String(m.id))}';navTo('historia')">Ver historia</button>`
    });
  });
  return out;
}

/* ---------- Eliminar una consulta (desde la historia clínica) ---------- */
async function eaEliminarConsulta(id){
  const c = (state.consultas || []).find(x => String(x.id) === String(id));
  if (!c) return;
  const adj = eaJSON(c.adjuntos, []);
  const meds = eaJSON(c.medicamentos, []).filter(m => m.medicacion_id && (state.medicacion || []).some(x => String(x.id) === String(m.medicacion_id)));
  const nombre = c.motivo || "sin motivo";
  const r = await eaAskCheck({
    title: "Eliminar consulta",
    message: `¿Eliminar la consulta «${nombre}» del ${eaFechaCorta(c.fecha)}?` +
      (adj.length ? `\n\nTambién se eliminarán ${adj.length} archivo${adj.length === 1 ? "" : "s"} adjunto${adj.length === 1 ? "" : "s"}.` : "") +
      `\n\nEsta acción no se puede deshacer.`,
    confirmText: "Eliminar", danger: true,
    checkbox: meds.length ? `Quitar también ${meds.length === 1 ? "el medicamento" : "los " + meds.length + " medicamentos"} que esta consulta registró en la pestaña Medicación` : ""
  });
  if (!r.ok) return;
  const quitarMeds = meds.length > 0 && r.checked;
  try {
    await db.remove("consultas", id);
  } catch (err){
    toast("No se pudo eliminar la consulta: " + (err?.message || "error"), true);
    return;
  }
  const avisos = [];
  if (quitarMeds){
    for (const m of meds){ try { await db.remove("medicacion", m.medicacion_id); } catch (_) { avisos.push("algún medicamento"); } }
  }
  if (adj.length){
    try { await sb.storage.from(EA_BUCKET).remove(adj.map(a => a.path).filter(Boolean)); } catch (_) { avisos.push("algún archivo adjunto"); }
  }
  if (typeof log === "function") log("Eliminó consulta", "consultas", nombre);
  try { await syncAllData(); renderSaas(); } catch (_) {}
  toast(avisos.length ? `Consulta eliminada, pero no se pudo quitar: ${avisos.join(", ")}.` : "Consulta eliminada.", avisos.length > 0);
}

window.atenderCita = atenderCita;
window.eaEliminarConsulta = eaEliminarConsulta;
window.eaAlertasControl = eaAlertasControl;
window.openConsultaAtencion = openConsultaAtencion;
})();
