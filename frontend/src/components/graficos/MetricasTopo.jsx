import { AlertTriangle, Zap } from "lucide-react";
import { formatMoeda } from "../../utils/format";
import { formatPercentual } from "../../utils/graficosHelpers";

export default function MetricasTopo({
  resumo,
  taxaPoupancaPeriodo,
  maiorGastoVariavel,
  maiorItemVariavel,
}) {
  return (
    <div
      className="metricas-topo-grid"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, minmax(0, 1fr)) repeat(2, minmax(0, 1.35fr))",
        gap: "8px",
        alignItems: "stretch",
        marginBottom: "6px",
      }}
    >
      <div className="kpi-card" style={{ padding: "8px 12px", minWidth: 0 }}>
        <span className="kpi-label">Entradas</span>
        <span className="kpi-valor kpi-positivo" style={{ fontSize: "16px" }}>
          {formatMoeda(resumo.total_entradas)}
        </span>
      </div>
      <div className="kpi-card" style={{ padding: "8px 12px", minWidth: 0 }}>
        <span className="kpi-label">Saídas</span>
        <span className="kpi-valor kpi-negativo" style={{ fontSize: "16px" }}>
          {formatMoeda(resumo.total_saidas)}
        </span>
      </div>
      <div className="kpi-card" style={{ padding: "8px 12px", minWidth: 0 }}>
        <span className="kpi-label">Saldo</span>
        <span
          className={`kpi-valor ${resumo.saldo >= 0 ? "kpi-positivo" : "kpi-negativo"}`}
          style={{ fontSize: "16px" }}
        >
          {formatMoeda(resumo.saldo)}
        </span>
      </div>
      <div className="kpi-card" style={{ padding: "8px 12px", minWidth: 0 }}>
        <span className="kpi-label">Taxa de Poupança</span>
        <span
          className={`kpi-valor ${
            taxaPoupancaPeriodo >= 0 ? "kpi-positivo" : "kpi-negativo"
          }`}
          style={{ fontSize: "16px" }}
        >
          {formatPercentual(taxaPoupancaPeriodo)}
        </span>
      </div>

      {maiorGastoVariavel && (
        <div className="insight-card" style={{ padding: "8px 12px", minWidth: 0 }}>
          <span className="insight-icone" style={{ flexShrink: 0 }}>
            <AlertTriangle size={17} strokeWidth={2} />
          </span>
          <div style={{ minWidth: 0, overflow: "hidden" }}>
            <span className="insight-rotulo">Onde economizar</span>
            <span className="insight-valor" style={{ fontSize: "13px" }}>
              {maiorGastoVariavel.categoria}
            </span>
            <span className="insight-detalhe" style={{ fontSize: "10px" }}>
              {formatMoeda(maiorGastoVariavel.total)} ·{" "}
              {formatPercentual(maiorGastoVariavel.percentual)}
            </span>
          </div>
        </div>
      )}

      {maiorItemVariavel && (
        <div className="insight-card" style={{ padding: "8px 12px", minWidth: 0 }}>
          <span className="insight-icone" style={{ flexShrink: 0 }}>
            <Zap size={17} strokeWidth={2} />
          </span>
          <div style={{ minWidth: 0, overflow: "hidden" }}>
            <span className="insight-rotulo">Maior gasto pontual</span>
            <span className="insight-valor" style={{ fontSize: "13px" }}>
              {maiorItemVariavel.descricao}
            </span>
            <span className="insight-detalhe" style={{ fontSize: "10px" }}>
              {formatMoeda(maiorItemVariavel.total)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
