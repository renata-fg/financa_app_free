import { useEffect, useState } from "react";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { formatMoeda, formatData } from "../../utils/format";
import { sugerirApelidoDeResposta } from "../../utils/heuristica";
import { responderPergunta } from "../../api";
import Button from "../ui/Button";

export default function ResponderPerguntaModal({ pergunta, onFechar, onVoltar, onRespondida }) {
  // "responder": só a pergunta + sua resposta em texto livre.
  // "sugestoes": depois de responder, mostra um apelido curto sugerido (que
  // você pode editar) pra cada transação relacionada, pra aprovar uma por
  // uma antes de eu aplicar qualquer coisa — nunca uso a resposta literal.
  const [etapa, setEtapa] = useState("responder");
  const [resposta, setResposta] = useState("");
  // id -> apelido sugerido pra essa transação — editável linha a linha.
  const [apelidos, setApelidos] = useState({});
  // id -> true (curtir, aplica o apelido da linha) | false (descurtir, só grava como nota)
  const [decisoes, setDecisoes] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    if (pergunta) {
      setEtapa("responder");
      setResposta("");
      setApelidos({});
      // Por padrão todas as transações vêm "curtidas" — o usuário descurte as que não se encaixam.
      setDecisoes(Object.fromEntries(pergunta.transacoes.map((t) => [t.id, true])));
      setErro(null);
    }
  }, [pergunta]);

  if (!pergunta) return null;

  function handleContinuar(e) {
    e.preventDefault();
    if (!resposta.trim()) {
      setErro("Escreva uma resposta antes de continuar.");
      return;
    }
    setErro(null);
    const sugestao = sugerirApelidoDeResposta(resposta);
    setApelidos(Object.fromEntries(pergunta.transacoes.map((t) => [t.id, sugestao])));
    setEtapa("sugestoes");
  }

  async function handleSalvar(e) {
    e.preventDefault();
    const semApelido = pergunta.transacoes.some((t) => decisoes[t.id] && !(apelidos[t.id] || "").trim());
    if (semApelido) {
      setErro("Tem transação curtida sem apelido preenchido.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await responderPergunta(
        pergunta.chave,
        resposta.trim(),
        pergunta.transacoes.map((t) => ({
          id: t.id,
          aceitar: !!decisoes[t.id],
          apelido: (apelidos[t.id] || "").trim(),
        }))
      );
      onRespondida();
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  if (etapa === "responder") {
    return (
      <div className="modal-overlay">
        <form
          className="confirm-dialog edit-dialog pergunta-modal"
          onClick={(e) => e.stopPropagation()}
          onSubmit={handleContinuar}
        >
          <h2>{pergunta.pergunta}</h2>
          <p className="confirm-dialog-mensagem">
            Conte o que rolou — no próximo passo eu mostro uma sugestão pra cada transação
            relacionada, pra você aprovar antes de eu mudar qualquer coisa.
          </p>

          <p className="pergunta-transacoes-rotulo">Transações relacionadas (pra ajudar a lembrar):</p>
          <ul className="pergunta-transacoes-lista pergunta-transacoes-lista-leitura">
            {pergunta.transacoes.map((t) => (
              <li key={t.id}>
                <span>{t.descricao}</span>
                <span className={(t.valor ?? 0) >= 0 ? "valor-positivo" : "valor-negativo"}>
                  {formatMoeda(Math.abs(t.valor ?? 0))}
                </span>
              </li>
            ))}
          </ul>

          <label className="edit-dialog-campo">
            Sua resposta
            <textarea
              autoFocus
              rows={3}
              placeholder="Ex: Minha irmã / Fui no shopping XPTO com a Ana"
              value={resposta}
              onChange={(e) => setResposta(e.target.value)}
            />
          </label>

          {erro && <p className="erro-msg">{erro}</p>}

          <div className="confirm-dialog-acoes">
            <Button type="button" variant="secondary" onClick={onFechar} title="Fechar tudo">
              Cancelar
            </Button>
            <Button type="button" variant="secondary" onClick={onVoltar}>
              Voltar à lista
            </Button>
            <Button type="submit" variant="primary">
              Continuar
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <form
        className="confirm-dialog edit-dialog pergunta-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSalvar}
      >
        <h2>Sugestões a partir da sua resposta</h2>

        <ul className="pergunta-transacoes-lista">
          {pergunta.transacoes.map((t) => (
            <li key={t.id} className={decisoes[t.id] ? "" : "pergunta-transacao-descurtida"}>
              <div className="pergunta-transacao-info">
                <span>{formatData(t.data_iso, t.data)}</span>
                <span>{t.apelido || t.descricao}</span>
                <span className={(t.valor ?? 0) >= 0 ? "valor-positivo" : "valor-negativo"}>
                  {formatMoeda(Math.abs(t.valor ?? 0))}
                </span>
                <input
                  type="text"
                  className="pergunta-transacao-apelido-input"
                  placeholder="Apelido pra essa transação"
                  disabled={!decisoes[t.id]}
                  value={apelidos[t.id] || ""}
                  onChange={(e) => setApelidos((atual) => ({ ...atual, [t.id]: e.target.value }))}
                />
              </div>
              <div className="pergunta-transacao-acoes">
                <button
                  type="button"
                  className={`pergunta-curtir ${decisoes[t.id] ? "pergunta-curtir-ativo" : ""}`}
                  onClick={() => setDecisoes((atual) => ({ ...atual, [t.id]: true }))}
                  title="Aplicar o apelido dessa linha"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  className={`pergunta-descurtir ${!decisoes[t.id] ? "pergunta-descurtir-ativo" : ""}`}
                  onClick={() => setDecisoes((atual) => ({ ...atual, [t.id]: false }))}
                  title="Só guardar a resposta como nota, sem mudar o apelido"
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>

        {erro && <p className="erro-msg">{erro}</p>}

        <div className="confirm-dialog-acoes">
          <Button type="button" variant="secondary" onClick={() => setEtapa("responder")} disabled={enviando}>
            Voltar
          </Button>
          <Button type="submit" variant="primary" disabled={enviando}>
            {enviando ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  );
}
