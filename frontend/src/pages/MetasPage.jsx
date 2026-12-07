import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  listarMetas,
  criarMeta,
  removerMeta,
  buscarProgressoMetas,
  buscarCategoriasSemMeta,
  listarCategorias,
} from "../api";
import { formatMoeda, formatMes } from "../utils/format";
import EmptyState from "../components/ui/EmptyState";
import Button from "../components/ui/Button";
import Chip from "../components/ui/Chip";
import SeletorMes from "../components/ui/SeletorMes";
import NovaMetaModal from "../components/modais/NovaMetaModal";

function mesAtualIso() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
}

function corBarra(percentual) {
  if (percentual >= 100) return "var(--danger)";
  if (percentual >= 80) return "var(--warning)";
  return "var(--success)";
}

function rotuloPeriodo(m) {
  if (!m.mes_inicio || !m.mes_fim) return "Sem prazo definido";
  if (m.mes_inicio === m.mes_fim) return formatMes(m.mes_inicio);
  return `${formatMes(m.mes_inicio)} a ${formatMes(m.mes_fim)}`;
}

const STATUS_CHIP = {
  ativa: { tone: "success", rotulo: "Ativa" },
  futura: { tone: "info", rotulo: "Futura" },
  encerrada: { tone: "neutral", rotulo: "Encerrada" },
};

export default function MetasPage() {
  const [mes, setMes] = useState(mesAtualIso());
  const [progresso, setProgresso] = useState([]);
  const [semMeta, setSemMeta] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [versao, setVersao] = useState(0);

  const [modalAberto, setModalAberto] = useState(false);
  const [categoriaPreSelecionada, setCategoriaPreSelecionada] = useState(null);
  const [salvandoMeta, setSalvandoMeta] = useState(false);

  useEffect(() => {
    listarCategorias().then(setCategorias);
  }, []);

  useEffect(() => {
    setCarregando(true);
    setErro(null);
    Promise.all([buscarProgressoMetas(mes), buscarCategoriasSemMeta(mes), listarMetas()])
      .then(([p, s]) => {
        setProgresso(p);
        setSemMeta(s);
      })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, [mes, versao]);

  function abrirModal(categoria) {
    setCategoriaPreSelecionada(categoria || null);
    setModalAberto(true);
  }

  function fecharModal() {
    setModalAberto(false);
    setCategoriaPreSelecionada(null);
  }

  async function handleCriarMeta(dados) {
    setSalvandoMeta(true);
    try {
      await criarMeta(dados);
      fecharModal();
      setVersao((v) => v + 1);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvandoMeta(false);
    }
  }

  async function handleRemoverMeta(id) {
    await removerMeta(id);
    setVersao((v) => v + 1);
  }

  return (
    <div className="metas-page">
      <div className="enviar-page-topo">
        <div>
          <h1>Metas de gastos</h1>
          <p className="subtitulo">
            Defina um limite de gastos por categoria, com início e fim, e acompanhe se está
            estourando o orçamento.
          </p>
        </div>
        <Button type="button" variant="primary" onClick={() => abrirModal()}>
          <Plus className="w-4 h-4 mr-1" /> Nova meta
        </Button>
      </div>

      <SeletorMes mes={mes} onChange={setMes} />

      {erro && <p className="erro-msg">{erro}</p>}

      {carregando ? (
        <p className="estado-info">Carregando...</p>
      ) : progresso.length === 0 ? (
        <EmptyState
          variant="goal"
          title="Nenhuma meta definida ainda"
          description='Clique em "+ Nova meta" para definir um limite de gastos por categoria e período.'
        />
      ) : (
        <div className="lista-metas">
          {progresso.map((m) => {
            const statusInfo = STATUS_CHIP[m.status] || STATUS_CHIP.ativa;
            return (
              <div key={m.id} className={`meta-item meta-item-${m.status}`}>
                <div className="meta-item-cabecalho">
                  <span className="meta-categoria">{m.categoria}</span>
                  <Chip tone={statusInfo.tone} size="sm">
                    {statusInfo.rotulo}
                  </Chip>
                  <span className="meta-periodo">{rotuloPeriodo(m)}</span>
                  <span className="meta-valores">
                    {formatMoeda(m.gasto)} de {formatMoeda(m.valor_limite)}
                  </span>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    iconOnly
                    onClick={() => handleRemoverMeta(m.id)}
                    title="Remover meta"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                <div className="meta-barra-fundo">
                  <div
                    className="meta-barra-preenchida"
                    style={{
                      width: `${Math.min(100, m.percentual)}%`,
                      background: corBarra(m.percentual),
                    }}
                  />
                </div>
                <span className="meta-percentual" style={{ color: corBarra(m.percentual) }}>
                  {m.percentual.toFixed(0)}%
                  {m.percentual >= 100 ? " · meta estourada" : m.percentual >= 80 ? " · quase no limite" : ""}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {semMeta.length > 0 && (
        <div className="categorias-sem-meta">
          <h3>Categorias sem meta neste mês</h3>
          <p className="grafico-subtitulo">
            Você gastou nessas categorias mas ainda não definiu um limite.
          </p>
          <ul className="lista-sem-meta">
            {semMeta.map((c) => (
              <li key={c.categoria}>
                <span>{c.categoria}</span>
                <span>{formatMoeda(c.gasto)}</span>
                <Button type="button" variant="secondary" size="sm" onClick={() => abrirModal(c.categoria)}>
                  Definir meta
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <NovaMetaModal
        aberto={modalAberto}
        mesInicial={mes}
        categorias={categorias}
        categoriaInicial={categoriaPreSelecionada}
        salvando={salvandoMeta}
        onCriar={handleCriarMeta}
        onCancelar={fecharModal}
      />
    </div>
  );
}
