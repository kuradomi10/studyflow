// Moldura das telas de fora do sistema (login, cadastro, senha...):
// cartão centralizado com o logotipo e um subtítulo.
export default function PaginaAuth({ subtitulo, children, aoEnviar }) {
  const Conteudo = aoEnviar ? 'form' : 'section';
  return (
    <main className="pagina-auth">
      <Conteudo className="cartao-auth" onSubmit={aoEnviar}>
        <div className="marca">
          <img src="/favicon.svg" alt="" width="40" height="40" />
          <h1>StudyFlow</h1>
        </div>
        {subtitulo && <p className="subtitulo">{subtitulo}</p>}
        {children}
      </Conteudo>
    </main>
  );
}
