// Painel do professor: cria, edita e apaga pacientes, casos, atendimentos, indicadores e PDFs; registra óbito.
(async () => {
  const perfil = await exigirPapel("professor");
  if (!perfil) return;

  const tela = document.getElementById("tela");
  const contexto = new URLSearchParams(location.search).get("turma");
  let selecionada = null;
  let integrantes = new Set();
  const naTurma = aluno => !selecionada || integrantes.has(aluno.id);
  const daTurma = a => !selecionada || (a.turma_id ? a.turma_id === selecionada.id :
    !a.destinatario_aluno || integrantes.has(a.destinatario_aluno));
  const lembreteVisivel = l => !selecionada || !l.aluno_id || integrantes.has(l.aluno_id);
  const publicoDaAtividade = async id => (await Turmas.destinatarios(id)).filter(naTurma);
  const primeiro = perfil.nome.trim().split(/\s+/)[0];
  const nomeBonito = primeiro.charAt(0).toUpperCase() + primeiro.slice(1);
  document.getElementById("nome").textContent = perfil.nome;
  document.getElementById("inicial").textContent = nomeBonito[0];
  document.getElementById("sair").addEventListener("click", sair);

  const ICONES = {
    turmas: '<path d="m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7"/>',
    inicio:
      '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    pacientes:
      '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .6 3.5 2.4 3.5 5.5"/>',
    casos:
      '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
    ucs: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 8h6"/>',
    alunos:
      '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>',
    calendario:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    coracao:
      '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/><path d="M6 12h3l1.5-3 3 6 1.5-3h3"/>',
    grafico: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
    monitor:
      '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 12l3-3 3 2 4-4"/>',
    estetoscopio:
      '<path d="M6 3H5a1 1 0 0 0-1 1v5a5 5 0 0 0 10 0V4a1 1 0 0 0-1-1h-1"/><path d="M9 14v1.5a5.5 5.5 0 0 0 11 0V13"/><circle cx="20" cy="11" r="2"/>',
  };
  const ico = (n) =>
    `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
  document.getElementById("sair").innerHTML = ico("sair");

  // Data em português e maiúsculas, ex.: "SEGUNDA-FEIRA, 5 DE OUTUBRO"
  const dataExtensa = (d = new Date()) =>
    d
      .toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
      .toLocaleUpperCase("pt-BR");

  // Saudação conforme o horário
  const saudacaoHorario = (d = new Date()) => {
    const h = d.getHours();
    return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  };

  const esc = (t) =>
    String(t ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );

  // Boas-vindas ao logar: mostra a mensagem uma vez por sessão e depois revela o painel.
  const CHAVE_BOAS_VINDAS = "conecta_boas_vindas_prof";
  document.getElementById("sair").addEventListener("click", () => {
    try {
      sessionStorage.removeItem(CHAVE_BOAS_VINDAS);
    } catch (e) {}
  });

  (function boasVindas() {
    const raiz = document.documentElement;
    let jaMostrou = false;
    try {
      jaMostrou = !!sessionStorage.getItem(CHAVE_BOAS_VINDAS);
      if (!jaMostrou) sessionStorage.setItem(CHAVE_BOAS_VINDAS, "1");
    } catch (e) {}
    if (jaMostrou || contexto) {
      raiz.classList.remove("boas-vindas-ativa");
      return;
    }

    const reduzir = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const el = document.createElement("div");
    el.className = "boas-vindas";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = `
      <div class="boas-vindas__conteudo">
        <img class="boas-vindas__logo" src="../assets/logo.png" alt="CONECTA – Prontuário Digital de Enfermagem">
        <h2 class="boas-vindas__titulo">Bem-vindo, Professor ${esc(nomeBonito)}</h2>
        <p class="boas-vindas__sub">Preparando o seu ambiente…</p>
        <span class="boas-vindas__barra" aria-hidden="true"><i></i></span>
      </div>`;
    document.body.appendChild(el);

    setTimeout(
      () => {
        el.classList.add("saindo");
        raiz.classList.remove("boas-vindas-ativa");
        document.body.classList.add("entrada");
        setTimeout(() => el.remove(), 700);
        setTimeout(() => document.body.classList.remove("entrada"), 2400);
      },
      reduzir ? 900 : 2800,
    );
  })();
  const dia = (d) => new Date(d).toLocaleDateString("pt-BR");
  const diaHora = (d) =>
    new Date(d).toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  const localInput = (d = new Date()) => {
    const x = new Date(d);
    x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
    return x.toISOString().slice(0, 16);
  };
  const chave = (d) => {
    const x = new Date(d);
    return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  };
  const iso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dataLocal = (t) => {
    const [y, m, d] = t.split("-");
    return new Date(+y, +m - 1, +d);
  };
  const mapa = (arr, chaveDe, tituloDe) => {
    const m = new Map();
    arr.forEach((x) => {
      const k = chaveDe(x);
      m.set(k, [...(m.get(k) || []), tituloDe(x)]);
    });
    return m;
  };
  const falha = (e) => {
    tela.innerHTML = `<p class="vazio">Não foi possível carregar os dados (${esc(e.message)}). Atualize a página.</p>`;
  };
  const avatar = (p) =>
    p.avatar_url
      ? `<img class="avatar" src="${esc(p.avatar_url)}" alt="">`
      : `<span class="avatar ${p.sexo === "masculino" ? "m" : "f"}" aria-hidden="true">${esc(p.nome[0])}</span>`;
  const selo = (p) =>
    p.status === "obito"
      ? '<span class="selo">Óbito</span>'
      : '<span class="selo ok">Ativo</span>';
  const go = (hash) => {
    if (location.hash === hash) rotear();
    else location.hash = hash;
  };

  // executa uma chamada do Supabase e lança erro se falhar
  const ok = async (promessa) => {
    const r = await promessa;
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };

  // ---------- janelas (modais) ----------
  function modal(html) {
    const d = document.createElement("dialog");
    d.className = "modal";
    d.innerHTML = html;
    document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    d.showModal();
    return d;
  }

  const campoHtml = (c) => {
    const v = c.val ?? "",
      id = "f_" + c.n,
      req = c.req ? "required" : "";
    let el;
    if (c.t === "textarea")
      el = `<textarea id="${id}" name="${c.n}" rows="${c.rows || 4}" ${req}>${esc(v)}</textarea>`;
    else if (c.t === "select")
      el = `<select id="${id}" name="${c.n}" ${req}><option value="">${esc(c.vazio || "Selecione…")}</option>${(c.opts || []).map(([val, l]) => `<option value="${esc(val)}" ${String(val) === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    else if (c.t === "file")
      el = `<input id="${id}" name="${c.n}" type="file" accept="${c.accept || ""}" ${req}>`;
    else
      el = `<input id="${id}" name="${c.n}" type="${c.t || "text"}" value="${esc(v)}" ${req} autocomplete="off">`;
    return `<label class="campo2"><span>${esc(c.r)}${c.req ? " *" : ""}</span>${el}${c.dica ? `<small>${esc(c.dica)}</small>` : ""}</label>`;
  };

  function formulario({
    titulo,
    texto = "",
    campos = [],
    botao = "Salvar",
    perigo = false,
    aoEnviar,
  }) {
    const d = modal(`<form>
      <h2>${esc(titulo)}</h2>${texto ? `<p>${texto}</p>` : ""}
      ${campos.map(campoHtml).join("")}
      <p class="erro" role="alert"></p>
      <div class="rodape"><button type="button" class="btn claro peq" data-cancelar>Cancelar</button>
        <button type="submit" class="btn peq ${perigo ? "perigo" : "teal"}">${esc(botao)}</button></div></form>`);
    const f = d.querySelector("form"),
      erro = d.querySelector(".erro"),
      enviar = f.querySelector("[type=submit]");
    d.querySelector("[data-cancelar]").addEventListener("click", () =>
      d.close(),
    );
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const vals = {};
      campos.forEach((c) => {
        const el = f.elements[c.n];
        vals[c.n] = c.t === "file" ? el.files[0] || null : el.value.trim();
      });
      enviar.disabled = true;
      erro.textContent = "";
      try {
        await aoEnviar(vals);
        d.close();
        rotear();
      } catch (err) {
        erro.textContent = err.message;
        enviar.disabled = false;
      }
    });
    return d;
  }

  const confirmar = ({ titulo, texto, botao = "Confirmar", digitar, acao }) =>
    formulario({
      titulo,
      texto,
      botao,
      perigo: true,
      campos: digitar
        ? [{ n: "conf", r: `Digite "${digitar}" para confirmar`, req: true }]
        : [],
      aoEnviar: async (v) => {
        if (digitar && v.conf.toLowerCase() !== digitar.toLowerCase())
          throw new Error("O texto digitado não confere.");
        await acao();
      },
    });

  async function subir(bucket, pasta, arquivo) {
    const ext = (arquivo.name.split(".").pop() || "bin").toLowerCase();
    const caminho = `${pasta}/${crypto.randomUUID()}.${ext}`;
    const { error } = await db.storage
      .from(bucket)
      .upload(caminho, arquivo, { contentType: arquivo.type });
    if (error) throw new Error(error.message);
    return caminho;
  }

  // ---------- formulários de cada ação ----------
  async function formPaciente(id) {
    const p = id
      ? await ok(db.from("pacientes").select("*").eq("id", id).single())
      : {};
    const ucs = id
      ? []
      : await ok(
          db
            .from("unidades_curriculares")
            .select("id, numero, nome")
            .order("numero"),
        );
    formulario({
      titulo: id ? "Editar paciente" : "Novo paciente",
      botao: id ? "Salvar" : "Criar paciente",
      campos: [
        { n: "nome", r: "Nome", req: true, val: p.nome },
        {
          n: "sexo",
          r: "Sexo",
          t: "select",
          req: true,
          val: p.sexo,
          opts: [
            ["feminino", "Feminino"],
            ["masculino", "Masculino"],
          ],
        },
        {
          n: "data_nascimento",
          r: "Data de nascimento",
          t: "date",
          val: p.data_nascimento,
        },
        { n: "nome_mae", r: "Nome da mãe", val: p.nome_mae },
        {
          n: "data_nascimento_mae",
          r: "Data de nascimento da mãe",
          t: "date",
          val: p.data_nascimento_mae,
        },
        {
          n: "foto",
          r: "Foto",
          t: "file",
          accept: "image/*",
          dica: id
            ? "Deixe vazio para manter a foto atual."
            : "Opcional. Sem foto, aparece a inicial do nome.",
        },
        ...(id
          ? []
          : [
              {
                n: "uc_id",
                r: "Unidade curricular",
                t: "select",
                opts: ucs.map((u) => [u.id, `UC${u.numero} - ${u.nome}`]),
                dica: "Escolha a UC para já criar o primeiro caso clínico deste paciente. Pode deixar em branco e criar o caso depois.",
              },
              {
                n: "titulo_caso",
                r: "Título do primeiro caso clínico",
                dica: "Obrigatório se escolher uma unidade curricular.",
              },
            ]),
      ],
      aoEnviar: async (v) => {
        if (!id && v.uc_id && !v.titulo_caso)
          throw new Error("Digite o título do primeiro caso clínico.");
        const dados = {
          nome: v.nome,
          sexo: v.sexo,
          data_nascimento: v.data_nascimento || null,
          nome_mae: v.nome_mae || null,
          data_nascimento_mae: v.data_nascimento_mae || null,
        };
        if (v.foto) {
          const c = await subir("avatares", "pacientes", v.foto);
          dados.avatar_url = db.storage
            .from("avatares")
            .getPublicUrl(c).data.publicUrl;
        }
        if (id) await ok(db.from("pacientes").update(dados).eq("id", id));
        else {
          const novo = await ok(
            db.from("pacientes").insert(dados).select("id").single(),
          );
          if (v.uc_id) {
            const caso = await ok(
              db
                .from("casos_clinicos")
                .insert({
                  paciente_id: novo.id,
                  uc_id: Number(v.uc_id),
                  titulo: v.titulo_caso,
                })
                .select("id")
                .single(),
            );
            location.hash = `#/caso/${caso.id}`;
          } else location.hash = `#/paciente/${novo.id}`;
        }
      },
    });
  }

  async function formCaso(id, pacienteId, ucId) {
    const [pac, ucs, k] = await Promise.all([
      ok(db.from("pacientes").select("id, nome").order("nome")),
      ok(
        db
          .from("unidades_curriculares")
          .select("id, numero, nome")
          .order("numero"),
      ),
      id ? ok(db.from("casos_clinicos").select("*").eq("id", id).single()) : {},
    ]);
    const medsAntes = id
      ? await Medicamentos.carregar(db, "caso_medicamentos", "caso_id", Number(id))
      : [];
    const med = Medicamentos.criarSeletor({
      db,
      titulo: "Medicamentos sugeridos",
      inicial: medsAntes,
    });
    const janela = formulario({
      titulo: id ? "Editar caso clínico" : "Novo caso clínico",
      botao: id ? "Salvar" : "Criar caso",
      campos: [
        {
          n: "paciente_id",
          r: "Paciente",
          t: "select",
          req: true,
          val: k.paciente_id || pacienteId,
          opts: pac.map((p) => [p.id, p.nome]),
        },
        {
          n: "uc_id",
          r: "Unidade curricular",
          t: "select",
          req: true,
          val: k.uc_id || ucId,
          opts: ucs.map((u) => [u.id, `UC${u.numero} - ${u.nome}`]),
        },
        { n: "titulo", r: "Título", req: true, val: k.titulo },
        {
          n: "descricao",
          r: "Descrição do caso",
          t: "textarea",
          rows: 6,
          val: k.descricao,
        },
        {
          n: "situacao_problema",
          r: "Situação-problema",
          t: "textarea",
          rows: 5,
          val: k.situacao_problema,
          dica: "A pergunta que o aluno deve responder.",
        },
      ],
      aoEnviar: async (v) => {
        const dados = {
          paciente_id: Number(v.paciente_id),
          uc_id: Number(v.uc_id),
          titulo: v.titulo,
          descricao: v.descricao || null,
          situacao_problema: v.situacao_problema || null,
        };
        let casoId = id;
        if (id) await ok(db.from("casos_clinicos").update(dados).eq("id", id));
        else {
          const novo = await ok(
            db.from("casos_clinicos").insert(dados).select("id").single(),
          );
          casoId = novo.id;
        }
        await Medicamentos.salvar(
          db,
          "caso_medicamentos",
          "caso_id",
          casoId,
          med.valores(),
          medsAntes.length > 0,
        );
        if (!id) location.hash = `#/caso/${casoId}`;
      },
    });
    Medicamentos.montarNoForm(janela, med);
  }

  // Em quanto tempo antes os alunos serão avisados ("nao" = sem aviso; 0 = na hora).
  const ANTECEDENCIAS = [
    ["0", "Na hora do lembrete"],
    ["5", "5 minutos antes"],
    ["15", "15 minutos antes"],
    ["30", "30 minutos antes"],
    ["60", "1 hora antes"],
    ["120", "2 horas antes"],
    ["1440", "1 dia antes"],
    ["2880", "2 dias antes"],
    ["nao", "Não avisar"],
  ];

  async function formLembrete(id, dataPre) {
    const [alunos, l] = await Promise.all([
      ok(
        db.from("perfis").select("id, nome").eq("papel", "aluno").order("nome"),
      ),
      id ? ok(db.from("lembretes").select("*").eq("id", id).single()) : {},
    ]);
    formulario({
      titulo: id ? "Editar lembrete" : "Novo lembrete",
      botao: "Salvar",
      campos: [
        { n: "titulo", r: "Título", req: true, val: l.titulo },
        {
          n: "data_lembrete",
          r: "Data",
          t: "date",
          req: true,
          val: l.data_lembrete || dataPre || iso(new Date()),
        },
        {
          n: "hora",
          r: "Hora",
          t: "time",
          val: l.hora ? l.hora.slice(0, 5) : "",
          dica: "Opcional.",
        },
        {
          n: "avisar_antes_min",
          r: "Avisar os alunos",
          t: "select",
          req: true,
          opts: ANTECEDENCIAS,
          val: id
            ? l.avisar_antes_min === null || l.avisar_antes_min === undefined
              ? "nao"
              : String(l.avisar_antes_min)
            : "30",
          dica: "O aluno recebe o aviso no sino e em um pop-up. Sem horário definido, usamos 08:00 como referência.",
        },
        {
          n: "descricao",
          r: "Detalhes",
          t: "textarea",
          rows: 3,
          val: l.descricao,
        },
        {
          n: "aluno_id",
          r: "Para quem",
          t: "select",
          vazio: "Todos os alunos do sistema (lembrete geral)",
          val: l.aluno_id,
          opts: alunos.filter(naTurma).map((a) => [a.id, a.nome]),
        },
      ],
      aoEnviar: async (v) => {
        const dados = {
          titulo: v.titulo,
          data_lembrete: v.data_lembrete,
          hora: v.hora || null,
          descricao: v.descricao || null,
          aluno_id: v.aluno_id || null,
          avisar_antes_min:
            v.avisar_antes_min === "nao" ? null : Number(v.avisar_antes_min),
        };
        try {
          if (id) await ok(db.from("lembretes").update(dados).eq("id", id));
          else await ok(db.from("lembretes").insert(dados));
        } catch (err) {
          if (/avisar_antes_min/.test(err.message))
            throw new Error(
              "O aviso de lembretes ainda não foi ativado no banco. Execute o arquivo database/notificacoes.sql no Supabase.",
            );
          throw err;
        }
      },
    });
  }

  const formIndicador = async (id, ucId) => {
    const i = id
      ? await ok(db.from("indicadores").select("*").eq("id", id).single())
      : {};
    formulario({
      titulo: id ? "Editar indicador" : "Novo indicador",
      campos: [
        {
          n: "descricao",
          r: "Descrição",
          t: "textarea",
          rows: 5,
          req: true,
          val: i.descricao,
        },
      ],
      aoEnviar: async (v) => {
        if (id)
          await ok(
            db
              .from("indicadores")
              .update({ descricao: v.descricao })
              .eq("id", id),
          );
        else
          await ok(
            db
              .from("indicadores")
              .insert({ uc_id: Number(ucId), descricao: v.descricao }),
          );
      },
    });
  };

  const formPdf = (destino, chaveDestino) =>
    formulario({
      titulo: "Enviar PDF de apoio",
      botao: "Enviar",
      campos: [
        { n: "titulo", r: "Título do material", req: true },
        {
          n: "arquivo",
          r: "Arquivo PDF",
          t: "file",
          accept: "application/pdf",
          req: true,
        },
      ],
      aoEnviar: async (v) => {
        if (v.arquivo.type !== "application/pdf")
          throw new Error("Envie um arquivo PDF.");
        const caminho = await subir(
          "anexos",
          `${chaveDestino}-${destino}`,
          v.arquivo,
        );
        try {
          await ok(
            db.from("anexos").insert({
              titulo: v.titulo,
              storage_path: caminho,
              [chaveDestino]: Number(destino),
            }),
          );
        } catch (e) {
          await db.storage.from("anexos").remove([caminho]);
          throw e;
        }
      },
    });

  // ---------- ações dos botões (data-acao) ----------
  const acoes = {
    novoPaciente: () => formPaciente(),
    editarPaciente: (d) => formPaciente(d.id),
    excluirPaciente: async (d) => {
      const p = await ok(
        db.from("pacientes").select("id, nome").eq("id", d.id).single(),
      );
      confirmar({
        titulo: "Excluir paciente",
        botao: "Excluir",
        digitar: p.nome,
        texto: `Isto apaga <b>${esc(p.nome)}</b> e TODOS os casos clínicos e atendimentos dele. Não dá para desfazer.`,
        acao: async () => {
          await ok(db.from("pacientes").delete().eq("id", p.id));
          location.hash = "#/pacientes";
        },
      });
    },
    novoCaso: (d) => formCaso(null, d.paciente, d.uc),
    editarCaso: (d) => formCaso(d.id),
    excluirCaso: async (d) => {
      const k = await ok(
        db
          .from("casos_clinicos")
          .select("id, titulo, paciente_id")
          .eq("id", d.id)
          .single(),
      );
      confirmar({
        titulo: "Excluir caso clínico",
        botao: "Excluir",
        texto: `Isto apaga <b>${esc(k.titulo)}</b> e todos os atendimentos dele.`,
        acao: async () => {
          await ok(db.from("casos_clinicos").delete().eq("id", k.id));
          location.hash = `#/paciente/${k.paciente_id}`;
        },
      });
    },
    novoLembrete: (d) => formLembrete(null, d.data),
    editarLembrete: (d) => formLembrete(d.id),
    excluirLembrete: (d) =>
      confirmar({
        titulo: "Excluir lembrete",
        botao: "Excluir",
        texto: "Este lembrete some do calendário dos alunos.",
        acao: () => ok(db.from("lembretes").delete().eq("id", d.id)),
      }),
    novaAtividade: (d) => formAtividade(null, d.data),
    editarAtividade: (d) => formAtividade(d.id),
    materiaisAtividade: (d) => materiaisAtividade(d.id),
    entregasAtividade: (d) => entregasAtividade(d.id),
    questoesAtividade: (d) => editarQuestoes(d.id),
    respostasAtividade: (d) => respostasAtividade(d.id),
    monitorarAtividade: (d) => go("#/monitoramento/" + d.id),
    detalheMonitoramento: (d) =>
      detalheMonitoramento(d.atividade, d.aluno, d.nome),
    excluirAtividade: async (d) => {
      const [a, anx, ent] = await Promise.all([
        ok(db.from("atividades").select("id, titulo").eq("id", d.id).single()),
        ok(db.from("anexos").select("storage_path").eq("atividade_id", d.id)),
        ok(db.from("entregas").select("storage_path").eq("atividade_id", d.id)),
      ]);
      confirmar({
        titulo: "Excluir atividade",
        botao: "Excluir",
        texto: `<b>${esc(a.titulo)}</b>, os PDFs de apoio e as entregas dos alunos serão apagados. Isso some do calendário dos alunos.`,
        acao: async () => {
          await ok(db.from("atividades").delete().eq("id", a.id));
          if (anx.length)
            await db.storage
              .from("anexos")
              .remove(anx.map((x) => x.storage_path));
          const arqs = ent.map((x) => x.storage_path).filter(Boolean);
          if (arqs.length) await db.storage.from("entregas").remove(arqs);
        },
      });
    },
    novoIndicador: (d) => formIndicador(null, d.uc),
    editarIndicador: (d) => formIndicador(d.id),
    excluirIndicador: (d) =>
      confirmar({
        titulo: "Excluir indicador",
        botao: "Excluir",
        texto: "Este indicador será apagado.",
        acao: () => ok(db.from("indicadores").delete().eq("id", d.id)),
      }),
    novoPdf: (d) => formPdf(d.destino, d.tipo),
    excluirPdf: (d) =>
      confirmar({
        titulo: "Excluir material",
        botao: "Excluir",
        texto: "O PDF será removido.",
        acao: async () => {
          await ok(db.from("anexos").delete().eq("id", d.id));
          await db.storage.from("anexos").remove([d.path]);
        },
      }),
    abrirPdf: async (d) => {
      const aba = window.open("", "_blank");
      const { data, error } = await db.storage
        .from(d.bucket || "anexos")
        .createSignedUrl(d.path, 60);
      if (error) {
        if (aba) aba.close();
        return alert("Não foi possível abrir o arquivo.");
      }
      aba.location = data.signedUrl;
    },
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-acao]");
    if (b && acoes[b.dataset.acao])
      Promise.resolve(acoes[b.dataset.acao](b.dataset)).catch((err) =>
        alert(err.message),
      );
  });
  const btn = (acao, texto, extra = "", cls = "claro") =>
    `<button type="button" class="btn ${cls} peq" data-acao="${acao}" ${extra}>${texto}</button>`;

  // ---------- gráficos ----------
  // ---------- telas ----------
  function menu(rota) {
    const itens = [
      ["", "inicio", "Início", "Início"],
      ["turmas", "turmas", "Trocar turma", "Turmas"],
      ["pacientes", "pacientes", "Pacientes", "Pacientes"],
      ["casos", "casos", "Casos clínicos", "Casos"],
      ["ucs", "ucs", "Unidades curriculares", "Unidades"],
      ["alunos", "alunos", "Alunos", "Alunos"],
      ["desempenho", "grafico", "Desempenho", "Notas"],
      ["monitoramento", "monitor", "Monitoramento", "Monitor"],
    ];
    const atual =
      rota === "paciente"
        ? "pacientes"
        : rota === "caso"
          ? "casos"
          : rota === "uc"
            ? "ucs"
            : rota;
    document.getElementById("nav").innerHTML = itens
      .filter(([r]) => contexto || r === "turmas")
      .map(
        ([r, i, t, curto]) =>
          `<a href="${r==="turmas" ? "professor.html" : "#/"+r}" class="${r === atual ? "ativo" : ""}" ${r === atual ? 'aria-current="page"' : ""}>${ico(i)}<span class="rot-longo">${!contexto?"Minhas turmas":t}</span><span class="rot-curto" aria-hidden="true">${curto}</span></a>`,
      )
      .join("");
  }

  async function inicio() {
    const desde = new Date(Date.now() - 60 * 864e5).toISOString();
    const recentes = db.from("atendimentos").select(
      "id, autor_id, data_atendimento, casos_clinicos(id, titulo, pacientes(nome, sexo, avatar_url)), perfis(nome)",
    );
    if (selecionada) recentes.in("autor_id", integrantes.size ? [...integrantes] : ["00000000-0000-0000-0000-000000000000"]);
    const [pac, ucs, casos, atd, alunos, lem, ativ] = await Promise.all([
      db.from("pacientes").select("id, status"),
      db
        .from("unidades_curriculares")
        .select("id, numero, nome")
        .order("numero"),
      db.from("casos_clinicos").select("id, uc_id"),
      recentes
        .gte("data_atendimento", desde)
        .order("data_atendimento", { ascending: false })
        .limit(5),
      db
        .from("perfis")
        .select("id", { count: "exact", head: true })
        .eq("papel", "aluno"),
      db
        .from("lembretes")
        .select("id, titulo, data_lembrete, aluno_id")
        .gte("data_lembrete", iso(new Date(Date.now() - 60 * 864e5))),
      db
        .from("atividades")
        .select(
          "id, titulo, tipo, formato, data_limite, turma_id, destinatario_aluno, unidades_curriculares(numero)",
        )
        .gte("data_limite", new Date(Date.now() - 60 * 864e5).toISOString())
        .order("data_limite"),
    ]);
    const erro = [pac, ucs, casos, atd, alunos, lem, ativ].find((r) => r.error);
    if (erro) return falha(erro.error);
    ativ.data = ativ.data.filter(daTurma);
    lem.data = lem.data.filter(lembreteVisivel);
    if (selecionada) atd.data = atd.data.filter(x=>integrantes.has(x.autor_id)).slice(0,5);
    const porUC = {};
    casos.data.forEach((c) => {
      porUC[c.uc_id] = (porUC[c.uc_id] || 0) + 1;
    });
    const semCaso = ucs.data.filter((u) => !porUC[u.id]);
    const ativos = pac.data.filter((p) => p.status === "ativo").length;
    const hojeIso = iso(new Date()),
      em7 = iso(new Date(Date.now() + 7 * 864e5));
    const semana = lem.data.filter(
      (l) => l.data_lembrete >= hojeIso && l.data_lembrete <= em7,
    ).length;
    const ev = {
      le: mapa(
        lem.data,
        (l) => chave(dataLocal(l.data_lembrete)),
        (l) => l.titulo,
      ),
      ati: mapa(
        ativ.data.filter((x) => x.tipo !== "prova"),
        (x) => chave(x.data_limite),
        (x) => x.titulo,
      ),
      pv: mapa(
        ativ.data.filter((x) => x.tipo === "prova"),
        (x) => chave(x.data_limite),
        (x) => x.titulo,
      ),
    };
    const inicioHoje = new Date();
    inicioHoje.setHours(0, 0, 0, 0);
    const proxAtiv = ativ.data
      .filter((x) => new Date(x.data_limite) >= inicioHoje)
      .slice(0, 8);
    const estat = (href, cor, i, titulo, n, sub) =>
      `<${href ? "a" : "div"} class="estat" ${href ? `href="${href}"` : ""} style="--cor:${cor}"><span class="bolha">${ico(i)}</span><span><b>${titulo}</b><strong>${n}</strong><small>${sub}</small></span>${href ? `<span class="seta">${ico("seta")}</span>` : ""}</${href ? "a" : "div"}>`;

    tela.innerHTML = `
      <header class="cabecalho-boas-vindas">
        <div class="cabecalho-boas-vindas__topo">
          <div class="cabecalho-boas-vindas__texto">
            <span class="cabecalho-boas-vindas__data">${dataExtensa()}</span>
            <h1 class="cabecalho-boas-vindas__titulo">${saudacaoHorario()}, ${esc(nomeBonito)}.</h1>
            <p class="cabecalho-boas-vindas__subtitulo">${selecionada?"Pacientes e casos clínicos são compartilhados entre turmas.":"Painel geral · Todas as turmas"}</p>
          </div>
          <div class="cabecalho-boas-vindas__badge" aria-hidden="true">${ico("estetoscopio")}</div>
        </div>
        <hr class="cabecalho-boas-vindas__divisoria">
        <p class="cabecalho-boas-vindas__rodape">Conecta · Prontuário Digital de Enfermagem</p>
      </header>
      <div class="acoes-rapidas">
        ${btn("novoPaciente", "+ Novo paciente", "", "teal")}${btn("novoCaso", "+ Novo caso clínico", "", "teal")}${btn("novaAtividade", "+ Atividade ou prova", "", "teal")}
      </div>
      <section class="estats">
        ${estat("#/pacientes", "#0F7B6C", "pacientes", "Pacientes ativos", ativos, "Em acompanhamento")}
        ${estat(null, "#7B4FB3", "calendario", "Lembretes da semana", semana, "Próximos 7 dias")}
        ${estat("#/casos", "#1F5FA8", "casos", "Casos clínicos", casos.data.length, "Cadastrados")}
        ${estat("#/alunos", "#D9962B", "alunos", selecionada?"Alunos da turma":"Alunos cadastrados", selecionada?integrantes.size:(alunos.count ?? 0), selecionada?"Ver matrículas":"Com acesso ao sistema")}
      </section>
      <div class="tres">
        <section class="cartao"><h3>Calendário</h3><div id="cal-home"></div><p style="margin:12px 0 0"><small>Clique em um dia para criar ou ver lembretes, atividades e provas.</small></p></section>
        <section class="cartao"><h3>Atendimentos recentes</h3>${
          atd.data.length
            ? '<ul class="mini">' +
              atd.data
                .map(
                  (a) => `
          <li class="recente"><a href="#/caso/${a.casos_clinicos.id}">${avatar(a.casos_clinicos.pacientes)}<span><b>${esc(a.casos_clinicos.pacientes.nome)}</b><small>${esc(a.casos_clinicos.titulo)}</small><small>${diaHora(a.data_atendimento)}${a.perfis ? " · por " + esc(a.perfis.nome) : ""}</small></span><span class="seta">${ico("seta")}</span></a></li>`,
                )
                .join("") +
              "</ul>"
            : '<p class="vazio">Nenhum atendimento registrado ainda.</p>'
        }</section>
        <section class="cartao"><h3>Atividades e provas</h3>${proxAtiv.length ? '<ul class="lista">' + proxAtiv.map(itemAtividade).join("") + "</ul>" : '<p class="vazio">Nenhuma atividade marcada. Use o botão "+ Atividade ou prova".</p>'}</section>
        <section class="cartao"><h3>Unidades curriculares sem caso</h3>${
          semCaso.length
            ? '<ul class="mini">' +
              semCaso
                .slice(0, 5)
                .map(
                  (u) => `
          <li><a href="#/uc/${u.id}">UC${u.numero}<br><small>${esc(u.nome.length > 70 ? u.nome.slice(0, 70) + "…" : u.nome)}</small></a>${btn("novoCaso", "Criar caso", `data-uc="${u.id}"`)}</li>`,
                )
                .join("") +
              "</ul>" +
              (semCaso.length > 5
                ? `<small>e mais ${semCaso.length - 5}…</small>`
                : "")
            : '<p class="vazio">Todas as unidades têm caso clínico. 🎉</p>'
        }</section>
      </div>`;
    montarCalendario(document.getElementById("cal-home"), ev, abrirDia);
  }

  async function listaPacientes() {
    const [pac, casos] = await Promise.all([
      db
        .from("pacientes")
        .select("id, nome, sexo, avatar_url, status")
        .order("nome"),
      db.from("casos_clinicos").select("paciente_id"),
    ]);
    if (pac.error || casos.error) return falha(pac.error || casos.error);
    const n = {};
    casos.data.forEach((c) => {
      n[c.paciente_id] = (n[c.paciente_id] || 0) + 1;
    });
    tela.innerHTML =
      `<div class="topo-lista"><h2>Pacientes</h2>${btn("novoPaciente", "+ Novo paciente", "", "teal")}</div>` +
      (pac.data.length
        ? `<div class="grade4">${pac.data.map((p) => `<a class="item" href="#/paciente/${p.id}">${avatar(p)}<h3>${esc(p.nome)}</h3>${selo(p)}<small>${n[p.id] || 0} ${n[p.id] === 1 ? "caso clínico" : "casos clínicos"}</small><span class="ver">Abrir</span></a>`).join("")}</div>`
        : '<p class="vazio">Nenhum paciente ainda. Clique em "Novo paciente" para começar.</p>');
  }

  async function paciente(id) {
    const p = await db.from("pacientes").select("*").eq("id", id).single();
    if (p.error) return falha(p.error);
    const casos = await db
      .from("casos_clinicos")
      .select("id, titulo, unidades_curriculares(numero)")
      .eq("paciente_id", id)
      .order("created_at", { ascending: false });
    if (casos.error) return falha(casos.error);
    const k = p.data,
      morto = k.status === "obito";
    tela.innerHTML = `<div class="pagina"><a class="voltar" href="#/pacientes">← Pacientes</a>
      <div class="cab-pac">${avatar(k)}<div><h2 style="margin:0">${esc(k.nome)}</h2><p>${selo(k)} ${k.sexo ? k.sexo.charAt(0).toUpperCase() + k.sexo.slice(1) : ""}${k.data_nascimento ? " · nascimento " + dia(k.data_nascimento + "T12:00") : ""}</p>${k.nome_mae || k.data_nascimento_mae ? `<p>Mãe: ${esc(k.nome_mae || "não informada")}${k.data_nascimento_mae ? " · nascimento " + dia(k.data_nascimento_mae + "T12:00") : ""}</p>` : ""}</div></div>
      <div class="barra-acoes">${btn("editarPaciente", "Editar", `data-id="${k.id}"`)}${btn("novoCaso", "+ Novo caso clínico", `data-paciente="${k.id}"`, "teal")}
        ${btn("excluirPaciente", "Excluir paciente", `data-id="${k.id}"`)}</div>
      ${morto ? `<p class="aviso"><strong>Óbito em ${diaHora(k.data_obito)}.</strong> ${esc(k.motivo_obito || "")}</p>` : ""}
      <h3>Casos clínicos</h3>
      ${casos.data.length ? '<ul class="lista">' + casos.data.map((c) => `<li><a href="#/caso/${c.id}">${esc(c.titulo)}</a><small>UC${c.unidades_curriculares.numero}</small></li>`).join("") + "</ul>" : '<p class="vazio">Este paciente ainda não tem caso clínico.</p>'}</div>`;
  }

  async function listaCasos(ucId) {
    let q = db
      .from("casos_clinicos")
      .select("id, titulo, pacientes(nome), unidades_curriculares(numero)")
      .order("created_at", { ascending: false });
    if (ucId) q = q.eq("uc_id", ucId);
    const [casos, ucs] = await Promise.all([
      q,
      db
        .from("unidades_curriculares")
        .select("id, numero, nome")
        .order("numero"),
    ]);
    if (casos.error || ucs.error) return falha(casos.error || ucs.error);
    tela.innerHTML = `<div class="pagina"><div class="topo-lista"><h2>Casos clínicos</h2>${btn("novoCaso", "+ Novo caso clínico", "", "teal")}</div>
      <form class="filtro" id="filtro"><label class="sr" for="uc">Unidade curricular</label><select id="uc"><option value="">Todas as unidades curriculares</option>
        ${ucs.data.map((u) => `<option value="${u.id}" ${String(u.id) === String(ucId) ? "selected" : ""}>UC${u.numero} - ${esc(u.nome)}</option>`).join("")}</select><button class="btn" type="submit">Filtrar</button></form>
      ${casos.data.length ? '<ul class="lista">' + casos.data.map((c) => `<li><a href="#/caso/${c.id}">${esc(c.titulo)}</a><small>${esc(c.pacientes.nome)} · UC${c.unidades_curriculares.numero}</small></li>`).join("") + "</ul>" : '<p class="vazio">Nenhum caso clínico encontrado.</p>'}</div>`;
    document.getElementById("filtro").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = document.getElementById("uc").value;
      go("#/casos" + (v ? "/" + v : ""));
    });
  }

  const listaPdfs = (anx, tipo, destino) =>
    `<div class="topo-lista"><h3 style="margin:0">Materiais de apoio</h3>${btn("novoPdf", "Enviar PDF", `data-tipo="${tipo}" data-destino="${destino}"`)}</div>` +
    (anx.length
      ? '<ul class="lista">' +
        anx
          .map(
            (a) =>
              `<li class="linha"><button class="link" data-acao="abrirPdf" data-path="${esc(a.storage_path)}">${esc(a.titulo)} (PDF)</button>${btn("excluirPdf", "Excluir", `data-id="${a.id}" data-path="${esc(a.storage_path)}"`)}</li>`,
          )
          .join("") +
        "</ul>"
      : '<p class="vazio">Nenhum material enviado.</p>');

  async function caso(id) {
    const c = await db
      .from("casos_clinicos")
      .select(
        "*, pacientes(id, nome, status, data_obito), unidades_curriculares(id, numero, nome)",
      )
      .eq("id", id)
      .single();
    if (c.error) return falha(c.error);
    const k = c.data;
    const [atd, anx] = await Promise.all([
      db
        .from("atendimentos")
        .select("id, data_atendimento, evolucao")
        .eq("caso_id", id)
        .order("data_atendimento", { ascending: false }),
      db.from("anexos").select("id, titulo, storage_path").eq("caso_id", id),
    ]);
    if (atd.error || anx.error) return falha(atd.error || anx.error);
    const [medsSug, medsAt] = await Promise.all([
      Medicamentos.carregar(db, "caso_medicamentos", "caso_id", Number(id)),
      Medicamentos.carregar(
        db,
        "atendimento_medicamentos",
        "atendimento_id",
        atd.data.map((x) => x.id),
      ),
    ]);
    const sugSet = Medicamentos.nomesNormalizados(medsSug);
    const medsDo = (atId) => {
      const l = medsAt.filter((m) => m.atendimento_id === atId);
      return l.length
        ? `<div class="med-bloco"><small>Medicamentos administrados</small>${Medicamentos.htmlLista(l, { sugeridos: sugSet })}</div>`
        : "";
    };
    tela.innerHTML = `<div class="pagina"><a class="voltar" href="#/paciente/${k.pacientes.id}">← ${esc(k.pacientes.nome)}</a>
      <h2>${esc(k.titulo)}</h2><p>UC${k.unidades_curriculares.numero} - ${esc(k.unidades_curriculares.nome)}</p>
      <div class="barra-acoes">${btn("editarCaso", "Editar caso", `data-id="${k.id}"`)}${btn("excluirCaso", "Excluir caso", `data-id="${k.id}"`)}</div>
      ${k.pacientes.status === "obito" ? `<p class="aviso"><strong>${esc(k.pacientes.nome)} está em óbito desde ${diaHora(k.pacientes.data_obito)}.</strong> </p>` : ""}
      <div class="cartao"><p class="texto" style="margin:0">${esc(k.descricao) || "Sem descrição."}</p></div>
      <h3>Situação-problema</h3><div class="cartao"><p class="texto" style="margin:0">${esc(k.situacao_problema) || 'Ainda não cadastrada. Use "Editar caso" para escrever.'}</p></div>
      <h3>Medicamentos sugeridos</h3>
      ${medsSug.length ? Medicamentos.htmlLista(medsSug) : '<p class="vazio">Nenhum medicamento sugerido. Use "Editar caso" para adicionar.</p>'}
      <h3>Histórico de atendimentos</h3>
      ${atd.data.length ? '<ul class="lista">' + atd.data.map((a) => `<li><small>${diaHora(a.data_atendimento)}</small><span class="texto">${esc(a.evolucao)}</span>${medsDo(a.id)}</li>`).join("") + "</ul>" : '<p class="vazio">Nenhum atendimento registrado neste caso.</p>'}
      <div style="margin-top:26px">${listaPdfs(anx.data, "caso_id", k.id)}</div>
      <p style="margin-top:20px"><a href="#/uc/${k.unidades_curriculares.id}">Ver indicadores da UC${k.unidades_curriculares.numero}</a></p></div>`;
    Medicamentos.ligarInfo(tela);
  }

  async function listaUCs() {
    const [ucs, casos] = await Promise.all([
      db
        .from("unidades_curriculares")
        .select("id, numero, nome")
        .order("numero"),
      db.from("casos_clinicos").select("uc_id"),
    ]);
    if (ucs.error || casos.error) return falha(ucs.error || casos.error);
    const n = {};
    casos.data.forEach((c) => {
      n[c.uc_id] = (n[c.uc_id] || 0) + 1;
    });
    tela.innerHTML = `<h2 style="font-size:2rem;margin-bottom:14px">Unidades curriculares</h2><div class="grade4">${ucs.data.map((u, i) => `<a class="item" href="#/uc/${u.id}"><span class="bolinha c${i % 3}">UC${u.numero}</span><span class="nome">${esc(u.nome)}</span><small>${n[u.id] || 0} ${n[u.id] === 1 ? "caso clínico" : "casos clínicos"}</small><span class="ver">Abrir</span></a>`).join("")}</div>`;
  }

  async function unidade(id) {
    const [u, ind, anx, casos] = await Promise.all([
      db
        .from("unidades_curriculares")
        .select("id, numero, nome")
        .eq("id", id)
        .single(),
      db
        .from("indicadores")
        .select("id, descricao")
        .eq("uc_id", id)
        .order("id"),
      db.from("anexos").select("id, titulo, storage_path").eq("uc_id", id),
      db
        .from("casos_clinicos")
        .select("id, titulo, pacientes(nome)")
        .eq("uc_id", id)
        .order("created_at", { ascending: false }),
    ]);
    const erro = [u, ind, anx, casos].find((r) => r.error);
    if (erro) return falha(erro.error);
    tela.innerHTML = `<div class="pagina"><a class="voltar" href="#/ucs">← Unidades curriculares</a><h2>UC${u.data.numero}</h2><p>${esc(u.data.nome)}</p>
      <div class="topo-lista" style="margin-top:26px"><h3 style="margin:0">Indicadores</h3>${btn("novoIndicador", "+ Novo indicador", `data-uc="${id}"`, "teal")}</div>
      ${ind.data.length ? '<ul class="lista">' + ind.data.map((i) => `<li class="linha"><span class="texto">${esc(i.descricao)}</span><div class="botoes">${btn("editarIndicador", "Editar", `data-id="${i.id}"`)}${btn("excluirIndicador", "Excluir", `data-id="${i.id}"`)}</div></li>`).join("") + "</ul>" : '<p class="vazio">Nenhum indicador cadastrado.</p>'}
      <div style="margin-top:26px">${listaPdfs(anx.data, "uc_id", id)}</div>
      <div class="topo-lista" style="margin-top:26px"><h3 style="margin:0">Casos clínicos</h3>${btn("novoCaso", "+ Novo caso", `data-uc="${id}"`, "teal")}</div>
      ${casos.data.length ? '<ul class="lista">' + casos.data.map((c) => `<li><a href="#/caso/${c.id}">${esc(c.titulo)}</a><small>${esc(c.pacientes.nome)}</small></li>`).join("") + "</ul>" : '<p class="vazio">Nenhum caso nesta unidade.</p>'}</div>`;
  }

  // Desenha um calendário mensal. ev = { le, ati, pv } (mapas dia -> títulos). Provas ficam em vermelho com 📝.
  function montarCalendario(box, ev, aoClicar) {
    const ref = new Date();
    ref.setDate(1);
    const desenha = () => {
      const ano = ref.getFullYear(),
        mes = ref.getMonth(),
        hoje = chave(new Date()),
        inicio = new Date(ano, mes, 1 - ref.getDay());
      let dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
        .map((t) => `<span class="sem">${t}</span>`)
        .join("");
      for (let i = 0; i < 42; i++) {
        const d = new Date(inicio);
        d.setDate(inicio.getDate() + i);
        if (i >= 35 && d.getMonth() !== mes) break;
        const k = chave(d);
        const dica = [
          ...(ev.pv.get(k) || []).map((t) => "📝 Prova: " + t),
          ...(ev.ati.get(k) || []).map((t) => "Atividade: " + t),
          ...(ev.le.get(k) || []),
        ].join(" • ");
        const pts = `${ev.le.has(k) ? '<i class="p-le"></i>' : ""}${ev.ati.has(k) ? '<i class="p-ati"></i>' : ""}${ev.pv.has(k) ? '<i class="p-pv"></i>' : ""}`;
        dias += `<span class="d ${d.getMonth() !== mes ? "fora" : ""} ${k === hoje ? "hoje" : ""} ${ev.pv.has(k) ? "pv" : ""}" data-dia="${iso(d)}" ${dica ? `title="${esc(dica)}"` : ""}><span>${d.getDate()}</span>${ev.pv.has(k) ? '<span class="emo">📝</span>' : ""}<span class="pts">${pts}</span></span>`;
      }
      const t = ref.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
      });
      box.innerHTML = `<div class="cal-topo"><button type="button" data-m="-1" aria-label="Mês anterior">‹</button><b>${t.charAt(0).toUpperCase() + t.slice(1)}</b><button type="button" data-m="1" aria-label="Próximo mês">›</button></div><div class="cal ${aoClicar ? "clicavel" : ""}">${dias}</div><div class="legenda"><span><i style="background:var(--erro)"></i>📝 Prova</span><span><i style="background:#1F5FA8"></i>Atividade</span><span><i style="background:var(--teal)"></i>Lembrete</span></div>`;
      box.querySelectorAll("[data-m]").forEach((b) =>
        b.addEventListener("click", () => {
          ref.setMonth(ref.getMonth() + Number(b.dataset.m));
          desenha();
        }),
      );
      if (aoClicar)
        box
          .querySelectorAll("[data-dia]")
          .forEach((c) =>
            c.addEventListener("click", () => aoClicar(c.dataset.dia)),
          );
    };
    desenha();
  }

  const rotuloDestino = a => a.turma_id ? "Turma" : a.destinatario_aluno ? "Individual" : "Todos os alunos";
  const itemAtividade = (
    a,
  ) => `<li><div class="linha"><div><b class="${a.tipo === "prova" ? "txt-prova" : ""}">${a.tipo === "prova" ? "📝 Prova: " : ""}${esc(a.titulo)}</b><br><small>${rotuloDestino(a)} · ${diaHora(a.data_limite)}${a.formato === "multipla_escolha" ? " · múltipla escolha" : ""}${a.unidades_curriculares ? " · UC" + a.unidades_curriculares.numero : ""}</small></div>
    <div class="botoes">${a.formato === "multipla_escolha" ? btn("questoesAtividade", "Questões", `data-id="${a.id}"`) + btn("respostasAtividade", "Respostas", `data-id="${a.id}"`) : a.tipo !== "prova" ? btn("entregasAtividade", "Entregas", `data-id="${a.id}"`) : ""}${a.tipo !== "prova" || a.formato === "multipla_escolha" ? btn("monitorarAtividade", "Monitorar", `data-id="${a.id}"`) : ""}${btn("materiaisAtividade", "Materiais", `data-id="${a.id}"`)}${btn("editarAtividade", "Editar", `data-id="${a.id}"`)}${btn("excluirAtividade", "Excluir", `data-id="${a.id}"`)}</div></div></li>`;

  // Clique em um dia: mostra o que já está marcado e deixa criar lembrete ou atividade/prova.
  async function abrirDia(dataIso) {
    const ini = new Date(dataIso + "T00:00:00"),
      fim = new Date(ini);
    fim.setDate(ini.getDate() + 1);
    const [lembretesDia, atividadesDia, alunos] = await Promise.all([
      ok(
        db
          .from("lembretes")
          .select("id, titulo, descricao, hora, aluno_id")
          .eq("data_lembrete", dataIso)
          .order("hora", { nullsFirst: true }),
      ),
      ok(
        db
          .from("atividades")
          .select(
            "id, titulo, tipo, formato, data_limite, turma_id, destinatario_aluno, unidades_curriculares(numero)",
          )
          .gte("data_limite", ini.toISOString())
          .lt("data_limite", fim.toISOString())
          .order("data_limite"),
      ),
      ok(db.from("perfis").select("id, nome").eq("papel", "aluno")),
    ]);
    const lista = lembretesDia.filter(lembreteVisivel);
    const ativs = atividadesDia.filter(daTurma);
    const nome = (id) =>
      (alunos.find((a) => a.id === id) || {}).nome || "aluno";
    const d = modal(`<div class="corpo"><h2>${dia(dataIso + "T12:00")}</h2>
      ${ativs.length ? `<h3>Atividades e provas</h3><ul class="lista">${ativs.map(itemAtividade).join("")}</ul>` : ""}
      ${
        lista.length
          ? `<h3>Lembretes</h3><ul class="lista">${lista
              .map(
                (
                  l,
                ) => `<li><div class="linha"><div><b>${esc(l.titulo)}</b><br><small>${l.hora ? l.hora.slice(0, 5) + " · " : ""}Para: ${l.aluno_id ? esc(nome(l.aluno_id)) : "todos os alunos"}</small>${l.descricao ? `<span class="texto">${esc(l.descricao)}</span>` : ""}</div>
        <div class="botoes">${btn("editarLembrete", "Editar", `data-id="${l.id}"`)}${btn("excluirLembrete", "Excluir", `data-id="${l.id}"`)}</div></div></li>`,
              )
              .join("")}</ul>`
          : ""
      }
      ${!ativs.length && !lista.length ? '<p class="vazio">Nada marcado neste dia.</p>' : ""}
      <div class="rodape"><button type="button" class="btn claro peq" data-cancelar>Fechar</button>${btn("novoLembrete", "+ Lembrete", `data-data="${dataIso}"`, "teal")}${btn("novaAtividade", "+ Atividade ou prova", `data-data="${dataIso}"`, "teal")}</div></div>`);
    d.querySelector("[data-cancelar]").addEventListener("click", () =>
      d.close(),
    );
    d.querySelectorAll("[data-acao]").forEach((b) =>
      b.addEventListener("click", () => d.close()),
    );
  }

  async function formAtividade(id, dataPre, turma = selecionada?.id) {
    const [ucs, a] = await Promise.all([
      ok(
        db
          .from("unidades_curriculares")
          .select("id, numero, nome")
          .order("numero"),
      ),
      id ? ok(db.from("atividades").select("*").eq("id", id).single()) : {},
    ]);
    formulario({
      titulo: id ? "Editar atividade" : "Nova atividade ou prova",
      botao: id ? "Salvar" : "Criar",
      campos: [
        ...(id ? [] : [await Turmas.campo(turma)]),
        {
          n: "tipo",
          r: "Tipo",
          t: "select",
          req: true,
          val: a.tipo || "tarefa",
          opts: [
            ["tarefa", "Atividade"],
            ["prova", "Prova (aparece em vermelho no calendário)"],
          ],
        },
        ...(id
          ? []
          : [
              {
                n: "formato",
                r: "Formato",
                t: "select",
                req: true,
                val: "escrita",
                opts: [
                  ["escrita", "Escrita (o aluno envia texto ou arquivo)"],
                  [
                    "multipla_escolha",
                    "Múltipla escolha (correção automática)",
                  ],
                ],
              },
            ]),
        { n: "titulo", r: "Título", req: true, val: a.titulo },
        {
          n: "data_limite",
          r: "Data e hora",
          t: "datetime-local",
          req: true,
          val: a.data_limite
            ? localInput(a.data_limite)
            : dataPre
              ? dataPre + "T08:00"
              : localInput(),
        },
        {
          n: "descricao",
          r: "Instruções / conteúdo",
          t: "textarea",
          rows: 5,
          val: a.descricao,
        },
        {
          n: "uc_id",
          r: "Unidade curricular",
          t: "select",
          vazio: "Nenhuma (geral)",
          val: a.uc_id,
          opts: ucs.map((u) => [u.id, `UC${u.numero} - ${u.nome}`]),
        },
        ...(id
          ? []
          : [
              {
                n: "arquivo",
                r: "Material de apoio (PDF)",
                t: "file",
                accept: "application/pdf",
                dica: 'Opcional. Você pode enviar mais PDFs depois, no botão "Materiais".',
              },
            ]),
      ],
      aoEnviar: async (v) => {
        if (v.arquivo && v.arquivo.type !== "application/pdf")
          throw new Error("O material precisa ser um arquivo PDF.");
        const dados = {
          tipo: v.tipo,
          titulo: v.titulo,
          descricao: v.descricao || null,
          uc_id: v.uc_id ? Number(v.uc_id) : null,
          data_limite: new Date(v.data_limite).toISOString(),
        };
        if (id) return ok(db.from("atividades").update(dados).eq("id", id));
        Object.assign(dados, Turmas.destino(v.publico));
        dados.formato = v.formato || "escrita";
        const nova = await ok(
          db.from("atividades").insert(dados).select("id").single(),
        );
        if (v.arquivo) {
          try {
            const caminho = await subir(
              "anexos",
              `atividade_id-${nova.id}`,
              v.arquivo,
            );
            try {
              await ok(
                db.from("anexos").insert({
                  titulo: v.arquivo.name.replace(/\.pdf$/i, ""),
                  storage_path: caminho,
                  atividade_id: nova.id,
                }),
              );
            } catch (e) {
              await db.storage.from("anexos").remove([caminho]);
              throw e;
            }
          } catch (e) {
            alert(
              `A atividade foi criada, mas o PDF não foi enviado (${e.message}). Use o botão "Materiais" para tentar de novo.`,
            );
          }
        }
        if (dados.formato === "multipla_escolha")
          editarQuestoes(nova.id).catch((e) => alert(e.message));
      },
    });
  }

  const LETRAS = "ABCDEF";
  const fmtNota = (n) => Number(n).toFixed(1).replace(".", ",");

  // Editor de questões de múltipla escolha (enunciado, alternativas e gabarito)
  async function editarQuestoes(atividadeId) {
    const [a, qs, resp] = await Promise.all([
      ok(
        db
          .from("atividades")
          .select("id, titulo")
          .eq("id", atividadeId)
          .single(),
      ),
      ok(
        db
          .from("questoes")
          .select("id, ordem, enunciado, alternativas")
          .eq("atividade_id", atividadeId)
          .order("ordem")
          .order("id"),
      ),
      ok(
        db
          .from("respostas_alunos")
          .select("id")
          .eq("atividade_id", atividadeId),
      ),
    ]);
    const gs = qs.length
      ? await ok(
          db
            .from("gabaritos")
            .select("questao_id, correta")
            .in(
              "questao_id",
              qs.map((q) => q.id),
            ),
        )
      : [];
    const gab = {};
    gs.forEach((g) => {
      gab[g.questao_id] = g.correta;
    });
    let contador = 0;
    const bloco = (q = {}) => {
      const n = ++contador,
        alts = q.alternativas || [];
      return `<fieldset class="questao" data-id="${q.id || ""}"><legend class="leg">Questão</legend>
        <label class="campo2"><span>Enunciado *</span><textarea name="enunciado" rows="3" required>${esc(q.enunciado)}</textarea></label>
        <div class="alts">${[0, 1, 2, 3, 4].map((j) => `<label class="alt"><input type="radio" name="correta-${n}" value="${j}" ${gab[q.id] === j ? "checked" : ""} aria-label="Alternativa ${LETRAS[j]} é a correta"><b>${LETRAS[j]}</b><input type="text" name="alt" value="${esc(alts[j] || "")}" placeholder="Alternativa ${LETRAS[j]}${j < 2 ? " *" : ""}"></label>`).join("")}</div>
        <small>Marque o círculo da alternativa correta. Preencha pelo menos 2 alternativas.</small>
        <div><button type="button" class="btn claro peq" data-remover>Remover questão</button></div></fieldset>`;
    };
    const d = modal(`<form><h2>Questões</h2><p>${esc(a.titulo)}</p>
      ${resp.length ? `<p class="aviso">Já existem ${resp.length} resposta(s) de alunos. Depois de salvar, abra "Respostas" e use "Recalcular notas" para atualizar as notas.</p>` : ""}
      <div id="qs" style="display:flex;flex-direction:column;gap:14px">${(qs.length ? qs : [{}]).map(bloco).join("")}</div>
      <div><button type="button" class="btn claro peq" data-add>+ Adicionar questão</button></div>
      <p class="erro" role="alert"></p>
      <div class="rodape"><button type="button" class="btn claro peq" data-cancelar>Cancelar</button><button type="submit" class="btn teal peq">Salvar questões</button></div></form>`);
    d.classList.add("larga");
    const f = d.querySelector("form"),
      lista = d.querySelector("#qs"),
      erro = d.querySelector(".erro"),
      enviar = f.querySelector("[type=submit]");
    const numerar = () =>
      lista.querySelectorAll(".questao").forEach((b, i) => {
        b.querySelector(".leg").textContent = `Questão ${i + 1}`;
      });
    numerar();
    d.querySelector("[data-cancelar]").addEventListener("click", () =>
      d.close(),
    );
    d.querySelector("[data-add]").addEventListener("click", () => {
      lista.insertAdjacentHTML("beforeend", bloco());
      numerar();
    });
    lista.addEventListener("click", (e) => {
      if (!e.target.closest("[data-remover]")) return;
      if (lista.querySelectorAll(".questao").length < 2) {
        erro.textContent = "A atividade precisa ter pelo menos uma questão.";
        return;
      }
      e.target.closest(".questao").remove();
      numerar();
    });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      erro.textContent = "";
      enviar.disabled = true;
      try {
        const dados = [...lista.querySelectorAll(".questao")].map((b, i) => {
          const preenchidas = [...b.querySelectorAll("input[name=alt]")]
            .map((x, j) => ({ t: x.value.trim(), j }))
            .filter((x) => x.t);
          const marcada = b.querySelector("input[type=radio]:checked");
          if (preenchidas.length < 2)
            throw new Error(
              `Questão ${i + 1}: preencha pelo menos 2 alternativas.`,
            );
          if (!marcada)
            throw new Error(`Questão ${i + 1}: marque a alternativa correta.`);
          const pos = preenchidas.findIndex(
            (x) => x.j === Number(marcada.value),
          );
          if (pos < 0)
            throw new Error(
              `Questão ${i + 1}: a alternativa marcada como correta está em branco.`,
            );
          return {
            id: b.dataset.id ? Number(b.dataset.id) : null,
            enunciado: b.querySelector("textarea").value.trim(),
            alternativas: preenchidas.map((x) => x.t),
            correta: pos,
            ordem: i,
          };
        });
        const manter = new Set(dados.filter((x) => x.id).map((x) => x.id)),
          remover = qs.filter((q) => !manter.has(q.id)).map((q) => q.id);
        if (remover.length)
          await ok(db.from("questoes").delete().in("id", remover));
        for (const q of dados) {
          let qid = q.id;
          const base = {
            atividade_id: Number(atividadeId),
            ordem: q.ordem,
            enunciado: q.enunciado,
            alternativas: q.alternativas,
          };
          if (qid) await ok(db.from("questoes").update(base).eq("id", qid));
          else
            qid = (
              await ok(db.from("questoes").insert(base).select("id").single())
            ).id;
          await ok(
            db
              .from("gabaritos")
              .upsert({ questao_id: qid, correta: q.correta }),
          );
        }
        d.close();
        rotear();
      } catch (err) {
        erro.textContent = err.message;
        enviar.disabled = false;
      }
    });
  }

  // Notas e respostas de cada aluno numa atividade de múltipla escolha
  async function respostasAtividade(id) {
    const [a, todasRespostas, alunos, qs] = await Promise.all([
      ok(
        db
          .from("atividades")
          .select("id, titulo, data_limite")
          .eq("id", id)
          .single(),
      ),
      ok(
        db
          .from("respostas_alunos")
          .select("*")
          .eq("atividade_id", id)
          .order("enviado_em"),
      ),
      publicoDaAtividade(id),
      ok(
        db
          .from("questoes")
          .select("id, alternativas, enunciado")
          .eq("atividade_id", id),
      ),
    ]);
    const nome = (alunoId) =>
      (alunos.find((x) => x.id === alunoId) || {}).nome || "aluno";
    const resp = todasRespostas.filter(r=>!selecionada || integrantes.has(r.aluno_id));
    const feitos = new Set(resp.map((r) => r.aluno_id)),
      faltam = alunos.filter((x) => !feitos.has(x.id));
    const media = resp.length
      ? resp.reduce((t, r) => t + Number(r.nota), 0) / resp.length
      : null;
    const alt = (alts, i) =>
      i === null || i === undefined
        ? "—"
        : `${LETRAS[i]}) ${esc(alts[i] || "")}`;
    const d =
      modal(`<div class="corpo"><h2>Respostas</h2><p>${esc(a.titulo)}${media !== null ? ` · média da turma <b>${fmtNota(media)}</b>` : ""}</p>
      <h3>Responderam (${resp.length} de ${alunos.length})</h3>
      ${
        resp.length
          ? resp
              .map(
                (
                  r,
                ) => `<details><summary><b>${esc(nome(r.aluno_id))}</b> — nota ${fmtNota(r.nota)} (${r.acertos}/${r.total}) <small>${diaHora(r.enviado_em)}${a.data_limite && new Date(r.enviado_em) > new Date(a.data_limite) ? ' · <span class="txt-prova">com atraso</span>' : ""}</small></summary>
        <ol class="detalhe">${r.detalhe
          .map((x) => {
            const q = qs.find((y) => y.id === x.q),
              alts = q ? q.alternativas : [];
            return `<li>${x.acertou ? "✅" : "❌"} ${esc(q ? q.enunciado : "Questão removida")}<br><small>Marcou: ${alt(alts, x.escolhida)}${x.acertou ? "" : ` · Correta: ${alt(alts, x.correta)}`}</small></li>`;
          })
          .join("")}</ol>
        <div class="botoes" style="margin:8px 0 12px"><button type="button" class="btn claro peq" data-liberar="${r.id}">Liberar nova tentativa</button></div></details>`,
              )
              .join("")
          : '<p class="vazio">Ninguém respondeu ainda.</p>'
      }
      <h3>Faltam responder (${faltam.length})</h3><p>${faltam.length ? faltam.map((x) => esc(x.nome)).join(", ") : "Todos os alunos responderam."}</p>
      <div class="rodape"><button type="button" class="btn claro peq" data-cancelar>Fechar</button><button type="button" class="btn teal peq" data-recalcular>Recalcular notas</button></div></div>`);
    d.querySelector("[data-cancelar]").addEventListener("click", () =>
      d.close(),
    );
    d.querySelector("[data-recalcular]").addEventListener("click", async () => {
      try {
        await ok(db.rpc("recorrigir_atividade", { p_atividade: Number(id) }));
        d.close();
        respostasAtividade(id);
      } catch (err) {
        alert(err.message);
      }
    });
    d.querySelectorAll("[data-liberar]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (
          !confirm("Apagar a resposta deste aluno para ele responder de novo?")
        )
          return;
        try {
          await ok(
            db.from("respostas_alunos").delete().eq("id", b.dataset.liberar),
          );
          d.close();
          respostasAtividade(id);
        } catch (err) {
          alert(err.message);
        }
      }),
    );
  }

  async function entregasAtividade(id) {
    const [a, todasEntregas, alunos] = await Promise.all([
      ok(
        db
          .from("atividades")
          .select("id, titulo, data_limite")
          .eq("id", id)
          .single(),
      ),
      ok(
        db
          .from("entregas")
          .select(
            "id, aluno_id, comentario, storage_path, nome_arquivo, enviado_em",
          )
          .eq("atividade_id", id)
          .order("enviado_em"),
      ),
      publicoDaAtividade(id),
    ]);
    const nome = (alunoId) =>
      (alunos.find((x) => x.id === alunoId) || {}).nome || "aluno";
    const ent = todasEntregas.filter(r=>!selecionada || integrantes.has(r.aluno_id));
    const feitos = new Set(ent.map((e) => e.aluno_id)),
      faltam = alunos.filter((x) => !feitos.has(x.id));
    const d =
      modal(`<div class="corpo"><h2>Entregas</h2><p>${esc(a.titulo)}${a.data_limite ? " · prazo " + diaHora(a.data_limite) : ""}</p>
      <h3>Entregues (${ent.length} de ${alunos.length})</h3>
      ${ent.length ? `<ul class="lista">${ent.map((e) => `<li><b>${esc(nome(e.aluno_id))}</b><br><small>${diaHora(e.enviado_em)}${a.data_limite && new Date(e.enviado_em) > new Date(a.data_limite) ? ' · <span class="txt-prova">com atraso</span>' : ""}</small>${e.comentario ? `<span class="texto">${esc(e.comentario)}</span>` : ""}${e.storage_path ? `<button type="button" class="link" data-acao="abrirPdf" data-bucket="entregas" data-path="${esc(e.storage_path)}">📎 ${esc(e.nome_arquivo || "arquivo enviado")}</button>` : ""}</li>`).join("")}</ul>` : '<p class="vazio">Ninguém entregou ainda.</p>'}
      <h3>Faltam entregar (${faltam.length})</h3>
      <p>${faltam.length ? faltam.map((x) => esc(x.nome)).join(", ") : "Todos os alunos entregaram."}</p>
      <div class="rodape"><button type="button" class="btn claro peq" data-cancelar>Fechar</button></div></div>`);
    d.querySelector("[data-cancelar]").addEventListener("click", () =>
      d.close(),
    );
  }

  async function materiaisAtividade(id) {
    const [a, anx] = await Promise.all([
      ok(db.from("atividades").select("id, titulo").eq("id", id).single()),
      ok(
        db
          .from("anexos")
          .select("id, titulo, storage_path")
          .eq("atividade_id", id)
          .order("created_at"),
      ),
    ]);
    const d =
      modal(`<div class="corpo"><h2>Materiais de apoio</h2><p>${esc(a.titulo)}</p>
      ${anx.length ? `<ul class="lista">${anx.map((m) => `<li class="linha"><button type="button" class="link" data-acao="abrirPdf" data-path="${esc(m.storage_path)}">${esc(m.titulo)} (PDF)</button>${btn("excluirPdf", "Excluir", `data-id="${m.id}" data-path="${esc(m.storage_path)}"`)}</li>`).join("")}</ul>` : '<p class="vazio">Nenhum material enviado.</p>'}
      <div class="rodape"><button type="button" class="btn claro peq" data-cancelar>Fechar</button>${btn("novoPdf", "+ Enviar PDF", `data-tipo="atividade_id" data-destino="${id}"`, "teal")}</div></div>`);
    d.querySelector("[data-cancelar]").addEventListener("click", () =>
      d.close(),
    );
    d.querySelectorAll("[data-acao]:not([data-acao=abrirPdf])").forEach((b) =>
      b.addEventListener("click", () => d.close()),
    );
  }

  // ---------- monitoramento ----------
  const TIPOS_EVENTO = {
    saiu_pagina: "Saiu da página",
    copiar: "Copiou",
    recortar: "Recortou",
    colar: "Colou",
  };

  // Lista as atividades que o aluno responde no sistema
  async function monitoramentoLista() {
    const r = await db
      .from("atividades")
      .select("id, titulo, tipo, formato, data_limite, turma_id, destinatario_aluno")
      .order("data_limite", { ascending: false });
    if (r.error) return falha(r.error);
    const lista = r.data.filter(daTurma).filter(
      (a) => a.tipo !== "prova" || a.formato === "multipla_escolha",
    );
    tela.innerHTML = `<div class="pagina"><h2>Monitoramento</h2>
      <p style="margin-top:0">Escolha uma atividade para ver, por aluno, quantas vezes saiu da página e usou copiar, recortar ou colar enquanto respondia.</p>
      ${
        lista.length
          ? `<ul class="lista">${lista
              .map(
                (a) =>
                  `<li><div class="linha"><div><b>${esc(a.titulo)}</b><br><small>${diaHora(a.data_limite)}${a.formato === "multipla_escolha" ? " · múltipla escolha" : ""}</small></div><div class="botoes"><a class="btn teal peq" href="#/monitoramento/${a.id}">Ver monitoramento</a></div></div></li>`,
              )
              .join("")}</ul>`
          : '<p class="vazio">Nenhuma atividade cadastrada ainda.</p>'
      }</div>`;
  }

  // Totais por aluno numa atividade, com o detalhe (data e hora) de cada ocorrência
  async function monitoramentoAtividade(id) {
    let a, alunos, resumo;
    try {
      [a, alunos, resumo] = await Promise.all([
        ok(
          db
            .from("atividades")
            .select("id, titulo, data_limite")
            .eq("id", id)
            .single(),
        ),
        publicoDaAtividade(id),
        ok(db.from("monitoramento_resumo").select("*").eq("atividade_id", id)),
      ]);
    } catch (e) {
      return falha(e);
    }
    const linhas = alunos
      .map((al) => {
        const r = resumo.find((x) => x.aluno_id === al.id) || {};
        const n = (k) => Number(r[k] || 0);
        return {
          al,
          saidas: n("saidas"),
          copias: n("copias"),
          recortes: n("recortes"),
          colagens: n("colagens"),
          ultimo: r.ultimo_evento || null,
        };
      })
      .map((l) => ({
        ...l,
        total: l.saidas + l.copias + l.recortes + l.colagens,
      }))
      .sort((x, y) => y.total - x.total || x.al.nome.localeCompare(y.al.nome));
    const num = (v) => `<td class="${v ? "n" : "n0"}">${v}</td>`;
    tela.innerHTML = `<div class="pagina" style="max-width:none">
      <a class="voltar" href="#/monitoramento">← Monitoramento</a>
      <h2>${esc(a.titulo)}</h2>
      <p style="margin-top:0">${a.data_limite ? "Prazo: " + diaHora(a.data_limite) + " · " : ""}Alunos com mais ocorrências aparecem primeiro. Os números são <b>indícios</b>, não prova: o aluno pode ter saído da página por outro motivo (ligação, notificação, queda de internet).</p>
      <div class="monit-rolagem"><table class="monit-tabela">
        <thead><tr><th>Aluno</th><th>Saiu da página</th><th>Copiou</th><th>Recortou</th><th>Colou</th><th>Última ocorrência</th><th></th></tr></thead>
        <tbody>${linhas
          .map(
            (l) =>
              `<tr><td><b>${esc(l.al.nome)}</b></td>${num(l.saidas)}${num(l.copias)}${num(l.recortes)}${num(l.colagens)}<td>${l.ultimo ? diaHora(l.ultimo) : "—"}</td><td>${l.total ? btn("detalheMonitoramento", "Detalhes", `data-atividade="${a.id}" data-aluno="${l.al.id}" data-nome="${esc(l.al.nome)}"`) : ""}</td></tr>`,
          )
          .join("")}</tbody>
      </table></div>
      ${alunos.length ? "" : '<p class="vazio">Nenhum aluno cadastrado ainda.</p>'}
      ${resumo.length ? "" : '<p class="vazio">Nenhuma ocorrência registrada nesta atividade até agora.</p>'}
    </div>`;
  }

  async function detalheMonitoramento(atividadeId, alunoId, nome) {
    const ev = await ok(
      db
        .from("monitoramento_eventos")
        .select("id, tipo, detalhe, criado_em")
        .eq("atividade_id", atividadeId)
        .eq("aluno_id", alunoId)
        .order("criado_em", { ascending: false })
        .limit(300),
    );
    const d =
      modal(`<div class="corpo"><h2>${esc(nome)}</h2><p>Ocorrências registradas${ev.length === 300 ? " (as 300 mais recentes)" : ""}.</p>
      ${
        ev.length
          ? `<ul class="lista">${ev
              .map(
                (e) =>
                  `<li><b>${esc(TIPOS_EVENTO[e.tipo] || e.tipo)}</b>${e.detalhe ? ` · ${esc(e.detalhe)}` : ""}<br><small>${new Date(e.criado_em).toLocaleString("pt-BR")}</small></li>`,
              )
              .join("")}</ul>`
          : '<p class="vazio">Nenhuma ocorrência.</p>'
      }
      <div class="rodape"><button type="button" class="btn claro peq" data-cancelar>Fechar</button></div></div>`);
    d.querySelector("[data-cancelar]").addEventListener("click", () =>
      d.close(),
    );
  }

  async function alunos() {
    const r = await db
      .from("perfis")
      .select("id, nome, created_at")
      .eq("papel", "aluno")
      .order("nome");
    if (r.error) return falha(r.error);
    r.data = r.data.filter(naTurma);
    tela.innerHTML = `<div class="pagina"><h2>Alunos</h2>${r.data.length ? '<ul class="lista">' + r.data.map((a) => `<li><b>${esc(a.nome)}</b><small>Cadastrado em ${dia(a.created_at)}</small></li>`).join("") + "</ul>" : '<p class="vazio">Nenhum aluno cadastrado ainda.</p>'}</div>`;
  }

  // ---------- Desempenho dos alunos (gráficos de acertos e erros) ----------
  const pctDe = (r) => (r.total ? (r.acertos / r.total) * 100 : 0);
  const fmtPct = (n) => `${Math.round(n)}%`;
  const corPct = (p) =>
    p >= 70 ? "var(--teal)" : p >= 50 ? "var(--ouro)" : "var(--erro)";
  const curto = (t, n = 14) =>
    String(t ?? "").length > n ? String(t).slice(0, n - 1) + "…" : String(t ?? "");
  const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
  const semTeste = (t) => String(t ?? "").replace(/^\[TESTE\]\s*/, "");

  // Gráfico de barras verticais (percentuais em destaque): itens = [{ rot, valor (0-100), dica }]
  function graficoBarras(itens) {
    const escala = [100, 75, 50, 25, 0];
    const grade = escala
      .map(
        (g) =>
          `<div class="gp__linha" style="bottom:${g}%"><span>${g}%</span></div>`,
      )
      .join("");
    const colunas = itens
      .map((it, i) => {
        const v = Math.max(0, Math.min(100, Number(it.valor) || 0));
        return `<div class="gp__col" style="--v:${v.toFixed(1)};--i:${i}" role="listitem" aria-label="${esc(`${it.rot}: ${fmtPct(v)}`)}" title="${esc(it.dica || it.rot)}"><span class="gp__val">${fmtPct(v)}</span><span class="gp__barra"></span><span class="gp__rot">${esc(curto(semTeste(it.rot), 16))}</span></div>`;
      })
      .join("");
    return `<div class="gp"><div class="gp__rolagem"><div class="gp__corpo" style="--n:${itens.length}"><div class="gp__grade" aria-hidden="true">${grade}</div><div class="gp__colunas" role="list">${colunas}</div></div></div></div>`;
  }

  // Gráfico de linhas (evolução): series = [{ nome, cor, pontos: [{ rot, valor, dica }] }].
  // É desenhado no tamanho real do cartão (em pixels), para o texto não esticar nem encolher.
  const GL_DADOS = new Map();
  let glSeq = 0;
  function graficoLinhas(series) {
    const id = "gl" + ++glSeq;
    GL_DADOS.set(id, series);
    const legenda = series
      .map(
        (s, si) =>
          `<span><i class="${si ? "trac" : ""}" style="--c:${s.cor}"></i>${esc(s.nome)}</span>`,
      )
      .join("");
    return `<div class="gl" data-gl="${id}" role="img" aria-label="Evolução do percentual de acertos prova a prova"></div><div class="gl-legenda">${legenda}</div>`;
  }

  function desenharLinha(el, series, animar) {
    const n = series[0].pontos.length;
    const compacto = window.innerWidth <= 720;
    const W = Math.max(el.clientWidth, n * 76 + 76),
      H = compacto ? 270 : 320,
      padL = compacto ? 46 : 56,
      padR = 18,
      padT = 28,
      padB = 46;
    const plotW = W - padL - padR,
      plotH = H - padT - padB,
      banda = plotW / n;
    const y = (v) => padT + plotH * (1 - v / 100);
    const x = (i) => padL + banda * (i + 0.5);
    const uid = el.dataset.gl;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anima = animar && !reduzir;

    const grade = [0, 25, 50, 75, 100]
      .map(
        (g) =>
          `<line x1="${padL}" x2="${W - padR}" y1="${y(g)}" y2="${y(g)}" class="gl-linha ${g === 0 ? "base" : ""}"/><text x="${padL - 12}" y="${y(g) + 5}" text-anchor="end" class="gl-y">${g}%</text>`,
      )
      .join("");
    const eixoY = `<line x1="${padL}" x2="${padL}" y1="${padT}" y2="${y(0)}" class="gl-linha base"/>`;

    const maxChars = Math.max(6, Math.floor(banda / 8.4));
    const eixoX = series[0].pontos
      .map(
        (p, i) =>
          `<text x="${x(i)}" y="${H - 14}" text-anchor="middle" class="gl-x"><title>${esc(p.rot)}</title>${esc(curto(semTeste(p.rot), maxChars))}</text>`,
      )
      .join("");

    const camadas = series
      .map((s, si) => {
        const pts = s.pontos
          .map((p, i) => (p.valor === null ? null : [x(i), y(p.valor), p]))
          .filter(Boolean);
        if (!pts.length) return "";
        const d = pts.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" ");
        const area =
          !si && pts.length > 1
            ? `<path d="${d} L${pts[pts.length - 1][0].toFixed(1)},${y(0)} L${pts[0][0].toFixed(1)},${y(0)} Z" fill="url(#${uid}-g)"/>`
            : "";
        const linha = `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="${si ? 3 : 4.5}" ${si ? 'stroke-dasharray="9 7"' : ""} stroke-linecap="round" stroke-linejoin="round"/>`;
        const bolas = pts
          .map(
            (q) =>
              `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${si ? 6 : 8.5}" class="gl-ponto" stroke="${s.cor}" stroke-width="${si ? 3 : 4.5}"><title>${esc(q[2].dica || "")}</title></circle>`,
          )
          .join("");
        return { base: area + linha + bolas, pts, si };
      })
      .filter(Boolean);
    const rotulos = camadas
      .filter((c) => c.si === 0)
      .map((c) =>
        c.pts
          .map(
            (q, k) =>
              `<text x="${q[0].toFixed(1)}" y="${(q[2].valor > 88 ? q[1] + 30 : q[1] - 16).toFixed(1)}" text-anchor="middle" class="gl-val" ${anima ? `style="animation-delay:${500 + k * 110}ms"` : ""}>${fmtPct(q[2].valor)}</text>`,
          )
          .join(""),
      )
      .join("");

    el.innerHTML = `<div class="gl__rolagem"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="gl-svg ${anima ? "gl-anima" : ""}" style="font-family:'Sen',Georgia,serif">
      <defs>
        <linearGradient id="${uid}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1f6fd0" stop-opacity=".22"/><stop offset="100%" stop-color="#1f6fd0" stop-opacity=".03"/></linearGradient>
        <clipPath id="${uid}-c"><rect x="0" y="0" width="${anima ? 0 : W}" height="${H}">${anima ? `<animate attributeName="width" from="0" to="${W}" dur="1s" begin="0s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.16 1 0.3 1"/>` : ""}</rect></clipPath>
      </defs>
      ${grade}${eixoY}${eixoX}
      <g clip-path="url(#${uid}-c)">${camadas.slice().reverse().map((c) => c.base).join("")}</g>
      ${rotulos}
    </svg></div>`;
  }

  function montarLinhas() {
    tela.querySelectorAll(".gl").forEach((el) => {
      const series = GL_DADOS.get(el.dataset.gl);
      if (!series) return;
      desenharLinha(el, series, true);
      if (window.ResizeObserver) {
        let w = el.clientWidth;
        new ResizeObserver(() => {
          if (el.clientWidth !== w) {
            w = el.clientWidth;
            desenharLinha(el, series, false);
          }
        }).observe(el);
      }
    });
  }

  // Barras horizontais em HTML: itens = [{ rot, valor, sub }]
  const barrasH = (itens, { invertida = false } = {}) =>
    `<ul class="barras-h">${itens
      .map((it) => {
        const cor = invertida
          ? it.valor >= 50 ? "var(--erro)" : it.valor >= 30 ? "var(--ouro)" : "var(--teal)"
          : corPct(it.valor);
        return `<li><div class="barras-h__topo"><span>${esc(it.rot)}</span><b style="color:${cor}">${fmtPct(it.valor)}</b></div><div class="barras-h__trilho"><i style="width:${Math.max(it.valor, 2)}%;background:${cor}"></i></div>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</li>`;
      })
      .join("")}</ul>`;

  // Um aluno por linha (todos aparecem). itens = [{ id, nome, valor|null, sub }]
  const rankAlunos = (itens, mediaTurma) =>
    `<div class="rank">${itens
      .map(
        (it) =>
          `<button type="button" class="rank__linha ${it.valor === null ? "sem" : ""}" data-aluno="${it.id}" title="Ver ${esc(it.nome)}"><span class="avatar f" aria-hidden="true">${esc(it.nome[0])}</span><span class="rank__nome"><b>${esc(it.nome)}</b><small>${esc(it.sub || "")}</small></span><span class="rank__barra">${it.valor === null ? "" : `<i style="width:${Math.max(it.valor, 2)}%;background:${corPct(it.valor)}"></i>`}${mediaTurma === null ? "" : `<em style="left:${mediaTurma}%" title="Média da turma: ${fmtPct(mediaTurma)}"></em>`}</span><b class="rank__pct" style="color:${it.valor === null ? "inherit" : corPct(it.valor)}">${it.valor === null ? "—" : fmtPct(it.valor)}</b></button>`,
      )
      .join("")}</div><small class="dica">A linha tracejada em cada barra marca a média da turma. Clique em um aluno para ver os detalhes.</small>`;

  async function carregarDesempenho(grupo) {
    const [ativ, resp, todos, qs, matriculas, grupos] = await Promise.all([
      ok(
        db
          .from("atividades")
          .select("id, titulo, tipo, formato, turma_id, destinatario_aluno, data_limite, unidades_curriculares(numero, nome)")
          .eq("formato", "multipla_escolha")
          .order("data_limite"),
      ),
      ok(db.from("respostas_alunos").select("*").order("enviado_em")),
      ok(db.from("perfis").select("id, nome").eq("papel", "aluno").order("nome")),
      ok(
        db
          .from("questoes")
          .select("id, atividade_id, enunciado, alternativas, ordem")
          .order("ordem")
          .order("id"),
      ),
      Turmas.membros(), Turmas.listar(),
    ]);
    const turma = grupos.find(t=>t.id===grupo);
    if (grupo && !turma) throw new Error("Turma indisponível.");
    const alunosL = grupo ? todos.filter(al=>matriculas.some(m=>m.turma_id===grupo && m.aluno_id===al.id)) : todos;
    const ids = new Set(alunosL.map(al=>al.id));
    const atPor = Object.fromEntries(ativ.map((a) => [a.id, a]));
    const qPor = Object.fromEntries(qs.map((q) => [q.id, q]));
    const rs = resp.filter((r) => ids.has(r.aluno_id) && atPor[r.atividade_id] && (!grupo || !atPor[r.atividade_id].turma_id || atPor[r.atividade_id].turma_id===grupo));
    const ucDe = (a) =>
      a.unidades_curriculares
        ? `UC${a.unidades_curriculares.numero}${a.unidades_curriculares.nome ? " · " + curto(a.unidades_curriculares.nome, 34) : ""}`
        : "Sem unidade";
    return { ativ, atPor, qs, qPor, rs, alunosL, ucDe, turma, matriculas };
  }

  // Tela única de desempenho: filtros (aluno e prova) + gráficos que mudam conforme a escolha
  async function desempenho(preAluno = "", grupo = "") {
    let D;
    try {
      D = await carregarDesempenho(grupo);
    } catch (e) {
      return falha(e);
    }
    const { ativ, atPor, qs, qPor, rs, alunosL, ucDe } = D;
    const cab = `<header class="desemp-cab"><h2>Desempenho dos alunos</h2>${D.turma ? '<p><a href="?turma=geral#/desempenho">Ver todas as turmas</a></p>' : ""}<p>Acompanhe acertos, erros e dificuldades nas provas e atividades de múltipla escolha.</p></header>`;
    if (!rs.length) {
      tela.innerHTML = `<div class="pagina desemp">${cab}<section class="cartao"><p class="vazio">Ainda não há respostas de provas ou atividades de múltipla escolha. Quando os alunos responderem, os gráficos aparecem aqui.</p></section></div>`;
      return;
    }

    const provas = ativ.filter((a) => rs.some((r) => r.atividade_id === a.id));
    const nomeDe = Object.fromEntries(alunosL.map((a) => [a.id, a.nome]));
    const respDe = (alunoId, ativId) =>
      rs.find((r) => r.aluno_id === alunoId && r.atividade_id === ativId);
    const mediaProva = (ativId) =>
      media(rs.filter((r) => r.atividade_id === ativId).map(pctDe));
    const geralDe = (lista) => {
      const a = lista.reduce((t, x) => t + x.acertos, 0),
        b = lista.reduce((t, x) => t + x.total, 0);
      return b ? (a / b) * 100 : null;
    };
    const mediaTurma = geralDe(rs);

    // acerto da turma em cada questão
    const stQ = {};
    rs.forEach((r) =>
      (r.detalhe || []).forEach((x) => {
        const s = (stQ[x.q] = stQ[x.q] || { ac: 0, tot: 0, esc: {} });
        s.tot++;
        if (x.acertou) s.ac++;
        else s.esc[x.escolhida] = (s.esc[x.escolhida] || 0) + 1;
      }),
    );
    const pctQ = (qid) => (stQ[qid] && stQ[qid].tot ? (stQ[qid].ac / stQ[qid].tot) * 100 : null);

    const F = {
      aluno: alunosL.some((a) => a.id === preAluno) ? preAluno : "",
      prova: "",
    };

    const kpi = (cor, icone, titulo, valor, sub) =>
      `<div class="estat" style="--cor:${cor}"><span class="bolha">${ico(icone)}</span><span><b>${titulo}</b><strong>${valor}</strong><small>${sub}</small></span></div>`;
    const cartao = (titulo, corpo, extra = "") =>
      `<section class="cartao ${extra}"><h3>${titulo}</h3>${corpo}</section>`;

    // ---- 1) Turma inteira, todas as provas ----
    function corpoTurma() {
      const linhas = alunosL.map((al) => {
        const r = rs.filter((x) => x.aluno_id === al.id);
        return { al, r, valor: geralDe(r) };
      });
      const abaixo = linhas.filter((l) => l.valor !== null && l.valor < 60).length;
      const comResp = linhas.filter((l) => l.r.length).length;
      const ordenados = [...linhas].sort(
        (a, b) => (b.valor ?? -1) - (a.valor ?? -1) || a.al.nome.localeCompare(b.al.nome),
      );

      const stUC = {};
      rs.forEach((r) => {
        const k = ucDe(atPor[r.atividade_id]);
        const s = (stUC[k] = stUC[k] || { ac: 0, tot: 0 });
        s.ac += r.acertos;
        s.tot += r.total;
      });
      const ucs = Object.entries(stUC)
        .map(([k, s]) => ({
          rot: k,
          valor: s.tot ? ((s.tot - s.ac) / s.tot) * 100 : 0,
          sub: `${s.tot - s.ac} erros em ${s.tot} questões`,
        }))
        .sort((a, b) => b.valor - a.valor);
      const piores = Object.entries(stQ)
        .filter(([q]) => qPor[q])
        .map(([q, s]) => ({ q: qPor[q], s, erro: ((s.tot - s.ac) / s.tot) * 100 }))
        .sort((a, b) => b.erro - a.erro || b.s.tot - a.s.tot)
        .slice(0, 5);

      const cel = (v) =>
        v === null
          ? '<span class="cel vazio-cel">—</span>'
          : `<span class="cel" style="--c:${corPct(v)}">${Math.round(v)}</span>`;
      const mapa = `<div class="monit-rolagem"><table class="mapa"><thead><tr><th>Aluno</th>${provas
        .map(
          (p) =>
            `<th><button type="button" class="mapa__col" data-prova="${p.id}" title="${esc(p.titulo)}">${esc(curto(semTeste(p.titulo).replace(/^(Prova|Atividade) /, "$1 "), 12))}</button></th>`,
        )
        .join("")}<th>Geral</th></tr></thead><tbody>${ordenados
        .map(
          (l) =>
            `<tr><td><button type="button" class="mapa__aluno" data-aluno="${l.al.id}">${esc(l.al.nome)}</button></td>${provas
              .map((p) => {
                const r = respDe(l.al.id, p.id);
                return `<td>${cel(r ? pctDe(r) : null)}</td>`;
              })
              .join("")}<td>${l.valor === null ? cel(null) : `<span class="cel geral" style="--c:${corPct(l.valor)}">${Math.round(l.valor)}</span>`}</td></tr>`,
        )
        .join("")}</tbody></table></div><small class="dica">Percentual de acertos de cada aluno em cada prova. Clique no nome do aluno ou no título da prova para filtrar.</small>`;

      return `<section class="estats">
          ${kpi("#0F7B6C", "grafico", "Acerto geral da turma", fmtPct(mediaTurma), `${rs.length} resposta(s) enviada(s)`)}
          ${kpi("#1F5FA8", "casos", "Provas com respostas", provas.length, "Múltipla escolha")}
          ${kpi("#D9962B", "alunos", "Alunos que responderam", `${comResp} <small>de ${alunosL.length}</small>`, "Pelo menos uma prova")}
          ${kpi(abaixo ? "#B3261E" : "#0F7B6C", "monitor", "Abaixo de 60%", abaixo, "Precisam de atenção")}
        </section>
        ${cartao("Acerto da turma em cada prova", graficoBarras(provas.map((p) => ({ rot: p.titulo, valor: mediaProva(p.id), dica: `${p.titulo}: ${fmtPct(mediaProva(p.id))} de acertos` }))), "gp-card")}
        ${cartao(`Todos os alunos (${alunosL.length})`, rankAlunos(ordenados.map((l) => ({ id: l.al.id, nome: l.al.nome, valor: l.valor, sub: l.r.length ? `${l.r.length} prova(s) feita(s)` : "Nenhuma prova respondida" })), mediaTurma))}
        ${cartao("Alunos × provas", mapa)}
        <div class="tres desemp-duas">
          ${cartao("Onde a turma mais erra", barrasH(ucs, { invertida: true }) + '<small class="dica">Percentual de questões erradas em cada unidade curricular.</small>')}
          ${cartao("Questões mais erradas", `<ol class="piores">${piores.map((p) => `<li><div class="piores__topo"><b style="color:var(--erro)">${fmtPct(p.erro)} erraram</b><small>${esc(curto(semTeste((atPor[p.q.atividade_id] || {}).titulo), 30))}</small></div><p>${esc(curto(p.q.enunciado, 130))}</p></li>`).join("")}</ol>`)}
        </div>`;
    }

    // ---- 2) Turma inteira, uma prova ----
    function corpoTurmaProva(a) {
      const r = rs.filter((x) => x.atividade_id === a.id);
      const valores = r.map(pctDe);
      const m = media(valores);
      const publico = alunosL.filter(al=>Turmas.inclui(a,al.id,D.matriculas));
      const itens = publico
        .map((al) => {
          const x = respDe(al.id, a.id);
          return {
            id: al.id,
            nome: al.nome,
            valor: x ? pctDe(x) : null,
            sub: x ? `${x.acertos} acerto(s) · ${x.total - x.acertos} erro(s) · nota ${fmtNota(x.nota)}` : "Não respondeu",
          };
        })
        .sort((x, y) => (y.valor ?? -1) - (x.valor ?? -1) || x.nome.localeCompare(y.nome));
      const questoes = qs.filter((q) => q.atividade_id === a.id);
      const linhasQ = questoes.map((q, i) => ({
        rot: `Q${i + 1} · ${curto(q.enunciado, 70)}`,
        valor: pctQ(q.id) ?? 0,
        sub: stQ[q.id] ? `${stQ[q.id].ac} de ${stQ[q.id].tot} alunos acertaram` : "Sem respostas",
      }));
      return `<section class="estats">
          ${kpi("#0F7B6C", "grafico", "Média da turma", fmtPct(m), semTeste(a.titulo))}
          ${kpi("#1F5FA8", "alunos", "Responderam", `${r.length} <small>de ${publico.length}</small>`, `${publico.length - r.length} ainda não responderam`)}
          ${kpi("#D9962B", "casos", "Maior acerto", fmtPct(Math.max(...valores)), "Melhor aluno da prova")}
          ${kpi("#B3261E", "monitor", "Menor acerto", fmtPct(Math.min(...valores)), "Quem mais precisa de apoio")}
        </section>
        ${cartao(`Todos os alunos nesta prova (${publico.length})`, rankAlunos(itens, m))}
        ${cartao("Acerto por questão", barrasH(linhasQ) + '<small class="dica">Quanto menor a barra, mais difícil foi a questão para a turma.</small>')}`;
    }

    // ---- 3) Um aluno, todas as provas ----
    function corpoAluno(al) {
      const meus = rs.filter((r) => r.aluno_id === al.id);
      if (!meus.length)
        return cartao(esc(al.nome), '<p class="vazio">Este aluno ainda não respondeu nenhuma prova ou atividade de múltipla escolha.</p>');
      const ordem = provas.filter((p) => meus.some((r) => r.atividade_id === p.id));
      const pontos = ordem.map((p) => {
        const r = respDe(al.id, p.id);
        return { rot: p.titulo, valor: pctDe(r), dica: `${p.titulo}: ${fmtPct(pctDe(r))} (${r.acertos}/${r.total})` };
      });
      const turma = ordem.map((p) => ({ rot: p.titulo, valor: mediaProva(p.id), dica: `Média da turma em ${p.titulo}: ${fmtPct(mediaProva(p.id))}` }));
      const geral = geralDe(meus);
      const melhor = pontos.reduce((m, p) => (p.valor > m.valor ? p : m)),
        pior = pontos.reduce((m, p) => (p.valor < m.valor ? p : m));
      const stUC = {};
      meus.forEach((r) => {
        const k = ucDe(atPor[r.atividade_id]);
        const s = (stUC[k] = stUC[k] || { ac: 0, tot: 0 });
        s.ac += r.acertos;
        s.tot += r.total;
      });
      const ucs = Object.entries(stUC)
        .map(([k, s]) => ({ rot: k, valor: s.tot ? (s.ac / s.tot) * 100 : 0, sub: `${s.ac} acertos em ${s.tot} questões` }))
        .sort((a, b) => a.valor - b.valor);
      const erradas = [];
      meus.forEach((r) =>
        (r.detalhe || []).forEach((x) => {
          if (!x.acertou && qPor[x.q]) erradas.push({ x, q: qPor[x.q], a: atPor[r.atividade_id] });
        }),
      );
      const alt = (q, i) =>
        i === null || i === undefined || q.alternativas[i] === undefined
          ? "—"
          : `${LETRAS[i]}) ${esc(curto(q.alternativas[i], 90))}`;
      return `<section class="estats">
          ${kpi("#0F7B6C", "grafico", "% de acertos", fmtPct(geral), `Turma: ${fmtPct(mediaTurma)}`)}
          ${kpi("#1F5FA8", "casos", "Provas feitas", `${ordem.length} <small>de ${provas.length}</small>`, "Múltipla escolha")}
          ${kpi("#D9962B", "alunos", "Melhor prova", fmtPct(melhor.valor), esc(curto(semTeste(melhor.rot), 24)))}
          ${kpi("#B3261E", "monitor", "Pior prova", fmtPct(pior.valor), esc(curto(semTeste(pior.rot), 24)))}
        </section>
        ${cartao("Evolução prova a prova", graficoLinhas([{ nome: al.nome.split(" ")[0], cor: "#003d85", pontos }, { nome: "Média da turma", cor: "#119a5b", pontos: turma }]), "gp-card")}
        <div class="tres desemp-duas">
          ${cartao("Dificuldade por unidade", barrasH(ucs) + '<small class="dica">Do pior para o melhor. As primeiras são as áreas que pedem reforço.</small>')}
          ${cartao("Resultado em cada prova", barrasH(ordem.map((p) => { const r = respDe(al.id, p.id); return { rot: semTeste(p.titulo), valor: pctDe(r), sub: `${r.acertos} acerto(s) · ${r.total - r.acertos} erro(s)` }; })))}
        </div>
        ${cartao(`Questões que errou (${erradas.length})`, erradas.length ? `<ol class="piores">${erradas.map((e) => `<li><div class="piores__topo"><b>${esc(curto(semTeste(e.a.titulo), 40))}</b><small>${esc(ucDe(e.a))}</small></div><p>${esc(curto(e.q.enunciado, 180))}</p><small>❌ Marcou: ${alt(e.q, e.x.escolhida)}<br>✅ Correta: ${alt(e.q, e.x.correta)}</small></li>`).join("")}</ol>` : '<p class="vazio">Nenhum erro registrado. 🎉</p>')}`;
    }

    // ---- 4) Um aluno, uma prova ----
    function corpoAlunoProva(al, a) {
      const r = respDe(al.id, a.id);
      if (!r)
        return cartao(`${esc(al.nome)} · ${esc(semTeste(a.titulo))}`, '<p class="vazio">Este aluno não respondeu esta prova.</p>');
      const todos = rs.filter((x) => x.atividade_id === a.id).map(pctDe).sort((x, y) => y - x);
      const pos = todos.findIndex((v) => v <= pctDe(r) + 1e-9) + 1;
      const alts = (q, x) =>
        `<ul class="alts-res">${q.alternativas
          .map((t, j) => {
            const cls = j === x.correta ? "certa" : j === x.escolhida ? "errada" : "";
            const marca = j === x.correta ? "✅" : j === x.escolhida ? "❌" : "";
            return `<li class="${cls}"><b>${LETRAS[j]}</b><span>${esc(t)}</span><i>${marca}${j === x.escolhida ? " marcou" : ""}</i></li>`;
          })
          .join("")}</ul>`;
      const cards = (r.detalhe || [])
        .map((x, i) => {
          const q = qPor[x.q];
          if (!q) return "";
          const t = pctQ(q.id);
          return `<article class="questao-res ${x.acertou ? "ok" : "erro"}"><div class="questao-res__topo"><b>Questão ${i + 1}</b><span class="sel ${x.acertou ? "ok" : "atr"}">${x.acertou ? "Acertou" : "Errou"}</span>${t === null ? "" : `<small>${fmtPct(t)} da turma acertou</small>`}</div><p>${esc(q.enunciado)}</p>${alts(q, x)}</article>`;
        })
        .join("");
      return `<section class="estats">
          ${kpi(corPctHex(pctDe(r)), "grafico", "% de acertos", fmtPct(pctDe(r)), `${r.acertos} de ${r.total} questões`)}
          ${kpi("#1F5FA8", "casos", "Nota", fmtNota(r.nota), semTeste(a.titulo))}
          ${kpi("#D9962B", "alunos", "Posição na turma", `${pos}º <small>de ${todos.length}</small>`, "Entre quem respondeu")}
          ${kpi("#7B4FB3", "monitor", "Média da turma", fmtPct(mediaProva(a.id)), "Nesta prova")}
        </section>
        <section class="cartao"><h3>Questão por questão</h3><div class="pilha">${cards}</div></section>`;
    }
    const corPctHex = (p) => (p >= 70 ? "#0F7B6C" : p >= 50 ? "#B8893B" : "#B3261E");

    // ---- Montagem, filtros e eventos ----
    function desenhar() {
      const al = alunosL.find((x) => x.id === F.aluno),
        pr = provas.find((x) => String(x.id) === String(F.prova));
      const corpo =
        al && pr ? corpoAlunoProva(al, pr)
        : al ? corpoAluno(al)
        : pr ? corpoTurmaProva(pr)
        : corpoTurma();
      const resumo = [al ? al.nome : "Todos os alunos", pr ? semTeste(pr.titulo) : "Todas as provas"].join(" · ");
      tela.innerHTML = `<div class="pagina desemp">${cab}
        <section class="cartao desemp-filtros">
          <label class="campo2"><span>Aluno</span><select id="f-aluno"><option value="">Todos os alunos</option>${alunosL.map((x) => `<option value="${x.id}" ${x.id === F.aluno ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></label>
          <label class="campo2"><span>Prova</span><select id="f-prova"><option value="">Todas as provas</option>${provas.map((x) => `<option value="${x.id}" ${String(x.id) === String(F.prova) ? "selected" : ""}>${esc(semTeste(x.titulo))}</option>`).join("")}</select></label>
          <div class="desemp-filtros__fim"><span class="sel ok">${esc(resumo)}</span>${F.aluno || F.prova ? '<button type="button" class="btn claro peq" id="f-limpar">Limpar filtros</button>' : ""}</div>
        </section>
        ${corpo}</div>`;
      document.getElementById("f-aluno").addEventListener("change", (e) => {
        F.aluno = e.target.value;
        history.replaceState(null, "", "#/desempenho/" + F.aluno + (grupo ? "/" + grupo : ""));
        desenhar();
      });
      document.getElementById("f-prova").addEventListener("change", (e) => {
        F.prova = e.target.value;
        desenhar();
      });
      const limpar = document.getElementById("f-limpar");
      if (limpar)
        limpar.addEventListener("click", () => {
          F.aluno = "";
          F.prova = "";
          history.replaceState(null, "", "#/desempenho/" + F.aluno + (grupo ? "/" + grupo : ""));
          desenhar();
        });
      montarLinhas();
      tela.querySelectorAll("[data-aluno]").forEach((b) =>
        b.addEventListener("click", () => {
          F.aluno = b.dataset.aluno;
          history.replaceState(null, "", "#/desempenho/" + F.aluno + (grupo ? "/" + grupo : ""));
          desenhar();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }),
      );
      tela.querySelectorAll("[data-prova]").forEach((b) =>
        b.addEventListener("click", () => {
          F.prova = b.dataset.prova;
          desenhar();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }),
      );
    }
    desenhar();
  }

  async function rotear() {
    const inicioRota = location.href;
    const escolha = !contexto || location.hash === "#/turmas";
    if (escolha) {
      menu("turmas");
      return Turmas.telaTurmas({tela, esc, professor:true, criarAtividade: turma => formAtividade(null,null,turma)});
    }
    if (contexto !== "geral") {
      try {
        const [grupos, membros] = await Promise.all([Turmas.listar(), Turmas.membros()]);
        if (location.href !== inicioRota) return;
        selecionada = grupos.find(t=>t.id===contexto);
        if (!selecionada) return location.replace("professor.html");
        integrantes = new Set(membros.filter(m=>m.turma_id===contexto).map(m=>m.aluno_id));
      } catch(e) { return falha(e); }
    }
    await abrirPagina();
    if (location.href !== inicioRota || !selecionada) return;
    tela.querySelector(".turma-atual")?.remove();
    tela.insertAdjacentHTML("afterbegin", `<div class="turma-atual">
      <strong>${esc(selecionada.nome)}</strong>
      <span>Código <b class="turma-codigo">${esc(selecionada.codigo)}</b></span>
      <a href="professor.html">Trocar turma</a>
    </div>`);
  }

  function abrirPagina() {
    const [, tipo = "", id] = location.hash.split("/");
    menu(tipo);
    if (tipo === "pacientes") return listaPacientes();
    if (tipo === "paciente" && id) return paciente(id);
    if (tipo === "casos") return listaCasos(id);
    if (tipo === "caso" && id) return caso(id);
    if (tipo === "ucs") return listaUCs();
    if (tipo === "uc" && id) return unidade(id);
    if (tipo === "alunos") return alunos();
    if (tipo === "desempenho")
      return desempenho(id || "",selecionada?.id || "");
    if (tipo === "monitoramento")
      return id ? monitoramentoAtividade(id) : monitoramentoLista();
    return inicio();
  }
  window.addEventListener("hashchange", () => {
    window.scrollTo(0, 0);
    rotear();
  });
  rotear();
})();
