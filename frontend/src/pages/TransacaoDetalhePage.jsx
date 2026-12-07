import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowLeftRight, Paperclip, Pencil, Trash2, MapPin, Plus, X } from "lucide-react";
import { formatMoeda, formatData } from "../utils/format";
import {
  nomeLimpo,
  chaveNome,
  localProvavel,
  localDeNotas,
  sugestaoTransferencia,
} from "../utils/heuristica";
import Button from "../components/ui/Button";
import Chip from "../components/ui/Chip";
import MapaLocal, { useGeocodificar } from "../components/ui/MapaLocal";

function TabelaRelacionadas({ titulo, linhas, vazio, onAbrir }) {
  return (
    <div className="grafico-card detalhe-card">
      <h3>{titulo}</h3>
      {linhas.length === 0 ? (
        <p className="nova-meta-dica">{vazio}</p>
      ) : (
        <table className="tabela-relacionadas">
          <thead>
            <tr>
              <th>Data</th>
              <th>Descrição</th>
              <th>Valor</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((t) => (
              <tr key={t.id} className="tabela-relacionadas-linha" onClick={() => onAbrir(t)}>
                <td>{formatData(t.data_iso, t.data)}</td>
                <td>
                  {nomeLimpo(t.descricao)}
                  {t.parcela_total && (
                    <span className="parcela-tag">
                      <Paperclip className="inline w-3 h-3" /> {t.parcela_atual}/{t.parcela_total}
                    </span>
                  )}
                </td>
                <td className={(t.valor ?? 0) >= 0 ? "valor-positivo" : "valor-negativo"}>
                  {formatMoeda(Math.abs(t.valor ?? 0))}
                </td>
                <td className="tabela-relacionadas-seta">
                  <ArrowRight className="inline w-4 h-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function HistoricoNotas({ transacao, onAdicionar, onRemover }) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);
  const notas = transacao.notas || [];

  async function handleAdicionar(e) {
    e.preventDefault();
    const valor = texto.trim();
    if (!valor) return;
    setEnviando(true);
    setErro(null);
    try {
      await onAdicionar(transacao, valor);
      setTexto("");
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function handleRemover(notaId) {
    try {
      await onRemover(transacao, notaId);
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <div className="grafico-card detalhe-card">
      <h3>Histórico de notas ({notas.length})</h3>
      {notas.length === 0 ? (
        <p className="nova-meta-dica">Nenhuma nota ainda — contexto que você escrever aqui fica guardado.</p>
      ) : (
        <table className="tabela-relacionadas tabela-notas">
          <thead>
            <tr>
              <th>Data</th>
              <th>Nota</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {notas.map((n) => (
              <tr key={n.id}>
                <td>{formatData(n.criado_em?.slice(0, 10))}</td>
                <td className="tabela-notas-texto">{n.texto}</td>
                <td>
                  <button
                    type="button"
                    className="sugestao-dispensar"
                    onClick={() => handleRemover(n.id)}
                    title="Remover nota"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <form className="nota-adicionar-form" onSubmit={handleAdicionar}>
        <textarea
          rows={2}
          placeholder="Adicionar uma nota..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <Button type="submit" variant="secondary" size="sm" disabled={enviando || !texto.trim()}>
          <Plus className="inline w-4 h-4" /> {enviando ? "Adicionando..." : "Adicionar nota"}
        </Button>
      </form>
      {erro && <p className="erro-msg">{erro}</p>}
    </div>
  );
}

export default function TransacaoDetalhePage({
  transacao,
  todasTransacoes,
  categoriaCores = {},
  onVoltar,
  onAbrirDetalhe,
  onEditar,
  onRemover,
  onAplicarSugestaoTransferencia,
  onAdicionarNota,
  onRemoverNota,
}) {
  const [aplicandoSugestao, setAplicandoSugestao] = useState(false);

  const local = transacao ? localProvavel(transacao.descricao) : null;
  const localNota = transacao ? localDeNotas(transacao.notas) : null;
  const textoLocalParaMapa = transacao
    ? transacao.local || transacao.cidade_fatura || (local ? `${local.cidade} / ${local.uf}` : localNota)
    : null;
  const coordLocal = useGeocodificar(textoLocalParaMapa);

  if (!transacao) return null;

  const entrada = (transacao.valor ?? 0) >= 0;
  const neutro = transacao.tipo === "pagamento_fatura";
  const nomeBase = nomeLimpo(transacao.descricao);
  const chaveBase = chaveNome(transacao.descricao);

  const historicoMesmoNome = todasTransacoes
    .filter((t) => t.id !== transacao.id && chaveNome(t.descricao) === chaveBase)
    .sort((a, b) => (b.data_iso || "").localeCompare(a.data_iso || ""));

  const parcelasRelacionadas = transacao.parcela_total
    ? todasTransacoes
        .filter(
          (t) =>
            t.id !== transacao.id &&
            t.parcela_total === transacao.parcela_total &&
            chaveNome(t.descricao) === chaveBase
        )
        .sort((a, b) => (a.parcela_atual || 0) - (b.parcela_atual || 0))
    : [];

  const valorFinalCompra = transacao.parcela_total
    ? Math.abs(transacao.valor ?? 0) * transacao.parcela_total
    : null;

  const sugestaoTransferBruta = sugestaoTransferencia(
    transacao,
    todasTransacoes.filter((t) => t.id !== transacao.id)
  );
  const sugestaoTransferJaAplicada =
    sugestaoTransferBruta &&
    transacao.categoria === sugestaoTransferBruta.categoriaSugerida &&
    (!sugestaoTransferBruta.apelidoSugerido || transacao.apelido);
  const sugestaoTransfer = sugestaoTransferJaAplicada ? null : sugestaoTransferBruta;

  async function handleAplicarSugestaoTransferencia() {
    setAplicandoSugestao(true);
    try {
      await onAplicarSugestaoTransferencia(transacao, sugestaoTransfer);
    } finally {
      setAplicandoSugestao(false);
    }
  }

  return (
    <div className="detalhe-transacao">
      <div className="detalhe-topo">
        <Button type="button" variant="ghost" size="sm" onClick={onVoltar}>
          <ArrowLeft className="inline w-4 h-4" /> Voltar
        </Button>
        <div className="detalhe-acoes">
          <Button type="button" variant="secondary" onClick={() => onEditar(transacao)}>
            <Pencil className="inline w-4 h-4" /> Editar
          </Button>
          <Button type="button" variant="danger" onClick={() => onRemover(transacao)}>
            <Trash2 className="inline w-4 h-4" /> Remover
          </Button>
        </div>
      </div>

      <h1 className="detalhe-titulo">{transacao.apelido || nomeBase}</h1>
      <p className="subtitulo">{transacao.descricao}</p>

      <div className="detalhe-colunas">
        <div className="detalhe-coluna">
          <div className="grafico-card detalhe-card">
            <h3>Detalhes</h3>
            <dl className="detalhe-lista">
              <div>
                <dt>Data (competência)</dt>
                <dd>{formatData(transacao.data_iso, transacao.data)}</dd>
              </div>
              <div>
                <dt>Valor</dt>
                <dd className={neutro ? "" : entrada ? "valor-positivo" : "valor-negativo"}>
                  {formatMoeda(Math.abs(transacao.valor ?? 0))}
                </dd>
              </div>
              <div>
                <dt>Tipo</dt>
                <dd>
                  {neutro ? (
                    <Chip tone="neutral" size="sm">Neutro</Chip>
                  ) : (
                    <Chip tone={entrada ? "success" : "danger"} size="sm">
                      {entrada ? "Entrada" : "Saída"}
                    </Chip>
                  )}
                </dd>
              </div>
              <div>
                <dt>Categoria</dt>
                <dd>
                  {transacao.categoria && (
                    <span
                      className="categoria-cor-bolinha categoria-cor-bolinha-inline"
                      style={{ background: categoriaCores[transacao.categoria] || "var(--border-color)" }}
                    />
                  )}
                  {transacao.categoria || "Sem categoria"}
                </dd>
              </div>
              <div>
                <dt>Origem</dt>
                <dd>
                  <Chip tone={transacao.origem === "fatura" ? "accent" : "info"} size="sm" title={transacao.origem}>
                    {transacao.nome_origem || transacao.origem}
                  </Chip>
                </dd>
              </div>
              {transacao.parcela_total && (
                <div>
                  <dt>Parcela</dt>
                  <dd>
                    {transacao.parcela_atual} de {transacao.parcela_total}
                  </dd>
                </div>
              )}
              {valorFinalCompra != null && (
                <div>
                  <dt>Valor final da compra</dt>
                  <dd>
                    {formatMoeda(valorFinalCompra)}{" "}
                    <span className="detalhe-nota">
                      ({transacao.parcela_total}x de {formatMoeda(Math.abs(transacao.valor ?? 0))})
                    </span>
                  </dd>
                </div>
              )}
              {transacao.categoria_banco && (
                <div>
                  <dt>Categoria (do banco)</dt>
                  <dd className="detalhe-capitalizar">{transacao.categoria_banco}</dd>
                </div>
              )}
              {transacao.local ? (
                <div>
                  <dt>Local</dt>
                  <dd>
                    <MapPin className="inline w-3.5 h-3.5" /> {transacao.local}
                  </dd>
                </div>
              ) : transacao.cidade_fatura ? (
                <div>
                  <dt>Cidade (da fatura)</dt>
                  <dd>
                    <MapPin className="inline w-3.5 h-3.5" /> {transacao.cidade_fatura}{" "}
                    <span className="detalhe-nota">(extraído da fatura pelo banco)</span>
                  </dd>
                </div>
              ) : local ? (
                <div>
                  <dt>Local provável (do texto)</dt>
                  <dd>
                    <MapPin className="inline w-3.5 h-3.5" /> {local.cidade} / {local.uf}{" "}
                    <span className="detalhe-nota">(estimado a partir do texto, pode estar errado)</span>
                  </dd>
                </div>
              ) : localNota ? (
                <div>
                  <dt>Local provável (da nota)</dt>
                  <dd>
                    <MapPin className="inline w-3.5 h-3.5" /> {localNota}{" "}
                    <span className="detalhe-nota">(baseado no que você escreveu)</span>
                  </dd>
                </div>
              ) : (
                <div>
                  <dt>Local provável (do texto)</dt>
                  <dd>
                    <span className="detalhe-nota">Não identificado no texto da transação</span>
                  </dd>
                </div>
              )}
            </dl>
            {coordLocal && (
              <div className="detalhe-mapa">
                <MapaLocal lat={coordLocal.lat} lon={coordLocal.lon} />
              </div>
            )}
          </div>

          {sugestaoTransfer && (
            <div className="grafico-card detalhe-card">
              <h3>
                <ArrowLeftRight className="inline w-4 h-4" /> Possível transferência
              </h3>
              <p className="grafico-subtitulo">
                {sugestaoTransfer.motivo === "par_mesmo_dia"
                  ? "Encontrei um PIX de volta no mesmo dia, com o mesmo nome — parece uma transferência, não um gasto."
                  : sugestaoTransfer.motivo === "apelido_anterior"
                    ? `Você já marcou um PIX TRANSF pra esse nome antes como "${sugestaoTransfer.categoriaSugerida}".`
                    : "PIX TRANSF geralmente é transferência entre contas/pessoas, não um gasto."}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAplicarSugestaoTransferencia}
                disabled={aplicandoSugestao}
              >
                {aplicandoSugestao ? "Aplicando..." : `Marcar como "${sugestaoTransfer.categoriaSugerida}"`}
              </Button>
            </div>
          )}

        </div>

        <div className="detalhe-coluna">
          <HistoricoNotas transacao={transacao} onAdicionar={onAdicionarNota} onRemover={onRemoverNota} />
          <TabelaRelacionadas
            titulo={`Histórico com esse nome (${historicoMesmoNome.length})`}
            linhas={historicoMesmoNome}
            vazio="Nenhuma outra transação com esse nome encontrada."
            onAbrir={onAbrirDetalhe}
          />
          {transacao.parcela_total && (
            <TabelaRelacionadas
              titulo={`Outras parcelas dessa compra (${parcelasRelacionadas.length})`}
              linhas={parcelasRelacionadas}
              vazio="Nenhuma outra parcela encontrada — talvez as outras ainda não tenham sido importadas."
              onAbrir={onAbrirDetalhe}
            />
          )}
        </div>
      </div>
    </div>
  );
}
