import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import HistoricoPage from "./HistoricoPage";
import * as api from "../api";

function renderComRouter(ui) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

vi.mock("../api");

const TRANSACOES = [
  {
    id: 1,
    descricao: "Mercado ABC",
    categoria: "Alimentação",
    origem: "fatura",
    nome_origem: "Itau - 10/2026",
    valor: -150,
    data_iso: "2026-01-10",
    tipo: null,
    parcela_total: null,
  },
  {
    id: 2,
    descricao: "Salário",
    categoria: "Renda",
    origem: "extrato",
    nome_origem: "Nubank - 10/2026",
    valor: 5000,
    data_iso: "2026-01-05",
    tipo: null,
    parcela_total: null,
  },
];

beforeEach(() => {
  vi.resetAllMocks();
  api.listarCategoriasDetalhadas.mockResolvedValue([
    { id: 1, nome: "Alimentação", descricao: null, cor: null, quantidade_transacoes: 1 },
    { id: 2, nome: "Renda", descricao: null, cor: null, quantidade_transacoes: 1 },
  ]);
  api.listarTransacoes.mockResolvedValue(TRANSACOES);
  api.listarRecorrencias.mockResolvedValue([]);
  api.listarPerguntas.mockResolvedValue({ itens: [] });
});

describe("HistoricoPage", () => {
  it("mostra as transações carregadas da API", async () => {
    renderComRouter(<HistoricoPage />);
    expect(screen.getByText("Carregando transações...")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Mercado ABC")).toBeInTheDocument();
    });
    expect(screen.getByText("Salário")).toBeInTheDocument();
    expect(screen.getByText(/2 transação\(ões\)/)).toBeInTheDocument();
  });

  it("filtra a lista ao buscar por descrição", async () => {
    renderComRouter(<HistoricoPage />);
    await waitFor(() => expect(screen.getByText("Mercado ABC")).toBeInTheDocument());

    const campoBusca = screen.getByPlaceholderText("Buscar por descrição...");
    await userEvent.type(campoBusca, "salário");

    expect(screen.queryByText("Mercado ABC")).not.toBeInTheDocument();
    expect(screen.getByText("Salário")).toBeInTheDocument();
  });

  it("abre o diálogo de confirmação ao clicar em remover e cancela sem apagar", async () => {
    renderComRouter(<HistoricoPage />);
    await waitFor(() => expect(screen.getByText("Mercado ABC")).toBeInTheDocument());

    const botoesRemover = screen.getAllByTitle("Remover transação");
    await userEvent.click(botoesRemover[0]);

    expect(screen.getByText("Remover transação")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(api.removerTransacao).not.toHaveBeenCalled();
    expect(screen.getByText("Mercado ABC")).toBeInTheDocument();
  });

  it("mostra estado vazio quando não há transações", async () => {
    api.listarTransacoes.mockResolvedValue([]);
    renderComRouter(<HistoricoPage />);
    await waitFor(() => {
      expect(screen.getByText("Nenhuma transação ainda")).toBeInTheDocument();
    });
  });
});
