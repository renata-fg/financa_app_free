import { useEffect, useState } from "react";

function lerTemaSalvo() {
  try {
    return localStorage.getItem("tema") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

// Tema sempre começa claro, a menos que o usuário já tenha escolhido escuro antes
// (nunca segue o esquema de cores do sistema operacional).
export function useTheme() {
  const [tema, setTema] = useState(lerTemaSalvo);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", tema);
    try {
      localStorage.setItem("tema", tema);
    } catch {
      // ignora (ex: modo privado sem acesso a localStorage)
    }
  }, [tema]);

  function alternarTema() {
    setTema((atual) => (atual === "dark" ? "light" : "dark"));
  }

  function definirTema(novoTema) {
    setTema(novoTema === "dark" ? "dark" : "light");
  }

  return [tema, alternarTema, definirTema];
}
