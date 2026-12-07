import { useEffect, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from "recharts";
import { buscarGastosPorDiaSemana } from "../../api";
import { formatMoeda } from "../../utils/format";
import { TOOLTIP_ESTILO } from "../../utils/graficosHelpers";

const DIAS_CURTOS = { Segunda: "Seg", Terça: "Ter", Quarta: "Qua", Quinta: "Qui", Sexta: "Sex", Sábado: "Sáb", Domingo: "Dom" };

export default function GraficoGastosPorDiaSemana({ dataInicio, dataFim }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    setCarregando(true);
    buscarGastosPorDiaSemana({ dataInicio, dataFim })
      .then(setDados)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, [dataInicio, dataFim]);

  if (carregando || erro || !dados) return null;

  const grafico = dados.dias.map((d) => ({ ...d, diaCurto: DIAS_CURTOS[d.dia_label] || d.dia_label }));

  return (
    <div className="grafico-card">
      <h3>Gastos variáveis por dia da semana</h3>
      <p className="grafico-subtitulo">
        Em quais dias você mais concentra gastos de estilo de vida (exclui contas fixas).
      </p>

      {dados.total_variavel <= 0 ? (
        <p className="nova-meta-dica">Ainda não há gastos variáveis registrados neste período.</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={190}>
            <BarChart data={grafico} margin={{ top: 4, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
              <XAxis dataKey="diaCurto" stroke="var(--text)" fontSize={11} tickLine={false} />
              <YAxis stroke="var(--text)" fontSize={11} tickFormatter={(v) => `R$${v}`} width={50} />
              <Tooltip
                {...TOOLTIP_ESTILO}
                formatter={(v) => [formatMoeda(v), "Gasto variável"]}
                labelFormatter={(_, payload) => payload?.[0]?.payload?.dia_label}
              />
              <Bar dataKey="total" radius={[3, 3, 0, 0]}>
                {grafico.map((d) => (
                  <Cell
                    key={d.dia_semana}
                    fill={d.dia_label === dados.dia_destaque ? "var(--accent)" : "var(--border-color)"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          {dados.insight && (
            <div className="distribuicao-recomendacao">
              <p>{dados.insight}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
