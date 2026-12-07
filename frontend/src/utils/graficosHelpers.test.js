import { describe, it, expect } from "vitest";
import { isCustoFixo, formatPercentual } from "./graficosHelpers";

describe("isCustoFixo", () => {
  it("reconhece categorias de custo fixo", () => {
    expect(isCustoFixo("Moradia")).toBe(true);
    expect(isCustoFixo("Aluguel")).toBe(true);
  });

  it("reconhece pela descrição quando a categoria não bate", () => {
    expect(isCustoFixo("", "Pagamento condominio mensal")).toBe(true);
  });

  it("retorna false para categorias variáveis", () => {
    expect(isCustoFixo("Lazer", "Cinema")).toBe(false);
  });
});

describe("formatPercentual", () => {
  it("formata com uma casa decimal e símbolo %", () => {
    expect(formatPercentual(18.2456)).toBe("18.2%");
    expect(formatPercentual(0)).toBe("0.0%");
  });
});
