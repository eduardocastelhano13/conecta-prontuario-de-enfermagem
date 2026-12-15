// Página independente. Só consulta o perfil e as turmas que ele pode acessar.
(async () => {
  const el = id => document.getElementById(id);
  let perfil, turmas = [], edicao = null;
  const normalizar = valor => valor.trim().replace(/\s+/g," ").normalize("NFC").toLocaleLowerCase("pt-BR");
  const avisar = texto => { el("mensagem").textContent = texto; };
  const informar = texto => { el("status").textContent = texto; avisar(""); };

  el("sair").onclick = sair;
  el("repetir").onclick = () => location.reload();
  window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });

  function entrar(turma) {
    try {
      sessionStorage.setItem(CHAVE_TURMA, JSON.stringify({ usuario:perfil.id, papel:perfil.papel, turma:turma.id }));
      irPara("pages/" + perfil.papel + ".html");
    } catch {
      avisar("Ative o armazenamento da sessão no navegador para abrir a turma.");
    }
  }
  async function atualizar() {
    const resultado = await db.from("turmas").select("id,nome,codigo").order("nome");
    if (resultado.error) throw new Error("Não foi possível consultar suas turmas. Tente novamente.");
    turmas = resultado.data;
  }
  function formulario(turma) {
    edicao = turma || null;
    el("cadastro").hidden = false;
    el("nova").setAttribute("aria-expanded","true");
    el("nova-turma").value = turma?.nome || "";
    el("salvar").textContent = turma ? "Salvar nome" : "Criar turma";
    el("orientacao").textContent = turma ? "O código de entrada será mantido." : "O sistema vai gerar um código de entrada para os alunos.";
    informar("");
    el("nova-turma").focus();
  }
  function fechar() {
    edicao = null;
    el("cadastro").hidden = true;
    el("nova").setAttribute("aria-expanded","false");
  }
  function desenharTurmas(destaque) {
    el("lista").replaceChildren();
    el("vazio").hidden = turmas.length > 0;
    const ordem = [...turmas].sort((a,b) => Number(b.id===destaque)-Number(a.id===destaque));
    for (const t of ordem) {
      const card = el("cartao").content.firstElementChild.cloneNode(true);
      card.querySelector("h2").textContent = t.nome;
      card.querySelector("code").textContent = t.codigo;
      card.querySelector(".abrir").onclick = () => entrar(t);
      card.querySelector(".renomear").onclick = () => formulario(t);
      const copiar = card.querySelector(".copiar");
      copiar.onclick = async () => {
        try {
          await navigator.clipboard.writeText(t.codigo);
          copiar.textContent = "Copiado!";
          setTimeout(() => { copiar.textContent="Copiar código"; }, 1800);
        } catch {
          const faixa = document.createRange();
          faixa.selectNodeContents(card.querySelector("code"));
          window.getSelection().removeAllRanges();
          window.getSelection().addRange(faixa);
          copiar.textContent = "Use Ctrl+C para copiar";
        }
      };
      el("lista").append(card);
    }
  }
  el("nova").onclick = () => formulario();
  el("cancelar").onclick = () => { fechar(); informar(""); el("nova").focus(); };
  el("cadastro").onsubmit = async e => {
    e.preventDefault();
    const nome = el("nova-turma").value.trim();
    if (nome.length < 2) return avisar("Digite um nome com pelo menos dois caracteres.");
    const id = edicao?.id;
    el("salvar").disabled = true;
    informar("");
    try {
      const req = id ? db.from("turmas").update({nome}).eq("id",id) : db.from("turmas").insert({nome});
      const { data, error } = await req.select("id,nome,codigo").single();
      if (error) return avisar(error.code==="23505" ? "Você já tem uma turma com esse nome." : "Não foi possível salvar a turma. Confira sua conexão.");
      turmas = [data, ...turmas.filter(t=>t.id!==data.id)];
      fechar();
      desenharTurmas(data.id);
      informar(id ? "Nome atualizado." : "Turma criada. Compartilhe o nome e o código com seus alunos.");
      el("lista").querySelector(".abrir").focus();
    } catch { avisar("Não foi possível salvar a turma. Confira sua conexão."); }
    finally { el("salvar").disabled = false; }
  };

  function prepararAluno() {
    el("nomes").replaceChildren(...turmas.map(t => new Option(t.nome,t.nome)));
    el("convite").open = !turmas.length;
    el("dica").textContent = turmas.length ? "Digite ou escolha o nome de uma turma em que está matriculado." : "Antes de entrar pela primeira vez, confirme sua matrícula com o código abaixo.";
    el("homonimas").hidden = true;
    el("distinguir").replaceChildren();
    el("nome").value = "";
    el(turmas.length ? "nome":"codigo").focus();
  }
  el("nome").oninput = () => {
    avisar("");
    el("homonimas").hidden = true;
    el("distinguir").replaceChildren();
  };
  el("escolha").onsubmit = e => {
    e.preventDefault();
    const nome = normalizar(el("nome").value);
    const candidatas = turmas.filter(t=>normalizar(t.nome) === nome);
    if (!candidatas.length) {
      el("convite").open = true;
      return avisar("Não encontrei esse nome nas suas matrículas. Confira o nome ou use o código do professor.");
    }
    if (candidatas.length === 1) return entrar(candidatas[0]);
    const opcao = el("distinguir");
    const escolhida = candidatas.find(t => t.id === opcao.value);
    if (escolhida) return entrar(escolhida);
    el("homonimas").hidden=false;
    opcao.replaceChildren(new Option("Selecione o código",""), ...candidatas.map(t=>new Option(t.codigo,t.id)));
    opcao.focus();
  };
  el("matricula").onsubmit = async e => {
    e.preventDefault();
    const botao = e.target.querySelector("button");
    const codigo = el("codigo").value.trim().toUpperCase();
    informar("");
    botao.disabled = true;
    try {
      const {data:nome,error} = await db.rpc("entrar_turma",{p_codigo:codigo});
      if (error) return avisar("Não consegui confirmar a matrícula. Confira o código com seu professor.");
      await atualizar();
      el("codigo").value = "";
      prepararAluno();
      el("dica").textContent = "Matrícula confirmada. Digite o nome da turma: " + nome;
    } catch { avisar("Confira sua conexão e repita o código. A matrícula não será duplicada."); }
    finally { botao.disabled = false; }
  };
  try {
    sessionStorage.removeItem(CHAVE_TURMA);
    perfil = await perfilAtual();
    if (!perfil || !["aluno","professor"].includes(perfil.papel)) return irPara("index.html");
    el("identidade").textContent = perfil.nome;
    await atualizar();
    informar("");
    el(perfil.papel).hidden = false;
    if (perfil.papel === "professor") desenharTurmas();
    else prepararAluno();
  } catch {
    informar("");
    avisar("Não foi possível carregar as turmas. Verifique a conexão e o armazenamento do navegador.");
    el("repetir").hidden = false;
  }
})();
