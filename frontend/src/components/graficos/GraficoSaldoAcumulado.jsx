import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { formatMoeda } from "../../utils/format";
import { TOOLTIP_ESTILO } from "../../utils/graficosHelpers";

export default function GraficoSaldoAcumulado({ dados }) {
  const saldoFinal = dados.length > 0 ? dados[dados.length - 1].saldo_acumulado : 0;
  const cor = saldoFinal >= 0 ? "var(--success)" : "var(--danger)";

  return (
    <div className="grafico-card">
      <div className="card-cabecalho-inline">
        <h3>Saldo acumulado</h3>
        <span className="card-sub-nota">{formatMoeda(saldoFinal)}</span>
      </div>
      <p className="grafico-subtitulo">
        Quanto sobrou (ou faltou) no total, somando o saldo de cada mês ao longo do tempo.
      </p>
      <ResponsiveContainer width="100%" height={210}>
        <AreaChart data={dados} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="gradienteSaldoAcumulado" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={cor} stopOpacity={0.35} />
              <stop offset="95%" stopColor={cor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
          <XAxis dataKey="mesLabel" stroke="var(--text)" fontSize={11} />
          <YAxis stroke="var(--text)" fontSize={11} tickFormatter={(v) => `R$${v / 1000}k`} />
          <Tooltip
            {...TOOLTIP_ESTILO}
            formatter={(v, nome) => [formatMoeda(v), nome === "saldo_acumulado" ? "Saldo acumulado" : "Saldo do mês"]}
          />
          <ReferenceLine y={0} stroke="var(--border-color)" strokeDasharray="3 3" />
          <Area
            type="monotone"
            dataKey="saldo_acumulado"
            stroke={cor}
            strokeWidth={2}
            fill="url(#gradienteSaldoAcumulado)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
