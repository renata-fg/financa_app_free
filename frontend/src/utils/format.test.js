import { describe, it, expect } from "vitest";
import { formatMoeda, formatData, formatMes, formatMesCompleto, formatDiaCurto, somarMeses } from "./format";

describe("formatMoeda", () => {
  it("formata valores positivos em BRL", () => {
    expect(formatMoeda(1234.5)).toBe("R$ 1.234,50");
  });

  it("trata null/undefined como zero", () => {
    expect(formatMoeda(null)).toBe("R$ 0,00");
    expect(formatMoeda(undefined)).toBe("R$ 0,00");
  });

  it("formata valores negativos", () => {
    expect(formatMoeda(-50)).toBe("-R$ 50,00");
  });
});

describe("formatData", () => {
  it("converte data ISO para dd/mm/aaaa", () => {
    expect(formatData("2026-03-05")).toBe("05/03/2026");
  });

  it("usa a data bruta quando não há ISO", () => {
    expect(formatData(null, "texto original")).toBe("texto original");
  });

  it("retorna travessão quando não há nenhuma data", () => {
    expect(formatData(null, null)).toBe("—");
  });
});

describe("formatDiaCurto", () => {
  it("formata como DD/MM, sem o ano", () => {
    expect(formatDiaCurto("2026-11-05")).toBe("05/11");
  });

  it("trata data vazia/nula", () => {
    expect(formatDiaCurto(null)).toBe("—");
    expect(formatDiaCurto("sem-data")).toBe("—");
  });
});

describe("formatMes", () => {
  it("converte mes ISO para abreviação em português + ano curto", () => {
    expect(formatMes("2026-01")).toBe("Jan/26");
    expect(formatMes("2026-12")).toBe("Dez/26");
  });

  it("trata mes vazio ou 'sem-data'", () => {
    expect(formatMes(null)).toBe("Sem data");
    expect(formatMes("sem-data")).toBe("Sem data");
  });
});

describe("formatMesCompleto", () => {
  it("escreve o mês por extenso com o ano completo", () => {
    expect(formatMesCompleto("2026-01")).toBe("Janeiro de 2026");
    expect(formatMesCompleto("2026-11")).toBe("Novembro de 2026");
  });

  it("retorna vazio quando não há mês", () => {
    expect(formatMesCompleto(null)).toBe("");
    expect(formatMesCompleto("")).toBe("");
  });
});

describe("somarMeses", () => {
  it("avança meses dentro do mesmo ano", () => {
    expect(somarMeses("2026-01", 1)).toBe("2026-02");
  });

  it("retrocede meses dentro do mesmo ano", () => {
    expect(somarMeses("2026-05", -1)).toBe("2026-04");
  });

  it("vira o ano ao avançar de dezembro", () => {
    expect(somarMeses("2026-12", 1)).toBe("2027-01");
  });

  it("vira o ano ao retroceder de janeiro", () => {
    expect(somarMeses("2026-01", -1)).toBe("2025-12");
  });
});
