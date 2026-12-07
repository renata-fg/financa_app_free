import { useEffect, useState } from "react";
import { buscarResumo, listarCategorias } from "../api";
import { formatMes, formatDiaCurto } from "../utils/format";
import EmptyState from "../components/ui/EmptyState";
import Distribuicao503020 from "../components/graficos/Distribuicao503020";
import RadarGastosRepetidos from "../components/graficos/RadarGastosRepetidos";
import PainelAssinaturas from "../components/pagamentos/PainelAssinaturas";
import FiltrosGraficos from "../components/graficos/FiltrosGraficos";
import MetricasTopo from "../components/graficos/MetricasTopo";
import GraficoEntradasSaidas from "../components/graficos/GraficoEntradasSaidas";
import GraficoRankingCategorias from "../components/graficos/GraficoRankingCategorias";
import GraficoTaxaPoupanca from "../components/graficos/GraficoTaxaPoupanca";
import GraficoGastosPorDiaSemana from "../components/graficos/GraficoGastosPorDiaSemana";
import GraficoSaldoAcumulado from "../components/graficos/GraficoSaldoAcumulado";
import { FILTROS_INICIAIS, isCustoFixo } from "../utils/graficosHelpers";

export default function GraficosPage() {
  const [resumo, setResumo] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
  const [categoriasDisponiveis, setCategoriasDisponiveis] = useState([]);

  useEffect(() => {
    listarCategorias().then(setCategoriasDisponiveis);
  }, []);

  useEffect(() => {
    setCarregando(true);
    buscarResumo(filtros)
      .then(setResumo)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, [filtros]);

  const filtrosAtivos =
    filtros.dataInicio ||
    filtros.dataFim ||
    filtros.origem ||
    filtros.categoria ||
    filtros.tipo;

  const filtrosEl = (
    <FiltrosGraficos
      filtros={filtros}
      setFiltros={setFiltros}
      categoriasDisponiveis={categoriasDisponiveis}
    />
  );

  if (carregando) {
    return (
      <div className="graficos-page one-pager">
        <h1 className="titulo-painel">Gráficos</h1>
        {filtrosEl}
        <p className="estado-info">Carregando...</p>
      </div>
    );
  }
  if (erro) return <p className="erro-msg">{erro}</p>;
  if (!resumo || resumo.quantidade_transacoes === 0) {
    return (
      <div className="graficos-page one-pager">
        <h1 className="titulo-painel">Gráficos</h1>
        {filtrosEl}
        {filtrosAtivos ? (
          <EmptyState
            variant="search"
            title="Nenhuma transação encontrada"
            description="Tente ajustar os filtros."
          />
        ) : (
          <EmptyState
            variant="chart"
            title="Ainda não há dados"
            description="Envie extratos ou faturas para visualizar o painel."
          />
        )}
      </div>
    );
  }

  const dadosFluxoDiario = resumo.por_dia.map((d) => ({
    rotulo: formatDiaCurto(d.dia),
    entradas: d.entradas,
    saidas: d.saidas,
  }));

  const dadosFluxoMensal = resumo.por_mes.map((m) => ({
    rotulo: formatMes(m.mes),
    entradas: m.entradas,
    saidas: m.saidas,
  }));

  const dadosSaldoAcumulado = resumo.evolucao_saldo.map((p) => ({
    mesLabel: formatMes(p.mes),
    saldo_mes: p.saldo_mes,
    saldo_acumulado: p.saldo_acumulado,
  }));

  const dadosRankingCategorias = [...resumo.por_categoria]
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)
    .reverse();

  const taxaPoupancaPeriodo =
    resumo.total_entradas > 0
      ? ((resumo.total_entradas - resumo.total_saidas) / resumo.total_entradas) * 100
      : 0;

  const categoriasVariaveis = resumo.por_categoria
    .filter((c) => !isCustoFixo(c.categoria))
    .map((c) => ({
      ...c,
      percentual:
        resumo.total_saidas > 0 ? (c.total / resumo.total_saidas) * 100 : 0,
    }));
  const maiorGastoVariavel = categoriasVariaveis[0] || resumo.por_categoria[0];

  const descricoesVariaveis = resumo.top_descricoes.filter(
    (d) => !isCustoFixo("", d.descricao)
  );
  const maiorItemVariavel = descricoesVariaveis[0] || resumo.top_descricoes[0];

  const dadosPoupanca = resumo.por_mes.map((m) => {
    const sobraEmReais = m.entradas - m.saidas;
    return {
      mesLabel: formatMes(m.mes),
      taxa: m.entradas > 0 ? (sobraEmReais / m.entradas) * 100 : null,
      sobraEmReais,
      entradas: m.entradas,
      saidas: m.saidas,
    };
  });

  return (
    <div className="graficos-page one-pager">
      <h1 className="titulo-painel">Gráficos</h1>

      {filtrosEl}

      <MetricasTopo
        resumo={resumo}
        taxaPoupancaPeriodo={taxaPoupancaPeriodo}
        maiorGastoVariavel={maiorGastoVariavel}
        maiorItemVariavel={maiorItemVariavel}
      />

      <Distribuicao503020 dataInicio={filtros.dataInicio} dataFim={filtros.dataFim} />

      <div className="graficos-grid">
        <GraficoEntradasSaidas dadosDiario={dadosFluxoDiario} dadosMensal={dadosFluxoMensal} />
        <GraficoSaldoAcumulado dados={dadosSaldoAcumulado} />
        <RadarGastosRepetidos dataInicio={filtros.dataInicio} dataFim={filtros.dataFim} />
        <GraficoGastosPorDiaSemana dataInicio={filtros.dataInicio} dataFim={filtros.dataFim} />
        <PainelAssinaturas dataInicio={filtros.dataInicio} dataFim={filtros.dataFim} />
        <GraficoRankingCategorias dados={dadosRankingCategorias} />
        <GraficoTaxaPoupanca dados={dadosPoupanca} />
      </div>
    </div>
  );
}
