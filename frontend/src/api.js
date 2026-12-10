// Vazio por padrão = chamadas relativas ("/api/..."). Em produção (Vercel),
// o rewrite em vercel.json encaminha "/api/*" pro serviço do backend no
// mesmo domínio; em dev, o proxy do Vite (vite.config.js) encaminha pra
// localhost:8000. VITE_API_URL só precisa ser definida se quiser apontar
// pra um backend em outro endereço (ex: testar contra um deploy já no ar).
const API_URL = import.meta.env.VITE_API_URL || "";

async function parseResponse(res) {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function listarFaturas() {
  return parseResponse(await fetch(`${API_URL}/api/faturas`));
}

export async function listarExtratos() {
  return parseResponse(await fetch(`${API_URL}/api/extratos`));
}

export async function enviarFatura(arquivo) {
  const formData = new FormData();
  formData.append("arquivo", arquivo);
  return parseResponse(
    await fetch(`${API_URL}/api/faturas/upload`, { method: "POST", body: formData })
  );
}

export async function enviarExtrato(arquivo) {
  const formData = new FormData();
  formData.append("arquivo", arquivo);
  return parseResponse(
    await fetch(`${API_URL}/api/extratos/upload`, { method: "POST", body: formData })
  );
}

export async function removerFatura(id) {
  return parseResponse(
    await fetch(`${API_URL}/api/faturas/${id}`, { method: "DELETE" })
  );
}

export async function removerExtrato(id) {
  return parseResponse(
    await fetch(`${API_URL}/api/extratos/${id}`, { method: "DELETE" })
  );
}

export async function renomearFatura(id, nomeArquivo) {
  return parseResponse(
    await fetch(`${API_URL}/api/faturas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome_arquivo: nomeArquivo }),
    })
  );
}

export async function renomearExtrato(id, nomeArquivo) {
  return parseResponse(
    await fetch(`${API_URL}/api/extratos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome_arquivo: nomeArquivo }),
    })
  );
}

export async function listarFaturasDetalhadas() {
  return parseResponse(await fetch(`${API_URL}/api/faturas/detalhadas`));
}

export async function listarExtratosDetalhados() {
  return parseResponse(await fetch(`${API_URL}/api/extratos/detalhadas`));
}

export async function revisarFatura(id) {
  return parseResponse(await fetch(`${API_URL}/api/faturas/${id}/transacoes`));
}

export async function revisarExtrato(id) {
  return parseResponse(await fetch(`${API_URL}/api/extratos/${id}/transacoes`));
}

export async function salvarTransacoesFatura(id, transacoes) {
  return parseResponse(
    await fetch(`${API_URL}/api/faturas/${id}/transacoes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(transacoes),
    })
  );
}

export async function salvarTransacoesExtrato(id, transacoes) {
  return parseResponse(
    await fetch(`${API_URL}/api/extratos/${id}/transacoes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(transacoes),
    })
  );
}

export async function salvarRascunhoFatura(id, transacoes) {
  return parseResponse(
    await fetch(`${API_URL}/api/faturas/${id}/rascunho`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(transacoes),
    })
  );
}

export async function salvarRascunhoExtrato(id, transacoes) {
  return parseResponse(
    await fetch(`${API_URL}/api/extratos/${id}/rascunho`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(transacoes),
    })
  );
}

export async function listarMetas() {
  return parseResponse(await fetch(`${API_URL}/api/metas`));
}

export async function criarMeta({ categoria, valorLimite, mesInicio, mesFim, tipo }) {
  return parseResponse(
    await fetch(`${API_URL}/api/metas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoria,
        valor_limite: valorLimite,
        mes_inicio: mesInicio,
        mes_fim: mesFim,
        tipo,
      }),
    })
  );
}

export async function removerMeta(id) {
  return parseResponse(await fetch(`${API_URL}/api/metas/${id}`, { method: "DELETE" }));
}

export async function buscarProgressoMetas(mes) {
  return parseResponse(await fetch(`${API_URL}/api/metas/progresso?mes=${mes}`));
}

export async function buscarCategoriasSemMeta(mes) {
  return parseResponse(await fetch(`${API_URL}/api/metas/sem-meta?mes=${mes}`));
}

export async function sugerirMeta(categoria, mesInicio, mesFim, percentualEconomia) {
  return parseResponse(
    await fetch(
      `${API_URL}/api/metas/sugestao?categoria=${encodeURIComponent(categoria)}&mes_inicio=${mesInicio}&mes_fim=${mesFim}&percentual_economia=${percentualEconomia}`
    )
  );
}

export async function listarCategorias() {
  return parseResponse(await fetch(`${API_URL}/api/categorias`));
}

export async function criarCategoria(nome) {
  return parseResponse(
    await fetch(`${API_URL}/api/categorias`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome }),
    })
  );
}

export async function listarCategoriasDetalhadas() {
  return parseResponse(await fetch(`${API_URL}/api/categorias/detalhadas`));
}

export async function atualizarCategoria(id, dados) {
  return parseResponse(
    await fetch(`${API_URL}/api/categorias/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}

export async function removerCategoria(id) {
  return parseResponse(await fetch(`${API_URL}/api/categorias/${id}`, { method: "DELETE" }));
}

export async function listarPagamentosMensais(mes) {
  return parseResponse(await fetch(`${API_URL}/api/pagamentos-mensais?mes=${mes}`));
}

export async function criarGastoRecorrente(nome, categoria) {
  return parseResponse(
    await fetch(`${API_URL}/api/pagamentos-mensais/gastos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, categoria }),
    })
  );
}

export async function editarGastoRecorrente(gastoId, nome, categoria) {
  return parseResponse(
    await fetch(`${API_URL}/api/pagamentos-mensais/gastos/${gastoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, categoria }),
    })
  );
}

export async function removerGastoRecorrente(gastoId) {
  return parseResponse(
    await fetch(`${API_URL}/api/pagamentos-mensais/gastos/${gastoId}`, { method: "DELETE" })
  );
}

export async function salvarPagamentoMes(gastoId, mes, valor, pago) {
  return parseResponse(
    await fetch(`${API_URL}/api/pagamentos-mensais/${gastoId}?mes=${mes}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ valor, pago }),
    })
  );
}

export async function buscarRecebimentoMes(mes) {
  return parseResponse(await fetch(`${API_URL}/api/pagamentos-mensais/recebimento?mes=${mes}`));
}

export async function salvarRecebimentoMes(mes, valor) {
  return parseResponse(
    await fetch(`${API_URL}/api/pagamentos-mensais/recebimento?mes=${mes}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ valor }),
    })
  );
}

export async function buscarEvolucaoPagamentos(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.dataInicio) params.set("data_inicio", filtros.dataInicio);
  if (filtros.dataFim) params.set("data_fim", filtros.dataFim);
  const query = params.toString();
  return parseResponse(
    await fetch(`${API_URL}/api/pagamentos-mensais/evolucao${query ? `?${query}` : ""}`)
  );
}

export async function buscarEvolucaoPorGasto(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.dataInicio) params.set("data_inicio", filtros.dataInicio);
  if (filtros.dataFim) params.set("data_fim", filtros.dataFim);
  const query = params.toString();
  return parseResponse(
    await fetch(`${API_URL}/api/pagamentos-mensais/evolucao-por-gasto${query ? `?${query}` : ""}`)
  );
}

export async function buscarComparacaoAnual() {
  return parseResponse(await fetch(`${API_URL}/api/pagamentos-mensais/comparacao-anual`));
}

export async function listarTransacoes() {
  return parseResponse(await fetch(`${API_URL}/api/transacoes`));
}

export async function listarRecorrencias() {
  return parseResponse(await fetch(`${API_URL}/api/transacoes/recorrencias`));
}

export async function atualizarTransacao(id, dados) {
  return parseResponse(
    await fetch(`${API_URL}/api/transacoes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}

export async function adicionarNota(transacaoId, texto) {
  return parseResponse(
    await fetch(`${API_URL}/api/transacoes/${transacaoId}/notas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto }),
    })
  );
}

export async function removerNota(transacaoId, notaId) {
  return parseResponse(
    await fetch(`${API_URL}/api/transacoes/${transacaoId}/notas/${notaId}`, {
      method: "DELETE",
    })
  );
}

export async function atualizarTransacoesEmMassa(ids, dados) {
  return parseResponse(
    await fetch(`${API_URL}/api/transacoes/bulk`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, ...dados }),
    })
  );
}

export async function removerTransacao(id) {
  const res = await fetch(`${API_URL}/api/transacoes/${id}`, { method: "DELETE" });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
}

export async function buscarResumo(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.dataInicio) params.set("data_inicio", filtros.dataInicio);
  if (filtros.dataFim) params.set("data_fim", filtros.dataFim);
  if (filtros.origem) params.set("origem", filtros.origem);
  if (filtros.categoria) params.set("categoria", filtros.categoria);
  if (filtros.tipo) params.set("tipo", filtros.tipo);
  const query = params.toString();
  return parseResponse(await fetch(`${API_URL}/api/resumo${query ? `?${query}` : ""}`));
}

export async function buscarDistribuicao503020(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.dataInicio) params.set("data_inicio", filtros.dataInicio);
  if (filtros.dataFim) params.set("data_fim", filtros.dataFim);
  const query = params.toString();
  return parseResponse(await fetch(`${API_URL}/api/resumo/50-30-20${query ? `?${query}` : ""}`));
}

export async function buscarGastosPorDiaSemana(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.dataInicio) params.set("data_inicio", filtros.dataInicio);
  if (filtros.dataFim) params.set("data_fim", filtros.dataFim);
  const query = params.toString();
  return parseResponse(
    await fetch(`${API_URL}/api/resumo/gastos-por-dia-semana${query ? `?${query}` : ""}`)
  );
}

export async function buscarGastosRepetidos(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.dataInicio) params.set("data_inicio", filtros.dataInicio);
  if (filtros.dataFim) params.set("data_fim", filtros.dataFim);
  const query = params.toString();
  return parseResponse(
    await fetch(`${API_URL}/api/resumo/gastos-repetidos${query ? `?${query}` : ""}`)
  );
}

export async function buscarAssinaturasRecorrentes(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.dataInicio) params.append("data_inicio", filtros.dataInicio);
  if (filtros.dataFim) params.append("data_fim", filtros.dataFim);

  const res = await fetch(`/api/resumo/assinaturas-recorrentes?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao buscar cobranças recorrentes");
  return res.json();
}

export async function listarSugestoes() {
  return parseResponse(await fetch(`${API_URL}/api/sugestoes`));
}

export async function dispensarSugestao(chave) {
  return parseResponse(
    await fetch(`${API_URL}/api/sugestoes/dispensar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chave }),
    })
  );
}

export async function listarPerguntas() {
  return parseResponse(await fetch(`${API_URL}/api/perguntas`));
}

// `decisoes`: [{ id, aceitar, apelido }] — cada transação tem seu próprio
// apelido editável, em vez de um valor só compartilhado por todas.
export async function responderPergunta(chave, resposta, decisoes) {
  return parseResponse(
    await fetch(`${API_URL}/api/perguntas/responder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chave, resposta, decisoes }),
    })
  );
}

export async function dispensarPergunta(chave) {
  return parseResponse(
    await fetch(`${API_URL}/api/perguntas/dispensar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chave }),
    })
  );
}

export async function listarGruposCategoria() {
  return parseResponse(await fetch(`${API_URL}/api/categorias/grupos`));
}

export async function definirGrupoCategoria(categoria, grupo) {
  return parseResponse(
    await fetch(`${API_URL}/api/categorias/grupos/${encodeURIComponent(categoria)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grupo }),
    })
  );
}

export async function listarRegras() {
  return parseResponse(await fetch(`${API_URL}/api/regras`));
}

export async function criarRegra(dados) {
  return parseResponse(
    await fetch(`${API_URL}/api/regras`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}

export async function atualizarRegra(id, dados) {
  return parseResponse(
    await fetch(`${API_URL}/api/regras/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    })
  );
}

export async function removerRegra(id) {
  const resposta = await fetch(`${API_URL}/api/regras/${id}`, { method: "DELETE" });
  if (!resposta.ok) throw new Error("Não foi possível remover a regra.");
}
