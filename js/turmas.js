// A API retorna apenas turmas próprias ou com matrícula do usuário.
const Turmas = (() => {
  async function ler(pedido) {
    const {data, error} = await pedido;
    if (error) throw new Error(error.code === "23505" ? "Você já tem uma turma com esse nome." : error.message);
    return data;
  }
  const listar = () => [sessaoPainel.turma];
  const membros = () => ler(db.from("turma_membros").select("aluno_id,turma_id").eq("turma_id",sessaoPainel.turma.id));
  const alunos = () => ler(db.from("perfis").select("id,nome").eq("papel","aluno").order("nome"));
  function inclui(a, id, matriculas) {
    if (a.destinatario_aluno) return a.destinatario_aluno === id;
    return !a.turma_id || matriculas.some(m => m.turma_id === a.turma_id && m.aluno_id === id);
  }
  async function destinatarios(id) {
    const [a, lista, todos] = await Promise.all([
      ler(db.from("atividades").select("turma_id,destinatario_aluno").eq("id",id).single()),
      membros(), alunos()
    ]);
    return todos.filter(x => inclui(a,x.id,lista));
  }
  async function campo(inicial) {
    const [grupos,todos,lista] = await Promise.all([listar(),alunos(),inicial ? membros() : []]);
    const candidatos = inicial ? todos.filter(a=>lista.some(m=>m.turma_id===inicial && m.aluno_id===a.id)) : todos;
    return {
      n:"publico", t:"select", r:"Publicar para", req:true,
      val:inicial ? "t:"+inicial : "",
      dica:"O público fica definido após a publicação. Novos integrantes também verão as tarefas da turma.",
      opts:[
        ["geral","Todos os alunos do sistema (todas as turmas)"],
        ...grupos.filter(t=>!inicial || t.id===inicial).map(t=>["t:"+t.id,"Turma · "+t.nome]),
        ...candidatos.map(a=>["a:"+a.id,"Individual · "+a.nome+" ("+a.id.slice(0,6)+")"])
      ]
    };
  }
  function destino(valor) {
    if (valor === "geral") return {};
    const [tipo,id] = valor.split(":");
    if (!id || !["a","t"].includes(tipo)) throw new Error("Escolha o público.");
    return tipo === "t" ? {turma_id:id} : {destinatario_aluno:id};
  }

  return {listar, membros, inclui, destinatarios, campo, destino};
})();
