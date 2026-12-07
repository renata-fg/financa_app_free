import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Link2, Plus, Trash2 } from "lucide-react";
import {
  listarPagamentosMensais,
  criarGastoRecorrente,
  editarGastoRecorrente,
  removerGastoRecorrente,
  salvarPagamentoMes,
  listarCategorias,
  buscarRecebimentoMes,
  salvarRecebimentoMes,
} from "../api";
import { formatMoeda, formatMes } from "../utils/format";
import PagamentosEvolucaoView from "../components/pagamentos/PagamentosEvolucaoView";
import Button from "../components/ui/Button";
import Tabs from "../components/ui/Tabs";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import Paginacao from "../components/ui/Paginacao";
import AdicionarGastoModal from "../components/modais/AdicionarGastoModal";
import SeletorMes from "../components/ui/SeletorMes";

const ABAS_INTERNAS = [
  { id: "lista", label: "Lista" },
  { id: "graficos", label: "Gráficos" },
];

function mesAtualIso() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
}

export default function PagamentosMensaisPage() {
  const [abaInterna, setAbaInterna] = useState("lista");
  const [mes, setMes] = useState(mesAtualIso());
  const [linhas, setLinhas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const [modalAdicionarAberto, setModalAdicionarAberto] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const [erroAdicionar, setErroAdicionar] = useState(null);

  const [recebidoTexto, setRecebidoTexto] = useState("");
  const [recebidoExtrato, setRecebidoExtrato] = useState(null);

  const [porPagina, setPorPagina] = useState(50);
  const [paginaAtual, setPaginaAtual] = useState(1);

  const [removendo, setRemovendo] = useState(null);

  const linhasRef = useRef([]);
  const timersRef = useRef({});
  const recebidoTimerRef = useRef(null);

  useEffect(() => {
    linhasRef.current = linhas;
  }, [linhas]);

  useEffect(() => {
    listarCategorias().then(setCategorias);
  }, []);

  useEffect(() => {
    carregar();
    buscarRecebimentoMes(mes)
      .then((r) => {
        setRecebidoTexto(r.valor != null ? String(r.valor) : "");
        setRecebidoExtrato(
          r.valor_extrato != null
            ? { valor: r.valor_extrato, quantidade: r.transacoes_extrato }
            : null
        );
      })
      .catch((e) => setErro(e.message));
    // Cancela saves pendentes do mês anterior ao trocar de mês.
    Object.values(timersRef.current).forEach(clearTimeout);
    timersRef.current = {};
    if (recebidoTimerRef.current) clearTimeout(recebidoTimerRef.current);
  }, [mes]);

  function handleMudarRecebido(valorTexto) {
    setRecebidoTexto(valorTexto);
    if (recebidoTimerRef.current) clearTimeout(recebidoTimerRef.current);
    recebidoTimerRef.current = setTimeout(() => {
      const valor = valorTexto === "" ? null : parseFloat(valorTexto);
      salvarRecebimentoMes(mes, valor).catch((e) => setErro(e.message));
    }, 600);
  }

  // Agenda o salvamento do valor/pago de uma linha, cancelando qualquer
  // salvamento pendente da mesma linha — evita duas requisições concorrentes
  // (ex: editar o valor e marcar "pago" quase ao mesmo tempo).
  function agendarSalvar(gastoId, atrasoMs) {
    if (timersRef.current[gastoId]) clearTimeout(timersRef.current[gastoId]);
    timersRef.current[gastoId] = setTimeout(() => {
      delete timersRef.current[gastoId];
      const linha = linhasRef.current.find((l) => l.gasto_id === gastoId);
      if (!linha) return;
      const valor = linha.valorTexto === "" ? null : parseFloat(linha.valorTexto);
      salvarPagamentoMes(gastoId, mes, valor, linha.pago).catch((e) => setErro(e.message));
    }, atrasoMs);
  }

  function carregar() {
    setCarregando(true);
    listarPagamentosMensais(mes)
      .then((dados) => setLinhas(dados.map((l) => ({ ...l, valorTexto: l.valor != null ? String(l.valor) : "" }))))
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }

  function atualizarLinhaLocal(gastoId, campos) {
    setLinhas((atual) => atual.map((l) => (l.gasto_id === gastoId ? { ...l, ...campos } : l)));
  }

  function handleMudarValor(linha, valorTexto) {
    atualizarLinhaLocal(linha.gasto_id, { valorTexto });
    agendarSalvar(linha.gasto_id, 600);
  }

  function handleUsarRecebidoExtrato() {
    if (!recebidoExtrato) return;
    handleMudarRecebido(String(recebidoExtrato.valor));
  }

  function handleUsarValorExtrato(linha) {
    const valorTexto = String(linha.valor_extrato);
    atualizarLinhaLocal(linha.gasto_id, { valorTexto });
    agendarSalvar(linha.gasto_id, 0);
  }

  function handleTogglePago(linha) {
    atualizarLinhaLocal(linha.gasto_id, { pago: !linha.pago });
    agendarSalvar(linha.gasto_id, 0);
  }

  async function handleMudarCategoria(linha, categoria) {
    atualizarLinhaLocal(linha.gasto_id, { categoria });
    try {
      await editarGastoRecorrente(linha.gasto_id, linha.nome, categoria);
    } catch (e) {
      setErro(e.message);
    }
  }

  async function handleMudarNome(linha, nome) {
    atualizarLinhaLocal(linha.gasto_id, { nome });
  }

  async function handleSalvarNome(linha) {
    if (!linha.nome.trim()) return;
    try {
      await editarGastoRecorrente(linha.gasto_id, linha.nome.trim(), linha.categoria);
    } catch (e) {
      setErro(e.message);
    }
  }

  function pedirRemocao(linha) {
    setRemovendo(linha);
  }

  function cancelarRemocao() {
    setRemovendo(null);
  }

  async function confirmarRemocao() {
    const linha = removendo;
    if (!linha) return;
    try {
      await removerGastoRecorrente(linha.gasto_id);
      setLinhas((atual) => atual.filter((l) => l.gasto_id !== linha.gasto_id));
    } catch (e) {
      setErro(e.message);
    } finally {
      setRemovendo(null);
    }
  }

  async function handleAdicionar(nome, categoria) {
    setAdicionando(true);
    setErroAdicionar(null);
    try {
      await criarGastoRecorrente(nome, categoria);
      setModalAdicionarAberto(false);
      carregar();
    } catch (e) {
      setErroAdicionar(e.message);
    } finally {
      setAdicionando(false);
    }
  }

  const total = linhas.reduce((soma, l) => {
    const v = l.valorTexto === "" ? 0 : parseFloat(l.valorTexto) || 0;
    return soma + v;
  }, 0);
  const totalPago = linhas.reduce((soma, l) => {
    if (!l.pago) return soma;
    const v = l.valorTexto === "" ? 0 : parseFloat(l.valorTexto) || 0;
    return soma + v;
  }, 0);
  const totalNaoPago = total - totalPago;
  const recebido = recebidoTexto === "" ? 0 : parseFloat(recebidoTexto) || 0;
  const saldoRestante = recebido - total;

  // Quantos gastos recorrentes usam a mesma categoria — se mais de um usar a
  // mesma, o valor somado do extrato naquela categoria não é exclusivo de um
  // item só, então avisamos em vez de sugerir um valor enganoso.
  const categoriaContagem = useMemo(() => {
    const contagem = {};
    for (const l of linhas) {
      if (!l.categoria) continue;
      contagem[l.categoria] = (contagem[l.categoria] || 0) + 1;
    }
    return contagem;
  }, [linhas]);

  const totalPaginas = Math.max(1, Math.ceil(linhas.length / porPagina));
  const paginaSegura = Math.min(paginaAtual, totalPaginas);
  const linhasPaginadas = useMemo(
    () => linhas.slice((paginaSegura - 1) * porPagina, paginaSegura * porPagina),
    [linhas, paginaSegura, porPagina]
  );

  // Volta pra página 1 sempre que o mês ou o tamanho de página mudam.
  useEffect(() => {
    setPaginaAtual(1);
  }, [mes, porPagina]);

  return (
    <div className="pagamentos-page">
      <div className="enviar-page-topo">
        <div>
          <h1>Pagamentos mensais</h1>
          <p className="subtitulo">
            Sua lista de contas fixas: defina o valor de cada mês e marque como pago quando quitar.
          </p>
        </div>
        {abaInterna === "lista" && (
          <Button type="button" variant="primary" onClick={() => setModalAdicionarAberto(true)}>
            <Plus className="w-4 h-4" /> Adicionar gasto
          </Button>
        )}
      </div>

      <Tabs items={ABAS_INTERNAS} ativa={abaInterna} onSelecionar={setAbaInterna} />

      {abaInterna === "graficos" && <PagamentosEvolucaoView />}

      {abaInterna === "lista" && (
        <>
      <SeletorMes mes={mes} onChange={setMes} />

      <div className="kpi-grid">
        <div className="kpi-card kpi-editavel">
          <span className="kpi-label">Recebido</span>
          <div className="campo-valor">
            <span className="prefixo-moeda">R$</span>
            <input
              type="number"
              step="0.01"
              className="input-valor kpi-valor-input"
              placeholder="0,00"
              value={recebidoTexto}
              onChange={(e) => handleMudarRecebido(e.target.value)}
            />
          </div>
          {recebidoExtrato && (
            <button
              type="button"
              className="sugestao-extrato"
              title={`Somado de ${recebidoExtrato.quantidade} transação(ões) de entrada no extrato/fatura deste mês`}
              onClick={handleUsarRecebidoExtrato}
            >
              <Link2 className="inline w-3.5 h-3.5" /> Extrato: {formatMoeda(recebidoExtrato.valor)}
            </button>
          )}
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total contas pagas</span>
          <span className="kpi-valor">{formatMoeda(totalPago)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total não pago</span>
          <span className="kpi-valor kpi-negativo">{formatMoeda(totalNaoPago)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Saldo restante</span>
          <span className={`kpi-valor ${saldoRestante >= 0 ? "kpi-positivo" : "kpi-negativo"}`}>
            {formatMoeda(saldoRestante)}
          </span>
        </div>
      </div>

      {erro && <p className="erro-msg">{erro}</p>}

      {carregando ? (
        <p className="estado-info">Carregando...</p>
      ) : (
        <div className="tabela-wrapper tabela-pagamentos-wrapper">
          <table className="tabela-pagamentos">
            <thead>
              <tr>
                <th>Gasto</th>
                <th>Categoria</th>
                <th>{formatMes(mes)}</th>
                <th>Pago</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {linhasPaginadas.map((linha) => (
                <tr key={linha.gasto_id} className={linha.pago ? "linha-paga" : ""}>
                  <td>
                    <input
                      type="text"
                      value={linha.nome}
                      onChange={(e) => handleMudarNome(linha, e.target.value)}
                      onBlur={() => handleSalvarNome(linha)}
                    />
                  </td>
                  <td>
                    <select
                      value={linha.categoria || ""}
                      onChange={(e) => handleMudarCategoria(linha, e.target.value)}
                    >
                      <option value="">—</option>
                      {categorias.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <div className="campo-valor">
                      <span className="prefixo-moeda">R$</span>
                      <input
                        type="number"
                        step="0.01"
                        className="input-valor"
                        value={linha.valorTexto}
                        onChange={(e) => handleMudarValor(linha, e.target.value)}
                      />
                    </div>
                    {linha.categoria && linha.valor_extrato != null && (
                      <button
                        type="button"
                        className="sugestao-extrato"
                        title={
                          categoriaContagem[linha.categoria] > 1
                            ? `Categoria "${linha.categoria}" também é usada por outro${
                                categoriaContagem[linha.categoria] > 2 ? "s" : ""
                              } ${categoriaContagem[linha.categoria] - 1} gasto(s) — esse total pode não ser só deste item.`
                            : `Somado de ${linha.transacoes_extrato} transação(ões) no extrato com a categoria "${linha.categoria}"`
                        }
                        onClick={() => handleUsarValorExtrato(linha)}
                      >
                        {categoriaContagem[linha.categoria] > 1 ? (
                          <AlertTriangle className="inline w-3.5 h-3.5" />
                        ) : (
                          <Link2 className="inline w-3.5 h-3.5" />
                        )}{" "}
                        Extrato: {formatMoeda(linha.valor_extrato)}
                      </button>
                    )}
                  </td>
                  <td className="celula-pago">
                    <input
                      type="checkbox"
                      checked={linha.pago}
                      onChange={() => handleTogglePago(linha)}
                    />
                  </td>
                  <td>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      iconOnly
                      onClick={() => pedirRemocao(linha)}
                      title="Remover gasto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              ))}
              {linhas.length === 0 && (
                <tr>
                  <td colSpan={5} className="vazio">
                    Nenhum gasto recorrente ainda. Adicione um abaixo.
                  </td>
                </tr>
              )}
            </tbody>
            {linhas.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={2} className="total-rotulo">
                    Total
                  </td>
                  <td className="total-valor">{formatMoeda(total)}</td>
                  <td colSpan={2} className="total-pago">
                    Pago: {formatMoeda(totalPago)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {!carregando && linhas.length > 0 && (
        <Paginacao
          porPagina={porPagina}
          setPorPagina={setPorPagina}
          paginaSegura={paginaSegura}
          totalPaginas={totalPaginas}
          setPaginaAtual={setPaginaAtual}
        />
      )}

        </>
      )}

      <AdicionarGastoModal
        aberto={modalAdicionarAberto}
        categorias={categorias}
        salvando={adicionando}
        erro={erroAdicionar}
        onSalvar={handleAdicionar}
        onCancelar={() => setModalAdicionarAberto(false)}
      />

      <ConfirmDialog
        aberto={!!removendo}
        titulo="Remover gasto"
        mensagem={
          removendo &&
          `Remover "${removendo.nome}" da lista de gastos recorrentes? Ele deixa de aparecer nos meses novos, mas o histórico de pagamento dos meses em que já foi lançado continua intacto.`
        }
        confirmarLabel="Remover"
        onConfirmar={confirmarRemocao}
        onCancelar={cancelarRemocao}
      />
    </div>
  );
}
