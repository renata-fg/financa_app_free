import DateRangePicker from "../ui/DateRangePicker";
import Chip from "../ui/Chip";
import { formatData } from "../../utils/format";
import { FILTROS_INICIAIS } from "../../utils/graficosHelpers";

export default function FiltrosGraficos({
  filtros,
  setFiltros,
  categoriasDisponiveis,
}) {
  function atualizarFiltro(campo, valor) {
    setFiltros((atual) => ({ ...atual, [campo]: valor }));
  }

  const rotuloPeriodoAtivo =
    filtros.dataInicio && filtros.dataFim
      ? `${formatData(filtros.dataInicio)} – ${formatData(filtros.dataFim)}`
      : filtros.dataInicio
      ? `A partir de ${formatData(filtros.dataInicio)}`
      : filtros.dataFim
      ? `Até ${formatData(filtros.dataFim)}`
      : "Período";

  const chipsAtivos = [];
  if (filtros.dataInicio || filtros.dataFim) {
    chipsAtivos.push({
      chave: "periodo",
      rotulo: `Período: ${rotuloPeriodoAtivo}`,
      onRemove: () =>
        setFiltros((atual) => ({ ...atual, dataInicio: "", dataFim: "" })),
    });
  }
  if (filtros.origem) {
    chipsAtivos.push({
      chave: "origem",
      rotulo: `Origem: ${filtros.origem === "fatura" ? "Fatura" : "Extrato"}`,
      onRemove: () => atualizarFiltro("origem", ""),
    });
  }
  if (filtros.categoria) {
    chipsAtivos.push({
      chave: "categoria",
      rotulo: `Categoria: ${filtros.categoria}`,
      onRemove: () => atualizarFiltro("categoria", ""),
    });
  }
  if (filtros.tipo) {
    chipsAtivos.push({
      chave: "tipo",
      rotulo: `Tipo: ${filtros.tipo === "entrada" ? "Entrada" : "Saída"}`,
      onRemove: () => atualizarFiltro("tipo", ""),
    });
  }

  return (
    <div className="painel-filtros-topo">
      <div className="filtros">
        <DateRangePicker
          dataInicio={filtros.dataInicio}
          dataFim={filtros.dataFim}
          onChange={(range) => setFiltros((atual) => ({ ...atual, ...range }))}
        />
        <select
          value={filtros.origem}
          onChange={(e) => atualizarFiltro("origem", e.target.value)}
        >
          <option value="">Todas as origens</option>
          <option value="fatura">Fatura</option>
          <option value="extrato">Extrato</option>
        </select>
        <select
          value={filtros.categoria}
          onChange={(e) => atualizarFiltro("categoria", e.target.value)}
        >
          <option value="">Todas as categorias</option>
          {categoriasDisponiveis.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={filtros.tipo}
          onChange={(e) => atualizarFiltro("tipo", e.target.value)}
        >
          <option value="">Todos os tipos</option>
          <option value="entrada">Entrada</option>
          <option value="saida">Saída</option>
        </select>
      </div>
      {chipsAtivos.length > 0 && (
        <div className="filtros-ativos">
          {chipsAtivos.map((c) => (
            <Chip key={c.chave} onRemove={c.onRemove}>
              {c.rotulo}
            </Chip>
          ))}
          {chipsAtivos.length > 1 && (
            <button
              className="chip-limpar-tudo"
              onClick={() => setFiltros(FILTROS_INICIAIS)}
            >
              Limpar tudo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
