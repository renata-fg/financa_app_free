import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { ptBR } from "date-fns/locale";
import { Calendar } from "lucide-react";
import "react-day-picker/dist/style.css";
import Button from "./Button";

function isoParaDate(iso) {
  if (!iso) return undefined;
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

function dateParaIso(date) {
  if (!date) return "";
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, "0");
  const dia = String(date.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function formatCurta(date) {
  return date ? date.toLocaleDateString("pt-BR") : "";
}

function inicioDoDia(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

const ATALHOS = [
  { rotulo: "Hoje", calcular: () => { const hoje = inicioDoDia(new Date()); return { from: hoje, to: hoje }; } },
  {
    rotulo: "Últimos 7 dias",
    calcular: () => {
      const hoje = inicioDoDia(new Date());
      const inicio = new Date(hoje);
      inicio.setDate(inicio.getDate() - 6);
      return { from: inicio, to: hoje };
    },
  },
  {
    rotulo: "Últimos 30 dias",
    calcular: () => {
      const hoje = inicioDoDia(new Date());
      const inicio = new Date(hoje);
      inicio.setDate(inicio.getDate() - 29);
      return { from: inicio, to: hoje };
    },
  },
  {
    rotulo: "Este mês",
    calcular: () => {
      const hoje = new Date();
      return { from: new Date(hoje.getFullYear(), hoje.getMonth(), 1), to: inicioDoDia(hoje) };
    },
  },
  {
    rotulo: "Mês passado",
    calcular: () => {
      const hoje = new Date();
      return {
        from: new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1),
        to: new Date(hoje.getFullYear(), hoje.getMonth(), 0),
      };
    },
  },
  {
    rotulo: "Este ano",
    calcular: () => {
      const hoje = new Date();
      return { from: new Date(hoje.getFullYear(), 0, 1), to: inicioDoDia(hoje) };
    },
  },
];

export default function DateRangePicker({ dataInicio, dataFim, onChange }) {
  const [aberto, setAberto] = useState(false);
  const containerRef = useRef(null);

  const range = {
    from: isoParaDate(dataInicio),
    to: isoParaDate(dataFim),
  };

  useEffect(() => {
    function handleClickFora(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", handleClickFora);
    return () => document.removeEventListener("mousedown", handleClickFora);
  }, []);

  function handleSelect(novoRange) {
    onChange({
      dataInicio: dateParaIso(novoRange?.from),
      dataFim: dateParaIso(novoRange?.to),
    });
  }

  function limpar(e) {
    e.stopPropagation();
    onChange({ dataInicio: "", dataFim: "" });
  }

  function handleAtalho(atalho) {
    const novoRange = atalho.calcular();
    handleSelect(novoRange);
    setAberto(false);
  }

  let label = "Período";
  if (range.from && range.to) {
    label = `${formatCurta(range.from)} – ${formatCurta(range.to)}`;
  } else if (range.from) {
    label = `A partir de ${formatCurta(range.from)}`;
  }

  return (
    <div className="date-range-picker" ref={containerRef}>
      <Button type="button" variant="secondary" size="sm" onClick={() => setAberto((a) => !a)}>
        <Calendar className="inline w-3.5 h-3.5 mr-1" /> {label}
      </Button>
      {aberto && (
        <div className="date-range-popover">
          <div className="date-range-atalhos">
            {ATALHOS.map((atalho) => (
              <button
                type="button"
                key={atalho.rotulo}
                className="date-range-atalho"
                onClick={() => handleAtalho(atalho)}
              >
                {atalho.rotulo}
              </button>
            ))}
            {(range.from || range.to) && (
              <button type="button" className="date-range-atalho date-range-atalho-limpar" onClick={limpar}>
                Limpar período
              </button>
            )}
          </div>
          <DayPicker
            mode="range"
            locale={ptBR}
            selected={range.from || range.to ? range : undefined}
            onSelect={handleSelect}
            defaultMonth={range.from || new Date()}
            weekStartsOn={0}
          />
        </div>
      )}
    </div>
  );
}
