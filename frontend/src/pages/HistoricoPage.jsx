import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  listarTransacoes,
  listarRecorrencias,
  listarCategoriasDetalhadas,
  atualizarTransacao,
  atualizarTransacoesEmMassa,
  removerTransacao,
  criarCategoria,
  adicionarNota,
  removerNota,
} from "../api";
import { formatMoeda, ultimos30Dias } from "../utils/format";
import EmptyState from "../components/ui/EmptyState";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import EditarTransacaoModal from "../components/modais/EditarTransacaoModal";
import EdicaoEmMassaModal from "../components/modais/EdicaoEmMassaModal";
import FiltrosHistorico from "../components/historico/FiltrosHistorico";
import FiltrosMapa from "../components/historico/FiltrosMapa";
import TabelaTransacoes, { COLUNAS } from "../components/historico/TabelaTransacoes";
import MapaTransacoes from "../components/historico/MapaTransacoes";
import Tabs from "../components/ui/Tabs";
import { useHistoricoFiltros } from "../hooks/useHistoricoFiltros";
import { useColunasVisiveis } from "../hooks/useColunasVisiveis";
import TransacaoDetalhePage from "./TransacaoDetalhePage";

export default function HistoricoPage() {
  const navigate = useNavigate();
  const { id: idParam } = useParams();
  const detalheId = idParam ? Number(idParam) : null;

  const [aba, setAba] = useState("lista");
  const [transacoes, setTransacoes] = useState([]);
  const [recorrencias, setRecorrencias] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [categoriaCores, setCategoriaCores] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const [editando, setEditando] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [removendo, setRemovendo] = useState(null);

  const [edicaoMassaAberta, setEdicaoMassaAberta] = useState(false);
  const [salvandoMassa, setSalvandoMassa] = useState(false);
  const [erroMassa, setErroMassa] = useState(null);

  const f = useHistoricoFiltros(transacoes);
  // A aba Mapa tem seu próprio filtro, independente da Lista — e começa
  // recortado nos últimos 30 dias em vez de mostrar tudo de uma vez.
  const periodoPadraoMapa = useMemo(() => {
    const { dataInicio, dataFim } = ultimos30Dias();
    return { dataInicioPadrao: dataInicio, dataFimPadrao: dataFim };
  }, []);
  const fMapa = useHistoricoFiltros(transacoes, periodoPadraoMapa);
  const colunasHook = useColunasVisiveis(COLUNAS.map((c) => c.chave));

  const recorrenciaPorTransacaoId = useMemo(() => {
    const mapa = new Map();
    for (const padrao of recorrencias) {
      for (const id of padrao.transacao_ids) mapa.set(id, padrao);
    }
    return mapa;
  }, [recorrencias]);

  // Função reutilizável para buscar e recarregar transações e recorrências
  const carregarDados = useCallback(async () => {
    const inicio = Date.now();
    setCarregando(true);
    try {
      const dados = await listarTransacoes();
      setTransacoes(dados);
      // Não bloqueia se falhar
      listarRecorrencias().then(setRecorrencias).catch(() => { });
    } catch (e) {
      setErro(e.message);
      setCarregando(false);
    } finally {
      const decorrido = Date.now() - inicio;
      const restante = Math.max(0, 400 - decorrido);
      setTimeout(() => {
        setCarregando(false);
      }, restante);
    }
  }, []);

  useEffect(() => {
    listarCategoriasDetalhadas().then((detalhadas) => {
      setCategorias(detalhadas.map((c) => c.nome));
      setCategoriaCores(Object.fromEntries(detalhadas.map((c) => [c.nome, c.cor])));
    });
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  function iniciarEdicao(t) {
    setEditando(t);
  }

  function cancelarEdicao() {
    setEditando(null);
  }

  async function handleCriarCategoria(nome) {
    const resultado = await criarCategoria(nome);
    setCategorias((atual) => (atual.includes(resultado.nome) ? atual : [...atual, resultado.nome]));
    return resultado.nome;
  }

  async function salvarEdicao(dados) {
    const id = editando.id;
    setSalvando(true);
    try {
      const atualizada = await atualizarTransacao(id, {
        data_iso: dados.data_iso || null,
        descricao: dados.descricao,
        apelido: dados.apelido ?? null,
        local: dados.local ?? null,
        categoria: dados.categoria || null,
        valor: dados.valor,
        tipo: dados.tipo,
        parcela_atual: dados.parcela_atual,
        parcela_total: dados.parcela_total,
      });
      setTransacoes((atual) => atual.map((t) => (t.id === id ? atualizada : t)));
      cancelarEdicao();
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  function pedirRemocao(t) {
    setRemovendo(t);
  }

  function cancelarRemocao() {
    setRemovendo(null);
  }

  async function confirmarRemocao() {
    const t = removendo;
    if (!t) return;
    try {
      await removerTransacao(t.id);
      setTransacoes((atual) => atual.filter((x) => x.id !== t.id));
      if (detalheId === t.id) navigate("/historico");
    } catch (e) {
      setErro(e.message);
    } finally {
      setRemovendo(null);
    }
  }

  function abrirEdicaoEmMassa() {
    setErroMassa(null);
    setEdicaoMassaAberta(true);
  }

  function cancelarEdicaoEmMassa() {
    setEdicaoMassaAberta(false);
  }

  async function salvarEdicaoEmMassa(dados) {
    const ids = [...f.selecionados];
    setSalvandoMassa(true);
    setErroMassa(null);
    try {
      const atualizadas = await atualizarTransacoesEmMassa(ids, dados);
      const porId = new Map(atualizadas.map((t) => [t.id, t]));
      setTransacoes((atual) => atual.map((t) => porId.get(t.id) || t));
      f.limparSelecao();
      setEdicaoMassaAberta(false);
    } catch (e) {
      setErroMassa(e.message);
    } finally {
      setSalvandoMassa(false);
    }
  }

  function abrirDetalhe(t) {
    navigate(`/historico/transacao/${t.id}`);
  }

  async function aplicarSugestaoTransferencia(t, sugestao) {
    const atualizada = await atualizarTransacao(t.id, {
      data_iso: t.data_iso || null,
      descricao: t.descricao,
      apelido: sugestao.apelidoSugerido || t.apelido || null,
      local: t.local ?? null,
      categoria: sugestao.categoriaSugerida,
      valor: t.valor,
      tipo: t.tipo,
      parcela_atual: t.parcela_atual,
      parcela_total: t.parcela_total,
    });
    setTransacoes((atual) => atual.map((x) => (x.id === t.id ? atualizada : x)));
  }

  function voltarDaLista() {
    navigate("/historico");
  }

  async function handleAdicionarNota(t, texto) {
    const atualizada = await adicionarNota(t.id, texto);
    setTransacoes((atual) => atual.map((x) => (x.id === t.id ? atualizada : x)));
  }

  async function handleRemoverNota(t, notaId) {
    const atualizada = await removerNota(t.id, notaId);
    setTransacoes((atual) => atual.map((x) => (x.id === t.id ? atualizada : x)));
  }


  if (erro) return <p className="erro-msg">{erro}</p>;

  const transacaoDetalhe = detalheId ? transacoes.find((t) => t.id === detalheId) : null;

  if (transacaoDetalhe) {
    return (
      <div className="historico-page">
        <TransacaoDetalhePage
          transacao={transacaoDetalhe}
          todasTransacoes={transacoes}
          categoriaCores={categoriaCores}
          onVoltar={voltarDaLista}
          onAbrirDetalhe={abrirDetalhe}
          onEditar={iniciarEdicao}
          onRemover={pedirRemocao}
          onAplicarSugestaoTransferencia={aplicarSugestaoTransferencia}
          onAdicionarNota={handleAdicionarNota}
          onRemoverNota={handleRemoverNota}
        />

        <EditarTransacaoModal
          aberto={!!editando}
          transacao={editando}
          categorias={categorias}
          salvando={salvando}
          onSalvar={salvarEdicao}
          onCancelar={cancelarEdicao}
          onCriarCategoria={handleCriarCategoria}
        />

        <ConfirmDialog
          aberto={!!removendo}
          titulo="Remover transação"
          mensagem={
            removendo &&
            `Remover "${removendo.descricao}" (${formatMoeda(Math.abs(removendo.valor ?? 0))})? Essa ação não pode ser desfeita.`
          }
          confirmarLabel="Remover"
          onConfirmar={confirmarRemocao}
          onCancelar={cancelarRemocao}
        />
      </div>
    );
  }

  return (
    <div className="historico-page">
      <h1>Histórico</h1>
      <p className="subtitulo">
        {transacoes.length} transação(ões) na base unificada. Use os filtros para refinar.
      </p>

      <Tabs
        items={[
          { id: "lista", label: "Lista" },
          { id: "mapa", label: "Mapa" },
        ]}
        ativa={aba}
        onSelecionar={setAba}
      />

      {aba === "mapa" ? (
        <>
          <FiltrosMapa f={fMapa} />
          <MapaTransacoes transacoes={fMapa.filtradas} onAbrirDetalhe={abrirDetalhe} carregando={carregando} />
        </>
      ) : (
        <>
          <FiltrosHistorico
            f={f}
            colunas={COLUNAS}
            colunasHook={colunasHook}
            onRecarregar={carregarDados}
            carregando={carregando}
          />
          {carregando ? (
            <EmptyState
              variant="transaction"
              title="Carregando transações..."
              description="Por favor, aguarde enquanto buscamos suas transações na base unificada."
            />
          ) : transacoes.length === 0 ? (
            <EmptyState
              variant="upload"
              title="Nenhuma transação ainda"
              description='Envie faturas e extratos na aba "Enviar" e processe-os para começar a explorar.'
            />
          ) : (
            <TabelaTransacoes
              f={f}
              colunasHook={colunasHook}
              categoriaCores={categoriaCores}
              transacoes={transacoes}
              recorrenciaPorTransacaoId={recorrenciaPorTransacaoId}
              onAbrirDetalhe={abrirDetalhe}
              onEditar={iniciarEdicao}
              onRemover={pedirRemocao}
              onEditarEmMassa={abrirEdicaoEmMassa}
            />
          )}


        </>
      )}

      <EditarTransacaoModal
        aberto={!!editando}
        transacao={editando}
        categorias={categorias}
        salvando={salvando}
        onSalvar={salvarEdicao}
        onCancelar={cancelarEdicao}
        onCriarCategoria={handleCriarCategoria}
      />

      <EdicaoEmMassaModal
        aberto={edicaoMassaAberta}
        quantidade={f.selecionados.size}
        categorias={categorias}
        salvando={salvandoMassa}
        erro={erroMassa}
        onSalvar={salvarEdicaoEmMassa}
        onCancelar={cancelarEdicaoEmMassa}
        onCriarCategoria={handleCriarCategoria}
      />

      <ConfirmDialog
        aberto={!!removendo}
        titulo="Remover transação"
        mensagem={
          removendo &&
          `Remover "${removendo.descricao}" (${formatMoeda(Math.abs(removendo.valor ?? 0))})? Essa ação não pode ser desfeita.`
        }
        confirmarLabel="Remover"
        onConfirmar={confirmarRemocao}
        onCancelar={cancelarRemocao}
      />
    </div>
  );
}