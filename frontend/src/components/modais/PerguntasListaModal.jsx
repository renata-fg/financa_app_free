import { X } from "lucide-react";
import Button from "../ui/Button";

export default function PerguntasListaModal({ aberto, itens, onFechar, onAbrirPergunta, onDispensar }) {
  if (!aberto) return null;

  return (
    <div className="modal-overlay" onClick={onFechar}>
      <div className="confirm-dialog pergunta-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Perguntas pendentes</h2>
        <p className="confirm-dialog-mensagem">
          Padrões que eu não consegui identificar sozinho — responder ajuda a dar contexto e, quando
          fizer sentido, a reconhecer transferências.
        </p>

        {itens.length === 0 ? (
          <p className="estado-info">Nenhuma pergunta pendente no momento.</p>
        ) : (
          <div className="sugestoes-lista pergunta-hub-lista">
            {itens.map((p) => (
              <div key={p.chave} className="sugestao-card">
                <div className="sugestao-cabecalho">
                  <button
                    type="button"
                    className="sugestao-titulo pergunta-titulo-botao"
                    onClick={() => onAbrirPergunta(p)}
                  >
                    {p.pergunta}
                  </button>
                  <button
                    type="button"
                    className="sugestao-dispensar"
                    onClick={() => onDispensar(p.chave)}
                    title="Dispensar pergunta"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="sugestao-explicacao">{p.transacoes.length} transação(ões) relacionada(s).</p>
              </div>
            ))}
          </div>
        )}

        <div className="confirm-dialog-acoes">
          <Button type="button" variant="secondary" onClick={onFechar}>
            Fechar
          </Button>
        </div>
      </div>
    </div>
  );
}
