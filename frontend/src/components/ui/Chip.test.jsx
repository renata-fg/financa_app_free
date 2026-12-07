import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Chip from "./Chip";

describe("Chip", () => {
  it("renderiza o conteúdo", () => {
    render(<Chip>Fatura</Chip>);
    expect(screen.getByText("Fatura")).toBeInTheDocument();
  });

  it("não mostra botão de remover quando onRemove não é passado", () => {
    render(<Chip>Extrato</Chip>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("mostra e dispara onRemove quando passado", async () => {
    const onRemove = vi.fn();
    render(<Chip onRemove={onRemove}>Categoria: Lazer</Chip>);
    await userEvent.click(screen.getByRole("button", { name: "Remover filtro" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("aplica a classe do tone correto", () => {
    render(<Chip tone="danger">Saída</Chip>);
    expect(screen.getByText("Saída")).toHaveClass("badge-error");
  });
});
