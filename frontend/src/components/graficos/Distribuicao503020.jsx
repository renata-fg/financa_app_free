import { useEffect, useState } from "react";
import { buscarDistribuicao503020 } from "../../api";
import { formatMoeda } from "../../utils/format";
import Button from "../ui/Button";
import ClassificarCategoriasModal from "../modais/ClassificarCategoriasModal";
import { Lightbulb, Settings2 } from "lucide-react";

const GRUPOS = [
  { chave: "essencial", label: "Essenciais", cor: "var(--info)" },
  { chave: "estilo_vida", label: "Estilo de vida", cor: "var(--warning)" },
  { chave: "poupanca", label: "Poupança", cor: "var(--success)" },
];

function BarraEmpilhada({ titulo, segmentos }) {
  return (
    <div className="distribuicao-barra-linha">
      <span className="distribuicao-barra-rotulo">{titulo}</span>
      <div className="distribuicao-barra">
        {segmentos.map((s) => (
          <div
            key={s.chave}
            className="distribuicao-barra-segmento"
            style={{ width: `${Math.max(0, Math.min(100, s.percentual))}%`, background: s.cor }}
            title={`${s.label}: ${s.percentual.toFixed(1)}%`}
          />
        ))}
      </div>
    </div>
  );
}

export default function Distribuicao503020({ dataInicio, dataFim }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [versaoGrupos, setVersaoGrupos] = useState(0);

  useEffect(() => {
    setCarregando(true);
    buscarDistribuicao503020({ dataInicio, dataFim })
      .then(setDados)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, [dataInicio, dataFim, versaoGrupos]);

  function fecharModal() {
    setModalAberto(false);
    // Reclassificar categorias muda o cálculo — recarrega.
    setVersaoGrupos((v) => v + 1);
  }

  if (carregando || erro || !dados) return null;

  const real = [
    { chave: "essencial", label: "Essenciais", cor: "var(--info)", percentual: dados.essencial_percentual },
    {
      chave: "estilo_vida",
      label: "Estilo de vida",
      cor: "var(--warning)",
      percentual: dados.estilo_vida_percentual,
    },
    { chave: "poupanca", label: "Poupança", cor: "var(--success)", percentual: dados.poupanca_percentual },
  ];
  const meta = [
    { chave: "essencial", label: "Essenciais", cor: "var(--info)", percentual: dados.meta_essencial },
    { chave: "estilo_vida", label: "Estilo de vida", cor: "var(--warning)", percentual: dados.meta_estilo_vida },
    { chave: "poupanca", label: "Poupança", cor: "var(--success)", percentual: dados.meta_poupanca },
  ];

  return (
    <div className="grafico-card grafico-card-auto">
      <div className="distribuicao-cabecalho">
        <div>
          <h3>Essenciais x Estilo de vida x Poupança</h3>
          <p className="grafico-subtitulo">
            Sua distribuição real comparada com a referência 50-30-20.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          iconOnly
          onClick={() => setModalAberto(true)}
          title="Ver detalhes"
        >
          <Settings2 className="w-4 h-4" />
        </Button>
      </div>

      {dados.total_entradas <= 0 ? (
        <p className="nova-meta-dica">Ainda não há entradas registradas neste período.</p>
      ) : (
        <>
          <BarraEmpilhada titulo="Sua distribuição" segmentos={real} />
          <BarraEmpilhada titulo="Referência" segmentos={meta} />

          <div className="distribuicao-legenda">
            {GRUPOS.map((g) => (
              <span key={g.chave} className="distribuicao-legenda-item">
                <span className="distribuicao-legenda-cor" style={{ background: g.cor }} />
                {g.label}
              </span>
            ))}
          </div>

          <div className="distribuicao-recomendacao">
            {dados.valor_a_cortar > 0 ? (
              <p>
                Reduza <strong>{formatMoeda(dados.valor_a_cortar)}</strong> em Estilo de vida para
                atingir 20% de poupança neste período.
              </p>
            ) : (
              <p>
                Você está poupando <strong>{dados.poupanca_percentual.toFixed(0)}%</strong> da sua
                renda — acima da meta de 20%. Continue assim!
              </p>
            )}
          </div>
        </>
      )}

      <ClassificarCategoriasModal aberto={modalAberto} onFechar={fecharModal} />
    </div>
  );
}
