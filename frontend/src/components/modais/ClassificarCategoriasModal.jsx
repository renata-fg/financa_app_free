import { useEffect, useState } from "react";
import { listarGruposCategoria, definirGrupoCategoria } from "../../api";
import Button from "../ui/Button";

const OPCOES_GRUPO = [
  { valor: "essencial", label: "Essencial", classe: "grupo-botao-essencial" },
  { valor: "estilo_vida", label: "Estilo de vida", classe: "grupo-botao-estilo_vida" },
  { valor: "poupanca", label: "Poupança", classe: "grupo-botao-poupanca" },
];

export default function ClassificarCategoriasModal({ aberto, onFechar }) {
  const [grupos, setGrupos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [salvandoCategoria, setSalvandoCategoria] = useState(null);

  useEffect(() => {
    if (!aberto) return;
    setCarregando(true);
    listarGruposCategoria()
      .then(setGrupos)
      .finally(() => setCarregando(false));
  }, [aberto]);

  if (!aberto) return null;

  async function handleMudarGrupo(categoria, grupo) {
    setSalvandoCategoria(categoria);
    try {
      await definirGrupoCategoria(categoria, grupo);
      setGrupos((atual) => atual.map((g) => (g.categoria === categoria ? { ...g, grupo } : g)));
    } finally {
      setSalvandoCategoria(null);
    }
  }

  return (
    <div className="modal-overlay">
      <div className="confirm-dialog classificar-categorias-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>Classificar categorias</h2>
        <p className="modal-subtitulo">
          Diz pra cada categoria se ela é um gasto essencial/fixo, de estilo de vida/variável, ou
          se é poupança (não conta como gasto na barra 50-30-20).
        </p>

        {carregando ? (
          <p className="estado-info">Carregando...</p>
        ) : (
          <div className="classificar-categorias-lista">
            {grupos.map((g) => (
              <div key={g.categoria} className="classificar-categorias-linha">
                <span className="classificar-categorias-nome">{g.categoria}</span>
                <div className="tipo-botoes">
                  {OPCOES_GRUPO.map((op) => (
                    <button
                      key={op.valor}
                      type="button"
                      disabled={salvandoCategoria === g.categoria}
                      className={`tipo-botao ${op.classe} ${g.grupo === op.valor ? "tipo-botao-ativo" : ""}`}
                      onClick={() => handleMudarGrupo(g.categoria, op.valor)}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="confirm-dialog-acoes">
          <Button type="button" variant="primary" onClick={onFechar}>
            Fechar
          </Button>
        </div>
      </div>
    </div>
  );
}
