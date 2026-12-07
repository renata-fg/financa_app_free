import { useEffect, useState } from "react";
import { Lightbulb, X } from "lucide-react";
import { listarSugestoes, dispensarSugestao } from "../../api";
import { formatMoeda, formatData } from "../../utils/format";
import Button from "../ui/Button";
import Chip from "../ui/Chip";

export default function SugestoesEconomia() {
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [modalAberto, setModalAberto] = useState(false);

  useEffect(() => {
    carregar();
  }, []);

  function carregar() {
    setCarregando(true);
    listarSugestoes()
      .then((r) => setItens(r.itens))
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }

  async function handleDispensar(chave) {
    setItens((atual) => atual.filter((s) => s.chave !== chave));
    try {
      await dispensarSugestao(chave);
    } catch (e) {
      setErro(e.message);
      carregar(); // falhou ao salvar — traz a sugestão de volta
    }
  }

  // Regra 8/1: sem evidência suficiente, o ícone nem aparece — não há nada
  // genérico pra mostrar, só sugestões fundamentadas em dados de verdade.
  if (carregando || erro || itens.length === 0) return null;

  return (
    <>
      <div className="indicator icone-contador-wrapper">
        <Chip tone="danger" size="sm" className="indicator-item indicator-top indicator-end badge-xs">
          {itens.length}
        </Chip>
        <button
          type="button"
          className="icone-contador-botao"
          onClick={() => setModalAberto(true)}
          title="Sugestões de economia"
        >
          <Lightbulb className="w-5 h-5" />
        </button>
      </div>

      {modalAberto && (
        <div className="modal-overlay" onClick={() => setModalAberto(false)}>
          <div className="confirm-dialog pergunta-modal" onClick={(e) => e.stopPropagation()}>
            <h2>
              <Lightbulb className="inline w-4 h-4 mr-1" /> Sugestões de economia
            </h2>
            <p className="confirm-dialog-mensagem">
              Padrões identificados no seu histórico — estimativas pra você avaliar, não
              recomendações automáticas de corte.
            </p>

            <div className="sugestoes-lista">
              {itens.map((s) => (
                <div key={s.chave} className="sugestao-card">
                  <div className="sugestao-cabecalho">
                    <span className="sugestao-titulo">{s.titulo}</span>
                    <button
                      type="button"
                      className="sugestao-dispensar"
                      onClick={() => handleDispensar(s.chave)}
                      title="Dispensar sugestão"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="sugestao-explicacao">{s.explicacao}</p>
                  <p className="sugestao-estimativa">
                    Economia estimada: <strong>{formatMoeda(s.economia_estimada)}</strong>
                    <span className="sugestao-estimativa-nota"> (estimativa, não garantida)</span>
                  </p>
                  <details className="sugestao-evidencias">
                    <summary>Ver {s.evidencias.length} transação(ões) que embasam essa sugestão</summary>
                    <ul>
                      {s.evidencias.map((ev, i) => (
                        <li key={i}>
                          {formatData(ev.data)} — {ev.descricao} — {formatMoeda(ev.valor)}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              ))}
            </div>

            <div className="confirm-dialog-acoes">
              <Button type="button" variant="secondary" onClick={() => setModalAberto(false)}>
                Fechar
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
