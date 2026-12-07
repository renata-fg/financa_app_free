import { Moon, Sun } from "lucide-react";

export default function ThemeToggle({ tema, onDefinir }) {
  const escuro = tema === "dark";
  return (
    <div className="theme-toggle-radio" role="radiogroup" aria-label="Tema">
      <button
        type="button"
        role="radio"
        aria-checked={!escuro}
        className={`theme-toggle-opcao ${!escuro ? "ativo" : ""}`}
        onClick={() => onDefinir("light")}
        title="Tema claro"
      >
        <Sun className="w-4 h-4" />
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={escuro}
        className={`theme-toggle-opcao ${escuro ? "ativo" : ""}`}
        onClick={() => onDefinir("dark")}
        title="Tema escuro"
      >
        <Moon className="w-4 h-4" />
      </button>
    </div>
  );
}
