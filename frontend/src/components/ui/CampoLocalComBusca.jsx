import { useState } from "react";
import { MapPin, Search } from "lucide-react";
import MapaLocal, { useBuscaLocal } from "./MapaLocal";

// Campo de texto livre para "local" com uma busca de endereço acoplada
// (Nominatim/OpenStreetMap): abre uma lista de resultados e, ao escolher um,
// preenche o texto e mostra um mapinha com o ponto marcado.
export default function CampoLocalComBusca({ value, onChange, placeholder, mostrarMapa = true }) {
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [coord, setCoord] = useState(null);
  const busca = useBuscaLocal();

  function escolher(resultado) {
    onChange(resultado.display_name);
    setCoord({ lat: parseFloat(resultado.lat), lon: parseFloat(resultado.lon) });
    busca.setTermo("");
    busca.limpar();
    setBuscaAberta(false);
  }

  return (
    <div className="campo-local-com-busca">
      <div className="campo-local-com-busca-linha">
        <input
          type="text"
          placeholder={placeholder}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="campo-local-busca-botao"
          onClick={() => setBuscaAberta((atual) => !atual)}
          title="Pesquisar local no mapa"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>

      {buscaAberta && (
        <div className="busca-local-campo">
          <input
            type="text"
            autoFocus
            placeholder="Digite um endereço ou estabelecimento..."
            value={busca.termo}
            onChange={(e) => busca.setTermo(e.target.value)}
          />
          {busca.buscando && <p className="nova-meta-dica">Buscando...</p>}
          {busca.resultados.length > 0 && (
            <ul className="busca-local-resultados">
              {busca.resultados.map((r) => (
                <li key={r.place_id}>
                  <button type="button" onClick={() => escolher(r)}>
                    <MapPin className="inline w-3.5 h-3.5" /> {r.display_name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mostrarMapa && coord && (
        <div className="busca-local-mapa">
          <MapaLocal lat={coord.lat} lon={coord.lon} />
        </div>
      )}
    </div>
  );
}
