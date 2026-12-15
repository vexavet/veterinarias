/* ============ CARNET PÚBLICO: VISTA PREVIA CON SESIÓN ============
   Archivo: js/pages/carnet-preview.js
   Con la sesión iniciada, los botones "Carnet" muestran el carnet público
   en la misma pestaña, con botones para Volver y Copiar enlace.
   Usa: publicId, forzarPublico, render(), enlace(), toast()
*/

/* Abre el carnet público de una mascota como vista previa */
function verCarnetPublico(id){
  publicId = String(id);
  forzarPublico = true;
  window.scrollTo(0, 0);
  render();
}

/* Vuelve a la pantalla donde estabas (la ruta y el paciente seleccionado no se tocan) */
function volverDelCarnet(){
  publicId = null;
  forzarPublico = false;
  try {
    const u = new URL(location.href);
    u.searchParams.delete("m");
    u.searchParams.delete("vista");
    history.replaceState(null, "", u.pathname + u.search + u.hash);
  } catch {}
  window.scrollTo(0, 0);
  render();
}

/* Copia el enlace público del carnet */
async function copiarEnlaceCarnet(){
  const url = enlace(publicId);
  try {
    await navigator.clipboard.writeText(url);
    toast("Enlace del carnet copiado.");
    return;
  } catch {}
  /* Respaldo para navegadores o contextos que no permiten el portapapeles */
  const ta = document.createElement("textarea");
  ta.value = url;
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch {}
  ta.remove();
  if (ok) toast("Enlace del carnet copiado.");
  else window.prompt("Copia el enlace del carnet:", url);
}
