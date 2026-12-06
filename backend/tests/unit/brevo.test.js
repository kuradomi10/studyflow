// Confere o pedido enviado à API do Brevo, sem enviar nada de verdade:
// o fetch é trocado por um "dublê" que só anota o que recebeu.
import { describe, it, expect, beforeAll, vi } from 'vitest';

let email;
const fetchFalso = vi.fn(async () => new Response('{"messageId":"x"}', { status: 201 }));

beforeAll(async () => {
  vi.stubEnv('BREVO_API_KEY', 'chave-falsa');
  vi.stubEnv('EMAIL_REMETENTE', 'remetente@exemplo.com');
  vi.stubEnv('APP_URL', 'https://studyflow.exemplo.com/');
  vi.stubGlobal('fetch', fetchFalso);
  email = await import('../../src/servicos/email.js');
});

describe('envio pelo Brevo', () => {
  it('usa a API HTTP com a chave no cabeçalho e o link do site certo', async () => {
    expect(email.modoEmail).toBe('brevo');
    await email.enviarConfirmacao({ para: 'ana@teste.com', nome: 'Ana <b>', token: 'abc' });

    const [url, opcoes] = fetchFalso.mock.calls[0];
    const corpo = JSON.parse(opcoes.body);

    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(opcoes.headers['api-key']).toBe('chave-falsa');
    expect(corpo.sender).toEqual({ name: 'StudyFlow', email: 'remetente@exemplo.com' });
    expect(corpo.to).toEqual([{ email: 'ana@teste.com', name: 'Ana <b>' }]);
    expect(corpo.htmlContent).toContain('https://studyflow.exemplo.com/confirmar-email?token=abc');
    // O nome entra no HTML "escapado": não vira código
    expect(corpo.htmlContent).toContain('Ana &lt;b&gt;');
  });

  it('acusa erro se o Brevo recusar (ex: chave errada)', async () => {
    fetchFalso.mockResolvedValueOnce(new Response('{"message":"Key not found"}', { status: 401 }));
    await expect(email.enviarRedefinicao({ para: 'a@b.com', nome: 'A', token: 't' })).rejects.toThrow('401');
  });
});
