import { useEffect, useState } from "react";
import { ArrowLeft, Pencil, Check, Plus, Search } from "lucide-react";
import {
  revisarFatura,
  revisarExtrato,
  salvarTransacoesFatura,
  salvarTransacoesExtrato,
  salvarRascunhoFatura,
  salvarRascunhoExtrato,
  renomearFatura,
  renomearExtrato,
  listarTransacoes,
} from "../../api";
import { formatMoeda } from "../../utils/format";
import { useRevisaoLinhas } from "../../hooks/useRevisaoLinhas";
import Button from "../ui/Button";
import TabelaRevisao from "./TabelaRevisao";
import ConfirmarVoltarModal from "../modais/ConfirmarVoltarModal";

export default function RevisaoArquivoView({
  tipo,
  arquivoId,
  nomeInicial,
  categorias,
  onCriarCategoria,
  onSair,
}) {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [transacoes, setTransacoes] = useState(null);
  // Transações já salvas, usadas só pra sugerir transferências (apelido/
  // categoria reaproveitados de um PIX TRANSF com o mesmo nome). Se falhar,
  // a sugestão fica mais limitada mas a revisão continua funcionando.
  const [transacoesExistentes, setTransacoesExistentes] = useState([]);

  const [nomeArquivo, setNomeArquivo] = useState(nomeInicial || "");
  const [editandoNome, setEditandoNome] = useState(false);
  const [busca, setBusca] = useState("");
  const [confirmVoltarAberto, setConfirmVoltarAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState(null);

  const r = useRevisaoLinhas(transacoes);

  useEffect(() => {
    setCarregando(true);
    setErro(null);
    const buscar = tipo === "fatura" ? revisarFatura : revisarExtrato;
    buscar(arquivoId)
      .then((resultado) => {
        setTransacoes(resultado.transacoes);
        setNomeArquivo(resultado.nome_arquivo || nomeInicial || "");
      })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
    listarTransacoes().then(setTransacoesExistentes).catch(() => {});
  }, [tipo, arquivoId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function confirmarRenomeio() {
    const nome = nomeArquivo.trim();
    if (!nome) return;
    try {
      const renomear = tipo === "fatura" ? renomearFatura : renomearExtrato;
      await renomear(arquivoId, nome);
      setEditandoNome(false);
    } catch (e) {
      setErroSalvar(e.message);
    }
  }

  async function handleSalvarProcessado() {
    setSalvando(true);
    setErroSalvar(null);
    try {
      const salvar = tipo === "fatura" ? salvarTransacoesFatura : salvarTransacoesExtrato;
      await salvar(arquivoId, r.serializar());
      onSair();
    } catch (e) {
      setErroSalvar(e.message);
      setSalvando(false);
    }
  }

  async function handleSalvarRascunho() {
    setSalvando(true);
    setErroSalvar(null);
    try {
      const salvar = tipo === "fatura" ? salvarRascunhoFatura : salvarRascunhoExtrato;
      await salvar(arquivoId, r.serializar());
      onSair();
    } catch (e) {
      setErroSalvar(e.message);
      setSalvando(false);
    }
  }

  return (
    <div className="revisao-arquivo-view">
      <div className="revisao-topo">
        <div className="revisao-breadcrumb-area">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            onClick={() => setConfirmVoltarAberto(true)}
            title="Voltar"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <nav className="breadcrumb">
            <button type="button" className="breadcrumb-link" onClick={() => setConfirmVoltarAberto(true)}>
              Faturas e Extratos
            </button>
            <span className="breadcrumb-separador">/</span>
            {editandoNome ? (
              <span className="breadcrumb-edicao">
                <input
                  type="text"
                  autoFocus
                  value={nomeArquivo}
                  onChange={(e) => setNomeArquivo(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && confirmarRenomeio()}
                />
                <button type="button" onClick={confirmarRenomeio} title="Confirmar nome">
                  <Check className="w-4 h-4" />
                </button>
              </span>
            ) : (
              <span className="breadcrumb-atual">
                {nomeArquivo || "Arquivo sem nome"}
                <button type="button" onClick={() => setEditandoNome(true)} title="Renomear arquivo">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </nav>
        </div>

        {!carregando && !erro && (
          <div className="campo-busca revisao-busca">
            <Search className="w-4 h-4 campo-busca-icone" />
            <input
              type="search"
              placeholder="Buscar por descrição..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="input-busca"
            />
          </div>
        )}
      </div>

      {erroSalvar && <p className="erro-msg">{erroSalvar}</p>}

      {carregando && <p className="estado-info">Carregando...</p>}
      {erro && <p className="erro-msg">{erro}</p>}

      {!carregando && !erro && (
        <>
          <div className="tabela-wrapper revisao-tabela-wrapper">
            <TabelaRevisao
              r={r}
              categorias={categorias}
              busca={busca}
              onCriarCategoria={onCriarCategoria}
              transacoesExistentes={tipo === "extrato" ? transacoesExistentes : []}
            />
          </div>

          <div className="revisao-adicionar">
            <Button type="button" variant="secondary" dashed onClick={r.adicionarLinha}>
              <Plus className="inline w-4 h-4 mr-1" /> Adicionar transação
            </Button>
          </div>

          <div className="modal-rodape">
            <div>
              Total: <span className="total-destaque">{formatMoeda(r.total)}</span>
            </div>
            <div className="modal-acoes">
              <Button type="button" variant="primary" onClick={handleSalvarProcessado} disabled={salvando}>
                {salvando ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </div>
        </>
      )}

      <ConfirmarVoltarModal
        aberto={confirmVoltarAberto}
        salvando={salvando}
        onDesistir={() => setConfirmVoltarAberto(false)}
        onVerDepois={handleSalvarRascunho}
        onSalvar={handleSalvarProcessado}
      />
    </div>
  );
}
