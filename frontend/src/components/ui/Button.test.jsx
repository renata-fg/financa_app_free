import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Button from "./Button";

describe("Button", () => {
  it("renderiza o texto passado como filho", () => {
    render(<Button>Salvar</Button>);
    expect(screen.getByRole("button", { name: "Salvar" })).toBeInTheDocument();
  });

  it("dispara onClick ao clicar", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Clique</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Clique" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("aplica a classe da variante danger-solid", () => {
    render(<Button variant="danger-solid">Remover</Button>);
    expect(screen.getByRole("button", { name: "Remover" })).toHaveClass("btn-error");
  });

  it("respeita o atributo disabled", () => {
    render(<Button disabled>Indisponível</Button>);
    expect(screen.getByRole("button", { name: "Indisponível" })).toBeDisabled();
  });
});
