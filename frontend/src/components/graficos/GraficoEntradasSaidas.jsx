import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { ChartColumn, ChartLine } from "lucide-react";
import { formatMoeda } from "../../utils/format";
import { TOOLTIP_ESTILO } from "../../utils/graficosHelpers";
import Button from "../ui/Button";

export default function GraficoEntradasSaidas({ dadosDiario, dadosMensal }) {
  const [tipo, setTipo] = useState("linha");
  const [granularidade, setGranularidade] = useState("diario");
  const Grafico = tipo === "linha" ? LineChart : BarChart;
  const dados = granularidade === "diario" ? dadosDiario : dadosMensal;

  return (
    <div className="grafico-card">
      <div className="card-cabecalho-inline">
        <h3>Entradas vs. Saídas</h3>
        <div className="grafico-tipo-toggle">
          <Button
            type="button"
            variant={granularidade === "diario" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setGranularidade("diario")}
            title="Ver por dia"
          >
            Diário
          </Button>
          <Button
            type="button"
            variant={granularidade === "mensal" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setGranularidade("mensal")}
            title="Ver por mês"
          >
            Mensal
          </Button>
          <Button
            type="button"
            variant={tipo === "linha" ? "primary" : "secondary"}
            size="sm"
            iconOnly
            onClick={() => setTipo("linha")}
            title="Ver como linha"
          >
            <ChartLine className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant={tipo === "barra" ? "primary" : "secondary"}
            size="sm"
            iconOnly
            onClick={() => setTipo("barra")}
            title="Ver como barras"
          >
            <ChartColumn className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
      <p className="grafico-subtitulo">
        Comparativo do fluxo financeiro {granularidade === "diario" ? "dia a dia" : "mês a mês"}.
      </p>
      <ResponsiveContainer width="100%" height={210}>
        <Grafico data={dados} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
          <XAxis dataKey="rotulo" stroke="var(--text)" fontSize={11} minTickGap={16} />
          <YAxis
            stroke="var(--text)"
            fontSize={11}
            tickFormatter={(v) => `R$${v / 1000}k`}
          />
          <Tooltip {...TOOLTIP_ESTILO} formatter={(v) => formatMoeda(v)} />
          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 4 }} />
          {tipo === "linha" ? (
            <>
              <Line
                type="monotone"
                dataKey="entradas"
                name="Entradas"
                stroke="var(--success)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="saidas"
                name="Saídas"
                stroke="var(--danger)"
                strokeWidth={2}
                dot={false}
              />
            </>
          ) : (
            <>
              <Bar dataKey="entradas" name="Entradas" fill="var(--success)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="saidas" name="Saídas" fill="var(--danger)" radius={[3, 3, 0, 0]} />
            </>
          )}
        </Grafico>
      </ResponsiveContainer>
    </div>
  );
}
