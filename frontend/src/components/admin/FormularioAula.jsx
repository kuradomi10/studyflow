import { useState } from 'react';

// Formulário de aula, usado para CRIAR (sem "aula") e para EDITAR (com "aula").
// aoSalvar recebe o corpo pronto para a API e pode lançar erro (mostrado aqui).
export default function FormularioAula({ aula, aoSalvar, aoCancelar }) {
  const [campos, setCampos] = useState(() => ({
    titulo: aula?.titulo ?? '',
    // A API guarda só o código do vídeo; para editar, mostramos o link de novo
    video: aula?.youtube_id ? `https://youtu.be/${aula.youtube_id}` : '',
    duracao_minutos: aula?.duracao_minutos ?? '',
    conteudo: aula?.conteudo ?? '',
  }));
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const aoDigitar = (e) => setCampos({ ...campos, [e.target.name]: e.target.value });

  async function enviar(evento) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await aoSalvar({
        titulo: campos.titulo,
        // Campos opcionais vazios vão como null (apaga o valor ao editar)
        video: campos.video.trim() || null,
        duracao_minutos: campos.duracao_minutos === '' ? null : Number(campos.duracao_minutos),
        conteudo: campos.conteudo.trim() || null,
      });
    } catch (e) {
      setErro(e.message);
      setEnviando(false);
    }
  }

  return (
    <form className="formulario-aula" onSubmit={enviar}>
      <div className="formulario-aula-linha">
        <label className="largo">
          Título da aula
          <input name="titulo" value={campos.titulo} onChange={aoDigitar} maxLength={200} required autoFocus />
        </label>
        <label>
          Duração <span className="sec">(min)</span>
          <input name="duracao_minutos" type="number" min="1" max="1440" value={campos.duracao_minutos} onChange={aoDigitar} />
        </label>
      </div>
      <label>
        Vídeo do YouTube <span className="sec">(opcional)</span>
        <input name="video" value={campos.video} onChange={aoDigitar} placeholder="https://youtu.be/..." inputMode="url" />
        <small className="sec">O vídeo precisa estar público ou "não listado" no YouTube.</small>
      </label>
      <label>
        Conteúdo / anotações <span className="sec">(opcional)</span>
        <textarea name="conteudo" value={campos.conteudo} onChange={aoDigitar} rows={5} maxLength={20000} />
      </label>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <div className="acoes">
        <button type="button" className="secundario" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="submit" disabled={enviando}>
          {aula ? 'Salvar aula' : 'Adicionar aula'}
        </button>
      </div>
    </form>
  );
}
