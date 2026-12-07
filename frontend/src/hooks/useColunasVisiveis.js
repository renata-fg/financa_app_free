import { useEffect, useState } from "react";

const CHAVE_STORAGE = "historico-colunas-visiveis";

// Lembra quais colunas o usuário escondeu na tabela do Histórico — persiste
// no localStorage pra não perder a escolha ao trocar de página ou recarregar.
export function useColunasVisiveis(chavesValidas) {
  const [ocultas, setOcultas] = useState(() => {
    try {
      const salvas = localStorage.getItem(CHAVE_STORAGE);
      if (!salvas) return new Set();
      // Ignora chaves que não existem mais (ex: coluna removida numa atualização).
      return new Set(JSON.parse(salvas).filter((chave) => chavesValidas.includes(chave)));
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_STORAGE, JSON.stringify([...ocultas]));
    } catch {
      // armazenamento indisponível (ex: modo privado) — segue só em memória
    }
  }, [ocultas]);

  function alternar(chave) {
    setOcultas((atual) => {
      const novo = new Set(atual);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });
  }

  function mostrarTodas() {
    setOcultas(new Set());
  }

  const visivel = (chave) => !ocultas.has(chave);

  return { ocultas, visivel, alternar, mostrarTodas, totalOcultas: ocultas.size };
}
