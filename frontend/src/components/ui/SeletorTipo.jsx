import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

const OPCOES = [
  { valor: "saida", label: "Saída" },
  { valor: "entrada", label: "Entrada" },
  { valor: "pagamento_fatura", label: "Neutro" },
];

// Mesmo padrão do SeletorCategoria — troca o <select> nativo pra ter hover e
// fundo sólido de verdade, mantendo as cores por tipo (verde/neutro/padrão).
export default function SeletorTipo({ valor, onSelecionar }) {
  const [aberto, setAberto] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleClickFora(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", handleClickFora);
    return () => document.removeEventListener("mousedown", handleClickFora);
  }, []);

  const opcaoAtual = OPCOES.find((o) => o.valor === valor) || OPCOES[0];

  function escolher(opcao) {
    onSelecionar(opcao.valor);
    setAberto(false);
  }

  return (
    <div className="seletor-categoria seletor-tipo" ref={containerRef}>
      <button
        type="button"
        className={`seletor-categoria-botao select-tipo select-tipo-${valor}`}
        onClick={() => setAberto((a) => !a)}
      >
        <span className="seletor-categoria-valor">{opcaoAtual.label}</span>
        <ChevronDown className="w-3.5 h-3.5 seletor-categoria-seta" />
      </button>
      {aberto && (
        <div className="seletor-categoria-popover">
          <div className="seletor-categoria-lista">
            {OPCOES.map((opcao) => (
              <button
                key={opcao.valor}
                type="button"
                className={`seletor-categoria-item select-tipo-${opcao.valor} ${
                  opcao.valor === valor ? "seletor-categoria-item-ativo" : ""
                }`}
                onClick={() => escolher(opcao)}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{opcao.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
