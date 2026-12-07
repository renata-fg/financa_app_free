import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Target, Calendar, Upload, Tag, Lock, ChevronLeft, ChevronRight, ChartNoAxesCombined, RotateCw } from "lucide-react";
import Button from "../ui/Button";

// Links de verdade (não só botões com onClick) — assim dá pra abrir em nova
// aba com cmd/ctrl+clique, clique do meio, ou "Abrir em nova aba" do menu de
// contexto, igual qualquer link normal do navegador.
const ABAS = [
  { id: "graficos", rota: "/graficos", label: "Gráficos", icon: ChartNoAxesCombined, disponivel: true },
  { id: "historico", rota: "/historico", label: "Histórico", icon: Search, disponivel: true },
  { id: "metas", rota: "/metas", label: "Metas", icon: Target, disponivel: true },
  { id: "pagamentos", rota: "/pagamentos", label: "Pagamentos mensais", icon: Calendar, disponivel: true },
  { id: "enviar", rota: "/enviar", label: "Faturas e Extratos", icon: Upload, disponivel: true },
  { id: "categorias", rota: "/categorias", label: "Categorias", icon: Tag, disponivel: true },
];

export default function Sidebar({ abaAtiva }) {
  const [recolhida, setRecolhida] = useState(
    () => localStorage.getItem("sidebar-recolhida") === "true"
  );

  function alternarRecolhida() {
    setRecolhida((atual) => {
      const novo = !atual;
      localStorage.setItem("sidebar-recolhida", String(novo));
      return novo;
    });
  }

  return (
    <aside className={`sidebar ${recolhida ? "recolhida" : ""}`}>
      
      <nav>
        {ABAS.map((aba) => {
          const Icone = aba.icon;
          if (!aba.disponivel) {
            return (
              <button
                key={aba.id}
                className="sidebar-item desabilitado"
                disabled
                title={recolhida ? aba.label : "Em breve"}
              >
                <span className="sidebar-icone">
                  <Icone className="w-4 h-4" />
                </span>
                {!recolhida && aba.label}
                {!recolhida && <span className="sidebar-badge">em breve</span>}
              </button>
            );
          }
          return (
            <Link
              key={aba.id}
              to={aba.rota}
              className={`sidebar-item ${abaAtiva === aba.id ? "ativo" : ""}`}
              title={recolhida ? aba.label : undefined}
            >
              <span className="sidebar-icone">
                <Icone className="w-4 h-4" />
              </span>
              {!recolhida && aba.label}
            </Link>
          );
        })}
      </nav>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        className="sidebar-toggle"
        onClick={alternarRecolhida}
        title={recolhida ? "Expandir menu" : "Recolher menu"}
      >
        {recolhida ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </Button>
    </aside>
  );
}
