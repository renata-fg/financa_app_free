import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useColunasVisiveis } from "./useColunasVisiveis";

const CHAVES = ["data", "origem", "categoria", "apelido", "descricao", "valor", "tipo"];

beforeEach(() => {
  localStorage.clear();
});

describe("useColunasVisiveis", () => {
  it("começa com todas as colunas visíveis quando não há nada salvo", () => {
    const { result } = renderHook(() => useColunasVisiveis(CHAVES));
    expect(CHAVES.every((c) => result.current.visivel(c))).toBe(true);
    expect(result.current.totalOcultas).toBe(0);
  });

  it("alternar esconde e volta a mostrar uma coluna", () => {
    const { result } = renderHook(() => useColunasVisiveis(CHAVES));

    act(() => result.current.alternar("apelido"));
    expect(result.current.visivel("apelido")).toBe(false);
    expect(result.current.totalOcultas).toBe(1);

    act(() => result.current.alternar("apelido"));
    expect(result.current.visivel("apelido")).toBe(true);
    expect(result.current.totalOcultas).toBe(0);
  });

  it("persiste a escolha no localStorage entre instâncias", () => {
    const { result, unmount } = renderHook(() => useColunasVisiveis(CHAVES));
    act(() => result.current.alternar("origem"));
    unmount();

    const { result: result2 } = renderHook(() => useColunasVisiveis(CHAVES));
    expect(result2.current.visivel("origem")).toBe(false);
  });

  it("ignora chaves salvas que não existem mais nas colunas válidas", () => {
    localStorage.setItem("historico-colunas-visiveis", JSON.stringify(["coluna-removida", "origem"]));
    const { result } = renderHook(() => useColunasVisiveis(CHAVES));
    expect(result.current.visivel("origem")).toBe(false);
    expect(result.current.totalOcultas).toBe(1);
  });

  it("mostrarTodas limpa todas as colunas ocultas", () => {
    const { result } = renderHook(() => useColunasVisiveis(CHAVES));
    act(() => {
      result.current.alternar("apelido");
      result.current.alternar("origem");
    });
    expect(result.current.totalOcultas).toBe(2);

    act(() => result.current.mostrarTodas());
    expect(result.current.totalOcultas).toBe(0);
  });
});
