import { useEffect, useRef, useState } from "react";
import { formatData, formatMoeda } from "../../utils/format";
import { MapaMultiplo } from "../ui/MapaLocal";
import EmptyState from "../ui/EmptyState";

// Só usa local explícito (informado na edição) ou a cidade extraída pelo
// banco na fatura — o palpite heurístico a partir do texto da descrição
// (localProvavel) é bom demais pra "achar" uma UF dentro de qualquer ruído
// de texto, e gera endereços inventados que nunca geocodificam de verdade.
function textoLocalDe(t) {
  if (t.local) return t.local.trim();
  if (t.cidade_fatura) return t.cidade_fatura.trim();
  return null;
}

// O mapa é sobre "onde eu fui e gastei dinheiro" — entradas e o pagamento da
// própria fatura (neutro, não é gasto de verdade) não contam como lugar
// visitado pra esse fim.
function ehGasto(t) {
  return (t.valor ?? 0) < 0 && t.tipo !== "pagamento_fatura";
}

function agruparPorLocal(transacoes) {
  const grupos = new Map();
  for (const t of transacoes) {
    if (!ehGasto(t)) continue;
    const texto = textoLocalDe(t);
    if (!texto) continue;
    const chave = texto.toLowerCase();
    if (!grupos.has(chave)) grupos.set(chave, { chave, texto, transacoes: [] });
    grupos.get(chave).transacoes.push(t);
  }
  return [...grupos.values()];
}

const CACHE_KEY = "mapa-historico-geocode-cache-v1";

function lerCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
}

function salvarCache(cache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignora (ex: modo privado sem acesso a localStorage)
  }
}

// Geocodifica uma lista de textos de local, um de cada vez (respeitando o
// limite de 1 req/s do Nominatim), com cache em localStorage pra não repetir
// a busca toda vez que a aba Mapa é aberta de novo.
function useGeocodificarEmLote(chaves) {
  const [coords, setCoords] = useState(lerCache);
  const emAndamento = useRef(new Set());

  useEffect(() => {
    const pendentes = chaves.filter((c) => !(c.chave in coords) && !emAndamento.current.has(c.chave));
    if (pendentes.length === 0) return;
    let cancelado = false;

    async function processar() {
      for (const { chave, texto } of pendentes) {
        if (cancelado) return;
        emAndamento.current.add(chave);
        let coord = null;
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(texto)}`
          );
          const dados = await resp.json();
          if (dados?.[0]) coord = { lat: parseFloat(dados[0].lat), lon: parseFloat(dados[0].lon) };
        } catch {
          coord = null;
        }
        if (!cancelado) {
          setCoords((atual) => {
            const novo = { ...atual, [chave]: coord };
            salvarCache(novo);
            return novo;
          });
        }
        await new Promise((resolve) => setTimeout(resolve, 1100));
      }
    }
    processar();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaves.map((c) => c.chave).join("|")]);

  return coords;
}

export default function MapaTransacoes({ transacoes, onAbrirDetalhe, carregando = false }) {
  const grupos = agruparPorLocal(transacoes);
  const coords = useGeocodificarEmLote(grupos.map((g) => ({ chave: g.chave, texto: g.texto })));

  if (carregando) {
    return (
      <EmptyState
        variant="transaction"
        title="Carregando transações..."
        description="Buscando os gastos do período selecionado na base unificada."
      />
    );
  }

  if (grupos.length === 0) {
    return (
      <EmptyState
        variant="upload"
        title="Nenhum local identificado"
        description="Nenhum gasto com local informado no período e filtros selecionados. Ajuste o período acima ou adicione um local a alguma transação na edição."
      />
    );
  }

  const marcadores = grupos
    .map((g) => {
      const coord = coords[g.chave];
      if (!coord) return null;
      const total = g.transacoes.reduce((soma, t) => soma + Math.abs(t.valor ?? 0), 0);
      return { ...coord, chave: g.chave, texto: g.texto, transacoes: g.transacoes, total };
    })
    .filter(Boolean);

  const aindaBuscando = grupos.some((g) => !(g.chave in coords));

  if (marcadores.length === 0) {
    return (
      <EmptyState
        variant="transaction"
        title="Localizando os endereços..."
        description="Buscando a posição de cada local no mapa (um de cada vez, pra não sobrecarregar o serviço de geocodificação). Isso pode levar alguns segundos na primeira vez."
      />
    );
  }

  return (
    <div className="mapa-transacoes">
      {aindaBuscando && (
        <p className="nova-meta-dica mapa-carregando-mais">
          <span className="mapa-spinner" aria-hidden="true" /> Localizando mais endereços...
        </p>
      )}
      <MapaMultiplo
        altura={480}
        marcadores={marcadores}
        renderPopup={(m) => (
          <div className="mapa-popup">
            <strong>{m.texto}</strong>
            <p>
              {m.transacoes.length} transação(ões) — {formatMoeda(m.total)}
            </p>
            <ul>
              {m.transacoes.slice(0, 6).map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => onAbrirDetalhe(t)}>
                    {formatData(t.data_iso, t.data)} — {t.descricao}
                  </button>
                </li>
              ))}
            </ul>
            {m.transacoes.length > 6 && (
              <span className="mapa-popup-mais">+ {m.transacoes.length - 6} outra(s)</span>
            )}
          </div>
        )}
      />
    </div>
  );
}
