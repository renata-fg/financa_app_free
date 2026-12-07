// Paletas de cor para gráficos multi-série (Recharts). Cores sólidas de marca/status
// usam var(--accent)/var(--success)/var(--danger) etc. direto no componente — isto aqui
// é só para quando o gráfico precisa de mais cores distintas do que os tokens semânticos
// cobrem (uma linha por categoria/gasto/ano). Documentado em DESIGN_SYSTEM.md §3.4.

// Paleta categórica: hues distintos, sem ordem semântica. Usada em qualquer gráfico
// com N séries arbitrárias (evolução por gasto, comparação ano a ano).
export const PALETA_CATEGORICA = [
  "#aa3bff", // accent (roxo da marca)
  "#38bdf8", // azul
  "#f59e0b", // âmbar
  "#10b981", // verde
  "#ef4444", // vermelho
  "#ec4899", // rosa
  "#8b5cf6", // violeta
  "#06b6d4", // ciano
  "#84cc16", // lima
  "#f97316", // laranja
  "#eab308", // amarelo
  "#14b8a6", // teal
];

// Paleta sequencial por ranking: do vermelho (maior gasto, prioridade de atenção) ao
// verde (menor gasto). Só faz sentido quando a ordem das séries já reflete um ranking
// (ex: categorias ordenadas por total gasto) — não usar para séries sem ordem.
export const PALETA_RANKING_GASTO = [
  "#ef4444", "#f97316", "#f59e0b", "#eab308", "#a3a316",
  "#84cc16", "#22c55e", "#10b981", "#14b8a6", "#38bdf8",
];

export function corCategorica(indice) {
  return PALETA_CATEGORICA[indice % PALETA_CATEGORICA.length];
}

export function corRankingGasto(indice) {
  return PALETA_RANKING_GASTO[indice % PALETA_RANKING_GASTO.length];
}
