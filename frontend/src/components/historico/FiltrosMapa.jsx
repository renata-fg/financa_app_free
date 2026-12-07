import DateRangePicker from "../ui/DateRangePicker";
import FiltroMultiSelect from "../ui/FiltroMultiSelect";
import FiltroSelect from "../ui/FiltroSelect";

const OPCOES_ORIGEM = [
  { value: "fatura", label: "Fatura" },
  { value: "extrato", label: "Extrato" },
];

const OPCOES_PARCELAS = [
  { value: "parceladas", label: "Parceladas" },
  { value: "nao_parceladas", label: "Não parceladas" },
];

// Filtros da aba Mapa — um subconjunto dos filtros do Histórico (sem busca
// por texto, paginação ou seletor de colunas, que não fazem sentido pra um
// mapa). Usa seu próprio estado (f), independente da aba Lista.
export default function FiltrosMapa({ f }) {
  const opcoesCategoria = f.categoriasDisponiveis.map((c) => ({ value: c, label: c }));

  return (
    <div
      className="filtros"
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "0.5rem",
      }}
    >
      <DateRangePicker
        dataInicio={f.dataInicio}
        dataFim={f.dataFim}
        onChange={(range) => {
          f.setDataInicio(range.dataInicio);
          f.setDataFim(range.dataFim);
        }}
      />

      <FiltroSelect
        label="Origem"
        opcoes={OPCOES_ORIGEM}
        valor={f.origemFiltro}
        onChange={f.setOrigemFiltro}
      />

      <FiltroMultiSelect
        label="Categoria"
        opcoes={opcoesCategoria}
        selecionados={f.categoriasFiltro}
        onAlternar={f.toggleCategoriaFiltro}
        onLimpar={() => f.categoriasFiltro.forEach((c) => f.toggleCategoriaFiltro(c))}
      />

      <FiltroSelect
        label="Parcelas"
        opcoes={OPCOES_PARCELAS}
        valor={f.parcelaFiltro}
        onChange={f.setParcelaFiltro}
      />

      {f.algumFiltroAtivo && (
        <button type="button" className="chip-limpar-tudo filtros-limpar" onClick={f.limparTodosFiltros}>
          Limpar filtros
        </button>
      )}
    </div>
  );
}
