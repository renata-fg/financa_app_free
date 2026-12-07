import { Search, ListFilter, RotateCw } from "lucide-react";
import DateRangePicker from "../ui/DateRangePicker";
import FiltroMultiSelect from "../ui/FiltroMultiSelect";
import FiltroSelect from "../ui/FiltroSelect";
import { TAMANHOS_PAGINA } from "../ui/Paginacao";
import SeletorColunas from "./SeletorColunas";
import Button from "../ui/Button";

const OPCOES_TIPO = [
  { value: "entrada", label: "Entrada" },
  { value: "saida", label: "Saída" },
  { value: "pagamento_fatura", label: "Neutro" },
];

const OPCOES_ORIGEM = [
  { value: "fatura", label: "Fatura" },
  { value: "extrato", label: "Extrato" },
];

const OPCOES_PARCELAS = [
  { value: "parceladas", label: "Parceladas" },
  { value: "nao_parceladas", label: "Não parceladas" },
];

export default function FiltrosHistorico({
  f,
  colunas,
  colunasHook,
  onRecarregar,
  carregando = false,
}) {
  const opcoesCategoria = f.categoriasDisponiveis.map((c) => ({ value: c, label: c }));

  return (
    <>
      <div
        className="filtros"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
      >
        <div
          className="filtros-pilulas"
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "nowrap",
            flexShrink: 1,
            minWidth: 0,
            gap: "0.5rem",
          }}
        >
          <div className="campo-busca">
            <span className="campo-busca-icone">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="search"
              placeholder="Buscar por descrição..."
              value={f.busca}
              onChange={(e) => f.setBusca(e.target.value)}
              className="input-busca"
            />
          </div>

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

          <FiltroMultiSelect
            label="Tipo"
            opcoes={OPCOES_TIPO}
            selecionados={f.tiposFiltro}
            onAlternar={f.toggleTipoFiltro}
            onLimpar={() => f.tiposFiltro.forEach((t) => f.toggleTipoFiltro(t))}
          />

          <FiltroSelect
            label="Parcelas"
            opcoes={OPCOES_PARCELAS}
            valor={f.parcelaFiltro}
            onChange={f.setParcelaFiltro}
          />
          <Button
          type="button"
          variant="ghost"
          size="sm"
          iconOnly
          onClick={() => {
            if (typeof onRecarregar === "function") {
              onRecarregar();
            } else {
              console.warn("onRecarregar não foi passado como função para FiltrosHistorico");
            }
          }}
          disabled={carregando}
          title={carregando ? "Atualizando..." : "Recarregar dados"}
          style={{
            padding: 8,
            borderColor: "var(--color-base-300)",
          }}
        >
          <RotateCw className={`w-4 h-4 transition-transform duration-200 ${carregando ? "animate-spin text-blue-500" : ""}`} />        </Button>


          {f.algumFiltroAtivo && (
            <button
              type="button"
              className="chip-limpar-tudo filtros-limpar"
              onClick={f.limparTodosFiltros}
            >
              Limpar filtros
            </button>
          )}
        </div>

        
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            marginLeft: "auto",
            flexShrink: 0,
          }}
        >
          <label className="filtro-por-pagina">
            Por página
            <select value={f.porPagina} onChange={(e) => f.setPorPagina(Number(e.target.value))}>
              {TAMANHOS_PAGINA.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {colunas && colunasHook && <SeletorColunas colunas={colunas} colunasHook={colunasHook} />}
        </div>
      </div>
    </>
  );
}