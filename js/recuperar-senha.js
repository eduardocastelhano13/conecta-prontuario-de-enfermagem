(() => {
  const solicitar = document.getElementById("solicitar");
  const redefinir = document.getElementById("redefinir");
  const titulo = document.getElementById("titulo");
  const status = document.getElementById("status");
  const informar = (mensagem, tipo = "") => {
    status.textContent = mensagem;
    status.className = "auth-msg " + tipo;
  };

  const retorno = new URL(location.href);
  const fragmento = new URLSearchParams(retorno.hash.slice(1));
  const voltouDoEmail = retorno.searchParams.has("error") ||
    retorno.searchParams.has("error_code") || Boolean(retorno.hash);
  const access_token = fragmento.get("access_token");
  const refresh_token = fragmento.get("refresh_token");
  const linkDeRecuperacao = fragmento.get("type") === "recovery" &&
    !fragmento.has("error") && !fragmento.has("error_code") &&
    !retorno.searchParams.has("error") && !retorno.searchParams.has("error_code");
  retorno.search = "";
  retorno.hash = "";
  if (voltouDoEmail) history.replaceState(null, "", retorno.href);

  if (!window.supabase) {
    informar("Não foi possível carregar a recuperação. Recarregue a página e tente novamente.", "erro");
    return;
  }

  // A sessão do link fica somente nesta página e separada da sessão de login.
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      detectSessionInUrl: false,
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const linkInvalido = () => {
    titulo.textContent = "Recuperar senha";
    redefinir.hidden = true;
    redefinir.reset();
    solicitar.hidden = false;
    informar("Este link é inválido ou expirou. Peça um novo abaixo.", "erro");
  };

  solicitar.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const email = document.getElementById("email").value.trim().toLowerCase();
    if (/@(?:alunos|professores)\.conecta\.app$/.test(email)) {
      informar("Contas com RA precisam de ajuda do professor ou da coordenação para redefinir a senha.", "erro");
      return;
    }

    const botao = solicitar.querySelector("button");
    botao.disabled = true;
    informar("Solicitando link…");
    try {
      const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: retorno.href });
      if (error) throw error;
      informar("Se houver uma conta com esse e-mail, você receberá um link. Confira também a pasta de spam.", "ok");
    } catch (erro) {
      informar(
        erro?.status === 429
          ? "Muitas tentativas. Aguarde alguns minutos e tente de novo."
          : "Não foi possível solicitar o link agora. Tente de novo em instantes.",
        "erro",
      );
    } finally {
      botao.disabled = false;
    }
  });

  const abrirRecuperacao = async () => {
    if (!voltouDoEmail) {
      solicitar.hidden = false;
      return;
    }
    if (!linkDeRecuperacao || !access_token || !refresh_token) {
      linkInvalido();
      return;
    }
    informar("Verificando o link…");
    try {
      const { data, error } = await db.auth.setSession({ access_token, refresh_token });
      if (error || !data.session) {
        linkInvalido();
        return;
      }
      titulo.textContent = "Definir nova senha";
      informar("");
      redefinir.hidden = false;
      document.getElementById("nova-senha").focus();
    } catch {
      linkInvalido();
    }
  };

  redefinir.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (redefinir.hidden) return;
    const senha = document.getElementById("nova-senha").value;
    const confirma = document.getElementById("confirmar-senha").value;
    if (senha.length < 8 || senha !== confirma) {
      informar("Use pelo menos 8 caracteres e confirme a mesma senha nos dois campos.", "erro");
      return;
    }

    const botao = redefinir.querySelector("button");
    botao.disabled = true;
    informar("Salvando nova senha…");
    try {
      const { error } = await db.auth.updateUser({ password: senha });
      if (error) throw error;
      redefinir.reset();
      redefinir.hidden = true;
      titulo.textContent = "Senha redefinida";
      informar("A senha foi atualizada. Volte ao login para entrar.", "ok");
      await db.auth.signOut({ scope: "local" }).catch(() => {});
    } catch (erro) {
      if (erro?.code === "session_not_found" || erro?.name === "AuthSessionMissingError" || erro?.status === 401) {
        linkInvalido();
        return;
      }
      const mensagens = {
        weak_password: "Escolha uma senha mais forte e tente de novo.",
        same_password: "Escolha uma senha diferente da anterior.",
      };
      informar(mensagens[erro?.code] || "Não foi possível salvar a senha. Tente de novo ou solicite outro link.", "erro");
    } finally {
      botao.disabled = false;
    }
  });

  abrirRecuperacao();
})();
