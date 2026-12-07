import { useEffect, useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { listarPerguntas, dispensarPergunta } from "../../api";
import Chip from "../ui/Chip";
import PerguntasListaModal from "../modais/PerguntasListaModal";
import ResponderPerguntaModal from "../modais/ResponderPerguntaModal";

export default function PerguntasPendentes() {
  const [itens, setItens] = useState([]);
  const [hubAberto, setHubAberto] = useState(false);
  const [perguntaAberta, setPerguntaAberta] = useState(null);

  useEffect(() => {
    carregar();
  }, []);

  function carregar() {
    listarPerguntas()
      .then((r) => setItens(r.itens))
      .catch(() => {});
  }

  async function handleDispensar(chave) {
    setItens((atual) => atual.filter((p) => p.chave !== chave));
    try {
      await dispensarPergunta(chave);
    } catch {
      carregar();
    }
  }

  function handleAbrirPergunta(p) {
    setHubAberto(false);
    setPerguntaAberta(p);
  }

  // Volta da tela de uma pergunta específica pra lista — não fecha tudo.
  function handleVoltarParaLista() {
    setPerguntaAberta(null);
    setHubAberto(true);
  }

  function handleRespondida() {
    setPerguntaAberta(null);
    carregar();
  }

  if (itens.length === 0) return null;

  return (
    <>
      <div className="indicator icone-contador-wrapper">
        <Chip tone="danger" size="sm" className="indicator-item indicator-top indicator-end badge-xs">
          {itens.length}
        </Chip>
        <button
          type="button"
          className="icone-contador-botao"
          onClick={() => setHubAberto(true)}
          title="Perguntas pendentes"
        >
          <MessageCircleQuestion className="w-5 h-5" />
        </button>
      </div>

      <PerguntasListaModal
        aberto={hubAberto}
        itens={itens}
        onFechar={() => setHubAberto(false)}
        onAbrirPergunta={handleAbrirPergunta}
        onDispensar={handleDispensar}
      />

      <ResponderPerguntaModal
        pergunta={perguntaAberta}
        onFechar={() => setPerguntaAberta(null)}
        onVoltar={handleVoltarParaLista}
        onRespondida={handleRespondida}
      />
    </>
  );
}
