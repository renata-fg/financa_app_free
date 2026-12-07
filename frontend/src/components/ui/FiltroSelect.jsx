import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

export default function FiltroSelect({
  label,
  opcoes,
  valor,
  onChange,
  valorPadrao = "todas",
}) {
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

  const selecionado = opcoes.find((o) => o.value === valor);
  const ativo = valor && valor !== valorPadrao;
  const rotulo = ativo && selecionado ? selecionado.label : label;

  function selecionar(val) {
    onChange(val);
    setAberto(false);
  }

  function limpar() {
    onChange(valorPadrao);
    setAberto(false);
  }

  return (
    <div className="filtro-multi-select" ref={containerRef}>
      <button
        type="button"
        className={`filtro-multi-select-botao ${ativo ? "filtro-ativo" : ""}`}
        onClick={() => setAberto((a) => !a)}
      >
        <span>{rotulo}</span>
        <ChevronDown className="w-3.5 h-3.5" />
      </button>

      {aberto && (
        <div className="filtro-multi-select-popover">
          <div className="filtro-select-lista">
            {opcoes.map((opcao) => {
              const estaSelecionado = valor === opcao.value;
              return (
                <button
                  key={opcao.value}
                  type="button"
                  className={`filtro-select-item ${estaSelecionado ? "selecionado" : ""}`}
                  onClick={() => selecionar(opcao.value)}
                >
                  <span>{opcao.label}</span>
                  {estaSelecionado && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>

          {ativo && (
            <button
              type="button"
              className="filtro-multi-select-limpar"
              onClick={limpar}
            >
              Limpar
            </button>
          )}
        </div>
      )}
    </div>
  );
}