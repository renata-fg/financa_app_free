import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { localProvavel, localDeNotas } from "../../utils/heuristica";
import Button from "../ui/Button";
import CampoLocalComBusca from "../ui/CampoLocalComBusca";

const NOVA_CATEGORIA = "__nova__";

const OPCOES_TIPO = [
  { valor: "entrada", label: "Entrada", classe: "tipo-botao-entrada" },
  { valor: "saida", label: "Saída", classe: "tipo-botao-saida" },
  { valor: "neutro", label: "Neutro", classe: "tipo-botao-neutro" },
];

function linhaEdicaoDe(t) {
  const valorNum = t?.valor ?? 0;
  return {
    data_iso: t?.data_iso || "",
    descricao: t?.descricao || "",
    categoria: t?.categoria || "",
    tipo: t?.tipo === "pagamento_fatura" ? "neutro" : valorNum >= 0 ? "entrada" : "saida",
    valorTexto: String(Math.abs(valorNum)),
    valorSinal: valorNum < 0 ? -1 : 1,
    parcelaAtual: t?.parcela_atual ?? null,
    parcelaTotal: t?.parcela_total ?? null,
    apelido: t?.apelido || "",
    local: t?.local || "",
  };
}

function localSugerido(t) {
  if (!t) return "";
  if (t.cidade_fatura) return t.cidade_fatura;
  const doTexto = localProvavel(t.descricao);
  if (doTexto) return `${doTexto.cidade} / ${doTexto.uf}`;
  return localDeNotas(t.notas) || "";
}

export default function EditarTransacaoModal({
  aberto,
  transacao,
  categorias,
  salvando,
  onSalvar,
  onCancelar,
  onCriarCategoria,
}) {
  const [form, setForm] = useState(() => linhaEdicaoDe(transacao));
  const [criandoCategoria, setCriandoCategoria] = useState(false);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState("");
  const [criandoCategoriaErro, setCriandoCategoriaErro] = useState(null);
  // Reinicia o formulário sempre que uma nova transação é aberta para edição.
  useEffect(() => {
    if (aberto) {
      setForm(linhaEdicaoDe(transacao));
      setCriandoCategoria(false);
      setNovaCategoriaNome("");
      setCriandoCategoriaErro(null);
    }
  }, [aberto, transacao]);

  if (!aberto) return null;

  function atualizar(campo, valor) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  function handleMudarCategoria(valor) {
    if (valor === NOVA_CATEGORIA) {
      setCriandoCategoriaErro(null);
      setNovaCategoriaNome("");
      setCriandoCategoria(true);
      return;
    }
    atualizar("categoria", valor);
  }

  async function confirmarNovaCategoria() {
    const nome = novaCategoriaNome.trim();
    if (!nome) {
      setCriandoCategoriaErro("Digite um nome para a categoria.");
      return;
    }
    try {
      const nomeFinal = await onCriarCategoria(nome);
      atualizar("categoria", nomeFinal);
      setCriandoCategoria(false);
    } catch (e) {
      setCriandoCategoriaErro(e.message);
    }
  }

  function handleDefinirParcela() {
    setForm((atual) => ({ ...atual, parcelaAtual: 1, parcelaTotal: 1 }));
  }

  function handleRemoverParcela() {
    setForm((atual) => ({ ...atual, parcelaAtual: null, parcelaTotal: null }));
  }

  function handleSalvar(e) {
    e.preventDefault();
    if (!form.descricao) return;

    const valorAbs = Math.abs(parseFloat(form.valorTexto) || 0);
    const valor =
      form.tipo === "neutro"
        ? valorAbs * form.valorSinal
        : form.tipo === "saida"
          ? -valorAbs
          : valorAbs;

    onSalvar({
      data_iso: form.data_iso,
      descricao: form.descricao,
      apelido: form.apelido.trim() || null,
      local: form.local.trim() || null,
      categoria: form.categoria,
      valor,
      tipo: form.tipo === "neutro" ? "pagamento_fatura" : null,
      parcela_atual: form.parcelaTotal ? form.parcelaAtual : null,
      parcela_total: form.parcelaTotal || null,
    });
  }

  return (
    <div className="modal-overlay">
      <form className="confirm-dialog edit-dialog" onClick={(e) => e.stopPropagation()} onSubmit={handleSalvar}>
        <h2>Editar transação</h2>

        <label className="edit-dialog-campo">
          Data
          <input
            type="date"
            value={form.data_iso}
            onChange={(e) => atualizar("data_iso", e.target.value)}
          />
        </label>

        <label className="edit-dialog-campo">
          Descrição
          <input
            type="text"
            value={form.descricao}
            onChange={(e) => atualizar("descricao", e.target.value)}
            required
          />
        </label>

        <label className="edit-dialog-campo">
          Apelido
          <input
            type="text"
            placeholder="Apelido (opcional)"
            value={form.apelido || ""}
            onChange={(e) => atualizar("apelido", e.target.value)}
          />
        </label>

        <label className="edit-dialog-campo">
          Local
          <CampoLocalComBusca
            value={form.local}
            onChange={(valor) => atualizar("local", valor)}
            placeholder={localSugerido(transacao) || "Local (opcional)"}
          />
        </label>

        <div className="edit-dialog-campo">
          {form.parcelaTotal ? (
            <div className="parcela-edicao">
              <input
                type="number"
                min="1"
                max="99"
                className="parcela-edicao-input"
                value={form.parcelaAtual ?? 1}
                onChange={(e) => atualizar("parcelaAtual", Number(e.target.value))}
              />
              <span>/</span>
              <input
                type="number"
                min="1"
                max="99"
                className="parcela-edicao-input"
                value={form.parcelaTotal ?? 1}
                onChange={(e) => atualizar("parcelaTotal", Number(e.target.value))}
              />
              <span className="parcela-edicao-rotulo">parcela</span>
              <button type="button" className="sugestao-usar" onClick={handleRemoverParcela}>
                remover
              </button>
            </div>
          ) : (
            <button type="button" className="parcela-adicionar" onClick={handleDefinirParcela}>
              + marcar como parcelada
            </button>
          )}
        </div>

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
              <Button
                type="button"
                variant="primary"
                size="sm"
                iconOnly
                onClick={confirmarNovaCategoria}
                title="Confirmar"
              >
                <Check className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                iconOnly
                onClick={() => setCriandoCategoria(false)}
                title="Cancelar"
              >
                <X className="w-4 h-4" />
              </Button>
              {criandoCategoriaErro && (
                <span className="erro-msg erro-categoria">{criandoCategoriaErro}</span>
              )}
            </div>
          ) : (
            <select value={form.categoria} onChange={(e) => handleMudarCategoria(e.target.value)}>
              <option value="">Sem categoria</option>
              {categorias.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value={NOVA_CATEGORIA}>+ Criar nova categoria...</option>
            </select>
          )}
        </label>

        <div className="edit-dialog-linha">
          <label className="edit-dialog-campo">
            Valor
            <div className="campo-valor">
              <span className="prefixo-moeda">R$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                className="input-valor"
                value={form.valorTexto}
                onChange={(e) => atualizar("valorTexto", e.target.value)}
              />
            </div>
          </label>

          <label className="edit-dialog-campo">
            Tipo
            <div className="tipo-botoes">
              {OPCOES_TIPO.map((op) => (
                <button
                  key={op.valor}
                  type="button"
                  className={`tipo-botao ${op.classe} ${form.tipo === op.valor ? "tipo-botao-ativo" : ""}`}
                  onClick={() => atualizar("tipo", op.valor)}
                >
                  {op.label}
                </button>
              ))}
            </div>
          </label>
        </div>

        <div className="confirm-dialog-acoes">
          <Button type="button" variant="secondary" onClick={onCancelar} disabled={salvando}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  );
}