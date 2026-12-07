import { useEffect, useState } from "react";
import { Pencil, Check, X, Trash2, Plus } from "lucide-react";
import {
  listarCategoriasDetalhadas,
  criarCategoria,
  atualizarCategoria,
  removerCategoria,
} from "../api";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import ConfirmDialog from "../components/ui/ConfirmDialog";

const COR_PADRAO = "#8b5cf6";

export default function CategoriasPage() {
  const [categorias, setCategorias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const [editandoId, setEditandoId] = useState(null);
  const [rascunho, setRascunho] = useState({ nome: "", descricao: "", cor: COR_PADRAO });
  const [salvando, setSalvando] = useState(false);
  const [erroEdicao, setErroEdicao] = useState(null);

  const [criandoNova, setCriandoNova] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [criando, setCriando] = useState(false);
  const [erroNova, setErroNova] = useState(null);

  const [removendo, setRemovendo] = useState(null);

  function carregar() {
    setCarregando(true);
    listarCategoriasDetalhadas()
      .then(setCategorias)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  function iniciarEdicao(categoria) {
    setEditandoId(categoria.id);
    setRascunho({
      nome: categoria.nome,
      descricao: categoria.descricao || "",
      cor: categoria.cor || COR_PADRAO,
    });
    setErroEdicao(null);
  }

  function cancelarEdicao() {
    setEditandoId(null);
    setErroEdicao(null);
  }

  async function salvarEdicao(id) {
    const nome = rascunho.nome.trim();
    if (!nome) {
      setErroEdicao("O nome não pode ser vazio.");
      return;
    }
    setSalvando(true);
    setErroEdicao(null);
    try {
      const atualizada = await atualizarCategoria(id, {
        nome,
        descricao: rascunho.descricao.trim(),
        cor: rascunho.cor,
      });
      setCategorias((atual) => atual.map((c) => (c.id === id ? atualizada : c)));
      setEditandoId(null);
    } catch (e) {
      setErroEdicao(e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarNovaCategoria() {
    const nome = novoNome.trim();
    if (!nome) {
      setErroNova("Digite um nome para a categoria.");
      return;
    }
    setCriando(true);
    setErroNova(null);
    try {
      await criarCategoria(nome);
      setCriandoNova(false);
      setNovoNome("");
      carregar();
    } catch (e) {
      setErroNova(e.message);
    } finally {
      setCriando(false);
    }
  }

  function cancelarNovaCategoria() {
    setCriandoNova(false);
    setNovoNome("");
    setErroNova(null);
  }

  function pedirRemocao(categoria) {
    setRemovendo(categoria);
  }

  async function confirmarRemocao() {
    const categoria = removendo;
    if (!categoria) return;
    try {
      await removerCategoria(categoria.id);
      setCategorias((atual) => atual.filter((c) => c.id !== categoria.id));
    } catch (e) {
      setErro(e.message);
    } finally {
      setRemovendo(null);
    }
  }

  if (carregando) return <p className="estado-info">Carregando...</p>;
  if (erro) return <p className="erro-msg">{erro}</p>;

  return (
    <div className="categorias-page">
      <div className="enviar-page-topo">
        <div>
          <h1>Categorias</h1>
          <p className="subtitulo">
            Edite nome, descrição e cor das suas categorias de transações.
          </p>
        </div>
        {!criandoNova && (
          <Button type="button" variant="primary" onClick={() => setCriandoNova(true)}>
            <Plus className="inline w-4 h-4 mr-1" /> Nova categoria
          </Button>
        )}
      </div>

      {criandoNova && (
        <div className="categoria-nova-form">
          <input
            type="text"
            autoFocus
            placeholder="Nome da nova categoria..."
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                confirmarNovaCategoria();
              } else if (e.key === "Escape") {
                cancelarNovaCategoria();
              }
            }}
          />
          <Button type="button" variant="primary" size="sm" onClick={confirmarNovaCategoria} disabled={criando}>
            {criando ? "Criando..." : "Criar"}
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={cancelarNovaCategoria} disabled={criando}>
            Cancelar
          </Button>
          {erroNova && <span className="erro-msg erro-categoria">{erroNova}</span>}
        </div>
      )}

      {categorias.length === 0 ? (
        <EmptyState
          variant="upload"
          title="Nenhuma categoria ainda"
          description="Crie a primeira categoria para organizar suas transações."
        />
      ) : (
        <div className="tabela-wrapper">
          <table className="tabela-transacoes tabela-categorias">
            <thead>
              <tr>
                <th className="col-cor"></th>
                <th>Nome</th>
                <th>Descrição</th>
                <th>Transações</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {categorias.map((categoria) => {
                const emEdicao = editandoId === categoria.id;
                return (
                  <tr key={categoria.id}>
                    <td className="col-cor">
                      {emEdicao ? (
                        <input
                          type="color"
                          value={rascunho.cor}
                          onChange={(e) => setRascunho((r) => ({ ...r, cor: e.target.value }))}
                          className="categoria-cor-input"
                          title="Escolher cor"
                        />
                      ) : (
                        <span
                          className="categoria-cor-bolinha"
                          style={{ background: categoria.cor || "var(--border-color)" }}
                          title={categoria.cor || "Sem cor definida"}
                        />
                      )}
                    </td>
                    <td>
                      {emEdicao ? (
                        <input
                          type="text"
                          autoFocus
                          value={rascunho.nome}
                          onChange={(e) => setRascunho((r) => ({ ...r, nome: e.target.value }))}
                          className={erroEdicao ? "campo-com-erro" : ""}
                        />
                      ) : (
                        categoria.nome
                      )}
                    </td>
                    <td>
                      {emEdicao ? (
                        <input
                          type="text"
                          placeholder="Descrição opcional..."
                          value={rascunho.descricao}
                          onChange={(e) => setRascunho((r) => ({ ...r, descricao: e.target.value }))}
                        />
                      ) : (
                        <span className={categoria.descricao ? "" : "categoria-sem-descricao"}>
                          {categoria.descricao || "Sem descrição"}
                        </span>
                      )}
                      {emEdicao && erroEdicao && <div className="erro-msg erro-categoria">{erroEdicao}</div>}
                    </td>
                    <td>{categoria.quantidade_transacoes}</td>
                    <td className="acoes-linha">
                      {emEdicao ? (
                        <>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            iconOnly
                            onClick={() => salvarEdicao(categoria.id)}
                            disabled={salvando}
                            title="Salvar"
                          >
                            <Check className="w-4 h-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            iconOnly
                            onClick={cancelarEdicao}
                            disabled={salvando}
                            title="Cancelar"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            iconOnly
                            onClick={() => iniciarEdicao(categoria)}
                            title="Editar categoria"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            iconOnly
                            onClick={() => pedirRemocao(categoria)}
                            title="Remover categoria"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        aberto={!!removendo}
        titulo="Remover categoria"
        mensagem={
          removendo &&
          `Remover "${removendo.nome}"? ${
            removendo.quantidade_transacoes > 0
              ? `As ${removendo.quantidade_transacoes} transação(ões) marcadas com essa categoria não serão apagadas nem alteradas — só não vai mais aparecer na lista de categorias disponíveis.`
              : ""
          } Essa ação não pode ser desfeita.`
        }
        confirmarLabel="Remover"
        onConfirmar={confirmarRemocao}
        onCancelar={() => setRemovendo(null)}
      />
    </div>
  );
}
