import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { formatMoeda } from "../../utils/format";
import { TOOLTIP_ESTILO, META_POUPANCA_PADRAO } from "../../utils/graficosHelpers";

function PontoPoupancaCustomizado(props) {
  const { cx, cy, value } = props;
  if (cx == null || cy == null || value == null) return null;
  const isNegativo = value < 0;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      fill={isNegativo ? "var(--danger)" : "var(--accent)"}
      stroke="var(--bg)"
      strokeWidth={1.5}
    />
  );
}

function RotuloPoupancaCustomizado(props) {
  const { x, y, value } = props;
  if (x == null || y == null || value == null) return null;
  const isNegativo = value < 0;
  return (
    <text
      x={x}
      y={isNegativo ? y + 13 : y - 7}
      fill={isNegativo ? "var(--danger)" : "var(--text-h)"}
      fontSize={10}
      fontWeight={600}
      textAnchor="middle"
    >
      {`${value > 0 ? "+" : ""}${value.toFixed(0)}%`}
    </text>
  );
}

export default function GraficoTaxaPoupanca({ dados }) {
  return (
    <div className="grafico-card">
      <div className="card-cabecalho-inline">
        <h3>Taxa de Poupança Mensal</h3>
        <span className="card-meta-tag">Meta: {META_POUPANCA_PADRAO}%</span>
      </div>
      <p className="grafico-subtitulo">
        Percentual poupado em relação às entradas.
      </p>

      <ResponsiveContainer width="100%" height={210}>
        <LineChart
          data={dados}
          margin={{ top: 12, right: 15, left: -15, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
          <XAxis dataKey="mesLabel" stroke="var(--text)" fontSize={11} />
          <YAxis
            stroke="var(--text)"
            fontSize={11}
            tickFormatter={(v) => `${v}%`}
            domain={[
              (dataMin) => Math.min(Math.floor(dataMin / 10) * 10, -10),
              (dataMax) => Math.max(Math.ceil(dataMax / 10) * 10, 30),
            ]}
          />
          <Tooltip
            {...TOOLTIP_ESTILO}
            content={({ active, payload, label }) => {
              if (!active || !payload || !payload.length) return null;
              const item = payload[0].payload;
              if (item.taxa == null) return null;
              const isNegativo = item.taxa < 0;
              return (
                <div style={TOOLTIP_ESTILO.contentStyle}>
                  <div style={{ fontWeight: 600, color: "var(--text-h)" }}>
                    {label}
                  </div>
                  <div
                    style={{
                      color: isNegativo ? "var(--danger)" : "var(--success)",
                    }}
                  >
                    {isNegativo ? "" : "+"}
                    {item.taxa.toFixed(1)}% ({formatMoeda(item.sobraEmReais)})
                  </div>
                </div>
              );
            }}
          />

          <ReferenceLine y={0} stroke="var(--text)" strokeDasharray="2 2" opacity={0.3} />

          <ReferenceLine
            y={META_POUPANCA_PADRAO}
            stroke="var(--success)"
            strokeDasharray="3 3"
            strokeWidth={1}
          />

          <Line
            type="monotone"
            dataKey="taxa"
            name="Taxa"
            stroke="var(--accent)"
            strokeWidth={2}
            dot={<PontoPoupancaCustomizado />}
            label={<RotuloPoupancaCustomizado />}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
