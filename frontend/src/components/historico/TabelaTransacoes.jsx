import { useState } from "react";
import { ChevronUp, ChevronDown, Paperclip, ChevronRight, Pencil, Trash2, SquarePen, Repeat } from "lucide-react";
import Chip from "../ui/Chip";
import Button from "../ui/Button";
import Paginacao from "../ui/Paginacao";
import PadraoRecorrenciaModal from "../modais/PadraoRecorrenciaModal";
import { useColunasVisiveis } from "../../hooks/useColunasVisiveis";
import { formatMoeda, formatData } from "../../utils/format";

export const COLUNAS = [
  { chave: "data", label: "Data" },
  { chave: "origem", label: "Origem" },
  { chave: "categoria", label: "Categoria" },
  { chave: "apelido", label: "Apelido" },
  { chave: "local", label: "Local" },
  { chave: "descricao", label: "Descrição" },
  { chave: "valor", label: "Valor" },
  { chave: "tipo", label: "Tipo" },
];

export default function TabelaTransacoes({
  f,
  categoriaCores = {},
  colunasHook: colunasHookProp,
  transacoes = [],
  recorrenciaPorTransacaoId = new Map(),
  onAbrirDetalhe,
  onEditar,
  onRemover,
  onEditarEmMassa,
}) {
  const colunasHookLocal = useColunasVisiveis(COLUNAS.map((c) => c.chave));
  const colunasHook = colunasHookProp || colunasHookLocal;
  const [padraoAberto, setPadraoAberto] = useState(null);

  const quantidadeSelecionada = f.selecionados.size;
  const vis = colunasHook.visivel;
  const colSpanVazio = 2 + COLUNAS.filter((c) => vis(c.chave)).length;

  function abrirPadrao(padrao) {
    const porId = new Map(transacoes.map((t) => [t.id, t]));
    setPadraoAberto({
      ...padrao,
      transacoes: padrao.transacao_ids.map((id) => porId.get(id)).filter(Boolean),
    });
  }

  return (
    <>
      <div className="total-filtrado-linha">
        <p className="total-filtrado">
          Total filtrado <strong>{f.filtradas.length}</strong> linhas equivalente a <strong>{formatMoeda(f.totalFiltrado)}</strong>
        </p>
      </div>

      {quantidadeSelecionada > 0 && (
        <div className="selecao-massa-barra">
          <span>
            {quantidadeSelecionada} selecionada{quantidadeSelecionada === 1 ? "" : "s"}
          </span>
          <Button type="button" variant="primary" size="sm" onClick={onEditarEmMassa}>
            <SquarePen className="inline w-4 h-4 mr-1" /> Editar selecionadas
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={f.limparSelecao}>
            Limpar seleção
          </Button>
        </div>
      )}

      <div className="tabela-wrapper">
        <table className="tabela-transacoes">
          <thead>
            <tr>
              <th className="col-checkbox">
                <input
                  type="checkbox"
                  checked={f.todosDaPaginaSelecionados}
                  onChange={f.toggleSelecionarTodosDaPagina}
                  title="Selecionar todas desta página"
                />
              </th>
              {COLUNAS.filter((c) => vis(c.chave)).map((c) => (
                <th key={c.chave} onClick={() => f.alternarOrdenacao(c.chave)}>
                  {c.label}
                  {f.ordenacao.coluna === (c.chave === "data" ? "data_iso" : c.chave) &&
                    (f.ordenacao.asc ? (
                      <ChevronUp className="inline w-3 h-3 ml-1" />
                    ) : (
                      <ChevronDown className="inline w-3 h-3 ml-1" />
                    ))}
                </th>
              ))}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {f.paginadas.map((t) => {
              const entrada = (t.valor ?? 0) >= 0;
              const neutro = t.tipo === "pagamento_fatura";

              return (
                <tr key={t.id} className={neutro ? "linha-neutra" : ""}>
                  <td className="col-checkbox">
                    <input
                      type="checkbox"
                      checked={f.selecionados.has(t.id)}
                      onChange={() => f.toggleSelecionado(t.id)}
                    />
                  </td>
                  {vis("data") && <td>{formatData(t.data_iso, t.data)}</td>}
                  {vis("origem") && (
                    <td>
                      <Chip tone={t.origem === "fatura" ? "accent" : "info"} size="sm" title={t.origem}>
                        {t.nome_origem || t.origem}
                      </Chip>
                    </td>
                  )}
                  {vis("categoria") && (
                    <td>
                      {t.categoria && (
                        <span
                          className="categoria-cor-bolinha categoria-cor-bolinha-inline"
                          style={{ background: categoriaCores[t.categoria] || "var(--border-color)" }}
                        />
                      )}
                      {t.categoria || "Sem categoria"}
                    </td>
                  )}
                  {vis("apelido") && <td>{t.apelido || <span className="celula-vazia">—</span>}</td>}
                  {vis("local") && <td>{t.local || <span className="celula-vazia">—</span>}</td>}
                  {vis("descricao") && (
                    <td>
                      {t.descricao}
                      {t.parcela_total && (
                        <span className="parcela-tag" title="Compra parcelada">
                          <Paperclip className="inline w-3 h-3" /> {t.parcela_atual}/{t.parcela_total}
                        </span>
                      )}
                      {recorrenciaPorTransacaoId.has(t.id) && (
                        <button
                          type="button"
                          className="badge-recorrencia-tag"
                          onClick={() => abrirPadrao(recorrenciaPorTransacaoId.get(t.id))}
                          title={`Possível recorrência (${
                            recorrenciaPorTransacaoId.get(t.id).confianca === "alta" ? "confiança alta" : "confiança média"
                          }) — clique pra ver as transações do padrão`}
                        >
                          <Repeat className="inline w-3 h-3" /> possível recorrência
                        </button>
                      )}
                    </td>
                  )}
                  {vis("valor") && (
                    <td className={neutro ? "" : entrada ? "valor-positivo" : "valor-negativo"}>
                      {formatMoeda(Math.abs(t.valor ?? 0))}
                    </td>
                  )}
                  {vis("tipo") && (
                    <td>
                      {neutro ? (
                        <Chip tone="neutral" size="sm" title="Não conta como entrada nem saída nos totais">
                          Neutro
                        </Chip>
                      ) : (
                        <Chip tone={entrada ? "success" : "danger"} size="sm">
                          {entrada ? "Entrada" : "Saída"}
                        </Chip>
                      )}
                    </td>
                  )}
                  <td className="acoes-linha">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      iconOnly
                      onClick={() => onEditar(t)}
                      title="Editar transação"
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      iconOnly
                      onClick={() => onRemover(t)}
                      title="Remover transação"
                      className="botao-remover"
                    >
                      <Trash2 className="w-4 h-4 text-rose-500" />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      iconOnly
                      onClick={() => onAbrirDetalhe(t)}
                      title="Ver detalhes"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
            {f.filtradas.length === 0 && (
              <tr>
                <td colSpan={colSpanVazio} className="vazio">
                  Nenhuma transação encontrada com esses filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {f.filtradas.length > 0 && (
        <Paginacao
          porPagina={f.porPagina}
          setPorPagina={f.setPorPagina}
          paginaSegura={f.paginaSegura}
          totalPaginas={f.totalPaginas}
          setPaginaAtual={f.setPaginaAtual}
          mostrarPorPagina={false}
        />
      )}

      {/* Só renderiza o modal se padraoAberto existir, prevenindo sobreposição de overlay invisível */}
      {padraoAberto && (
        <PadraoRecorrenciaModal padrao={padraoAberto} onFechar={() => setPadraoAberto(null)} />
      )}
    </>
  );
}