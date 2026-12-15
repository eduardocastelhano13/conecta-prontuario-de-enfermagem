// Não inicializar os módulos do painel antes de validar a turma na sessão atual.
const sessaoPainel = {};
// Anexos e avisos podem apontar tanto para itens gerais como para uma atividade.
async function filtrarPorTurma(itens, daTurma) {
  const ids = [...new Set(itens.map(x => x.atividade_id).filter(Boolean).map(String))];
  if (!ids.length) return itens;
  const validos = ids.filter(id => /^\d+$/.test(id));
  const consulta = daTurma(db.from("atividades").select("id"));
  const {data} = validos.length ? await consulta.in("id",validos) : {};
  const visiveis = new Set((data || []).map(a => String(a.id)));
  return itens.filter(x => !x.atividade_id || visiveis.has(String(x.atividade_id)));
}
(async () => {
  const papel = document.body.dataset.papel;
  const entrada = () => irPara("pages/turmas.html");
  const carregar = arquivo => new Promise((resolve,reject) => {
    const tag = document.createElement("script");
    tag.src = "../js/" + arquivo + ".js";
    tag.onload = resolve;
    tag.onerror = reject;
    document.body.appendChild(tag);
  });
  window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
  try {
    let escolha;
    try { escolha = JSON.parse(sessionStorage.getItem(CHAVE_TURMA)); }
    catch { return entrada(); }
    if (!escolha?.turma || escolha.papel !== papel || location.hash === "#/turmas") return entrada();
    const perfil = await exigirPapel(papel);
    if (!perfil) return;
    if (perfil.id !== escolha.usuario) return entrada();
    // A RLS só retorna uma turma do professor ou uma matrícula do próprio aluno.
    const {data:turma,error} = await db.from("turmas").select("id,nome,codigo,professor_id")
      .eq("id",escolha.turma).maybeSingle();
    if (error) throw error;
    if (!turma || (papel === "professor" && turma.professor_id !== perfil.id)) return entrada();
    if (papel === "aluno") {
      const vinculo = await db.from("turma_membros").select("turma_id")
        .eq("turma_id",turma.id).eq("aluno_id",perfil.id).maybeSingle();
      if (vinculo.error) throw vinculo.error;
      if (!vinculo.data) return entrada();
    }
    Object.assign(sessaoPainel,{perfil,turma});
    await Promise.all([
      carregar("medicamentos"),
      carregar(papel === "professor" ? "turmas" : "notificacoes")
    ]);
    await carregar(papel);
    document.querySelector(".app").hidden = false;
    document.getElementById("aguarde").remove();
  } catch {
    document.getElementById("aguarde").innerHTML =
      'Não foi possível abrir o painel. <a href="turmas.html">Voltar à escolha da turma</a>';
  }
})();
