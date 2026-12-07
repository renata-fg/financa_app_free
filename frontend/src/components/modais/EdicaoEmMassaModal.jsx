import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import Button from "../ui/Button";
import CampoLocalComBusca from "../ui/CampoLocalComBusca";

const NOVA_CATEGORIA = "__nova__";

export default function EdicaoEmMassaModal({
  aberto,
  quantidade,
  categorias,
  salvando,
  erro,
  onSalvar,
  onCancelar,
  onCriarCategoria,
}) {
  const [alterarCategoria, setAlterarCategoria] = useState(false);
  const [categoria, setCategoria] = useState("");
  const [criandoCategoria, setCriandoCategoria] = useState(false);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState("");
  const [criandoCategoriaErro, setCriandoCategoriaErro] = useState(null);

  const [alterarDescricao, setAlterarDescricao] = useState(false);
  const [descricao, setDescricao] = useState("");

  const [alterarApelido, setAlterarApelido] = useState(false);
  const [apelido, setApelido] = useState("");

  const [alterarData, setAlterarData] = useState(false);
  const [dataIso, setDataIso] = useState("");

  const [alterarLocal, setAlterarLocal] = useState(false);
  const [local, setLocal] = useState("");

  useEffect(() => {
    if (aberto) {
      setAlterarCategoria(false);
      setCategoria(categorias[0] || "");
      setCriandoCategoria(false);
      setNovaCategoriaNome("");
      setCriandoCategoriaErro(null);
      setAlterarDescricao(false);
      setDescricao("");
      setAlterarApelido(false);
      setApelido("");
      setAlterarData(false);
      setDataIso("");
      setAlterarLocal(false);
      setLocal("");
    }
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!aberto) return null;

  function handleMudarCategoria(valor) {
    if (valor === NOVA_CATEGORIA) {
      setCriandoCategoriaErro(null);
      setNovaCategoriaNome("");
      setCriandoCategoria(true);
      return;
    }
    setCategoria(valor);
  }

  async function confirmarNovaCategoria() {
    const nome = novaCategoriaNome.trim();
    if (!nome) {
      setCriandoCategoriaErro("Digite um nome para a categoria.");
      return;
    }
    try {
      const nomeFinal = await onCriarCategoria(nome);
      setCategoria(nomeFinal);
      setCriandoCategoria(false);
    } catch (e) {
      setCriandoCategoriaErro(e.message);
    }
  }

  const nadaSelecionado =
    !alterarCategoria && !alterarDescricao && !alterarApelido && !alterarData && !alterarLocal;
  const descricaoInvalida = alterarDescricao && !descricao.trim();
  const dataInvalida = alterarData && !dataIso;

  function handleAplicar() {
    const dados = {};
    if (alterarCategoria) dados.categoria = categoria;
    if (alterarDescricao) dados.descricao = descricao.trim();
    if (alterarApelido) dados.apelido = apelido.trim();
    if (alterarData) dados.data_iso = dataIso;
    if (alterarLocal) dados.local = local.trim();
    onSalvar(dados);
  }

  return (
    <div className="modal-overlay">
      <div className="confirm-dialog edicao-massa-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>Editar {quantidade} transaç{quantidade === 1 ? "ão" : "ões"}</h2>
        <p className="confirm-dialog-mensagem">
          Escolha o que você quer alterar — só os campos marcados abaixo serão aplicados a todas
          as linhas selecionadas.
        </p>

        <div className="edicao-massa-campo">
          <label className="edicao-massa-checkbox">
            <input
              type="checkbox"
              checked={alterarCategoria}
              onChange={(e) => setAlterarCategoria(e.target.checked)}
            />
            Alterar categoria para:
          </label>
          {alterarCategoria && (
            <div className="edicao-massa-controle">
              {criandoCategoria ? (
                <div className="nova-categoria-form">
                  <input
                    type="text"
                    autoFocus
                    placeholder="Nome da categoria..."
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
                <select value={categoria} onChange={(e) => handleMudarCategoria(e.target.value)}>
                  {categorias.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value={NOVA_CATEGORIA}>+ Nova categoria...</option>
                </select>
              )}
            </div>
          )}
        </div>

        <div className="edicao-massa-campo">
          <label className="edicao-massa-checkbox">
            <input
              type="checkbox"
              checked={alterarDescricao}
              onChange={(e) => setAlterarDescricao(e.target.checked)}
            />
            Alterar descrição para:
          </label>
          {alterarDescricao && (
            <div className="edicao-massa-controle">
              <input
                type="text"
                placeholder="Nova descrição..."
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className={descricaoInvalida ? "campo-com-erro" : ""}
              />
            </div>
          )}
        </div>

        <div className="edicao-massa-campo">
          <label className="edicao-massa-checkbox">
            <input
              type="checkbox"
              checked={alterarApelido}
              onChange={(e) => setAlterarApelido(e.target.checked)}
            />
            Alterar apelido para:
          </label>
          {alterarApelido && (
            <div className="edicao-massa-controle">
              <input
                type="text"
                placeholder="Novo apelido (vazio pra limpar)..."
                value={apelido}
                onChange={(e) => setApelido(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="edicao-massa-campo">
          <label className="edicao-massa-checkbox">
            <input
              type="checkbox"
              checked={alterarData}
              onChange={(e) => setAlterarData(e.target.checked)}
            />
            Alterar data para:
          </label>
          {alterarData && (
            <div className="edicao-massa-controle">
              <input
                type="date"
                value={dataIso}
                onChange={(e) => setDataIso(e.target.value)}
                className={dataInvalida ? "campo-com-erro" : ""}
              />
            </div>
          )}
        </div>

        <div className="edicao-massa-campo">
          <label className="edicao-massa-checkbox">
            <input
              type="checkbox"
              checked={alterarLocal}
              onChange={(e) => setAlterarLocal(e.target.checked)}
            />
            Alterar local para:
          </label>
          {alterarLocal && (
            <div className="edicao-massa-controle">
              <CampoLocalComBusca
                value={local}
                onChange={setLocal}
                placeholder="Novo local (vazio pra limpar)..."
              />
            </div>
          )}
        </div>

        {erro && <p className="erro-msg">{erro}</p>}

        <div className="confirm-dialog-acoes">
          <Button type="button" variant="secondary" onClick={onCancelar} disabled={salvando}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleAplicar}
            disabled={salvando || nadaSelecionado || descricaoInvalida || dataInvalida}
          >
            {salvando ? "Aplicando..." : `Aplicar a ${quantidade} transaç${quantidade === 1 ? "ão" : "ões"}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
