/* ============ RENDER PRINCIPAL E INICIALIZACIÓN ============ */
function render(){
  if (publicId){
    pintarPublico();
    return;
  }
  if (!perfil){
    pintarPortada();
    return;
  }
  renderSaas();
}

(async () => {
  await loadPublicBranding();
  const { data: { session } } = await sb.auth.getSession();
  if (session?.user){
    await cargarPerfil(session.user);
    if (perfil) await syncAllData();
  }
  render();
  startNfcBridge();
})();