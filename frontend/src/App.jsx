import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Sidebar from "./components/layout/Sidebar";
import TopBar from "./components/layout/TopBar";
import EnviarPage from "./pages/EnviarPage";
import GraficosPage from "./pages/GraficosPage";
import HistoricoPage from "./pages/HistoricoPage";
import MetasPage from "./pages/MetasPage";
import PagamentosMensaisPage from "./pages/PagamentosMensaisPage";
import CategoriasPage from "./pages/CategoriasPage";
import { useTheme } from "./hooks/useTheme";
import "./App.css";

// Mapeia a aba (usada pelo Sidebar pra saber qual item destacar) pra URL real.
const ABA_PARA_ROTA = {
  graficos: "/graficos",
  historico: "/historico",
  metas: "/metas",
  pagamentos: "/pagamentos",
  enviar: "/enviar",
  categorias: "/categorias",
};

export default function App() {
  const [tema, , definirTema] = useTheme();
  const location = useLocation();

  const abaAtiva =
    Object.keys(ABA_PARA_ROTA).find((aba) => location.pathname.startsWith(ABA_PARA_ROTA[aba])) ||
    "graficos";

  return (
    <div className="app-layout">
      <TopBar tema={tema} onDefinirTema={definirTema} />
      <div className="app-corpo">
        <Sidebar abaAtiva={abaAtiva} />
        <main className="conteudo">
          <Routes>
            <Route path="/" element={<Navigate to="/graficos" replace />} />
            <Route path="/graficos" element={<GraficosPage />} />
            <Route path="/historico" element={<HistoricoPage />} />
            <Route path="/historico/transacao/:id" element={<HistoricoPage />} />
            <Route path="/metas" element={<MetasPage />} />
            <Route path="/pagamentos" element={<PagamentosMensaisPage />} />
            <Route path="/enviar" element={<EnviarPage />} />
            <Route path="/categorias" element={<CategoriasPage />} />
            <Route path="*" element={<Navigate to="/graficos" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
