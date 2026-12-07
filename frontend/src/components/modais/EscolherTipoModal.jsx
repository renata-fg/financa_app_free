import { CreditCard, Landmark } from "lucide-react";
import Button from "../ui/Button";

export default function EscolherTipoModal({ aberto, onEscolher, onCancelar }) {
  if (!aberto) return null;

  return (
    <div className="modal-overlay">
      <div className="confirm-dialog escolher-tipo-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>O que você vai enviar?</h2>
        <p className="confirm-dialog-mensagem">Escolha o tipo de arquivo antes de enviar o PDF.</p>
        <div className="escolher-tipo-opcoes">
          <button type="button" className="escolher-tipo-opcao" onClick={() => onEscolher("fatura")}>
            <CreditCard className="w-6 h-6" />
            <span>Fatura</span>
            <span className="escolher-tipo-descricao">Fatura de cartão de crédito em PDF</span>
          </button>
          <button type="button" className="escolher-tipo-opcao" onClick={() => onEscolher("extrato")}>
            <Landmark className="w-6 h-6" />
            <span>Extrato</span>
            <span className="escolher-tipo-descricao">Extrato bancário em PDF</span>
          </button>
        </div>
        <div className="confirm-dialog-acoes">
          <Button type="button" variant="secondary" onClick={onCancelar}>
            Cancelar
          </Button>
        </div>
      </div>
    </div>
  );
}
