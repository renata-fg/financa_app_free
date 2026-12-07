import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "./Button";

export const TAMANHOS_PAGINA = [10, 25, 50, 100];

export default function Paginacao({
  porPagina,
  setPorPagina,
  paginaSegura,
  totalPaginas,
  setPaginaAtual,
  mostrarPorPagina = true,
}) {
  return (
    <div className={`paginacao ${mostrarPorPagina ? "" : "paginacao-centralizada"}`}>
      {mostrarPorPagina && (
        <label className="filtro-campo">
          Por página
          <select value={porPagina} onChange={(e) => setPorPagina(Number(e.target.value))}>
            {TAMANHOS_PAGINA.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="paginacao-controles">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={paginaSegura <= 1}
          onClick={() => setPaginaAtual((p) => Math.max(1, p - 1))}
        >
          <ChevronLeft className="inline w-4 h-4" /> Anterior
        </Button>
        <span className="paginacao-rotulo">
          Página {paginaSegura} de {totalPaginas}
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={paginaSegura >= totalPaginas}
          onClick={() => setPaginaAtual((p) => Math.min(totalPaginas, p + 1))}
        >
          Próxima <ChevronRight className="inline w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
