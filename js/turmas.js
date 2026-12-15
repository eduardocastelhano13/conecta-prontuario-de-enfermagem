// A API retorna apenas turmas próprias ou com matrícula do usuário.
const Turmas = (() => {
  async function ler(pedido) {
    const {data, error} = await pedido;
    if (error) throw new Error(error.code === "23505" ? "Você já tem uma turma com esse nome." : error.message);
    return data;
  }
  const listar = () => ler(db.from("turmas").select("id,nome,codigo").order("nome"));
  const membros = () => ler(db.from("turma_membros").select("aluno_id,turma_id"));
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
        ...(inicial ? [] : [["geral","Todos os alunos do sistema"]]),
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

  async function telaTurmas({tela,esc,professor=false,criarAtividade}) {
    const rota=location.hash;
    tela.innerHTML='<div class="pagina"><p role="status">Carregando turmas…</p></div>';
    const render = async (mensagem="", destaque="") => {
      const [grupos,lista,todos,ativ] = await Promise.all([
        listar(), professor ? membros() : [], professor ? alunos() : [],
        ler(db.from("atividades").select("id,turma_id,titulo,data_limite").not("turma_id","is",null).order("data_limite"))
      ]);
      if (rota!==location.hash) return;
      const cards=grupos.sort((a,b)=>Number(b.id===destaque)-Number(a.id===destaque)).map(t=>{
        const turma=t.id;
        const pessoas=todos.filter(a=>lista.some(m=>m.turma_id===turma && m.aluno_id===a.id));
        const tarefas=ativ.filter(a=>a.turma_id===turma);
        return `<article class="cartao turma-card" data-turma="${turma}">
          <h3>${esc(t.nome)}</h3>
          ${professor ? `<p class="turma-convite">Código de entrada <strong class="turma-codigo">${esc(t.codigo)}</strong>
            <button type="button" class="btn claro peq" data-copiar>Copiar código</button></p>
          <div class="botoes">
            <a class="btn teal peq" href="?turma=${turma}#/">Gerenciar turma</a>
            <button type="button" class="btn claro peq" data-nova>Nova atividade</button>
            <a class="btn claro peq" href="?turma=${turma}#/desempenho">Desempenho</a>
            <button type="button" class="btn claro peq" data-editar>Renomear</button>
          </div>
          <details><summary>Alunos (${pessoas.length})</summary>
          ${pessoas.length ? pessoas.map(a=>`<p><a href="?turma=${turma}#/desempenho/${a.id}">${esc(a.nome)}</a></p>`).join("") : "<p>Compartilhe o código da turma com os alunos.</p>"}</details>` : ""}
          <details ${professor?"":"open"}><summary>Atividades da turma (${tarefas.length})</summary>
          ${tarefas.map(a=>`<p>${professor?esc(a.titulo):`<a href="#/atividades/${a.id}">${esc(a.titulo)}</a>`}${a.data_limite?" · "+new Date(a.data_limite).toLocaleDateString("pt-BR"):""}</p>`).join("") || "<p>Nenhuma atividade publicada para esta turma.</p>"}</details>
        </article>`;
      }).join("");
      tela.innerHTML=`<div class="pagina turmas">
        <header class="turma-intro">
          <h1>${professor?"Qual turma você quer gerenciar?":"Minhas turmas"}</h1>
          <p>${professor?"Escolha uma turma ou crie uma para gerar o código de entrada.":"Digite o código de 12 caracteres que seu professor compartilhou."}</p>
        </header>
        <section class="cartao"><form class="turma-form">
          <label class="campo2"><span>${professor?"Nome da turma":"Código informado pelo professor"}</span>
          <input required autocomplete="off" name="valor" maxlength="${professor?80:12}" minlength="${professor?2:12}" placeholder="${professor?"Ex. Enfermagem • 1º período":"Código de 12 caracteres"}"></label>
          <button type="submit" class="btn teal">${professor?"Criar turma":"Entrar na turma"}</button>
        </form><p role="status">${esc(mensagem)}</p></section>
        <div class="turma-grade">${cards || '<p class="vazio">Nenhuma turma ainda.</p>'}</div>
        ${professor?'<a class="turma-geral" href="?turma=geral#/">Abrir painel geral de todas as turmas →</a>':""}
      </div>`;
      const f=tela.querySelector("form"), status=tela.querySelector("[role=status]");
      const enviar=f.querySelector("button");
      let editar;
      f.onsubmit=async e=>{
        e.preventDefault();
        const valor=f.elements.valor.value.trim();
        if(!valor) return;
        enviar.disabled=true;
        try {
          if(professor) {
            const pedido=editar ? db.from("turmas").update({nome:valor}).eq("id",editar) : db.from("turmas").insert({nome:valor});
            const criada=await ler(pedido.select("id").single());
            await render(editar?"Nome atualizado.":"Turma criada. Compartilhe o código abaixo com os alunos.",criada.id);
          } else {
            const nome=await ler(db.rpc("entrar_turma",{p_codigo:valor}));
            await render("Matrícula confirmada em "+nome+".");
          }
        } catch(err){status.textContent=err.message;enviar.disabled=false;}
      };
      if (professor) tela.querySelectorAll("[data-turma]").forEach(card=>{
        const id=card.dataset.turma;
        const copiar=card.querySelector("[data-copiar]");
        copiar.onclick=async ()=>{
          const codigo=card.querySelector(".turma-codigo");
          try {
            await navigator.clipboard.writeText(codigo.textContent);
            copiar.textContent="Copiado!";
            setTimeout(()=>{copiar.textContent="Copiar código";},2000);
          } catch {
            const range=document.createRange();
            range.selectNodeContents(codigo);
            window.getSelection().removeAllRanges();
            window.getSelection().addRange(range);
            copiar.textContent="Use Ctrl+C para copiar";
          }
        };
        card.querySelector("[data-nova]").onclick=()=>criarAtividade(id).catch(e=>{status.textContent=e.message});
        card.querySelector("[data-editar]").onclick=()=>{
          editar=id;
          f.elements.valor.value=grupos.find(t=>t.id===id).nome;
          enviar.textContent="Salvar nome";
          f.elements.valor.select();
          f.scrollIntoView({block:"center"});
          if (!f.querySelector("[data-cancelar-edicao]")) {
            const cancelar=document.createElement("button");
            cancelar.type="button";cancelar.className="btn claro";cancelar.textContent="Cancelar";
            cancelar.dataset.cancelarEdicao="";
            cancelar.onclick=()=>{editar=null;f.reset();enviar.textContent="Criar turma";cancelar.remove();};
            f.append(cancelar);
          }
        };
      });
    };
    try {await render();} catch(e) {if(rota===location.hash) tela.textContent="Não foi possível carregar as turmas. "+e.message;}
  }
  return {listar,membros,inclui,destinatarios,campo,destino,telaTurmas};
})();
