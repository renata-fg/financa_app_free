import { describe, it, expect } from "vitest";
import {
  nomeLimpo,
  chaveNome,
  localProvavel,
  explicarCompra,
  ehPixTransferencia,
  chavePixTransferencia,
  sugestaoTransferencia,
  sugerirApelidoDeResposta,
  localDeNotas,
} from "./heuristica";

describe("nomeLimpo", () => {
  it("remove a anotação de data original", () => {
    expect(nomeLimpo("UBER TRIP (comprado em 24/03/2026)")).toBe("UBER TRIP");
  });

  it("remove o indicador de parcela no fim", () => {
    expect(nomeLimpo("LOJA XYZ 08/08")).toBe("LOJA XYZ");
  });

  it("mantém o texto quando não há nada para remover", () => {
    expect(nomeLimpo("SUPERMERCADO ABC")).toBe("SUPERMERCADO ABC");
  });

  it("trata descrição vazia/nula", () => {
    expect(nomeLimpo(null)).toBe("");
    expect(nomeLimpo(undefined)).toBe("");
  });
});

describe("chaveNome", () => {
  it("ignora pontuação, acentos e maiúsculas/minúsculas para comparar", () => {
    expect(chaveNome("PJBANK PAGAMENTOS S.A.")).toBe(
      chaveNome("pjbank pagamentos s a")
    );
  });

  it("gera a mesma chave para nomes idênticos após limpeza", () => {
    const a = chaveNome("Loja Ação Ltda.");
    const b = chaveNome("loja acao ltda");
    expect(a).toBe(b);
  });
});

describe("localProvavel", () => {
  it("identifica cidade e UF grudados no fim do nome", () => {
    const resultado = localProvavel("UBER *TRIPSAO PAULOSP");
    expect(resultado).not.toBeNull();
    expect(resultado.uf).toBe("SP");
  });

  it("retorna null quando não reconhece UF válida", () => {
    expect(localProvavel("COMPRA GENERICA XX")).toBeNull();
  });

  it("retorna null para texto muito curto", () => {
    expect(localProvavel("AB")).toBeNull();
  });
});

describe("ehPixTransferencia", () => {
  it("reconhece PIX TRANSF", () => {
    expect(ehPixTransferencia("PIX TRANSF RAFAEL 24/10")).toBe(true);
  });

  it("não confunde PIX QRS (pagamento) com transferência", () => {
    expect(ehPixTransferencia("PIX QRS LOJAO CENTR27/10")).toBe(false);
  });
});

describe("chavePixTransferencia", () => {
  it("ignora a data colada direto no nome, sem espaço", () => {
    expect(chavePixTransferencia("PIX TRANSF IZABELL10/10")).toBe(
      chavePixTransferencia("PIX TRANSF IZABELL13/10")
    );
  });

  it("ignora a data separada do nome por espaço", () => {
    expect(chavePixTransferencia("PIX TRANSF RAFAEL 24/10")).toBe(
      chavePixTransferencia("PIX TRANSF RAFAEL 20/09")
    );
  });
});

describe("sugestaoTransferencia", () => {
  it("retorna null pra quem não é PIX TRANSF", () => {
    expect(sugestaoTransferencia({ descricao: "PIX QRS LOJA", valor: -10, data_iso: "2026-10-10" }, [])).toBeNull();
  });

  it("acha um par do mesmo dia com sinais opostos", () => {
    const ida = { descricao: "PIX TRANSF IZABELL10/10", valor: -500, data_iso: "2026-10-13" };
    const volta = { descricao: "PIX TRANSF IZABELL10/10", valor: 200, data_iso: "2026-10-13" };
    const sugestao = sugestaoTransferencia(ida, [volta]);
    expect(sugestao.motivo).toBe("par_mesmo_dia");
    expect(sugestao.par).toBe(volta);
  });

  it("reaproveita apelido/categoria usados antes pro mesmo nome", () => {
    const nova = { descricao: "PIX TRANSF TESTE AMIGO05/11", valor: -150, data_iso: "2026-11-05" };
    const anterior = {
      descricao: "PIX TRANSF TESTE AMIGO10/10",
      valor: -300,
      data_iso: "2026-10-10",
      apelido: "Divisão de viagem",
      categoria: "Transferência",
    };
    const sugestao = sugestaoTransferencia(nova, [anterior]);
    expect(sugestao.motivo).toBe("apelido_anterior");
    expect(sugestao.apelidoSugerido).toBe("Divisão de viagem");
  });

  it("sugere só a categoria padrão quando não há par nem histórico", () => {
    const linha = { descricao: "PIX TRANSF DESCONHECIDO01/01", valor: -50, data_iso: "2026-01-01" };
    const sugestao = sugestaoTransferencia(linha, []);
    expect(sugestao.motivo).toBe("pix_transf");
    expect(sugestao.categoriaSugerida).toBe("Transferência");
    expect(sugestao.apelidoSugerido).toBeNull();
  });
});

describe("sugerirApelidoDeResposta", () => {
  it("remove verbos e preposições comuns, mantendo o resto", () => {
    expect(sugerirApelidoDeResposta("fiz compras no centro")).toBe("Compras centro");
  });

  it("deixa o texto como veio quando tudo seria removido", () => {
    expect(sugerirApelidoDeResposta("fui no")).toBe("fui no");
  });

  it("trata resposta vazia", () => {
    expect(sugerirApelidoDeResposta("")).toBe("");
    expect(sugerirApelidoDeResposta(null)).toBe("");
  });
});

describe("localDeNotas", () => {
  it("acha uma palavra de local numa nota em texto livre", () => {
    expect(localDeNotas([{ texto: "Esrtava no centro de fortaleza fazendo compras" }])).toBe("Centro");
  });

  it("retorna null quando não acha nenhuma pista de local", () => {
    expect(localDeNotas([{ texto: "Paguei a conta de luz" }])).toBeNull();
  });

  it("trata lista vazia/nula", () => {
    expect(localDeNotas([])).toBeNull();
    expect(localDeNotas(null)).toBeNull();
  });
});

describe("explicarCompra", () => {
  it("reconhece palavras-chave de delivery", () => {
    expect(explicarCompra("IFOOD *RESTAURANTE", "")).toMatch(/delivery/);
  });

  it("cai para a categoria quando não reconhece o estabelecimento", () => {
    expect(explicarCompra("XPTO12345", "Transporte")).toMatch(/Transporte/);
  });

  it("explica que não encontrou pista nenhuma sem categoria", () => {
    expect(explicarCompra("XPTO12345", "")).toMatch(/Não encontrei/);
  });
});
