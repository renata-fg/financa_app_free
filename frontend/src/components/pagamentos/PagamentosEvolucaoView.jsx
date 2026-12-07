import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  buscarEvolucaoPagamentos,
  buscarEvolucaoPorGasto,
  buscarComparacaoAnual,
} from "../../api";
import { formatMoeda, formatMes } from "../../utils/format";
import EmptyState from "../ui/EmptyState";
import Chip from "../ui/Chip";
import { corCategorica } from "../../utils/theme";

const TOOLTIP_ESTILO = {
  contentStyle: {
    background: "var(--code-bg)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    maxHeight: 400,
    overflowY: "auto",
  },
  labelStyle: { color: "var(--text-h)", fontWeight: 600, marginBottom: 4 },
  wrapperStyle: { pointerEvents: "auto" },
};

const NOMES_MES_CURTO = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

const FILTROS_INICIAIS = { dataInicio: "", dataFim: "" };

export default function PagamentosEvolucaoView() {
  const [dados, setDados] = useState([]);
  const [porGasto, setPorGasto] = useState({ nomes_gastos: [], pontos: [] });
  const [comparacaoAnual, setComparacaoAnual] = useState({ anos: [], pontos: [] });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [destaque, setDestaque] = useState(null);
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);

  useEffect(() => {
    buscarComparacaoAnual()
      .then(setComparacaoAnual)
      .catch((e) => setErro(e.message));
  }, []);

  useEffect(() => {
    setCarregando(true);
    Promise.all([buscarEvolucaoPagamentos(filtros), buscarEvolucaoPorGasto(filtros)])
      .then(([lista, porGastoResp]) => {
        setDados(lista.map((p) => ({ ...p, mesLabel: formatMes(p.mes) })));
        setPorGasto(porGastoResp);
      })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, [filtros]);

  function atualizarFiltro(campo, valor) {
    setFiltros((atual) => ({ ...atual, [campo]: valor }));
  }

  const filtrosAtivos = filtros.dataInicio || filtros.dataFim;

  const filtrosEl = (
    <>
      <div className="filtros">
        <label className="filtro-campo">
          De
          <input
            type="month"
            value={filtros.dataInicio}
            onChange={(e) => atualizarFiltro("dataInicio", e.target.value)}
          />
        </label>
        <label className="filtro-campo">
          Até
          <input
            type="month"
            value={filtros.dataFim}
            onChange={(e) => atualizarFiltro("dataFim", e.target.value)}
          />
        </label>
      </div>
      {filtrosAtivos && (
        <div className="filtros-ativos">
          <Chip onRemove={() => setFiltros(FILTROS_INICIAIS)}>
            Período: {filtros.dataInicio ? formatMes(filtros.dataInicio) : "..."} –{" "}
            {filtros.dataFim ? formatMes(filtros.dataFim) : "..."}
          </Chip>
        </div>
      )}
    </>
  );

  function handleClicarLegenda(entry) {
    const nome = entry.dataKey;
    setDestaque((atual) => (atual === nome ? null : nome));
  }

  const dadosComparacaoAnual = comparacaoAnual.pontos.map((p) => ({
    mesLabel: NOMES_MES_CURTO[parseInt(p.mes_num, 10) - 1],
    ...p.valores,
  }));

  if (carregando) {
    return (
      <>
        {filtrosEl}
        <p className="estado-info">Carregando...</p>
      </>
    );
  }
  if (erro) return <p className="erro-msg">{erro}</p>;
  if (dados.length === 0) {
    return (
      <>
        {filtrosEl}
        {filtrosAtivos ? (
          <EmptyState
            variant="search"
            title="Nenhum lançamento encontrado"
            description="Não há pagamentos registrados nesse período. Tente ajustar o filtro de datas."
          />
        ) : (
          <EmptyState
            variant="chart"
            title="Ainda não há dados suficientes"
            description="Preencha os valores e marque os pagamentos em pelo menos um mês para ver a evolução aqui."
          />
        )}
      </>
    );
  }

  const dadosPorGasto = porGasto.pontos.map((p) => ({
    mesLabel: formatMes(p.mes),
    ...p.valores,
  }));

  return (
    <>
      {filtrosEl}

      <div className="grafico-card grafico-card-wide">
        <h3>Evolução mensal dos custos</h3>
        <p className="grafico-subtitulo">
          Barras: quanto foi pago (verde) e quanto ficou em aberto (vermelho) em cada mês. Linha:
          quanto você recebeu.
        </p>
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={dados}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="mesLabel" stroke="var(--text)" fontSize={12} />
            <YAxis stroke="var(--text)" fontSize={12} />
            <Tooltip {...TOOLTIP_ESTILO} formatter={(v) => formatMoeda(v)} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="pago" name="Pago" stackId="custos" fill="var(--success)" radius={[0, 0, 0, 0]} />
            <Bar
              dataKey="nao_pago"
              name="Não pago"
              stackId="custos"
              fill="var(--danger)"
              radius={[4, 4, 0, 0]}
            />
            <Line
              type="monotone"
              dataKey="recebido"
              name="Recebido"
              stroke="var(--accent)"
              strokeWidth={3}
              dot={{ r: 5 }}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {comparacaoAnual.anos.length > 1 && (
        <div className="grafico-card grafico-card-wide">
          <h3>Comparação ano a ano</h3>
          <p className="grafico-subtitulo">
            O mesmo mês em anos diferentes, lado a lado — dá pra ver se as contas estão subindo de
            um ano pro outro.
          </p>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={dadosComparacaoAnual}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="mesLabel" stroke="var(--text)" fontSize={12} />
              <YAxis stroke="var(--text)" fontSize={12} />
              <Tooltip {...TOOLTIP_ESTILO} formatter={(v) => formatMoeda(v)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {comparacaoAnual.anos.map((ano, i) => (
                <Bar
                  key={ano}
                  dataKey={ano}
                  name={ano}
                  fill={corCategorica(i)}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {porGasto.nomes_gastos.length > 0 && (
        <div className="grafico-card grafico-card-wide">
          <h3>Evolução de cada gasto</h3>
          <p className="grafico-subtitulo">
            Como o valor de cada conta mudou mês a mês — útil para ver o que está subindo. Clique
            num nome na legenda para destacar só aquela conta.
          </p>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={dadosPorGasto}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="mesLabel" stroke="var(--text)" fontSize={12} />
              <YAxis stroke="var(--text)" fontSize={12} />
              <Tooltip {...TOOLTIP_ESTILO} formatter={(v) => formatMoeda(v)} />
              <Legend
                wrapperStyle={{ fontSize: 12, cursor: "pointer" }}
                onClick={handleClicarLegenda}
                formatter={(value) => (
                  <span style={{ color: destaque && destaque !== value ? "var(--text)" : undefined }}>
                    {value}
                  </span>
                )}
              />
              {porGasto.nomes_gastos.map((nome, i) => {
                const emDestaque = !destaque || destaque === nome;
                return (
                  <Line
                    key={nome}
                    type="monotone"
                    dataKey={nome}
                    name={nome}
                    stroke={corCategorica(i)}
                    strokeWidth={destaque === nome ? 3 : 2}
                    strokeOpacity={emDestaque ? 1 : 0.12}
                    dot={emDestaque ? { r: 4 } : false}
                    connectNulls
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </>
  );
}
