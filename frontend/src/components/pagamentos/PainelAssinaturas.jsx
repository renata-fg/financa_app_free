import { useEffect, useState } from "react";
import { Repeat, Calendar, ShieldAlert } from "lucide-react";
import { buscarAssinaturasRecorrentes } from "../../api";
import { formatMoeda } from "../../utils/format";

export default function PainelAssinaturas({ dataInicio, dataFim }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    setCarregando(true);
    buscarAssinaturasRecorrentes({ dataInicio, dataFim })
      .then(setDados)
      .catch(() => setDados(null))
      .finally(() => setCarregando(false));
  }, [dataInicio, dataFim]);

  if (carregando) {
    return (
      <div className="grafico-card">
        <h3>Assinaturas e Recorrências</h3>
        <p className="estado-info">Analisando cobranças fixas...</p>
      </div>
    );
  }

  if (!dados || dados.itens.length === 0) {
    return null;
  }

  return (
    <div className="grafico-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div>
          <h3>Impacto de Assinaturas e Recorrências</h3>
          <p className="grafico-subtitulo">
            Serviços contínuos, clubes, tarifas e assinaturas anualizadas (x12).
          </p>
        </div>
        <Repeat size={20} className="kpi-icone" style={{ color: "var(--accent)" }} />
      </div>

      {/* Cards de Destaque Mensal vs Anual */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
        <div style={{ background: "var(--bg-subtle, rgba(255,255,255,0.03))", padding: 12, borderRadius: 8, border: "1px solid var(--border)" }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Total Mensal Atual</span>
          <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text-h)", marginTop: 2 }}>
            {formatMoeda(dados.total_mensal)}
          </div>
        </div>

        <div style={{ background: "rgba(239, 68, 68, 0.08)", padding: 12, borderRadius: 8, border: "1px solid rgba(239, 68, 68, 0.2)" }}>
          <span style={{ fontSize: 12, color: "var(--danger, #ef4444)", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
            <Calendar size={13} /> Projeção em 12 Meses
          </span>
          <div style={{ fontSize: 18, fontWeight: 700, color: "var(--danger, #ef4444)", marginTop: 2 }}>
            {formatMoeda(dados.total_anual)}
          </div>
        </div>
      </div>

      {/* Lista individual dos serviços recorrentes */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 280, overflowY: "auto" }}>
        {dados.itens.map((item) => (
          <div
            key={item.nome}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "8px 10px",
              background: "var(--code-bg)",
              borderRadius: 6,
              border: "1px solid var(--border)",
              fontSize: 13,
            }}
          >
            <div>
              <div style={{ fontWeight: 600, color: "var(--text-h)" }}>{item.nome}</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                {item.categoria} {item.meses_detectados > 1 && `· Presente em ${item.meses_detectados} meses`}
              </div>
            </div>

            <div style={{ textAlign: "right" }}>
              <div style={{ fontWeight: 600, color: "var(--text-h)" }}>
                {formatMoeda(item.valor_mensal)} <span style={{ fontSize: 11, fontWeight: 400, color: "var(--text-muted)" }}>/mês</span>
              </div>
              <div style={{ fontSize: 11, color: "var(--danger, #ef4444)", fontWeight: 500 }}>
                {formatMoeda(item.valor_anual)} /ano
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}