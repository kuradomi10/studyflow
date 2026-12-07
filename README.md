#  StudyFlow – Sistema de Gestão de Estudos

O **StudyFlow** é uma plataforma que ajuda estudantes a organizar a rotina de estudos, acompanhar o desempenho e se preparar melhor para provas. Ele atende dois públicos:

- **Estudantes do ensino regular**, que precisam controlar matérias, notas, trabalhos e prazos.
- **Vestibulandos**, que precisam acompanhar simulados, redações, conteúdos e a contagem regressiva até a prova.

**🌐 Acesse: [studyflow-66u1.onrender.com](https://studyflow-66u1.onrender.com)**: crie uma conta e experimente.
O site está no plano gratuito do Render: se ninguém acessou nos últimos 15 minutos, a primeira visita pode levar até 1 minuto para carregar.

>  Projeto em desenvolvimento: a Fase 1 está completa e publicada.

| Login | Cadastro com validação | Painel |
|---|---|---|
| ![Tela de login](docs/telas/1-login.jpg) | ![Cadastro mostrando erro de senhas diferentes](docs/telas/2-cadastro-validacao.jpg) | ![Painel com a contagem regressiva para o ENEM](docs/telas/3-painel.jpg) |

##  Funcionalidades

### Fase 1 – MVP

- [x] Cadastro e login de usuários
- [x] Cadastro de matérias
- [x] Conteúdos por matéria (checklist de tópicos para revisar)
- [x] Avaliações: provas, trabalhos, simulados e redações
- [x] Tarefas com prazo e prioridade
- [x] Metas com contagem regressiva (ex: "faltam 87 dias para o ENEM")
- [x] Registro do tempo de estudo
- [x] Calendário do mês com provas, avaliações, prazos e dias de estudo
- [x] Painel com gráficos: estudo da semana, média por matéria e evolução das notas

### Fase 2 – Cursinho

- [x] Perfis de acesso: aluno e administrador
- [x] Administrador cria cursos, módulos e aulas (com reordenação, rascunho e publicação)
- [x] Aluno assiste às aulas (vídeo do YouTube + texto) e acompanha o próprio progresso

### Fase 3 – Estudo com IA

- [ ] Aluno envia um arquivo da matéria (ex: PDF)
- [ ] O sistema gera resumo, flashcards e questões de múltipla escolha (a–e)

##  Tecnologias

| Camada | Tecnologia |
|---|---|
| Back-end | Node.js + Express (JavaScript), com limite de tentativas no login |
| Banco de dados | PostgreSQL: Neon em produção e PGlite (Postgres embutido) no desenvolvimento e nos testes |
| Front-end | React + Vite + React Router, com páginas carregadas sob demanda (lazy loading) |
| Gráficos | Recharts |
| Testes | Vitest + Supertest, rodando no GitHub Actions |
| Hospedagem | Render (site + API num só serviço) |
| Versionamento | Git + GitHub |

##  Arquitetura

```
Navegador ──▶ Servidor Express ──┬── /api/...  → API REST (JSON) ──SQL──▶ PostgreSQL
                                 └── /, /materias, /tarefas... → site React (frontend/dist)
```

Em produção um único servidor entrega o site e a API: sem CORS e com um endereço só.
No desenvolvimento, o Vite (porta 5173) repassa as chamadas `/api` para a API (porta 3000).

##  Backlog de ideias

Ideias novas entram aqui e só são desenvolvidas depois que o MVP estiver pronto.

- (vazio por enquanto)

##  Como executar

Pré-requisito: [Node.js](https://nodejs.org) 24 ou mais recente. **Não precisa instalar banco de dados**: no desenvolvimento a API usa o [PGlite](https://pglite.dev), um PostgreSQL completo que roda dentro do próprio Node (os dados ficam em `backend/dados/`).

São dois programas, cada um no seu terminal.

**1. API (back-end):**

```bash
cd backend
npm install
cp .env.example .env   # depois troque o JWT_SECRET por um valor aleatório
npm run dev
```

A API sobe em `http://localhost:3000/api`.

**2. Site (front-end):**

```bash
cd frontend
npm install
npm run dev
```

Abra `http://localhost:5173` no navegador e crie sua conta.

## 🚀 Publicação (deploy)

O projeto sobe como **um serviço no Render** + **um banco PostgreSQL no Neon**, ambos com plano gratuito. A configuração está em [`render.yaml`](render.yaml).

1. No [Neon](https://neon.tech), crie um projeto e copie a *connection string* (`postgresql://...`).
2. No [Render](https://render.com), escolha **New → Blueprint** e selecione este repositório.
3. Quando o Render pedir `DATABASE_URL`, cole a connection string do Neon.
   O `JWT_SECRET` é gerado automaticamente.
4. Para os e-mails (confirmação e senha), crie uma conta grátis no [Brevo](https://www.brevo.com), cadastre um remetente e uma chave de API, e preencha `BREVO_API_KEY` e `EMAIL_REMETENTE` no Render.
   Sem elas o site funciona, mas as contas novas entram sem confirmar o e-mail.
   Use uma chave **restrita** (só "E-mails transacionais"). Ela expira após 90 dias sem uso: se os e-mails pararem, gere outra.
5. Pronto: a cada push na `main`, o Render publica a versão nova.

As tabelas são criadas sozinhas na primeira execução. No plano gratuito do Render, o serviço "dorme" depois de 15 minutos sem uso, e a primeira visita seguinte leva cerca de um minuto para acordá-lo.

## 📁 Estrutura do projeto

```
studyflow/
├── backend/    ← API REST (Node.js + Express + PostgreSQL), com testes em backend/tests
├── frontend/   ← interface web (React + Vite)
├── docs/       ← imagens usadas neste README
└── render.yaml ← configuração da publicação no Render
```

## 🧪 Testes

```bash
cd backend
npm test
```

São **80 testes automatizados** (Vitest + Supertest):

- **Unitários** (`tests/unit`): funções de data e de tempo, incluindo ano bissexto, virada de ano e fuso horário.
- **Integração** (`tests/api`): a API inteira, como um cliente usaria. Cobrem validações, cálculos (média ponderada, resumo de estudo), ordenação e, principalmente, que **um usuário nunca acessa os dados de outro**.

Os testes usam um PostgreSQL (PGlite) **na memória**, que começa vazio e não toca nos dados reais. A cada push, o **GitHub Actions** roda todos eles automaticamente.

## 📡 Endpoints da API

Todas as rotas começam com **`/api`** (ex: `POST /api/auth/login`).

| Método | Rota | Login? | Descrição |
|---|---|---|---|
| POST | `/auth/cadastro` | não | Cria um usuário (`nome`, `email`, `senha` com 8+ caracteres, letra e número) e envia o e-mail de confirmação |
| POST | `/auth/login` | não | Devolve um token JWT válido por 1 dia (403 `EMAIL_NAO_CONFIRMADO` se faltar confirmar) |
| POST | `/auth/confirmar-email` | não | Confirma o e-mail com o `token` do link e já devolve o login |
| POST | `/auth/reenviar-confirmacao` | não | Manda o link de confirmação de novo (no máximo 1 por minuto) |
| POST | `/auth/esqueci-senha` | não | Manda um link para criar uma senha nova (vale 1 hora) |
| POST | `/auth/redefinir-senha` | não | Troca a senha com o `token` do link e encerra as sessões abertas |
| GET | `/auth/eu` | sim | Dados do usuário logado |
| GET | `/materias` | sim | Lista as matérias do usuário |
| GET | `/materias/:id` | sim | Uma matéria só |
| POST | `/materias` | sim | Cria uma matéria (`nome`) |
| PUT | `/materias/:id` | sim | Renomeia uma matéria |
| DELETE | `/materias/:id` | sim | Apaga uma matéria (e as avaliações dela) |
| GET | `/avaliacoes` | sim | Lista as avaliações (filtro opcional `?materia_id=`) |
| POST | `/avaliacoes` | sim | Cria uma avaliação (ver campos abaixo) |
| PUT | `/avaliacoes/:id` | sim | Substitui os dados de uma avaliação |
| DELETE | `/avaliacoes/:id` | sim | Apaga uma avaliação |
| GET | `/conteudos` | sim | Lista os conteúdos (filtros opcionais `?materia_id=` e `?revisado=true\|false`) |
| POST | `/conteudos` | sim | Cria um conteúdo (`materia_id`, `titulo`) |
| PATCH | `/conteudos/:id` | sim | Atualiza só o que for enviado (`titulo` e/ou `revisado`) |
| DELETE | `/conteudos/:id` | sim | Apaga um conteúdo |
| GET | `/metas` | sim | Lista as metas com `dias_restantes` e `status` (`futura`, `hoje` ou `encerrada`) |
| GET | `/metas/proxima` | sim | A próxima prova que ainda não passou (ou `null`) |
| POST | `/metas` | sim | Cria uma meta (`titulo`, `data_prova`; opcionais: `curso`, `instituicao`, `nota_corte`) |
| PATCH | `/metas/:id` | sim | Atualiza só os campos enviados (`null` apaga um campo opcional) |
| DELETE | `/metas/:id` | sim | Apaga uma meta |
| GET | `/tarefas` | sim | Lista as tarefas, pendentes e mais urgentes primeiro. Filtros: `?periodo=atrasadas\|hoje\|semana`, `?prioridade=`, `?concluida=`, `?materia_id=` |
| POST | `/tarefas` | sim | Cria uma tarefa (`titulo`; opcionais: `descricao`, `prazo`, `prioridade`, `materia_id`) |
| PATCH | `/tarefas/:id` | sim | Atualiza só os campos enviados (ex: `{"concluida": true}`) |
| DELETE | `/tarefas/:id` | sim | Apaga uma tarefa |
| GET | `/sessoes` | sim | Lista as sessões de estudo. Filtros: `?materia_id=`, `?de=`, `?ate=` |
| GET | `/sessoes/resumo` | sim | Tempo total, por matéria e por dia (padrão: últimos 7 dias; aceita `?de=` e `?ate=`) |
| POST | `/sessoes` | sim | Registra uma sessão (`duracao_minutos`; opcionais: `data`, `materia_id`, `observacao`) |
| PATCH | `/sessoes/:id` | sim | Atualiza só os campos enviados |
| DELETE | `/sessoes/:id` | sim | Apaga uma sessão |
| GET | `/calendario` | sim | Tudo o que acontece no mês (metas, avaliações, tarefas e estudo). `?mes=AAAA-MM`, padrão: mês atual |
| GET | `/desempenho` | sim | Por matéria: média ponderada, melhor e pior resultado, e progresso dos conteúdos |
| GET | `/cursos` | sim | Cursos publicados, com o progresso do aluno (`total_aulas`, `aulas_concluidas`, `percentual`) |
| GET | `/cursos/:id` | sim | Curso com módulos e aulas em ordem, marcando as concluídas |
| GET | `/aulas/:id` | sim | Aula para assistir (texto, vídeo do YouTube), com `anterior_id` e `proxima_id` |
| PUT / DELETE | `/aulas/:id/concluida` | sim | Marca / desmarca a aula como concluída |

**Rotas do administrador** (`/admin/...`, exigem papel `admin`; aluno recebe 403):

| Método | Rota | Descrição |
|---|---|---|
| GET / POST | `/admin/cursos` | Lista todos os cursos (com totais) / cria um curso (`titulo`, `descricao?`, `publicado?`; nasce como rascunho) |
| GET / PATCH / DELETE | `/admin/cursos/:id` | Curso completo para editar / altera / apaga com tudo dentro |
| GET | `/admin/cursos/:id/alunos` | Quem está fazendo o curso e quanto avançou |
| POST | `/admin/cursos/:id/modulos` | Novo módulo no fim do curso (`titulo`) |
| PATCH / DELETE | `/admin/modulos/:id` | Renomeia, muda a `ordem` ou apaga |
| POST | `/admin/modulos/:id/aulas` | Nova aula (`titulo`, `conteudo?`, `video?` = link do YouTube, `duracao_minutos?`) |
| PATCH / DELETE | `/admin/aulas/:id` | Altera (null apaga um campo opcional) ou apaga |

**Como virar administrador:** não existe tela para isso, de propósito (ninguém consegue se promover pelo site). Crie a conta normalmente e depois:
- no desenvolvimento: `cd backend && npm run tornar-admin -- seu@email.com`
- em produção: no **SQL Editor do Neon**, rode `UPDATE usuarios SET papel = 'admin' WHERE email = 'seu@email.com';`

Rotas com login exigem o cabeçalho `Authorization: Bearer <token>`.

Exemplo de avaliação (serve para prova, trabalho, simulado e redação):

```json
{
  "materia_id": 1,
  "tipo": "simulado",
  "titulo": "Simulado ENEM",
  "valor_obtido": 30,
  "valor_maximo": 45,
  "peso": 1,
  "data": "2026-12-01"
}
```

`tipo` aceita `prova`, `trabalho`, `simulado` ou `redacao`. O `peso` é opcional (padrão 1). A API calcula o `percentual` de cada avaliação.

## 🔐 Segurança

- Senhas guardadas apenas como hash **bcrypt**, nunca em texto puro
- Autenticação com **JWT**; o segredo fica no `.env`, que não vai para o GitHub
- Consultas SQL com parâmetros, protegendo contra **SQL Injection**
- **Confirmação de e-mail**: a conta só entra depois de clicar no link enviado (via API do Brevo)
- **Recuperação de senha** por link de uso único que expira em 1 hora; ao trocar a senha, todas as sessões abertas são encerradas e o dono recebe um aviso
- Os links guardam só o **hash SHA-256** do token no banco: quem ler o banco não consegue usá-los
- Respostas iguais para e-mail existente ou não em "esqueci a senha", para não revelar quem tem conta
- Senha com no mínimo 8 caracteres, com letra e número (conferida no front e na API)
- **Limite de tentativas** no login e no cadastro (20 a cada 15 minutos por IP), contra quem tenta adivinhar senhas
- Em produção, segredo e endereço do banco ficam nas variáveis de ambiente do Render, fora do código
- Cada usuário só enxerga e altera os próprios dados
- Perfis de acesso: rotas de administrador conferem o papel **no banco** a cada pedido (rebaixar alguém corta o acesso na hora)
- Vídeos: o banco guarda só o código do vídeo do YouTube, nunca um link qualquer; o player é montado pelo site
