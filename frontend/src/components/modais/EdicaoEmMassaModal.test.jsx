import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EdicaoEmMassaModal from "./EdicaoEmMassaModal";

const CATEGORIAS = ["Lazer", "Mercado", "Outros"];

function renderizar(props = {}) {
  const onSalvar = vi.fn();
  const onCancelar = vi.fn();
  const onCriarCategoria = vi.fn();
  render(
    <EdicaoEmMassaModal
      aberto
      quantidade={3}
      categorias={CATEGORIAS}
      salvando={false}
      erro={null}
      onSalvar={onSalvar}
      onCancelar={onCancelar}
      onCriarCategoria={onCriarCategoria}
      {...props}
    />
  );
  return { onSalvar, onCancelar, onCriarCategoria };
}

describe("EdicaoEmMassaModal", () => {
  it("não renderiza nada quando fechado", () => {
    const { container } = render(
      <EdicaoEmMassaModal
        aberto={false}
        quantidade={0}
        categorias={CATEGORIAS}
        salvando={false}
        erro={null}
        onSalvar={() => {}}
        onCancelar={() => {}}
        onCriarCategoria={() => {}}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("mostra a quantidade de transações no título", () => {
    renderizar({ quantidade: 5 });
    expect(screen.getByText("Editar 5 transações")).toBeInTheDocument();
  });

  it("desabilita Aplicar quando nenhum campo está marcado", () => {
    renderizar();
    const botaoAplicar = screen.getByRole("button", { name: /Aplicar a 3/ });
    expect(botaoAplicar).toBeDisabled();
  });

  it("habilita Aplicar e envia só a categoria quando apenas ela é marcada", async () => {
    const { onSalvar } = renderizar();

    await userEvent.click(screen.getByText("Alterar categoria para:"));
    const botaoAplicar = screen.getByRole("button", { name: /Aplicar a 3/ });
    expect(botaoAplicar).not.toBeDisabled();

    await userEvent.click(botaoAplicar);
    expect(onSalvar).toHaveBeenCalledWith({ categoria: "Lazer" });
  });

  it("envia categoria e descrição juntas quando ambas marcadas", async () => {
    const { onSalvar } = renderizar();

    await userEvent.click(screen.getByText("Alterar categoria para:"));
    await userEvent.click(screen.getByText("Alterar descrição para:"));
    await userEvent.type(screen.getByPlaceholderText("Nova descrição..."), "Assinatura mensal");

    await userEvent.click(screen.getByRole("button", { name: /Aplicar a 3/ }));
    expect(onSalvar).toHaveBeenCalledWith({ categoria: "Lazer", descricao: "Assinatura mensal" });
  });

  it("envia apelido, data e local juntos quando os três são marcados", async () => {
    const { onSalvar } = renderizar();

    await userEvent.click(screen.getByText("Alterar apelido para:"));
    await userEvent.type(screen.getByPlaceholderText("Novo apelido (vazio pra limpar)..."), "Viagem praia");

    await userEvent.click(screen.getByText("Alterar data para:"));
    const campoData = document.querySelector('input[type="date"]');
    await userEvent.type(campoData, "2026-02-15");

    await userEvent.click(screen.getByText("Alterar local para:"));
    await userEvent.type(screen.getByPlaceholderText("Novo local (vazio pra limpar)..."), "Praia do Sol");

    await userEvent.click(screen.getByRole("button", { name: /Aplicar a 3/ }));
    expect(onSalvar).toHaveBeenCalledWith({
      apelido: "Viagem praia",
      data_iso: "2026-02-15",
      local: "Praia do Sol",
    });
  });

  it("mantém Aplicar desabilitado se a data marcada estiver vazia", async () => {
    renderizar();
    await userEvent.click(screen.getByText("Alterar data para:"));
    expect(screen.getByRole("button", { name: /Aplicar a 3/ })).toBeDisabled();
  });

  it("mantém Aplicar desabilitado se a descrição marcada estiver vazia", async () => {
    renderizar();
    await userEvent.click(screen.getByText("Alterar descrição para:"));
    expect(screen.getByRole("button", { name: /Aplicar a 3/ })).toBeDisabled();
  });

  it("chama onCancelar ao clicar em Cancelar", async () => {
    const { onCancelar } = renderizar();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancelar).toHaveBeenCalledTimes(1);
  });
});
