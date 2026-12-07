import Button from "./Button";

// Confirmação embutida no design system, pra não depender do window.confirm()
// nativo do navegador (feio e fora do visual do app).
export default function ConfirmDialog({
  aberto,
  titulo = "Confirmar ação",
  mensagem,
  confirmarLabel = "Confirmar",
  cancelarLabel = "Cancelar",
  perigoso = true,
  onConfirmar,
  onCancelar,
}) {
  if (!aberto) return null;

  return (
    <div className="modal-overlay">
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>{titulo}</h2>
        <p className="confirm-dialog-mensagem">{mensagem}</p>
        <div className="confirm-dialog-acoes">
          <Button type="button" variant="secondary" onClick={onCancelar}>
            {cancelarLabel}
          </Button>
          <Button type="button" variant={perigoso ? "danger-solid" : "primary"} onClick={onConfirmar}>
            {confirmarLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
