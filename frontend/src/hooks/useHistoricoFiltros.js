import { useEffect, useMemo, useState } from "react";

export function useHistoricoFiltros(transacoes, opcoes = {}) {
  const { dataInicioPadrao = "", dataFimPadrao = "" } = opcoes;

  const [busca, setBusca] = useState("");
  const [origemFiltro, setOrigemFiltro] = useState("todas");
  const [categoriasFiltro, setCategoriasFiltro] = useState(() => new Set());
  const [tiposFiltro, setTiposFiltro] = useState(() => new Set());
  const [parcelaFiltro, setParcelaFiltro] = useState("todas");
  const [dataInicio, setDataInicio] = useState(dataInicioPadrao);
  const [dataFim, setDataFim] = useState(dataFimPadrao);
  const [ordenacao, setOrdenacao] = useState({ coluna: "data_iso", asc: false });

  const [porPagina, setPorPagina] = useState(50);
  const [paginaAtual, setPaginaAtual] = useState(1);

  const [selecionados, setSelecionados] = useState(() => new Set());

  const categoriasDisponiveis = useMemo(() => {
    const unicas = new Set(transacoes.map((t) => t.categoria || "Sem categoria"));
    return [...unicas].sort();
  }, [transacoes]);

  const filtradas = useMemo(() => {
    let lista = transacoes;

    if (origemFiltro !== "todas") {
      lista = lista.filter((t) => t.origem === origemFiltro);
    }

    if (categoriasFiltro.size > 0) {
      lista = lista.filter((t) => categoriasFiltro.has(t.categoria || "Sem categoria"));
    }

    if (tiposFiltro.size > 0) {
      lista = lista.filter((t) => {
        const chave = t.tipo === "pagamento_fatura" ? "pagamento_fatura" : (t.valor ?? 0) >= 0 ? "entrada" : "saida";
        return tiposFiltro.has(chave);
      });
    }

    if (parcelaFiltro !== "todas") {
      lista = lista.filter((t) => (parcelaFiltro === "parceladas" ? !!t.parcela_total : !t.parcela_total));
    }

    if (dataInicio) {
      lista = lista.filter((t) => t.data_iso && t.data_iso >= dataInicio);
    }
    if (dataFim) {
      lista = lista.filter((t) => t.data_iso && t.data_iso <= dataFim);
    }

    if (busca.trim()) {
      const termo = busca.trim().toLowerCase();
      lista = lista.filter(
        (t) => t.descricao.toLowerCase().includes(termo) || (t.apelido || "").toLowerCase().includes(termo)
      );
    }

    const { coluna, asc } = ordenacao;
    lista = [...lista].sort((a, b) => {
      let va = a[coluna];
      let vb = b[coluna];
      if (coluna === "data_iso") {
        va = va || "0000-00-00";
        vb = vb || "0000-00-00";
      }
      if (va == null) va = "";
      if (vb == null) vb = "";
      if (va < vb) return asc ? -1 : 1;
      if (va > vb) return asc ? 1 : -1;
      return 0;
    });

    return lista;
  }, [transacoes, busca, origemFiltro, categoriasFiltro, tiposFiltro, parcelaFiltro, dataInicio, dataFim, ordenacao]);

  // Pagamento da própria fatura é abatimento/transferência, não entra ou saída
  // de verdade — contar ele no total duplicaria o que a fatura já lançou.
  const totalFiltrado = filtradas.reduce(
    (soma, t) => (t.tipo === "pagamento_fatura" ? soma : soma + (t.valor || 0)),
    0
  );

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const paginaSegura = Math.min(paginaAtual, totalPaginas);
  const paginadas = useMemo(
    () => filtradas.slice((paginaSegura - 1) * porPagina, paginaSegura * porPagina),
    [filtradas, paginaSegura, porPagina]
  );

  // Volta pra página 1 sempre que um filtro muda a lista.
  useEffect(() => {
    setPaginaAtual(1);
  }, [busca, origemFiltro, categoriasFiltro, tiposFiltro, parcelaFiltro, dataInicio, dataFim, porPagina]);

  // Limpa a seleção sempre que o filtro ou a página mudam — evita editar em
  // massa uma linha que não está mais visível/relevante no que o usuário vê.
  useEffect(() => {
    setSelecionados(new Set());
  }, [busca, origemFiltro, categoriasFiltro, tiposFiltro, parcelaFiltro, dataInicio, dataFim, paginaSegura]);

  function toggleSelecionado(id) {
    setSelecionados((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  const todosDaPaginaSelecionados =
    paginadas.length > 0 && paginadas.every((t) => selecionados.has(t.id));

  function toggleSelecionarTodosDaPagina() {
    setSelecionados((atual) => {
      const novo = new Set(atual);
      if (todosDaPaginaSelecionados) {
        paginadas.forEach((t) => novo.delete(t.id));
      } else {
        paginadas.forEach((t) => novo.add(t.id));
      }
      return novo;
    });
  }

  function limparSelecao() {
    setSelecionados(new Set());
  }

  function toggleCategoriaFiltro(categoria) {
    setCategoriasFiltro((atual) => {
      const novo = new Set(atual);
      if (novo.has(categoria)) novo.delete(categoria);
      else novo.add(categoria);
      return novo;
    });
  }

  function toggleTipoFiltro(tipo) {
    setTiposFiltro((atual) => {
      const novo = new Set(atual);
      if (novo.has(tipo)) novo.delete(tipo);
      else novo.add(tipo);
      return novo;
    });
  }

  const algumFiltroAtivo =
    !!busca.trim() ||
    origemFiltro !== "todas" ||
    categoriasFiltro.size > 0 ||
    tiposFiltro.size > 0 ||
    parcelaFiltro !== "todas" ||
    !!dataInicio ||
    !!dataFim;

  function limparTodosFiltros() {
    setBusca("");
    setOrigemFiltro("todas");
    setCategoriasFiltro(new Set());
    setTiposFiltro(new Set());
    setParcelaFiltro("todas");
    setDataInicio("");
    setDataFim("");
  }

  function alternarOrdenacao(coluna) {
    const chaveOrdenacao = coluna === "data" ? "data_iso" : coluna;
    setOrdenacao((atual) =>
      atual.coluna === chaveOrdenacao
        ? { coluna: chaveOrdenacao, asc: !atual.asc }
        : { coluna: chaveOrdenacao, asc: true }
    );
  }

  return {
    busca, setBusca,
    origemFiltro, setOrigemFiltro,
    categoriasFiltro, toggleCategoriaFiltro,
    tiposFiltro, toggleTipoFiltro,
    parcelaFiltro, setParcelaFiltro,
    dataInicio, setDataInicio,
    dataFim, setDataFim,
    ordenacao, alternarOrdenacao,
    porPagina, setPorPagina,
    paginaAtual, setPaginaAtual, paginaSegura, totalPaginas,
    categoriasDisponiveis,
    filtradas, paginadas, totalFiltrado,
    algumFiltroAtivo, limparTodosFiltros,
    selecionados, toggleSelecionado, todosDaPaginaSelecionados,
    toggleSelecionarTodosDaPagina, limparSelecao,
  };
}
