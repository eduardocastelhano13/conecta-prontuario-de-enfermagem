<div align="center">
  <img src="assets/logo.png" alt="Logo CONECTA" width="180">

  <h1>CONECTA</h1>
  <h3>Prontuário Digital de Enfermagem</h3>
  <p>Tecnologia e educação conectadas para transformar a aprendizagem.</p>

  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5">
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL">

  <p><strong>Projeto integrador — Programador Web × Enfermagem | Senac</strong></p>
</div>

---

## 🎯 Sobre o projeto

O CONECTA é uma aplicação web educacional que aproxima a tecnologia da formação em enfermagem, centralizando casos clínicos simulados e registros de atividades em um ambiente digital.

### O problema

Informações dispersas em cadernos, documentos e mensagens podem dificultar a organização e o acompanhamento de atividades práticas.

### A solução

Uma plataforma com ambientes específicos para alunos e professores, permitindo organizar casos simulados, registrar atividades e consultar informações de apoio ao aprendizado.

## 🚀 Funcionalidades

| Módulo | Recursos |
| --- | --- |
| Autenticação | Cadastro, login e controle de acesso por perfil |
| Aluno | Painel, acompanhamento de casos e registro de atividades |
| Professor | Painel e gerenciamento de casos clínicos (em desenvolvimento) |
| Turmas | Criação, matrícula por código, distribuição de tarefas e acompanhamento por turma |
| Medicamentos | Busca local em português e consultas opcionais a bases externas |

## Turmas e atividades

Após o login ou o cadastro, a página de escolha de turma aparece antes dos painéis. Ela consulta apenas o perfil e as turmas disponíveis para aquela conta.

1. **Professor** — use **Criar turma**, informe o nome e compartilhe o nome e o código gerado. Selecione **Gerenciar turma** para abrir o painel.
2. **Aluno** — na primeira matrícula, abra **Primeiro acesso? Usar código do professor** e confirme o código de 12 caracteres. Depois, digite ou escolha o nome da turma e clique em **Entrar na turma**. Nos próximos acessos, basta o nome. Para turmas com nomes iguais, confirme pelo código.
3. **Trocar turma** — a opção no menu de ambos os painéis retorna à tela de seleção. Cada aba mantém a turma escolhida ao atualizar a página. Sair da conta limpa a seleção.
4. **Atividades** — o professor pode publicar para a turma selecionada, um de seus integrantes ou todos os alunos do sistema. O público fica fixo após a publicação. O menu **Desempenho** exibe o acompanhamento da turma selecionada.

Quem entrar depois também verá as atividades anteriores daquela turma. Atividades gerais e lembretes gerais aparecem em todas as turmas. Atividades individuais acompanham o aluno nas turmas das quais ele participa. Pacientes e casos clínicos permanecem no cadastro compartilhado.

Em outra instalação que já tenha o esquema do CONECTA e as notificações, aplique [turmas.sql](database/turmas.sql) uma única vez antes de atualizar os painéis. A migração guarda uma cópia das atividades e das políticas do esquema público em `conecta_interno`. Faça um backup completo do ambiente antes de migrar.

## Recuperação de senha

Alunos e professores usam e-mail e senha para criar conta e entrar. Se a confirmação de e-mail estiver ativada no Supabase, é necessário abrir o link enviado antes de fazer login. O envio para pessoas fora da equipe do projeto depende da configuração de SMTP personalizado.

Contas antigas criadas com RA mantêm seu endereço interno (por exemplo, `123@alunos.conecta.app`); mudar o formulário não altera o e-mail dessas contas. Para usar um endereço real e recuperar a senha por e-mail, peça à administração que atualize o endereço no Supabase Auth.

Na tela de login, o botão de recuperação orienta alunos a procurar o professor e professores a procurar a coordenação. A página de recuperação por e-mail fica disponível por acesso direto. Para configurá-la, siga os passos abaixo.


1. Publique ou sirva o projeto por HTTP(S). Em **Authentication → URL Configuration → Redirect URLs**, adicione a URL completa de `pages/recuperar-senha.html` no seu site. Para um teste local na porta 5500, adicione `http://localhost:5500/pages/recuperar-senha.html`.
2. Em **Authentication → Email Templates → Reset password**, use o link padrão `{{ .ConfirmationURL }}`. Para enviar a usuários fora da equipe do projeto, configure SMTP personalizado no Supabase.
3. Abra `pages/recuperar-senha.html`, solicite o link com o e-mail cadastrado e abra a mensagem para definir a nova senha. Teste entrando com a nova senha.

Contas antigas com endereços internos de RA precisam de recuperação assistida pela escola. Contas que entram pelo Google podem recuperar o acesso pelo próprio Google.

## Notificações

O projeto inclui uma central de notificações para atividades, provas, casos clínicos e lembretes. A configuração e as limitações estão descritas em [README_NOTIFICACOES.md](docs/README_NOTIFICACOES.md).

## Arquitetura

```mermaid
flowchart LR
    A[Aluno e professor] --> B[Interface web]
    B --> C[Supabase Auth]
    B --> D[(PostgreSQL)]
    B --> E[Supabase Storage]
    B --> F[Edge Function]
    F --> G[APIs de medicamentos]
    F --> D
```

## 🛠️ Arquitetura e tecnologias

| Camada | Tecnologia |
| --- | --- |
| Front-end | HTML, CSS e JavaScript |
| Autenticação | Supabase Auth |
| Banco de dados | PostgreSQL |
| Armazenamento | Supabase Storage |
| Funções de servidor | Supabase Edge Functions |
| Integrações | medicamentos.api.br e openFDA |

## 📂 Estrutura do projeto

```text
├── index.html
├── pages/
├── css/
├── js/
├── database/
├── supabase/functions/
├── assets/
└── docs/
```

Consulte a [documentação do projeto](docs/Documentação.docx). Edite os estilos em `css/`, os scripts em `js/` e as telas internas em `pages/`. Mantenha o login na raiz para preservar os caminhos relativos.

## ⚙️ Como executar

1. Prepare um projeto Supabase com o esquema base do CONECTA. O script inicial completo não está presente neste repositório; os scripts complementares estão em `database/`.
2. Configure `js/config.js` com a URL e a chave publicável do seu próprio projeto. Nunca use a chave `service_role` no navegador; revise as políticas RLS antes de disponibilizar o sistema.
3. Aplique os scripts complementares de acordo com as dependências do esquema, incluindo `database/professor.sql` e `database/notificacoes.sql`.
4. Abra `index.html` com Live Server. Use um ambiente de testes e dados fictícios.

### Integração de medicamentos (opcional)

1. Execute `database/medicamentos.sql`.
2. Obtenha uma chave junto ao provedor medicamentos.api.br.
3. Publique a Edge Function `buscar-medicamentos`, disponível em `supabase/functions/buscar-medicamentos/index.ts`.
4. Configure `MEDICAMENTOS_API_KEY` nos Secrets das Edge Functions, nunca no front-end.

A consulta local funciona em português. A integração openFDA disponibiliza informações resumidas em inglês. As consultas externas são armazenadas em cache por 30 dias na tabela `medicamentos_cache`; consulte o provedor para os limites atuais.

## 🔒 Privacidade e finalidade

O CONECTA é um projeto educacional. Não substitui prontuários clínicos oficiais nem orientação médica. Utilize somente dados fictícios em demonstrações e nunca publique credenciais privadas ou dados pessoais de pacientes.

## 🤝 Projeto integrador

**Desenvolvido por Eduardo Castelhano.**

Projeto integrador realizado no contexto da parceria entre os cursos de Programador Web e Enfermagem do Senac.

---

<div align="center">
  <strong>CONECTA — Educação, tecnologia e colaboração.</strong>
</div>
