import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { formatMesCompleto, somarMeses } from "../../utils/format";
import Button from "./Button";

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function mesAtualIso() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
}

// Seletor de mês com setinhas (anterior/próximo), botão de "mês atual" e um
// popover de calendário (mesmo padrão visual do DateRangePicker usado no
// Histórico/Gráficos) — usado em qualquer tela que navega dados mês a mês
// (Pagamentos mensais, Metas).
export default function SeletorMes({ mes, onChange }) {
  const [aberto, setAberto] = useState(false);
  const [anoExibido, setAnoExibido] = useState(() => Number(mes.split("-")[0]));
  const containerRef = useRef(null);
  const mesAtual = mesAtualIso();

  useEffect(() => {
    if (aberto) setAnoExibido(Number(mes.split("-")[0]));
  }, [aberto, mes]);

  useEffect(() => {
    function handleClickFora(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", handleClickFora);
    return () => document.removeEventListener("mousedown", handleClickFora);
  }, []);

  function irMesAnterior() {
    onChange(somarMeses(mes, -1));
  }

  function irMesSeguinte() {
    onChange(somarMeses(mes, 1));
  }

  function irParaMesAtual() {
    onChange(mesAtual);
  }

  function escolherMes(numeroMes) {
    onChange(`${anoExibido}-${String(numeroMes + 1).padStart(2, "0")}`);
    setAberto(false);
  }

  const [anoSelecionado, mesSelecionado] = mes.split("-").map(Number);

  return (
    <div className="mes-seletor" ref={containerRef}>
      <Button type="button" variant="secondary" size="sm" iconOnly onClick={irMesAnterior} title="Mês anterior">
        <ChevronLeft className="w-4 h-4" />
      </Button>
      <span className="mes-seletor-atual">{formatMesCompleto(mes)}</span>
      <Button type="button" variant="secondary" size="sm" iconOnly onClick={irMesSeguinte} title="Próximo mês">
        <ChevronRight className="w-4 h-4" />
      </Button>
      {mes !== mesAtual && (
        <Button type="button" variant="secondary" size="sm" onClick={irParaMesAtual}>
          Hoje
        </Button>
      )}
      <Button type="button" variant="secondary" size="sm" iconOnly onClick={() => setAberto((a) => !a)} title="Escolher mês no calendário">
        <Calendar className="w-4 h-4" />
      </Button>

      {aberto && (
        <div className="date-range-popover mes-seletor-popover">
          <div className="mes-seletor-ano-nav">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              iconOnly
              onClick={() => setAnoExibido((a) => a - 1)}
              title="Ano anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <span className="mes-seletor-ano-label">{anoExibido}</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              iconOnly
              onClick={() => setAnoExibido((a) => a + 1)}
              title="Próximo ano"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="mes-seletor-grade">
            {MESES_CURTOS.map((label, i) => {
              const selecionado = anoExibido === anoSelecionado && i + 1 === mesSelecionado;
              return (
                <button
                  key={label}
                  type="button"
                  className={`mes-seletor-grade-item ${selecionado ? "mes-seletor-grade-item-ativo" : ""}`}
                  onClick={() => escolherMes(i)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
