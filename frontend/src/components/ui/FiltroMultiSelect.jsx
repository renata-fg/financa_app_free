import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

// Filtro de múltipla escolha (ex: Categoria, Tipo) — botão em pílula que abre
// uma lista de checkboxes, pro usuário poder marcar mais de uma opção de vez.
export default function FiltroMultiSelect({ label, opcoes, selecionados, onAlternar, onLimpar }) {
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

  const quantidade = selecionados.size;
  const rotulo = quantidade > 0 ? `${label} (${quantidade})` : label;

  return (
    <div className="filtro-multi-select" ref={containerRef}>
      <button type="button" className="filtro-multi-select-botao" onClick={() => setAberto((a) => !a)}>
        {rotulo} <ChevronDown className="inline w-3.5 h-3.5" />
      </button>
      {aberto && (
        <div className="filtro-multi-select-popover">
          {opcoes.map((opcao) => (
            <label key={opcao.value} className="filtro-multi-select-opcao">
              <input
                type="checkbox"
                checked={selecionados.has(opcao.value)}
                onChange={() => onAlternar(opcao.value)}
              />
              {opcao.label}
            </label>
          ))}
          {quantidade > 0 && (
            <button type="button" className="filtro-multi-select-limpar" onClick={onLimpar}>
              Limpar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
