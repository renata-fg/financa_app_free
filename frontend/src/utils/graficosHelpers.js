const CATEGORIAS_FIXAS = [
  "moradia",
  "habitação",
  "habitacao",
  "aluguel",
  "condomínio",
  "condominio",
  "financiamento",
];

const DESCRICOES_FIXAS = [
  "habitacao",
  "habitacional",
  "caixa habitacao",
  "condominio",
  "aluguel",
];

export function isCustoFixo(categoriaNome = "", descricao = "") {
  const cat = categoriaNome.toLowerCase();
  const desc = descricao.toLowerCase();
  return (
    CATEGORIAS_FIXAS.some((termo) => cat.includes(termo)) ||
    DESCRICOES_FIXAS.some((termo) => desc.includes(termo))
  );
}

export function formatPercentual(v) {
  return `${v.toFixed(1)}%`;
}

export const TOOLTIP_ESTILO = {
  contentStyle: {
    background: "var(--code-bg)",
    border: "1px solid var(--border-color)",
    borderRadius: 8,
    padding: "6px 10px",
    fontSize: 12,
  },
  labelStyle: { color: "var(--text-h)", fontWeight: 600, marginBottom: 2 },
  wrapperStyle: { pointerEvents: "auto" },
};

export const META_POUPANCA_PADRAO = 20;

export const FILTROS_INICIAIS = {
  dataInicio: "",
  dataFim: "",
  origem: "",
  categoria: "",
  tipo: "",
};
