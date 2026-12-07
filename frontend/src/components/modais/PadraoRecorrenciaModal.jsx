import { formatMoeda, formatData } from "../../utils/format";
import Button from "../ui/Button";

const ROTULO_CONFIANCA = {
  alta: "Confiança alta",
  media: "Confiança média",
};

export default function PadraoRecorrenciaModal({ padrao, onFechar }) {
  if (!padrao) return null;

  return (
    <div className="modal-overlay" onClick={onFechar}>
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>{padrao.nome}</h2>
        <p className="confirm-dialog-mensagem">
          Possível recorrência identificada pelo padrão de valor e intervalo entre as datas das
          compras — isso não confirma que é uma assinatura ou cobrança fixa, só sinaliza o padrão
          pra você avaliar.
        </p>

        <div className="padrao-recorrencia-resumo">
          <span className={`badge-recorrencia badge-recorrencia-${padrao.confianca}`}>
            {ROTULO_CONFIANCA[padrao.confianca] || padrao.confianca}
          </span>
          <span>{padrao.quantidade_ocorrencias} ocorrências</span>
          <span>Valor médio: {formatMoeda(padrao.valor_medio)}</span>
          {padrao.frequencia_estimada && <span>Frequência estimada: {padrao.frequencia_estimada}</span>}
        </div>

        <ul className="padrao-recorrencia-lista">
          {padrao.transacoes.map((t) => (
            <li key={t.id}>
              <span>{formatData(t.data_iso, t.data)}</span>
              <span>{t.apelido || t.descricao}</span>
              <span>{formatMoeda(Math.abs(t.valor ?? 0))}</span>
            </li>
          ))}
        </ul>

        <div className="confirm-dialog-acoes">
          <Button type="button" variant="secondary" onClick={onFechar}>
            Fechar
          </Button>
        </div>
      </div>
    </div>
  );
}
