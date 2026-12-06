#  StudyFlow – Sistema de Gestão de Estudos

O **StudyFlow** é uma plataforma que ajuda estudantes a organizar a rotina de estudos, acompanhar o desempenho e se preparar melhor para provas. Ele atende dois públicos:

- **Estudantes do ensino regular**, que precisam controlar matérias, notas, trabalhos e prazos.
- **Vestibulandos**, que precisam acompanhar simulados, redações, conteúdos e a contagem regressiva até a prova.

>  Projeto em desenvolvimento.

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

- [ ] Perfis de acesso: aluno e administrador
- [ ] Administrador cria cursos, módulos e aulas
- [ ] Aluno acompanha o próprio progresso nas aulas

### Fase 3 – Estudo com IA

- [ ] Aluno envia um arquivo da matéria (ex: PDF)
- [ ] O sistema gera resumo, flashcards e questões de múltipla escolha (a–e)

##  Tecnologias

| Camada | Tecnologia |
|---|---|
| Back-end | Node.js + Express (JavaScript) |
| Banco de dados | SQLite (desenvolvimento) e PostgreSQL (produção) |
| Front-end | React + Vite |
| Gráficos | Recharts |
| Testes | Vitest + Supertest, rodando no GitHub Actions |
| Versionamento | Git + GitHub |

##  Arquitetura

```
Front-end (React)  ──HTTP/JSON──▶  Back-end (API Express)  ──SQL──▶  Banco de dados
```

##  Backlog de ideias

Ideias novas entram aqui e só são desenvolvidas depois que o MVP estiver pronto.

- (vazio por enquanto)

##  Como executar

Pré-requisito: [Node.js](https://nodejs.org) 22.13 ou mais recente (o banco usa o SQLite embutido no Node).

São dois programas, cada um no seu terminal.

**1. API (back-end):**

```bash
cd backend
npm install
cp .env.example .env   # depois troque o JWT_SECRET por um valor aleatório
npm run dev
```

A API sobe em `http://localhost:3000`.

**2. Site (front-end):**

```bash
cd frontend
npm install
npm run dev
```

Abra `http://localhost:5173` no navegador e crie sua conta.

## 📁 Estrutura do projeto

```
studyflow/
├── backend/    ← API REST (Node.js + Express + SQLite), com testes em backend/tests
├── frontend/   ← interface web (React + Vite)
└── docs/       ← imagens usadas neste README
```

## 🧪 Testes

```bash
cd backend
npm test
```

São **55 testes automatizados** (Vitest + Supertest):

- **Unitários** (`tests/unit`): funções de data e de tempo, incluindo ano bissexto, virada de ano e fuso horário.
- **Integração** (`tests/api`): a API inteira, como um cliente usaria. Cobrem validações, cálculos (média ponderada, resumo de estudo), ordenação e, principalmente, que **um usuário nunca acessa os dados de outro**.

Os testes usam um banco **na memória**, que começa vazio e não toca nos dados reais. A cada push, o **GitHub Actions** roda todos eles automaticamente.

## 📡 Endpoints da API

| Método | Rota | Login? | Descrição |
|---|---|---|---|
| POST | `/auth/cadastro` | não | Cria um usuário (`nome`, `email`, `senha` com 8+ caracteres) |
| POST | `/auth/login` | não | Devolve um token JWT válido por 1 dia |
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
- Consultas SQL com parâmetros (`?`), protegendo contra **SQL Injection**
- Cada usuário só enxerga e altera os próprios dados
