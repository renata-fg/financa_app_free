import { useEffect, useState } from "react";
import Button from "../ui/Button";

export default function AdicionarGastoModal({ aberto, categorias, salvando, erro, onSalvar, onCancelar }) {
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState("");

  useEffect(() => {
    if (aberto) {
      setNome("");
      setCategoria("");
    }
  }, [aberto]);

  if (!aberto) return null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!nome.trim()) return;
    onSalvar(nome.trim(), categoria || null);
  }

  return (
    <div className="modal-overlay">
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>Adicionar gasto recorrente</h2>
        <form onSubmit={handleSubmit}>
          <div className="edicao-massa-campo">
            <label className="campo-label">Nome do gasto</label>
            <input
              type="text"
              autoFocus
              placeholder="Ex: Aluguel"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
            />
          </div>

          <div className="edicao-massa-campo">
            <label className="campo-label">Categoria (opcional)</label>
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              <option value="">—</option>
              {categorias.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {erro && <p className="erro-msg">{erro}</p>}

          <div className="confirm-dialog-acoes">
            <Button type="button" variant="secondary" onClick={onCancelar} disabled={salvando}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={salvando || !nome.trim()}>
              {salvando ? "Adicionando..." : "Adicionar gasto"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
