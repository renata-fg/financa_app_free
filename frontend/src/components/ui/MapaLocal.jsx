import { useEffect, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { LocateFixed } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// O bundler do Leaflet não resolve os ícones padrão sozinho via Vite —
// sem isso o marcador aparece quebrado (ícone ausente).
const iconePadrao = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// Recentraliza o mapa já existente quando o ponto muda, em vez de destruir e
// recriar a instância do Leaflet — remontar via `key` deixava painéis de
// tiles "perdidos" fora do container quando uma busca trocava de resultado
// rápido (o mapa antigo ainda tinha tiles carregando na hora da troca).
function Recentralizar({ lat, lon }) {
  const mapa = useMap();
  useEffect(() => {
    mapa.setView([lat, lon], 15);
    // Garante que o Leaflet recalcule o tamanho real do container depois que
    // ele estiver de fato visível e com layout estável (ex: dentro de um
    // modal recém-aberto) — sem isso os tiles podem nascer deslocados.
    const id = setTimeout(() => mapa.invalidateSize(), 0);
    return () => clearTimeout(id);
  }, [mapa, lat, lon]);
  return null;
}

export default function MapaLocal({ lat, lon, altura = 160 }) {
  if (lat == null || lon == null) return null;

  return (
    <MapContainer
      center={[lat, lon]}
      zoom={15}
      style={{
        height: altura,
        width: "100%",
        borderRadius: "var(--radius-sm, 8px)",
        overflow: "hidden",
      }}
      scrollWheelZoom={false}
      dragging={false}
      doubleClickZoom={false}
      zoomControl={false}
      attributionControl={false}
    >
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Marker position={[lat, lon]} icon={iconePadrao} />
      <Recentralizar lat={lat} lon={lon} />
    </MapContainer>
  );
}

// Ajusta o enquadramento do mapa pra caber todos os pontos recebidos —
// usado pelo mapa com vários marcadores (ex: locais do histórico).
function AjustarEnquadramento({ pontos }) {
  const mapa = useMap();
  const chave = pontos.map((p) => `${p.lat},${p.lon}`).join("|");

  useEffect(() => {
    if (pontos.length === 0) return;
    if (pontos.length === 1) {
      mapa.setView([pontos[0].lat, pontos[0].lon], 13);
    } else {
      const bounds = L.latLngBounds(pontos.map((p) => [p.lat, p.lon]));
      mapa.fitBounds(bounds, { padding: [30, 30] });
    }
    const id = setTimeout(() => mapa.invalidateSize(), 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa, chave]);

  return null;
}

// Zoom "meia distância" ao centralizar na localização do usuário — nem
// afastado (visão de país/estado) nem perto demais (nível de rua), dá pra
// reconhecer a região/cidade ao redor.
const ZOOM_MINHA_LOCALIZACAO = 12;

// Botão que pede a localização atual do navegador e centraliza o mapa nela.
function BotaoMinhaLocalizacao() {
  const mapa = useMap();
  const [buscando, setBuscando] = useState(false);

  function localizar() {
    if (!navigator.geolocation) {
      window.alert("Seu navegador não permite compartilhar a localização.");
      return;
    }
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        mapa.setView([posicao.coords.latitude, posicao.coords.longitude], ZOOM_MINHA_LOCALIZACAO);
        setBuscando(false);
      },
      () => {
        window.alert("Não foi possível obter sua localização.");
        setBuscando(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  return (
    <button
      type="button"
      className="mapa-botao-minha-localizacao"
      onClick={localizar}
      disabled={buscando}
      title="Ver minha localização"
    >
      <LocateFixed className={`w-4 h-4 ${buscando ? "mapa-botao-localizacao-girando" : ""}`} />
    </button>
  );
}

// Mapa com vários marcadores (um por local), cada um com um popup customizado.
export function MapaMultiplo({ marcadores, altura = 440, renderPopup }) {
  if (marcadores.length === 0) return null;
  const centro = [marcadores[0].lat, marcadores[0].lon];

  return (
    <MapContainer
      center={centro}
      zoom={5}
      style={{
        height: altura,
        width: "100%",
        borderRadius: "var(--radius-sm, 8px)",
        overflow: "hidden",
      }}
      scrollWheelZoom
    >
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {marcadores.map((m) => (
        <Marker key={m.chave} position={[m.lat, m.lon]} icon={iconePadrao}>
          <Popup>{renderPopup(m)}</Popup>
        </Marker>
      ))}
      <AjustarEnquadramento pontos={marcadores} />
      <BotaoMinhaLocalizacao />
    </MapContainer>
  );
}

// Busca de endereços via Nominatim (OpenStreetMap), com debounce simples.
export function useBuscaLocal() {
  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    clearTimeout(timeoutRef.current);
    const texto = termo.trim();
    if (texto.length < 3) {
      setResultados([]);
      return;
    }
    timeoutRef.current = setTimeout(async () => {
      setBuscando(true);
      try {
        const resp = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(texto)}`
        );
        const dados = await resp.json();
        setResultados(dados);
      } catch {
        setResultados([]);
      } finally {
        setBuscando(false);
      }
    }, 500);
    return () => clearTimeout(timeoutRef.current);
  }, [termo]);

  return { termo, setTermo, resultados, buscando, limpar: () => setResultados([]) };
}

// Geocodifica um texto de local já salvo (sem busca interativa) — usado para
// plotar o mapa na tela de detalhes a partir do texto gravado na transação.
export function useGeocodificar(texto) {
  const [coord, setCoord] = useState(null);

  useEffect(() => {
    let cancelado = false;
    setCoord(null);
    const limpo = (texto || "").trim();
    if (!limpo) return;
    fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(limpo)}`)
      .then((r) => r.json())
      .then((dados) => {
        if (!cancelado && dados?.[0]) {
          setCoord({ lat: parseFloat(dados[0].lat), lon: parseFloat(dados[0].lon) });
        }
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [texto]);

  return coord;
}
