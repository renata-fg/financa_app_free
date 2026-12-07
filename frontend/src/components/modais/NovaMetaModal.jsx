import { useEffect, useState } from "react";
import { sugerirMeta } from "../../api";
import { formatMoeda, formatMes } from "../../utils/format";
import Button from "../ui/Button";

export default function NovaMetaModal({
  aberto,
  mesInicial,
  categorias,
  categoriaInicial,
  salvando,
  onCriar,
  onCancelar,
}) {
  const [categoria, setCategoria] = useState("");
  const [mesInicio, setMesInicio] = useState(mesInicial);
  const [mesFim, setMesFim] = useState(mesInicial);
  const [percentual, setPercentual] = useState(10);
  const [sugestao, setSugestao] = useState(null);
  const [carregandoSugestao, setCarregandoSugestao] = useState(false);

  // Reinicia o formulário toda vez que o modal é reaberto.
  useEffect(() => {
    if (aberto) {
      setCategoria(categoriaInicial || "");
      setMesInicio(mesInicial);
      setMesFim(mesInicial);
      setPercentual(10);
      setSugestao(null);
    }
  }, [aberto, mesInicial, categoriaInicial]);

  useEffect(() => {
    if (!aberto || !categoria || !mesInicio || !mesFim || mesFim < mesInicio) {
      setSugestao(null);
      return;
    }
    let cancelado = false;
    setCarregandoSugestao(true);
    sugerirMeta(categoria, mesInicio, mesFim, percentual)
      .then((s) => {
        if (!cancelado) setSugestao(s);
      })
      .catch(() => {
        if (!cancelado) setSugestao(null);
      })
      .finally(() => {
        if (!cancelado) setCarregandoSugestao(false);
      });
    return () => {
      cancelado = true;
    };
  }, [aberto, categoria, mesInicio, mesFim, percentual]);

  if (!aberto) return null;

  const periodoValido = categoria && mesInicio && mesFim && mesFim >= mesInicio;
  const temSugestao = sugestao?.valor_sugerido != null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!periodoValido || !temSugestao) return;
    onCriar({
      categoria,
      valorLimite: sugestao.valor_sugerido,
      mesInicio,
      mesFim,
      tipo: "manual",
    });
  }

  return (
    <div className="modal-overlay">
      <form className="confirm-dialog nova-meta-dialog" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h2>Nova meta de gastos</h2>

        <label className="edit-dialog-campo">
          Categoria
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} required>
            <option value="">Escolha uma categoria...</option>
            {categorias.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <div className="edit-dialog-linha">
          <label className="edit-dialog-campo">
            De
            <input
              type="month"
              value={mesInicio}
              onChange={(e) => setMesInicio(e.target.value)}
              required
            />
          </label>
          <label className="edit-dialog-campo">
            Até
            <input type="month" value={mesFim} onChange={(e) => setMesFim(e.target.value)} required />
          </label>
        </div>
        {mesFim < mesInicio && (
          <p className="erro-msg">O mês final não pode vir antes do mês inicial.</p>
        )}

        <label className="edit-dialog-campo">
          Quanto quer economizar em relação à sua média
          <div className="campo-slider-percentual">
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={percentual}
              onChange={(e) => setPercentual(Number(e.target.value))}
              className="slider-percentual"
            />
            <span className="slider-percentual-valor">{percentual}%</span>
          </div>
        </label>

        <div className="nova-meta-smart">
          {!categoria ? (
            <p className="nova-meta-dica">Escolha uma categoria para calcular o valor.</p>
          ) : carregandoSugestao ? (
            <p className="nova-meta-dica">Calculando...</p>
          ) : temSugestao ? (
            <div className="nova-meta-sugestao-card">
              <div className="nova-meta-sugestao-valores">
                <span className="nova-meta-sugestao-valor">{formatMoeda(sugestao.valor_sugerido)}</span>
                <span className="nova-meta-sugestao-mensal">
                  {formatMoeda(sugestao.valor_sugerido / sugestao.numero_meses_periodo)}/mês
                </span>
              </div>
              <span className="nova-meta-sugestao-detalhe">
                Sua média é {formatMoeda(sugestao.media_mensal)}/mês em{" "}
                {sugestao.meses_historico.map((m, i) => (
                  <span key={m.mes}>
                    {i > 0 && ", "}
                    {formatMes(m.mes)} ({formatMoeda(m.gasto)})
                  </span>
                ))}
                , o que projetado pra {sugestao.numero_meses_periodo}{" "}
                {sugestao.numero_meses_periodo === 1 ? "mês" : "meses"} ({formatMes(mesInicio)}
                {mesFim !== mesInicio ? ` a ${formatMes(mesFim)}` : ""}) daria{" "}
                {formatMoeda(sugestao.valor_projetado)} — com {percentual}% de corte, a meta fica
                no valor acima.
              </span>
            </div>
          ) : (
            <p className="nova-meta-dica">
              Ainda não há histórico de gastos em <strong>{categoria}</strong> nos 2 meses antes de{" "}
              {formatMes(mesInicio)} para calcular um valor.
            </p>
          )}
        </div>

        <div className="confirm-dialog-acoes">
          <Button type="button" variant="secondary" onClick={onCancelar} disabled={salvando}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={salvando || !periodoValido || !temSugestao}>
            {salvando ? "Criando..." : "Criar meta"}
          </Button>
        </div>
      </form>
    </div>
  );
}
