import { useState } from "react";
import { Check, X, Trash2, ArrowLeftRight } from "lucide-react";
import { NOVA_CATEGORIA } from "../../hooks/useRevisaoLinhas";
import SeletorCategoria from "../ui/SeletorCategoria";
import SeletorTipo from "../ui/SeletorTipo";
import CampoLocalComBusca from "../ui/CampoLocalComBusca";
import Tooltip from "../ui/Tooltip";
import { sugestaoTransferencia } from "../../utils/heuristica";

const CHAVE_LARGURAS = "tabela-revisao-larguras-v1";

const COLUNAS = [
  { id: "data", label: "Data", largura: 130, minLargura: 100 },
  { id: "descricao", label: "Descrição original", largura: 220, minLargura: 120 },
  { id: "apelido", label: "Apelido", largura: 160, minLargura: 90 },
  { id: "local", label: "Local", largura: 220, minLargura: 140 },
  { id: "categoria", label: "Categoria", largura: 170, minLargura: 120 },
  { id: "tipo", label: "Tipo", largura: 110, minLargura: 90 },
  { id: "parcela", label: "Parcela", largura: 120, minLargura: 90 },
  { id: "valor", label: "Valor", largura: 140, minLargura: 100 },
  { id: "acoes", label: "", largura: 40, minLargura: 40, fixa: true },
];

function larguraPadrao() {
  return Object.fromEntries(COLUNAS.map((c) => [c.id, c.largura]));
}

function lerLarguras() {
  try {
    const salvas = JSON.parse(localStorage.getItem(CHAVE_LARGURAS) || "{}");
    return { ...larguraPadrao(), ...salvas };
  } catch {
    return larguraPadrao();
  }
}

function salvarLarguras(larguras) {
  try {
    localStorage.setItem(CHAVE_LARGURAS, JSON.stringify(larguras));
  } catch {
    // ignora (ex: modo privado sem acesso a localStorage)
  }
}

export default function TabelaRevisao({ r, categorias, busca, onCriarCategoria, transacoesExistentes = [] }) {
  const [larguras, setLarguras] = useState(lerLarguras);
  const [redimensionando, setRedimensionando] = useState(null);

  function iniciarRedimensionar(id, evento) {
    evento.preventDefault();
    const startX = evento.clientX;
    const startWidth = larguras[id];
    const minLargura = COLUNAS.find((c) => c.id === id)?.minLargura || 60;
    setRedimensionando(id);

    function aoMover(ev) {
      const novaLargura = Math.max(minLargura, startWidth + (ev.clientX - startX));
      setLarguras((atual) => ({ ...atual, [id]: novaLargura }));
    }
    function aoSoltar() {
      window.removeEventListener("mousemove", aoMover);
      window.removeEventListener("mouseup", aoSoltar);
      setRedimensionando(null);
      setLarguras((atual) => {
        salvarLarguras(atual);
        return atual;
      });
    }
    window.addEventListener("mousemove", aoMover);
    window.addEventListener("mouseup", aoSoltar);
  }

  const termo = busca.trim().toLowerCase();
  const linhasVisiveis = r.linhas
    .map((linha, indice) => ({ linha, indice }))
    .filter(
      ({ linha }) =>
        !termo ||
        linha.descricao.toLowerCase().includes(termo) ||
        (linha.apelido || "").toLowerCase().includes(termo)
    );

  // Sinal real do valor de cada linha (na edição ele fica sempre positivo, o
  // sinal vem do "tipo") — precisamos dele pra achar pares de PIX opostos.
  const linhasAssinadas = r.linhas.map((linha) => ({
    ...linha,
    valor: (Math.abs(parseFloat(linha.valor) || 0)) * (linha.tipo === "saida" ? -1 : 1),
  }));
  const candidatas = [...linhasAssinadas, ...transacoesExistentes];

  function aplicarSugestaoTransferencia(indice, sugestao) {
    r.atualizarLinha(indice, "categoria", sugestao.categoriaSugerida);
    if (sugestao.apelidoSugerido && !r.linhas[indice].apelido) {
      r.atualizarLinha(indice, "apelido", sugestao.apelidoSugerido);
    }
  }

  return (
    <table className="tabela-revisao">
      <colgroup>
        {COLUNAS.map((c) => (
          <col key={c.id} style={{ width: larguras[c.id] }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          {COLUNAS.map((c) => (
            <th key={c.id}>
              <span className="th-conteudo">{c.label}</span>
              {!c.fixa && (
                <span
                  className={`th-resize ${redimensionando === c.id ? "redimensionando" : ""}`}
                  onMouseDown={(e) => iniciarRedimensionar(c.id, e)}
                />
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhasVisiveis.map(({ linha, indice: i }) => (
          <tr key={i} className={linha.tipo === "pagamento_fatura" ? "linha-neutra" : ""}>
            <td>
              <input
                type="date"
                value={linha.data_iso || ""}
                onChange={(e) => r.atualizarLinha(i, "data_iso", e.target.value)}
              />
            </td>

            <td>
              <Tooltip texto={linha.descricao}>
                <span className="descricao-original">{linha.descricao}</span>
              </Tooltip>
            </td>

            <td>
              <input
                type="text"
                placeholder="Apelido (opcional)"
                value={linha.apelido || ""}
                onChange={(e) => r.atualizarLinha(i, "apelido", e.target.value)}
              />
            </td>

            <td>
              <CampoLocalComBusca
                value={linha.local}
                onChange={(valor) => r.atualizarLinha(i, "local", valor)}
                placeholder="Local (opcional)"
                mostrarMapa={false}
              />
            </td>

            <td>
              {r.criandoCategoriaEm === i ? (
                <div className="nova-categoria-form">
                  <input
                    type="text"
                    autoFocus
                    placeholder="Nome..."
                    value={r.novaCategoriaNome}
                    onChange={(e) => r.setNovaCategoriaNome(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        r.confirmarNovaCategoria(i, onCriarCategoria);
                      } else if (e.key === "Escape") {
                        r.setCriandoCategoriaEm(null);
                      }
                    }}
                  />
                  <button type="button" onClick={() => r.confirmarNovaCategoria(i, onCriarCategoria)}>
                    <Check className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => r.setCriandoCategoriaEm(null)}>
                    <X className="w-4 h-4" />
                  </button>
                  {r.criandoCategoriaErro && <span className="erro-msg erro-categoria">{r.criandoCategoriaErro}</span>}
                </div>
              ) : (
                <>
                  <SeletorCategoria
                    valor={linha.categoria || "Outros"}
                    opcoes={categorias}
                    onSelecionar={(valorEscolhido) => r.handleMudarCategoria(i, valorEscolhido)}
                    onNovaCategoria={() => r.handleMudarCategoria(i, NOVA_CATEGORIA)}
                  />
                  {(() => {
                      const sugestao = sugestaoTransferencia(linhasAssinadas[i], candidatas);
                      if (!sugestao) return null;
                      const jaAplicada =
                        linha.categoria === sugestao.categoriaSugerida &&
                        (!sugestao.apelidoSugerido || linha.apelido);
                      if (jaAplicada) return null;
                      const titulo =
                        sugestao.motivo === "par_mesmo_dia"
                          ? "Achei um PIX de volta no mesmo dia, com o mesmo nome — provavelmente uma transferência"
                          : sugestao.motivo === "apelido_anterior"
                            ? `Você já marcou um PIX TRANSF pra esse nome antes como "${sugestao.categoriaSugerida}"`
                            : "PIX TRANSF geralmente é transferência, não um gasto";
                      return (
                        <Tooltip texto={titulo}>
                          <button
                            type="button"
                            className="sugestao-transferencia"
                            onClick={() => aplicarSugestaoTransferencia(i, sugestao)}
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" /> Transferência?
                          </button>
                        </Tooltip>
                      );
                  })()}
                </>
              )}
            </td>

            <td>
              <SeletorTipo valor={linha.tipo} onSelecionar={(valorEscolhido) => r.atualizarLinha(i, "tipo", valorEscolhido)} />
            </td>

            <td>
              {r.editandoParcelaEm === i ? (
                <div className="parcela-edicao">
                  <input
                    type="number"
                    min="1"
                    max="99"
                    className="parcela-edicao-input"
                    value={linha.parcela_atual ?? 1}
                    onChange={(e) => r.atualizarLinha(i, "parcela_atual", Number(e.target.value))}
                  />
                  <span>/</span>
                  <input
                    type="number"
                    min="1"
                    max="99"
                    className="parcela-edicao-input"
                    value={linha.parcela_total ?? 1}
                    onChange={(e) => r.atualizarLinha(i, "parcela_total", Number(e.target.value))}
                  />
                  <button type="button" onClick={() => r.setEditandoParcelaEm(null)}>
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : linha.parcela_total ? (
                <Tooltip texto="Clique para editar parcelas">
                  <span onClick={() => r.setEditandoParcelaEm(i)} className="parcela-chip">
                    {linha.parcela_atual}/{linha.parcela_total}
                    <button type="button" onClick={(e) => r.handleRemoverParcela(e, i)}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                </Tooltip>
              ) : (
                <button type="button" onClick={() => r.handleDefinirParcela(i)} className="parcela-adicionar">
                  + Parcela
                </button>
              )}
            </td>

            <td>
              <div className="campo-valor">
                <span className="prefixo-moeda">R$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input-valor"
                  value={linha.valor}
                  onChange={(e) => r.atualizarLinha(i, "valor", e.target.value)}
                  onBlur={(e) => {
                    const numero = parseFloat(e.target.value);
                    if (!Number.isNaN(numero)) r.atualizarLinha(i, "valor", numero.toFixed(2));
                  }}
                />
              </div>
            </td>

            <td>
              <Tooltip texto="Remover linha">
                <button type="button" onClick={() => r.removerLinha(i)} className="linha-remover">
                  <Trash2 className="w-4 h-4" />
                </button>
              </Tooltip>
            </td>
          </tr>
        ))}
        {linhasVisiveis.length === 0 && (
          <tr>
            <td colSpan={COLUNAS.length} className="vazio">
              Nenhuma transação encontrada.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
