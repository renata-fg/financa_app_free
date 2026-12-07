export function formatMoeda(valor) {
  return (valor ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatData(dataIso, dataBruta) {
  if (dataIso) {
    const [ano, mes, dia] = dataIso.split("-");
    return `${dia}/${mes}/${ano}`;
  }
  return dataBruta || "—";
}

// "DD/MM", sem o ano — usado em eixos de gráfico por dia, onde o ano já fica
// claro pelo contexto/filtro de período e só ocuparia espaço.
export function formatDiaCurto(dataIso) {
  if (!dataIso || dataIso === "sem-data") return "—";
  const [, mes, dia] = dataIso.split("-");
  return `${dia}/${mes}`;
}

export function formatMes(mesIso) {
  if (!mesIso || mesIso === "sem-data") return "Sem data";
  const [ano, mes] = mesIso.split("-");
  const nomes = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez",
  ];
  const idx = parseInt(mes, 10) - 1;
  return `${nomes[idx] ?? mes}/${ano.slice(2)}`;
}

export function formatMesCompleto(mesIso) {
  if (!mesIso) return "";
  const [ano, mes] = mesIso.split("-");
  const nomes = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  const idx = parseInt(mes, 10) - 1;
  return `${nomes[idx] ?? mes} de ${ano}`;
}

// Soma (ou subtrai, com delta negativo) meses a um mês no formato YYYY-MM.
export function somarMeses(mesIso, delta) {
  const [ano, mes] = mesIso.split("-").map(Number);
  const totalMeses = ano * 12 + (mes - 1) + delta;
  const novoAno = Math.floor(totalMeses / 12);
  const novoMes = (totalMeses % 12) + 1;
  return `${novoAno}-${String(novoMes).padStart(2, "0")}`;
}
