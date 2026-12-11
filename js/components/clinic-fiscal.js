/* ============ PESTAÑA "PERFIL FISCAL" ============
   Archivo: js/components/clinic-fiscal.js
   - renderFiscalTabHTML(...)     → HTML de la pestaña
   - extractFiscalFromForm(form)  → lee y valida lo que se guarda en clinicas.perfil_fiscal
   Los datos de facturación son independientes de "Información general":
   la primera vez se precargan con esos datos y desde ahí se editan por separado.
*/

const FISCAL_TIPOS = ["Empresa", "Persona natural"];

/* Ciudades de Ecuador por provincia → se muestran como "Ciudad, Provincia, Ecuador" */
const FISCAL_CIUDADES_EC = {
  "Azuay": ["Cuenca", "Gualaceo", "Paute", "Sígsig", "Santa Isabel", "Girón", "Chordeleg"],
  "Bolívar": ["Guaranda", "San Miguel", "Chillanes", "Caluma"],
  "Cañar": ["Azogues", "Biblián", "Cañar", "La Troncal"],
  "Carchi": ["Tulcán", "San Gabriel", "El Ángel", "Mira"],
  "Chimborazo": ["Riobamba", "Alausí", "Guano", "Chambo", "Colta", "Cumandá"],
  "Cotopaxi": ["Latacunga", "La Maná", "Salcedo", "Pujilí", "Saquisilí"],
  "El Oro": ["Machala", "Pasaje", "Santa Rosa", "Huaquillas", "Arenillas", "Zaruma", "Piñas", "El Guabo", "Portovelo"],
  "Esmeraldas": ["Esmeraldas", "Atacames", "Quinindé", "San Lorenzo", "Muisne", "Rioverde"],
  "Galápagos": ["Puerto Ayora", "Puerto Baquerizo Moreno", "Puerto Villamil"],
  "Guayas": ["Guayaquil", "Daule", "Durán", "Samborondón", "Milagro", "Naranjal", "Playas", "El Triunfo",
             "Naranjito", "Nobol", "Pedro Carbo", "Salitre", "Yaguachi", "Balzar", "Santa Lucía", "Balao"],
  "Imbabura": ["Ibarra", "Otavalo", "Cotacachi", "Atuntaqui", "Pimampiro", "Urcuquí"],
  "Loja": ["Loja", "Catamayo", "Cariamanga", "Macará", "Saraguro", "Zapotillo", "Vilcabamba", "Alamor"],
  "Los Ríos": ["Babahoyo", "Quevedo", "Vinces", "Ventanas", "Buena Fe", "Valencia", "Mocache", "Baba",
               "Palenque", "Puebloviejo", "Montalvo", "Catarama"],
  "Manabí": ["Portoviejo", "Manta", "Chone", "Montecristi", "Jipijapa", "Bahía de Caráquez", "Calceta",
             "El Carmen", "Pedernales", "Jama", "Rocafuerte", "Santa Ana", "Tosagua", "Junín", "Pichincha",
             "Paján", "Flavio Alfaro", "Olmedo", "Puerto López", "San Vicente", "Jaramijó"],
  "Morona Santiago": ["Macas", "Gualaquiza", "Sucúa", "Limón Indanza"],
  "Napo": ["Tena", "Archidona", "El Chaco"],
  "Orellana": ["Coca", "La Joya de los Sachas", "Loreto"],
  "Pastaza": ["Puyo", "Mera", "Shell"],
  "Pichincha": ["Quito", "Cayambe", "Machachi", "Sangolquí", "Tabacundo", "Pedro Vicente Maldonado",
                "Puerto Quito", "San Miguel de los Bancos"],
  "Santa Elena": ["Santa Elena", "La Libertad", "Salinas"],
  "Santo Domingo de los Tsáchilas": ["Santo Domingo", "La Concordia"],
  "Sucumbíos": ["Nueva Loja", "Shushufindi", "Cascales"],
  "Tungurahua": ["Ambato", "Baños de Agua Santa", "Pelileo", "Píllaro", "Patate", "Quero", "Cevallos", "Tisaleo"],
  "Zamora Chinchipe": ["Zamora", "Yantzaza", "Zumbi", "El Pangui", "Zumba"]
};

function fiscalCiudadesLista(){
  const out = [];
  Object.entries(FISCAL_CIUDADES_EC).forEach(([prov, ciudades]) =>
    ciudades.forEach(c => out.push(`${c}, ${prov}, Ecuador`)));
  return out.sort((a, b) => a.localeCompare(b, "es"));
}

/* ---------- Valores iniciales ---------- */
function fiscalFuente(data, ov){
  const guardado = data?.perfil_fiscal ?? ov?.perfil_fiscal;
  if (guardado && typeof guardado === "object" && Object.keys(guardado).length){
    return {
      tipo_persona: guardado.tipo_persona || "Empresa",
      identificacion: guardado.identificacion || "",
      razon_social: guardado.razon_social || "",
      telefono: guardado.telefono || "",
      email: guardado.email || "",
      direccion: guardado.direccion || "",
      ciudad: guardado.ciudad || "",
      factura_electronica: Boolean(guardado.factura_electronica)
    };
  }
  /* Primera vez: se precarga con Información general / Localización (después son independientes) */
  const ciudad = data?.ciudad ?? ov?.ciudad ?? "";
  const prov = data?.provincia ?? ov?.provincia ?? "";
  const pais = data?.pais ?? ov?.pais ?? "";
  return {
    tipo_persona: "Empresa",
    identificacion: data?.nit_ruc ?? ov?.nit_ruc ?? "",
    razon_social: data?.nombre ?? data?.nombre_clinica ?? ov?.nombre_clinica ?? "",
    telefono: data?.telefono ?? ov?.telefono ?? "",
    email: data?.email ?? ov?.email ?? "",
    direccion: data?.direccion ?? ov?.direccion ?? "",
    ciudad: [ciudad, prov, pais].filter(Boolean).join(", "),
    factura_electronica: false
  };
}

/* ---------- HTML ---------- */
function renderFiscalTabHTML({ data, ov, dis = "", imp = {} }){
  const f = fiscalFuente(data, ov);

  const ciudades = fiscalCiudadesLista();
  if (f.ciudad && !ciudades.includes(f.ciudad)) ciudades.unshift(f.ciudad);   // conserva un valor propio

  return `
    <div data-fs-root>

      <!-- BLOQUE 1: INFORMACIÓN DE FACTURACIÓN -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Información de facturación:</h4></div>

        <div class="cl-field-row">
          <label>Tipo persona</label>
          <div>
            <select data-fs-tipo ${dis}>
              ${FISCAL_TIPOS.map(t => `<option ${t === f.tipo_persona ? "selected" : ""}>${t}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Número de identificación</label>
          <div>
            <input data-fs-id inputmode="numeric" maxlength="20" value="${esc(f.identificacion)}" ${dis}>
            <div class="cl-field-help">Visible en documentos, sin dígito de verificación</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Nombre o razón social</label>
          <div><input data-fs-razon maxlength="150" value="${esc(f.razon_social)}" ${dis}></div>
        </div>

        <div class="cl-field-row">
          <label>Teléfono</label>
          <div>
            <div class="fs-group">
              <span class="fs-icon"><i data-lucide="phone" style="width:16px;height:16px"></i></span>
              <input data-fs-tel type="tel" maxlength="30" value="${esc(f.telefono)}" ${dis}>
            </div>
            <div class="cl-field-help">Número de contacto</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Correo electrónico</label>
          <div>
            <div class="fs-group">
              <span class="fs-icon"><i data-lucide="at-sign" style="width:16px;height:16px"></i></span>
              <input data-fs-email type="email" maxlength="120" value="${esc(f.email)}" ${dis}>
            </div>
            <div class="cl-field-help">Email de contacto para comunicaciones</div>
          </div>
        </div>

        <div class="cl-field-row">
          <label>Dirección</label>
          <div class="fs-addr">
            <input data-fs-dir maxlength="200" value="${esc(f.direccion)}" ${dis}>
            <select data-fs-ciudad ${dis}>
              <option value="">Selecciona ciudad</option>
              ${ciudades.map(c => `<option ${c === f.ciudad ? "selected" : ""}>${esc(c)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="cl-field-row">
          <label></label>
          <div>
            <label class="fs-check">
              <input type="checkbox" data-fs-fe ${f.factura_electronica ? "checked" : ""} ${dis}>
              <span>Requiero factura electrónica, y declaro que la información es correcta para dicho propósito.</span>
            </label>
          </div>
        </div>
      </div>

      <!-- BLOQUE 2: IMPUESTOS Y MONEDA (mismos campos de siempre) -->
      <div class="cl-sec-block">
        <div class="cl-sec-heading"><h4>Impuestos y moneda:</h4></div>
        <div class="cl-field-row">
          <label>Símbolo de moneda</label>
          <div><input name="moneda" value="${esc(imp.moneda ?? "$")}" ${dis}></div>
        </div>
        <div class="cl-field-row">
          <label>Régimen tributario</label>
          <div><input name="regimen_fiscal" value="${esc(imp.regimen ?? "")}" ${dis}></div>
        </div>
        <div class="cl-field-row">
          <label>Nombre del impuesto (IVA / IGV)</label>
          <div><input name="impuesto_nombre" value="${esc(imp.nombre ?? "IVA")}" ${dis}></div>
        </div>
        <div class="cl-field-row">
          <label>Porcentaje de impuesto (%)</label>
          <div><input type="number" step="0.01" name="impuesto_porcentaje" value="${esc(imp.pct ?? 15)}" ${dis}></div>
        </div>
      </div>

    </div>`;
}

/* ---------- Lectura y validación al guardar ---------- */
function extractFiscalFromForm(formEl){
  const root = formEl.querySelector("[data-fs-root]");
  if (!root) return { error: "", data: undefined };

  const val = sel => (root.querySelector(sel)?.value || "").trim();
  const d = {
    tipo_persona: val("[data-fs-tipo]") || "Empresa",
    identificacion: val("[data-fs-id]").replace(/[\s-]/g, ""),
    razon_social: val("[data-fs-razon]"),
    telefono: val("[data-fs-tel]"),
    email: val("[data-fs-email]"),
    direccion: val("[data-fs-dir]"),
    ciudad: val("[data-fs-ciudad]"),
    factura_electronica: Boolean(root.querySelector("[data-fs-fe]")?.checked)
  };

  let error = "";
  const esEcuador = !d.ciudad || /ecuador$/i.test(d.ciudad);

  if (d.identificacion && esEcuador && /^\d+$/.test(d.identificacion)){
    if (d.tipo_persona === "Empresa" && d.identificacion.length !== 13)
      error = "Para una empresa, el RUC debe tener 13 dígitos.";
    else if (![10, 13].includes(d.identificacion.length))
      error = "La identificación debe tener 10 dígitos (cédula) o 13 (RUC).";
  }
  if (!error && d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))
    error = "El correo electrónico de facturación no es válido.";

  if (!error && d.factura_electronica){
    const faltan = [
      !d.identificacion && "número de identificación",
      !d.razon_social && "nombre o razón social",
      !d.email && "correo electrónico",
      !d.direccion && "dirección"
    ].filter(Boolean);
    if (faltan.length) error = `Para factura electrónica completa: ${faltan.join(", ")}.`;
  }

  return { error, data: d };
}