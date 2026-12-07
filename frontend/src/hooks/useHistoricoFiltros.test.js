import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useHistoricoFiltros } from "./useHistoricoFiltros";

const TRANSACOES = [
  { id: 1, descricao: "Mercado ABC", categoria: "Alimentação", origem: "fatura", valor: -150, data_iso: "2026-01-10", tipo: null, parcela_total: null },
  { id: 2, descricao: "Salário", categoria: "Renda", origem: "extrato", valor: 5000, data_iso: "2026-01-05", tipo: null, parcela_total: null },
  { id: 3, descricao: "Celular parcelado", categoria: "Eletrônicos", origem: "fatura", valor: -300, data_iso: "2026-01-15", tipo: null, parcela_total: 10, parcela_atual: 2 },
  { id: 4, descricao: "Pagamento fatura cartão", categoria: null, origem: "extrato", valor: -500, data_iso: "2026-01-20", tipo: "pagamento_fatura", parcela_total: null },
];

describe("useHistoricoFiltros", () => {
  it("retorna todas as transações sem filtro ativo", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    expect(result.current.filtradas).toHaveLength(4);
    expect(result.current.algumFiltroAtivo).toBe(false);
  });

  it("filtra por busca de descrição", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.setBusca("mercado"));
    expect(result.current.filtradas).toHaveLength(1);
    expect(result.current.filtradas[0].id).toBe(1);
    expect(result.current.algumFiltroAtivo).toBe(true);
  });

  it("filtra por origem", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.setOrigemFiltro("extrato"));
    expect(result.current.filtradas.every((t) => t.origem === "extrato")).toBe(true);
  });

  it("filtra por tipo entrada/saida/neutro", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.toggleTipoFiltro("pagamento_fatura"));
    expect(result.current.filtradas).toHaveLength(1);
    expect(result.current.filtradas[0].tipo).toBe("pagamento_fatura");
  });

  it("filtra por mais de um tipo ao mesmo tempo", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.toggleTipoFiltro("entrada"));
    act(() => result.current.toggleTipoFiltro("pagamento_fatura"));
    expect(result.current.filtradas).toHaveLength(2);
    expect(result.current.filtradas.map((t) => t.id).sort()).toEqual([2, 4]);
  });

  it("filtra por mais de uma categoria ao mesmo tempo", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.toggleCategoriaFiltro("Alimentação"));
    act(() => result.current.toggleCategoriaFiltro("Renda"));
    expect(result.current.filtradas).toHaveLength(2);
    expect(result.current.filtradas.map((t) => t.id).sort()).toEqual([1, 2]);
  });

  it("filtra transações parceladas", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.setParcelaFiltro("parceladas"));
    expect(result.current.filtradas).toHaveLength(1);
    expect(result.current.filtradas[0].id).toBe(3);
  });

  it("exclui transações neutras (pagamento_fatura) do total filtrado", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    // soma esperada: -150 + 5000 - 300 = 4550 (ignora a de -500 que é neutra)
    expect(result.current.totalFiltrado).toBe(4550);
  });

  it("limparTodosFiltros reseta todos os campos", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => {
      result.current.setBusca("mercado");
      result.current.setOrigemFiltro("fatura");
    });
    act(() => result.current.limparTodosFiltros());
    expect(result.current.busca).toBe("");
    expect(result.current.origemFiltro).toBe("todas");
    expect(result.current.filtradas).toHaveLength(4);
  });

  it("alternarOrdenacao inverte a direção na mesma coluna", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    expect(result.current.ordenacao).toEqual({ coluna: "data_iso", asc: false });
    act(() => result.current.alternarOrdenacao("data"));
    expect(result.current.ordenacao).toEqual({ coluna: "data_iso", asc: true });
  });

  it("volta para a página 1 quando um filtro muda", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.setPaginaAtual(2));
    act(() => result.current.setBusca("mercado"));
    expect(result.current.paginaSegura).toBe(1);
  });

  it("toggleSelecionado adiciona e remove um id do conjunto selecionado", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.toggleSelecionado(1));
    expect(result.current.selecionados.has(1)).toBe(true);
    act(() => result.current.toggleSelecionado(1));
    expect(result.current.selecionados.has(1)).toBe(false);
  });

  it("toggleSelecionarTodosDaPagina seleciona e depois limpa todas as linhas visíveis", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    expect(result.current.todosDaPaginaSelecionados).toBe(false);

    act(() => result.current.toggleSelecionarTodosDaPagina());
    expect(result.current.selecionados.size).toBe(result.current.paginadas.length);
    expect(result.current.todosDaPaginaSelecionados).toBe(true);

    act(() => result.current.toggleSelecionarTodosDaPagina());
    expect(result.current.selecionados.size).toBe(0);
  });

  it("limparSelecao esvazia o conjunto selecionado", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.toggleSelecionado(1));
    act(() => result.current.toggleSelecionado(2));
    expect(result.current.selecionados.size).toBe(2);

    act(() => result.current.limparSelecao());
    expect(result.current.selecionados.size).toBe(0);
  });

  it("limpa a seleção automaticamente quando um filtro muda", () => {
    const { result } = renderHook(() => useHistoricoFiltros(TRANSACOES));
    act(() => result.current.toggleSelecionado(1));
    expect(result.current.selecionados.size).toBe(1);

    act(() => result.current.setOrigemFiltro("extrato"));
    expect(result.current.selecionados.size).toBe(0);
  });
});
