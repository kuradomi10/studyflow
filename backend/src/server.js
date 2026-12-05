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

  // Validação: o nome precisa ser um texto e não pode estar vazio
  if (typeof nome !== 'string' || nome.trim() === '') {
    return res.status(400).json({ erro: 'O nome da matéria é obrigatório.' });
  }

  const novaMateria = { id: proximoId, nome: nome.trim() };
  proximoId++;
  materias.push(novaMateria);

  res.status(201).json(novaMateria);
});

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
