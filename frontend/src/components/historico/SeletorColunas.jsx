import { useEffect, useRef, useState } from "react";
import { Columns3 } from "lucide-react";

export default function SeletorColunas({ colunas, colunasHook }) {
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

  return (
    <div className="seletor-colunas" ref={containerRef} style={{ position: "relative" }}>
      <button type="button" className="seletor-colunas-botao" onClick={() => setAberto((a) => !a)}>
        <Columns3 className="inline w-3.5 h-3.5 mr-1" /> Colunas
      </button>
      {aberto && (
        <div
          className="seletor-colunas-popover"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            bottom: "auto",
            right: 0,
            left: "auto",
            zIndex: 50,
          }}
        >
          {colunas.map((coluna) => (
            <label key={coluna.chave} className="seletor-colunas-opcao">
              <input
                type="checkbox"
                checked={colunasHook.visivel(coluna.chave)}
                onChange={() => colunasHook.alternar(coluna.chave)}
              />
              {coluna.label}
            </label>
          ))}
          {colunasHook.totalOcultas > 0 && (
            <button type="button" className="seletor-colunas-limpar" onClick={colunasHook.mostrarTodas}>
              Mostrar todas
            </button>
          )}
        </div>
      )}
    </div>
  );
}