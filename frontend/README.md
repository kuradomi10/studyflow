# StudyFlow – Front-end

Interface web do StudyFlow, feita com **React + Vite**.

```bash
npm install
npm run dev     # abre em http://localhost:5173 (a API precisa estar ligada na porta 3000)
npm run lint    # confere o código com o Oxlint
npm run build   # gera a versão de produção na pasta dist/
```

## Organização

```
src/
├── main.jsx               ← ponto de entrada
├── App.jsx                ← rotas (qual URL mostra qual página)
├── index.css              ← estilos e cores (variáveis CSS)
├── services/api.js        ← única porta de comunicação com a API (envia o token, trata erros)
├── contexts/
│   ├── AuthContext.jsx    ← guarda quem está logado; entrar, cadastrar e sair
│   └── useAuth.js         ← hook para qualquer tela acessar o login
├── components/Rotas.jsx   ← RotaProtegida (só logado) e RotaPublica (só deslogado)
└── pages/                 ← Login, Cadastro e Painel
```

Durante o desenvolvimento, o Vite repassa os pedidos feitos para `/api/...` para a API em `http://localhost:3000` (ver `vite.config.js`).
