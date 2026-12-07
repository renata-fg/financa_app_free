import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConfirmDialog from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("não renderiza nada quando aberto é false", () => {
    const { container } = render(
      <ConfirmDialog aberto={false} mensagem="teste" onConfirmar={() => {}} onCancelar={() => {}} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("mostra título, mensagem e botões quando aberto", () => {
    render(
      <ConfirmDialog
        aberto
        titulo="Remover arquivo"
        mensagem="Tem certeza?"
        confirmarLabel="Remover"
        onConfirmar={() => {}}
        onCancelar={() => {}}
      />
    );
    expect(screen.getByText("Remover arquivo")).toBeInTheDocument();
    expect(screen.getByText("Tem certeza?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remover" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
  });

  it("chama onConfirmar e onCancelar nos botões certos", async () => {
    const onConfirmar = vi.fn();
    const onCancelar = vi.fn();
    render(
      <ConfirmDialog
        aberto
        mensagem="Tem certeza?"
        onConfirmar={onConfirmar}
        onCancelar={onCancelar}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    expect(onCancelar).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancelar).toHaveBeenCalledTimes(1);
  });
});
