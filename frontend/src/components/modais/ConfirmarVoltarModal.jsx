import Button from "../ui/Button";

export default function ConfirmarVoltarModal({ aberto, salvando, onDesistir, onVerDepois, onSalvar }) {
  if (!aberto) return null;

  return (
    <div className="modal-overlay">
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>Voltar sem salvar?</h2>
        <p className="confirm-dialog-mensagem">
          Se você voltar, o arquivo será descartado. O que você quer fazer com o que já revisou?
        </p>
        <div className="confirm-dialog-acoes confirm-dialog-acoes-tres">
          <Button type="button" variant="secondary" onClick={onDesistir} disabled={salvando}>
            Desistir
          </Button>
          <Button type="button" variant="secondary" onClick={onVerDepois} disabled={salvando}>
            {salvando ? "Salvando..." : "Ver depois"}
          </Button>
          <Button type="button" variant="primary" onClick={onSalvar} disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </div>
    </div>
  );
}
