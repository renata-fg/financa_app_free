CATEGORIAS = [
    "Mercado",
    "Compras online",
    "Assinaturas",
    "Transporte",
    "Combustível",
    "Restaurante",
    "Saúde",
    "Educação",
    "Lazer",
    "Moradia",
    "Vestuário",
    "Serviços",
    "Salário/Renda",
    "Transferência",
    "Investimento",
    "Outros",
]

# Classificação padrão de cada categoria no orçamento 50-30-20 (essencial/fixo
# x estilo de vida/variável x poupança-ou-não-é-gasto) — serve só de ponto de
# partida; o usuário pode reclassificar qualquer categoria na tela de Gráficos.
GRUPO_ESSENCIAL = "essencial"
GRUPO_ESTILO_VIDA = "estilo_vida"
GRUPO_POUPANCA = "poupanca"

GRUPO_PADRAO_POR_CATEGORIA: dict[str, str] = {
    "Mercado": GRUPO_ESSENCIAL,
    "Transporte": GRUPO_ESSENCIAL,
    "Combustível": GRUPO_ESSENCIAL,
    "Saúde": GRUPO_ESSENCIAL,
    "Educação": GRUPO_ESSENCIAL,
    "Moradia": GRUPO_ESSENCIAL,
    "Serviços": GRUPO_ESTILO_VIDA,
    "contas": GRUPO_ESSENCIAL,
    "Compras online": GRUPO_ESTILO_VIDA,
    "Assinaturas": GRUPO_ESTILO_VIDA,
    "Restaurante": GRUPO_ESTILO_VIDA,
    "Lazer": GRUPO_ESTILO_VIDA,
    "Vestuário": GRUPO_ESTILO_VIDA,
    "Outros": GRUPO_ESTILO_VIDA,
    "Salário/Renda": GRUPO_POUPANCA,
    # "Transferência" NÃO entra aqui como poupança: na prática é o rótulo que
    # qualquer "PIX TRANSF" ganha por padrão (ver sugerir_categoria), inclusive
    # pagamentos reais pra outras pessoas (aluguel dividido, serviço, etc.) —
    # contar isso como poupança por padrão infla a poupança com dinheiro que
    # na verdade foi gasto. Fica de fora até o usuário reclassificar a
    # transação (apelido/categoria) ou a própria categoria na tela de Gráficos.
    "Investimento": GRUPO_POUPANCA,
    "Resgate": GRUPO_POUPANCA,
}


def grupo_padrao(categoria: str) -> str:
    """Categoria nova/desconhecida vira estilo de vida por padrão — mais fácil
    o usuário "promover" pra essencial do que descobrir um gasto escondido."""
    return GRUPO_PADRAO_POR_CATEGORIA.get(categoria, GRUPO_ESTILO_VIDA)

# Lista de (palavras-chave, categoria); a primeira palavra-chave encontrada na descrição decide.
_REGRAS: list[tuple[tuple[str, ...], str]] = [
    (("netflix", "spotify", "amazon prime", "disney", "hbo", "youtube premium", "icloud",
      "google one", "wellhub", "gympass", "assinatura"), "Assinaturas"),
    (("amazon", "shopee", "mercadolivre", "mercado livre", "aliexpress", "shein"), "Compras online"),
    (("supermercado", "mercado ", "atacad", "hortifruti", "sacolao", "hiper "), "Mercado"),
    (("posto ", "combustivel", "gasolina", "ipiranga", "shell", "br distrib", "ale combust"), "Combustível"),
    (("uber", "99app", "99*", "99 ", "taxi", "metro", "onibus", "estacionamento", "latam", "azul ",
      "gol linhas", "passagem"), "Transporte"),
    (("farmacia", "drogaria", "drogasil", "pague menos", "hospital", "clinica", "laboratorio",
      "seg vida", "plano de saude", "psicolog", "psiquiatra", "nutricionista", "dentista",
      "fisioterap", "terapia", "medico", "médico"), "Saúde"),
    (("restaurante", "lanchonete", "pizzaria", "ifood", "rappi", "burger", "padaria", "cafe",
      "bar ", "churrascaria", "gastronom"), "Restaurante"),
    (("curso", "escola", "faculdade", "universidade", "udemy", "colegio"), "Educação"),
    (("cinema", "ingresso", "teatro", "show ", "parque", "playstation", "steam", "xbox", "total pass"), "Lazer"),
    (("aluguel", "condominio", "energia", "luz ", "agua ", "gas ", "iptu", "internet", "claro ",
      "vivo ", "tim ", "oi fibra", "habitacao", "financiamento imov"), "Moradia"),
    (("vestuario", "roupa", "calcado", "loja de rou"), "Vestuário"),
    (("salario", "remuneracao", "provento", "pro-labore", "holerite"), "Salário/Renda"),
    # "pix " sozinho não entra aqui: "PIX QRS" (pagamento via QR Code) é
    # tipicamente uma compra/serviço, não uma transferência — só "PIX TRANSF"
    # (e TED/DOC/depósito) indicam transferência de fato.
    (("pix transf", "transf ", "ted ", "doc ", "deposito"), "Transferência"),
    (("aplicacao", "rend pago", "resgate", "cdb ", "tesouro", "investimento", "fundo ", "dividendo"), "Investimento"),
]


def sugerir_categoria(descricao: str) -> str:
    texto = f" {descricao.lower()} "
    for palavras, categoria in _REGRAS:
        if any(p in texto for p in palavras):
            return categoria
    return "Outros"


# Marcas grandes aparecem na fatura com sufixos variados por loja/filial/app
# (ex: "UBER * PENDING", "UBER *TRIP", "AMAZON BR *Amazon BRS",
# "AMAZONMKTPLC*BRANDWEBSB", "SHOPEE *SOYLEMPORIOAVIS") — pra enxergar o
# efeito acumulado de gastos pequenos e repetidos, unificamos tudo sob o nome
# da marca em vez de contar cada variação de texto como um estabelecimento
# diferente. A primeira palavra-chave encontrada na descrição decide.
_MARCAS_CONHECIDAS: list[tuple[tuple[str, ...], str]] = [
    (("uber",), "Uber"),
    (("99app", "99*", "99 "), "99"),
    (("ifood",), "iFood"),
    (("rappi",), "Rappi"),
    (("amazon",), "Amazon"),
    (("shopee",), "Shopee"),
    (("mercadolivre", "mercado livre", "mercadoliv"), "Mercado Livre"),
    (("aliexpress",), "AliExpress"),
    (("shein",), "Shein"),
    (("netflix",), "Netflix"),
    (("spotify",), "Spotify"),
    (("wellhub", "gympass"), "Wellhub"),
    (("ipiranga",), "Ipiranga"),
    (("shell",), "Shell"),
    (("drogasil",), "Drogasil"),
    (("pague menos",), "Pague Menos"),
    (("centauro",), "Centauro"),
    (("cobasi",), "Cobasi"),
    (("latam",), "Latam"),
    (("azul ", "azulwpv"), "Azul"),
    (("gol linhas",), "Gol"),
    (("apple.com", "apple "), "Apple"),
    (("google",), "Google"),
    (("pjbank",), "PJBank"),
    (("steam",), "Steam"),
    (("playstation",), "PlayStation"),
    (("SENAC",), "senac"),
]


def _descricao_sem_anotacao(descricao: str) -> str:
    """Tira o "(comprado em DD/MM/AAAA)" que o parser anexa em parcelas
    retroativas — não faz parte do nome do estabelecimento."""
    indice = descricao.find(" (comprado em")
    return descricao[:indice] if indice != -1 else descricao


def normalizar_estabelecimento(descricao: str) -> str:
    """Reduz a descrição suja da fatura a um nome de marca/estabelecimento
    legível e agrupável (ex: "UBER * PENDINGSAO PAULO" -> "Uber")."""
    base = _descricao_sem_anotacao(descricao)
    texto = f" {base.lower()} "
    for palavras, marca in _MARCAS_CONHECIDAS:
        if any(p in texto for p in palavras):
            return marca

    # Sem marca conhecida: usa o trecho antes do primeiro "*" (separador comum
    # entre adquirente e loja) como nome aproximado do estabelecimento.
    trecho = base.split("*")[0].strip(" -")
    if not trecho:
        trecho = base.strip()
    return trecho[:30].title() if trecho else "Outros"
