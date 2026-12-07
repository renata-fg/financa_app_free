// Heurísticas locais (sem busca externa) pra extrair metadados e dar uma
// explicação provável sobre uma transação, só a partir do texto que já temos
// (descrição + categoria). Nada aqui é garantido — é só uma estimativa.

const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

// Remove o indicador de parcela cru (ex: " 08/08") e a anotação de data
// original (ex: " (comprado em 24/03/2026)") pra comparar/exibir só o nome
// limpo do estabelecimento.
export function nomeLimpo(descricao) {
  return (descricao || "")
    .replace(/\s*\(comprado em \d{2}\/\d{2}\/\d{4}\)\s*$/i, "")
    .replace(/\s+\d{1,2}\s*\/\s*\d{1,2}\s*$/, "")
    .trim();
}

// Chave pra COMPARAR se duas transações são "o mesmo nome" — mais tolerante
// que nomeLimpo (só pra exibição): ignora pontuação, acentos e diferença de
// maiúsculas, porque o mesmo estabelecimento às vezes aparece com grafia
// levemente diferente mês a mês (ex: "PJBANK PAGAMENTOS S.A." vs "S A").
export function chaveNome(descricao) {
  return nomeLimpo(descricao)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

// Tenta achar uma cidade/UF grudada no fim do nome do estabelecimento — comum
// em faturas de cartão brasileiras (ex: "UBER *TRIPSAO PAULOSP",
// "FARMACIA DROGASILRECIFEPE"). É um palpite: o texto vem sem espaço entre o
// nome e o local, então a separação é aproximada.
export function localProvavel(descricao) {
  let texto = nomeLimpo(descricao).toUpperCase();
  texto = texto.replace(/BR$/, "").trim();

  const uf = texto.slice(-2);
  if (!UFS.includes(uf)) return null;

  const antesDoUf = texto.slice(0, -2);
  const match = antesDoUf.match(/([A-ZÀ-Ú ]{4,25})$/);
  if (!match) return null;

  const cidade = match[1].trim();
  if (cidade.length < 4) return null;

  return { cidade, uf };
}

// Palavras-chave -> explicação em linguagem natural do que provavelmente foi
// comprado. Reaproveita o espírito das regras de categorização automática,
// só que descrevendo em vez de só rotular.
const PISTAS = [
  { palavras: ["ifood", "rappi", "uber eats"], explicacao: "provavelmente delivery de comida" },
  { palavras: ["restaurante", "lanchonete", "pizzaria", "burger", "churrascaria", "cafe", "bar ", "padaria"], explicacao: "provavelmente uma refeição fora de casa" },
  { palavras: ["farmacia", "drogaria", "drogasil", "pague menos"], explicacao: "provavelmente remédio ou item de farmácia" },
  { palavras: ["salao", "barbearia", "estetica", "manicure", "spa "], explicacao: "provavelmente um serviço de beleza/estética" },
  { palavras: ["cosmetic", "perfumaria", "sephora", "boticario", "natura "], explicacao: "provavelmente cosmético ou produto de beleza" },
  { palavras: ["roupa", "vestuario", "calcado", "loja de rou", "renner", "riachuelo", "zara", "cea "], explicacao: "provavelmente roupa ou calçado" },
  { palavras: ["uber", "99app", "99 ", "taxi", "estacionamento"], explicacao: "provavelmente transporte/corrida de app" },
  { palavras: ["posto ", "combustivel", "gasolina", "ipiranga", "shell"], explicacao: "provavelmente combustível" },
  { palavras: ["supermercado", "mercado ", "atacad", "hortifruti"], explicacao: "provavelmente compras de supermercado" },
  { palavras: ["netflix", "spotify", "amazon prime", "disney", "hbo", "youtube premium", "icloud", "google one"], explicacao: "provavelmente uma assinatura/streaming" },
  { palavras: ["cinema", "ingresso", "teatro", "show ", "parque", "playstation", "steam", "xbox"], explicacao: "provavelmente lazer/entretenimento" },
  { palavras: ["hospital", "clinica", "laboratorio", "plano de saude"], explicacao: "provavelmente consulta ou exame médico" },
  { palavras: ["curso", "escola", "faculdade", "universidade", "udemy"], explicacao: "provavelmente educação/curso" },
  { palavras: ["amazon", "shopee", "mercadolivre", "mercado livre", "aliexpress", "shein"], explicacao: "provavelmente compra online" },
  { palavras: ["hotel", "pousada", "booking", "airbnb"], explicacao: "provavelmente hospedagem" },
  { palavras: ["latam", "azul ", "gol linhas", "passagem", "cia aerea"], explicacao: "provavelmente passagem aérea" },
];

// PIX de transferência pra pessoa ("PIX TRANSF <nome>") vs PIX QRCode, que no
// extrato do Itaú costuma ser pagamento a estabelecimento/serviço ("PIX QRS
// <nome>"), mesmo quando o nome após QRS também parece uma pessoa física —
// só "TRANSF" indica transferência de forma confiável.
export function ehPixTransferencia(descricao) {
  return /pix\s*transf/i.test(descricao || "");
}

// Chave pra comparar o "nome" de um PIX TRANSF entre transações, ignorando o
// prefixo "PIX TRANSF" e a data colada no fim pelo banco — às vezes com
// espaço ("RAFAEL 24/10"), às vezes grudada no nome ("IZABELL10/10"), então
// não dá pra usar nomeLimpo (que só remove quando tem espaço antes).
export function chavePixTransferencia(descricao) {
  const semPrefixo = (descricao || "").replace(/pix\s*transf/i, "");
  const semData = semPrefixo.replace(/\d{1,2}\s*\/\s*\d{1,2}\s*$/, "");
  return chaveNome(semData);
}

// Sugere marcar uma transação como transferência, a partir de duas pistas:
// 1) um par no mesmo dia, mesmo nome, com sinais opostos (ida/volta de PIX);
// 2) um apelido/categoria já usados antes pra esse mesmo nome de PIX TRANSF.
// `candidatas` é a lista de outras transações (já salvas e/ou as outras
// linhas da revisão atual) usada pra procurar esses dois sinais.
export function sugestaoTransferencia(linha, candidatas) {
  if (!ehPixTransferencia(linha.descricao)) return null;

  const nome = chavePixTransferencia(linha.descricao);
  if (!nome) return null;

  const par = candidatas.find(
    (t) =>
      t !== linha &&
      t.data_iso &&
      t.data_iso === linha.data_iso &&
      ehPixTransferencia(t.descricao) &&
      chavePixTransferencia(t.descricao) === nome &&
      (Number(t.valor) >= 0) !== (Number(linha.valor) >= 0)
  );

  const anterior = candidatas.find(
    (t) => t !== linha && t.apelido && chavePixTransferencia(t.descricao) === nome
  );

  if (!par && !anterior) {
    return { motivo: "pix_transf", categoriaSugerida: "Transferência", apelidoSugerido: null, par: null };
  }

  return {
    motivo: par ? "par_mesmo_dia" : "apelido_anterior",
    categoriaSugerida: anterior?.categoria || "Transferência",
    apelidoSugerido: anterior?.apelido || null,
    par: par || null,
  };
}

// Palavras que indicam um local dentro de uma nota em texto livre (ex: "Esrtava
// no centro de fortaleza...") — bem mais simples que `localProvavel`, que só
// olha a descrição bruta do banco; aqui é só uma pista a mais pra exibir.
const PALAVRAS_LOCAL_NOTA = [
  "centro", "shopping", "mercado", "feira", "praça", "praca",
  "bairro", "zona sul", "zona norte", "zona leste", "zona oeste",
];

// `notas` é a lista de objetos { id, texto, criado_em } como vem da API.
export function localDeNotas(notas) {
  const texto = (notas || []).map((n) => n.texto).join(" ").toLowerCase();
  const encontrada = PALAVRAS_LOCAL_NOTA.find((p) => texto.includes(p));
  if (!encontrada) return null;
  return encontrada.charAt(0).toUpperCase() + encontrada.slice(1);
}

export function explicarCompra(descricao, categoria) {
  const texto = ` ${(descricao || "").toLowerCase()} `;
  const pista = PISTAS.find((p) => p.palavras.some((palavra) => texto.includes(palavra)));

  if (pista) {
    return `${pista.explicacao}, com base no nome "${nomeLimpo(descricao)}".`;
  }
  if (categoria) {
    return `Não reconheci o estabelecimento, mas pela categoria "${categoria}" pode ser um gasto relacionado a isso.`;
  }
  return "Não encontrei nenhuma pista clara no nome dessa transação.";
}

// Palavras sem valor pra um apelido curto (verbos de "ação genérica",
// pronomes, preposições) — removidas pra sugerir algo mais enxuto do que a
// resposta completa. É só um ponto de partida: o campo continua editável.
const PALAVRAS_SEM_VALOR_APELIDO = new Set([
  "fui", "fiz", "foi", "estava", "estive", "comprei", "paguei", "gastei",
  "eu", "a", "o", "as", "os", "um", "uma", "uns", "umas",
  "no", "na", "nos", "nas", "em", "de", "do", "da", "dos", "das",
  "com", "pro", "pra", "para", "por", "e",
]);

// Sugere um apelido curto a partir da resposta em texto livre (ex: "fiz
// compras no centro" -> "Compras centro") — sempre editável depois, nunca
// aplicado como está sem o usuário ver e poder ajustar.
export function sugerirApelidoDeResposta(resposta) {
  const palavras = (resposta || "")
    .trim()
    .split(/\s+/)
    .filter((p) => p && !PALAVRAS_SEM_VALOR_APELIDO.has(p.toLowerCase()));

  if (palavras.length === 0) return (resposta || "").trim();

  const texto = palavras.join(" ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
