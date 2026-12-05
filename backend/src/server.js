import express from 'express';

const app = express();
const PORTA = 3000;

// Middleware: transforma o JSON enviado no corpo da requisição em um objeto (req.body)
app.use(express.json());

// "Banco de dados" temporário: um array de objetos guardado na memória.
// Tudo é perdido quando o servidor reinicia (vamos resolver isso na Etapa 5).
const materias = [
  { id: 1, nome: 'Matemática' },
  { id: 2, nome: 'Português' },
];

// Contador para gerar ids únicos: começa em 3 porque 1 e 2 já existem
let proximoId = 3;

// Função reutilizável: diz se o nome recebido é um texto não vazio.
// Antes essa regra ficava escrita dentro do POST; agora PUT e POST usam a mesma.
function nomeEhValido(nome) {
  return typeof nome === 'string' && nome.trim() !== '';
}

app.get('/', (req, res) => {
  res.json({ mensagem: 'StudyFlow API funcionando!' });
});

// R do CRUD: lista todas as matérias
app.get('/materias', (req, res) => {
  res.json(materias);
});

// C do CRUD: cria uma nova matéria
app.post('/materias', (req, res) => {
  const nome = req.body?.nome;

  if (!nomeEhValido(nome)) {
    return res.status(400).json({ erro: 'O nome da matéria é obrigatório.' });
  }

  const novaMateria = { id: proximoId, nome: nome.trim() };
  proximoId++;
  materias.push(novaMateria);

  res.status(201).json(novaMateria);
});

// U do CRUD: atualiza o nome de uma matéria. O ":id" é um parâmetro da rota.
app.put('/materias/:id', (req, res) => {
  const id = Number(req.params.id); // o que vem na URL é texto: "3" vira 3
  const materia = materias.find((m) => m.id === id);

  if (!materia) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const nome = req.body?.nome;
  if (!nomeEhValido(nome)) {
    return res.status(400).json({ erro: 'O nome da matéria é obrigatório.' });
  }

  materia.nome = nome.trim();
  res.json(materia);
});

// D do CRUD: apaga uma matéria
app.delete('/materias/:id', (req, res) => {
  const id = Number(req.params.id);
  const indice = materias.findIndex((m) => m.id === id);

  if (indice === -1) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  materias.splice(indice, 1); // remove 1 item a partir da posição "indice"
  res.status(204).send(); // 204 = deu certo, sem conteúdo para devolver
});

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
