import { Wallet } from "lucide-react";
import ThemeToggle from "../ui/ThemeToggle";
import PerguntasPendentes from "../historico/PerguntasPendentes";
import SugestoesEconomia from "../graficos/SugestoesEconomia";

export default function TopBar({ tema, onDefinirTema }) {
  return (
    <header className="topbar">
      <div className="topbar-marca">
        <span className="topbar-logo">
          <Wallet className="w-5 h-5" />
        </span>
        Finanças
      </div>
      <div className="topbar-acoes">
        <PerguntasPendentes />
        <SugestoesEconomia />
        <span className="topbar-acoes-divisor" />
        <ThemeToggle tema={tema} onDefinir={onDefinirTema} />
      </div>
    </header>
  );
}
