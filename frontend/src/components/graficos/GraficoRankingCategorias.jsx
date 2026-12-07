import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { formatMoeda } from "../../utils/format";
import { TOOLTIP_ESTILO } from "../../utils/graficosHelpers";

export default function GraficoRankingCategorias({ dados }) {
  return (
    <div className="grafico-card">
      <div className="card-cabecalho-inline">
        <h3>Ranking de Gastos por Categoria</h3>
        <span className="card-sub-nota">Top 6</span>
      </div>
      <p className="grafico-subtitulo">Maiores despesas do período.</p>
      <ResponsiveContainer width="100%" height={210}>
        <BarChart
          data={dados}
          layout="vertical"
          margin={{ top: 4, right: 15, left: 5, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="var(--border-color)"
          />
          <XAxis
            type="number"
            stroke="var(--text)"
            fontSize={11}
            tickFormatter={(v) => `R$${v / 1000}k`}
          />
          <YAxis
            type="category"
            dataKey="categoria"
            stroke="var(--text)"
            fontSize={11}
            width={90}
            tickLine={false}
          />
          <Tooltip {...TOOLTIP_ESTILO} formatter={(v) => [formatMoeda(v), "Gasto"]} />
          <Bar dataKey="total" fill="var(--accent)" radius={[0, 3, 3, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
