// Envio de e-mails do StudyFlow.
//
// Três modos, escolhidos pelas variáveis de ambiente:
// - "brevo":     BREVO_API_KEY definida → envia de verdade pela API HTTP do Brevo.
//                (O plano grátis do Render bloqueia o envio por SMTP, as portas 25/465/587;
//                 uma API HTTP usa a porta 443, que é liberada.)
// - "console":   desenvolvimento e testes → não envia nada; mostra o link no terminal
//                e guarda o e-mail numa "caixa de saída" na memória (os testes leem dela).
// - "desligado": produção SEM chave do Brevo → não dá para enviar. As contas novas
//                já nascem confirmadas, para o site continuar funcionando.

export const modoEmail = process.env.BREVO_API_KEY
  ? 'brevo'
  : process.env.NODE_ENV === 'production'
    ? 'desligado'
    : 'console';

export const emailAtivo = modoEmail !== 'desligado';

// Endereço do site, usado nos links dos e-mails.
// O Render preenche RENDER_EXTERNAL_URL sozinho (ex: https://studyflow-66u1.onrender.com).
// Usar uma variável fixa, e não o cabeçalho "Host" do pedido, impede que alguém
// forje um pedido para gerar links apontando para um site falso.
export const urlDoSite = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(
  /\/$/,
  '',
);

const caixaDeSaida = [];

// Só para os testes: os e-mails "enviados" no modo console
export const emailsEnviados = () => caixaDeSaida;

// Evita que um nome como "<script>" vire código dentro do HTML do e-mail
function escaparHtml(texto) {
  return String(texto).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

async function enviar({ para, nome, assunto, texto, html, link }) {
  if (modoEmail === 'console') {
    caixaDeSaida.push({ para, assunto, texto, link });
    if (process.env.NODE_ENV !== 'test') {
      console.log(`\n📧 [e-mail não enviado: modo desenvolvimento]\n   Para: ${para}\n   Assunto: ${assunto}\n   Link: ${link ?? '(sem link)'}\n`);
    }
    return;
  }
  if (modoEmail === 'desligado') return;

  const resposta = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'StudyFlow', email: process.env.EMAIL_REMETENTE },
      to: [{ email: para, name: nome }],
      subject: assunto,
      textContent: texto,
      htmlContent: html,
    }),
  });
  if (!resposta.ok) {
    // Não mostra a chave nem detalhes ao aluno; só registra no log do servidor
    throw new Error(`Brevo respondeu ${resposta.status}: ${await resposta.text()}`);
  }
}

// Monta um e-mail simples, com um botão (que funciona na maioria dos programas de e-mail)
function modelo({ nome, paragrafos, textoBotao, link, rodape }) {
  const corpo = paragrafos.map((p) => `<p style="margin:0 0 16px">${p}</p>`).join('');
  const botao = link
    ? `<p style="margin:24px 0"><a href="${link}" style="background:#4f46e5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${textoBotao}</a></p>
       <p style="margin:0 0 16px;font-size:13px;color:#6b7085">Se o botão não funcionar, copie este endereço no navegador:<br>${link}</p>`
    : '';
  return `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;color:#1f2333;line-height:1.5">
  <h2 style="color:#4f46e5">StudyFlow</h2>
  <p style="margin:0 0 16px">Olá, ${escaparHtml(nome)}!</p>
  ${corpo}${botao}
  <p style="font-size:13px;color:#6b7085">${rodape}</p>
</div>`;
}

export function enviarConfirmacao({ para, nome, token }) {
  const link = `${urlDoSite}/confirmar-email?token=${token}`;
  return enviar({
    para,
    nome,
    link,
    assunto: 'Confirme seu e-mail no StudyFlow',
    texto: `Olá, ${nome}! Para ativar sua conta no StudyFlow, abra este link (vale por 24 horas): ${link}`,
    html: modelo({
      nome,
      paragrafos: ['Falta só um passo para ativar sua conta: confirmar que este e-mail é seu.'],
      textoBotao: 'Confirmar meu e-mail',
      link,
      rodape: 'O link vale por 24 horas. Se você não criou uma conta no StudyFlow, ignore este e-mail.',
    }),
  });
}

export function enviarRedefinicao({ para, nome, token }) {
  const link = `${urlDoSite}/redefinir-senha?token=${token}`;
  return enviar({
    para,
    nome,
    link,
    assunto: 'Redefinir sua senha do StudyFlow',
    texto: `Olá, ${nome}! Para criar uma senha nova, abra este link (vale por 1 hora): ${link}`,
    html: modelo({
      nome,
      paragrafos: ['Recebemos um pedido para redefinir a senha da sua conta.'],
      textoBotao: 'Criar uma senha nova',
      link,
      rodape: 'O link vale por 1 hora e só pode ser usado uma vez. Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma.',
    }),
  });
}

export function enviarAvisoSenhaAlterada({ para, nome }) {
  return enviar({
    para,
    nome,
    assunto: 'Sua senha do StudyFlow foi alterada',
    texto: `Olá, ${nome}! A senha da sua conta no StudyFlow acabou de ser alterada. Se não foi você, peça uma nova redefinição de senha agora.`,
    html: modelo({
      nome,
      paragrafos: [
        'A senha da sua conta acabou de ser alterada, e todas as sessões abertas foram encerradas.',
        'Se não foi você, use "Esqueci minha senha" na tela de login para criar outra agora mesmo.',
      ],
      rodape: 'Este é um aviso automático de segurança.',
    }),
  });
}
