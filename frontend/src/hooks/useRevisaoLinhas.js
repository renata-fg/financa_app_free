import { useEffect, useState } from "react";

const NOVA_CATEGORIA = "__nova__";

export { NOVA_CATEGORIA };

function linhaVazia() {
  return { data_iso: "", descricao: "", apelido: "", categoria: "Outros", tipo: "saida", valor: "" };
}

export function useRevisaoLinhas(transacoes) {
  const [linhas, setLinhas] = useState([]);
  const [criandoCategoriaEm, setCriandoCategoriaEm] = useState(null);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState("");
  const [criandoCategoriaErro, setCriandoCategoriaErro] = useState(null);
  const [editandoParcelaEm, setEditandoParcelaEm] = useState(null);

  useEffect(() => {
    if (transacoes) {
      setLinhas(
        transacoes.map((t) => {
          const valorNum = t.valor ?? 0;
          return {
            ...t,
            tipo: t.tipo === "pagamento_fatura" ? "pagamento_fatura" : valorNum < 0 ? "saida" : "entrada",
            valorSinal: valorNum < 0 ? -1 : 1,
            valor: String(Math.abs(valorNum)),
          };
        })
      );
    }
  }, [transacoes]);

  function atualizarLinha(indice, campo, valor) {
    setLinhas((atual) => atual.map((linha, i) => (i === indice ? { ...linha, [campo]: valor } : linha)));
  }

  function removerLinha(indice) {
    setLinhas((atual) => atual.filter((_, i) => i !== indice));
  }

  function adicionarLinha() {
    setLinhas((atual) => [...atual, linhaVazia()]);
  }

  function handleDefinirParcela(indice) {
    atualizarLinha(indice, "parcela_atual", 1);
    atualizarLinha(indice, "parcela_total", 1);
    setEditandoParcelaEm(indice);
  }

  function handleRemoverParcela(e, indice) {
    e.stopPropagation();
    setLinhas((atual) =>
      atual.map((linha, i) => (i === indice ? { ...linha, parcela_atual: null, parcela_total: null } : linha))
    );
    setEditandoParcelaEm(null);
  }

  function handleMudarCategoria(indice, valor) {
    if (valor === NOVA_CATEGORIA) {
      setCriandoCategoriaErro(null);
      setNovaCategoriaNome("");
      setCriandoCategoriaEm(indice);
      return;
    }
    atualizarLinha(indice, "categoria", valor);
  }

  async function confirmarNovaCategoria(indice, onCriarCategoria) {
    const nome = novaCategoriaNome.trim();
    if (!nome) {
      setCriandoCategoriaErro("Digite um nome para a categoria.");
      return;
    }
    try {
      const nomeFinal = await onCriarCategoria(nome);
      atualizarLinha(indice, "categoria", nomeFinal);
      setCriandoCategoriaEm(null);
    } catch (e) {
      setCriandoCategoriaErro(e.message);
    }
  }

  function serializar() {
    return linhas
      .filter((l) => l.descricao.trim() && l.valor !== "")
      .map((l) => {
        const [ano, mes, dia] = l.data_iso ? l.data_iso.split("-") : [];
        const valorAbs = Math.abs(parseFloat(l.valor) || 0);
        const valor =
          l.tipo === "pagamento_fatura"
            ? valorAbs * (l.valorSinal ?? -1)
            : l.tipo === "saida"
              ? -valorAbs
              : valorAbs;
        return {
          data: l.data_iso ? `${dia}/${mes}/${ano}` : l.data || null,
          data_iso: l.data_iso || null,
          descricao: l.descricao.trim(),
          apelido: l.apelido?.trim() || null,
          local: l.local?.trim() || null,
          categoria: l.categoria || "Outros",
          valor,
          parcela_atual: l.parcela_total ? l.parcela_atual : null,
          parcela_total: l.parcela_total || null,
          tipo: l.tipo === "pagamento_fatura" ? "pagamento_fatura" : null,
        };
      });
  }

  const total = linhas.reduce((soma, l) => {
    const valorAbs = Math.abs(parseFloat(l.valor) || 0);
    return soma + (l.tipo === "saida" ? -valorAbs : valorAbs);
  }, 0);

  return {
    linhas,
    total,
    atualizarLinha,
    removerLinha,
    adicionarLinha,
    criandoCategoriaEm,
    novaCategoriaNome,
    setNovaCategoriaNome,
    criandoCategoriaErro,
    setCriandoCategoriaEm,
    handleMudarCategoria,
    confirmarNovaCategoria,
    editandoParcelaEm,
    setEditandoParcelaEm,
    handleDefinirParcela,
    handleRemoverParcela,
    serializar,
  };
}
