import { useEffect, useState } from "react";
import { buscarGastosRepetidos } from "../../api";
import { formatMoeda } from "../../utils/format";

export default function RadarGastosRepetidos({ dataInicio, dataFim }) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    setCarregando(true);
    buscarGastosRepetidos({ dataInicio, dataFim })
      .then(setDados)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, [dataInicio, dataFim]);

  if (carregando || erro || !dados) return null;

  return (
    <div className="grafico-card">
      <h3>Radar de gastos repetidos </h3>
      <p className="grafico-subtitulo">
        Estabelecimentos onde você mais repetiu compras no período.
      </p>

      {dados.itens.length === 0 ? (
        <p className="nova-meta-dica">
          Nenhum estabelecimento com 2 ou mais compras repetidas nesse período.
        </p>
      ) : (
        <div className="radar-formiguinha-lista">
          {dados.itens.map((item, i) => (
            <div key={item.nome} className="radar-formiguinha-linha">
              <span className="radar-formiguinha-posicao">{i + 1}º</span>
              <span className="radar-formiguinha-nome">{item.nome}</span>
              <span className="radar-formiguinha-qtd">{item.quantidade}x no período</span>
              <span className="radar-formiguinha-ticket">
                Ticket médio: {formatMoeda(item.ticket_medio)}
              </span>
              <span className="radar-formiguinha-total">{formatMoeda(item.valor_total)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
