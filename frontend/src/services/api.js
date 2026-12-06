// Ponto ÚNICO de comunicação com a API.
// Todas as telas usam chamarApi(), então regras como "enviar o token"
// e "tratar erros" ficam escritas em um lugar só.

const CHAVE_DO_TOKEN = 'studyflow:token';

// O token fica no localStorage do navegador para o login sobreviver a um F5.
// Atenção (segurança): qualquer script rodando na página consegue ler o
// localStorage. Por isso o React escapa todo texto exibido (proteção contra XSS)
// e nunca usamos dangerouslySetInnerHTML com dados do usuário.
export const lerToken = () => localStorage.getItem(CHAVE_DO_TOKEN);
export const salvarToken = (token) => localStorage.setItem(CHAVE_DO_TOKEN, token);
export const apagarToken = () => localStorage.removeItem(CHAVE_DO_TOKEN);

// Erro com a mensagem amigável que a API mandou, o código HTTP
// e, às vezes, um código de situação (ex: 'EMAIL_NAO_CONFIRMADO')
export class ErroApi extends Error {
  constructor(mensagem, status, codigo) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}

export const EVENTO_SESSAO_EXPIRADA = 'studyflow:sessao-expirada';

const SEM_CONEXAO = 'Não foi possível conectar ao servidor. Verifique se a API está ligada.';

// Exemplo: await chamarApi('/materias', { metodo: 'POST', corpo: { nome: 'Química' } })
export async function chamarApi(caminho, { metodo = 'GET', corpo } = {}) {
  const cabecalhos = {};
  if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';

  const token = lerToken();
  if (token) cabecalhos.Authorization = `Bearer ${token}`;

  let resposta;
  try {
    // "/api" é repassado para a API pelo proxy do Vite (ver vite.config.js)
    resposta = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ErroApi(SEM_CONEXAO, 0);
  }

  if (resposta.status === 204) return null; // sucesso sem conteúdo (ex: DELETE)

  const dados = await resposta.json().catch(() => null);

  // 401 com token salvo = a sessão venceu (o token dura 1 dia).
  // Apaga o token e avisa o app, que volta para a tela de login.
  if (resposta.status === 401 && token) {
    apagarToken();
    window.dispatchEvent(new Event(EVENTO_SESSAO_EXPIRADA));
  }

  if (!resposta.ok) {
    // Sem corpo JSON num erro 5xx = o proxy não alcançou a API
    if (!dados && resposta.status >= 500) throw new ErroApi(SEM_CONEXAO, resposta.status);
    throw new ErroApi(dados?.erro ?? 'Algo deu errado. Tente novamente.', resposta.status, dados?.codigo);
  }
  return dados;
}
