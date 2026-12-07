import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";

// Dropdown de categoria com visual próprio (hover, item ativo) — troca o
// <select> nativo, que em alguns navegadores mobile renderiza feio e sem
// hover (ver bug de fundo transparente corrigido antes nessa mesma tela).
export default function SeletorCategoria({ valor, opcoes, onSelecionar, onNovaCategoria }) {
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

  function escolher(opcao) {
    onSelecionar(opcao);
    setAberto(false);
  }

  return (
    <div className="seletor-categoria" ref={containerRef}>
      <button type="button" className="seletor-categoria-botao" onClick={() => setAberto((a) => !a)}>
        <span className="seletor-categoria-valor">{valor}</span>
        <ChevronDown className="w-3.5 h-3.5 seletor-categoria-seta" />
      </button>
      {aberto && (
        <div className="seletor-categoria-popover">
          <div className="seletor-categoria-lista">
            {opcoes.map((opcao) => (
              <button
                key={opcao}
                type="button"
                className={`seletor-categoria-item ${opcao === valor ? "seletor-categoria-item-ativo" : ""}`}
                onClick={() => escolher(opcao)}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{opcao}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="seletor-categoria-nova"
            onClick={() => {
              setAberto(false);
              onNovaCategoria();
            }}
          >
            <Plus className="w-3.5 h-3.5" /> Nova categoria...
          </button>
        </div>
      )}
    </div>
  );
}
