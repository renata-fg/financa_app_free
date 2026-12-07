import { useEffect, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { listarRegras, criarRegra, atualizarRegra, removerRegra } from "../../api";
import Button from "../ui/Button";

const FORM_VAZIO = { texto: "", local: "", apelido: "", categoria: "" };
const NOVA_CATEGORIA = "__nova__";

export default function RegrasModal({ aberto, onFechar, categorias = [], onCriarCategoria }) {
  const [regras, setRegras] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const [formAberto, setFormAberto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [form, setForm] = useState(FORM_VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState(null);

  const [criandoCategoria, setCriandoCategoria] = useState(false);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState("");
  const [criandoCategoriaErro, setCriandoCategoriaErro] = useState(null);

  useEffect(() => {
    if (aberto) carregar();
  }, [aberto]);

  function carregar() {
    setCarregando(true);
    listarRegras()
      .then(setRegras)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }

  if (!aberto) return null;

  function abrirNovaRegra() {
    setEditandoId(null);
    setForm(FORM_VAZIO);
    setErroForm(null);
    setCriandoCategoria(false);
    setFormAberto(true);
  }

  function abrirEdicao(regra) {
    setEditandoId(regra.id);
    setForm({
      texto: regra.texto,
      local: regra.local || "",
      apelido: regra.apelido || "",
      categoria: regra.categoria || "",
    });
    setErroForm(null);
    setCriandoCategoria(false);
    setFormAberto(true);
  }

  function fecharForm() {
    setFormAberto(false);
    setEditandoId(null);
  }

  function handleMudarCategoria(valor) {
    if (valor === NOVA_CATEGORIA) {
      setCriandoCategoriaErro(null);
      setNovaCategoriaNome("");
      setCriandoCategoria(true);
      return;
    }
    setForm((f) => ({ ...f, categoria: valor }));
  }

  async function confirmarNovaCategoria() {
    const nome = novaCategoriaNome.trim();
    if (!nome) {
      setCriandoCategoriaErro("Digite um nome para a categoria.");
      return;
    }
    try {
      const nomeFinal = await onCriarCategoria(nome);
      setForm((f) => ({ ...f, categoria: nomeFinal }));
      setCriandoCategoria(false);
    } catch (e) {
      setCriandoCategoriaErro(e.message);
    }
  }

  async function handleSalvarForm(e) {
    e.preventDefault();
    setSalvando(true);
    setErroForm(null);
    try {
      const dados = {
        texto: form.texto.trim(),
        local: form.local.trim() || null,
        apelido: form.apelido.trim() || null,
        categoria: form.categoria.trim() || null,
      };
      if (editandoId) {
        await atualizarRegra(editandoId, dados);
      } else {
        await criarRegra(dados);
      }
      fecharForm();
      carregar();
    } catch (err) {
      setErroForm(err.message);
    } finally {
      setSalvando(false);
    }
  }

  async function handleRemover(id) {
    setRegras((atual) => atual.filter((r) => r.id !== id));
    try {
      await removerRegra(id);
    } catch (e) {
      setErro(e.message);
      carregar();
    }
  }

  return (
    <div className="modal-overlay" onClick={onFechar}>
      <div className="confirm-dialog pergunta-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Regras de classificação</h2>
        <p className="confirm-dialog-mensagem">
          Se a descrição da transação contiver um texto, preencha automaticamente o local, o
          apelido e/ou a categoria na revisão de faturas e extratos — vale pra importações
          futuras, não altera o que já foi salvo.
        </p>

        {erro && <p className="erro-msg">{erro}</p>}

        {!formAberto && (
          <Button type="button" variant="secondary" size="sm" onClick={abrirNovaRegra} className="mb-3">
            <Plus className="inline w-4 h-4 mr-1" /> Nova regra
          </Button>
        )}

        {formAberto && (
          <form className="regra-form" onSubmit={handleSalvarForm}>
            <label className="edit-dialog-campo">
              Se a descrição contiver
              <input
                type="text"
                autoFocus
                placeholder='Ex: "uber", "farmacia"...'
                value={form.texto}
                onChange={(e) => setForm((f) => ({ ...f, texto: e.target.value }))}
                required
              />
            </label>

            <p className="pergunta-transacoes-rotulo">Então preencha (deixe em branco o que não quiser alterar):</p>

            <div className="regra-form-campos">
              <label className="edit-dialog-campo">
                Local
                <input
                  type="text"
                  value={form.local}
                  onChange={(e) => setForm((f) => ({ ...f, local: e.target.value }))}
                />
              </label>
              <label className="edit-dialog-campo">
                Apelido
                <input
                  type="text"
                  value={form.apelido}
                  onChange={(e) => setForm((f) => ({ ...f, apelido: e.target.value }))}
                />
              </label>
              <label className="edit-dialog-campo">
                Categoria
                {criandoCategoria ? (
                  <div className="nova-categoria-form">
                    <input
                      type="text"
                      autoFocus
                      className={criandoCategoriaErro ? "campo-com-erro" : ""}
                      placeholder="Nome da categoria"
                      value={novaCategoriaNome}
                      onChange={(e) => setNovaCategoriaNome(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          confirmarNovaCategoria();
                        } else if (e.key === "Escape") {
                          setCriandoCategoria(false);
                        }
                      }}
                    />
                    <Button type="button" variant="primary" size="sm" iconOnly onClick={confirmarNovaCategoria} title="Confirmar">
                      <Check className="w-4 h-4" />
                    </Button>
                    <Button type="button" variant="danger" size="sm" iconOnly onClick={() => setCriandoCategoria(false)} title="Cancelar">
                      <X className="w-4 h-4" />
                    </Button>
                    {criandoCategoriaErro && <span className="erro-msg erro-categoria">{criandoCategoriaErro}</span>}
                  </div>
                ) : (
                  <select value={form.categoria} onChange={(e) => handleMudarCategoria(e.target.value)}>
                    <option value="">Sem alterar categoria</option>
                    {categorias.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value={NOVA_CATEGORIA}>+ Criar nova categoria...</option>
                  </select>
                )}
              </label>
            </div>

            {erroForm && <p className="erro-msg">{erroForm}</p>}

            <div className="confirm-dialog-acoes">
              <Button type="button" variant="secondary" onClick={fecharForm} disabled={salvando}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary" disabled={salvando}>
                {salvando ? "Salvando..." : editandoId ? "Salvar regra" : "Criar regra"}
              </Button>
            </div>
          </form>
        )}

        {!formAberto && (
          <>
            {carregando ? (
              <p className="estado-info">Carregando...</p>
            ) : regras.length === 0 ? (
              <p className="nova-meta-dica">Nenhuma regra ainda.</p>
            ) : (
              <ul className="regra-lista">
                {regras.map((r) => (
                  <li key={r.id} className="regra-item">
                    <div className="regra-item-texto">
                      <span className="regra-item-condicao">Se contém "{r.texto}"</span>
                      <span className="regra-item-resultado">
                        {[
                          r.local && `local: ${r.local}`,
                          r.apelido && `apelido: ${r.apelido}`,
                          r.categoria && `categoria: ${r.categoria}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    <div className="regra-item-acoes">
                      <button type="button" className="sugestao-dispensar" onClick={() => abrirEdicao(r)} title="Editar regra">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" className="sugestao-dispensar" onClick={() => handleRemover(r.id)} title="Remover regra">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="confirm-dialog-acoes">
              <Button type="button" variant="secondary" onClick={onFechar}>
                Fechar
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
