import re
from collections import Counter
from dataclasses import dataclass
from datetime import date

import pdfplumber

DATA_COMPLETA_RE = re.compile(r"(\d{2}/\d{2}/\d{2,4})")
DATA_CURTA_RE = re.compile(r"^\d{2}/\d{2}$")
VALOR_RE = re.compile(r"(-?R?\$?\s?-?\d{1,3}(?:\.\d{3})*,\d{2})")

# Entrada de fatura: "DD/MM ESTABELECIMENTO ... VALOR" (sem ano, usado nas faturas Itaú)
ENTRADA_FATURA_RE = re.compile(r"(\d{2}/\d{2})\s+(.+?)\s+(-?\d{1,3}(?:\.\d{3})*,\d{2})\s*$")

EMISSAO_RE = re.compile(r"Emiss[aã]o:\s*(\d{2}/\d{2}/\d{4})")
VENCIMENTO_RE = re.compile(r"Vencimento:\s*(\d{2}/\d{2}/\d{4})")

# Indicador de parcelamento colado no fim do nome do estabelecimento.
PARCELA_RE = re.compile(r"\s+(?:PARC\.?\s*)?(\d{1,2})\s*/\s*(\d{1,2})\s*$", re.IGNORECASE)

# Categoria do banco e cidade da compra impressas em uma linha própria.
CATEGORIA_CIDADE_RE = re.compile(
    r"^([a-zà-ÿ]+(?:\s[a-zà-ÿ]+){0,2})\s+([A-ZÀ-Ÿ][\w\sÀ-ÿ.]{1,30})$"
)

LINHAS_IGNORADAS_EXTRATO = ("SALDO DO DIA",)
MARCADOR_PARCELAS_FUTURAS = "COMPRAS PARCELADAS"
MARCADOR_COMPRAS_E_SAQUES = re.compile(r"compras e saques", re.IGNORECASE)

# Pagamento da própria fatura não é renda nem um gasto novo.
PADROES_PAGAMENTO_FATURA = [
    re.compile(r"FATURA\s*PAGA", re.IGNORECASE),
    re.compile(r"PAGAMENTO\s+VIA\s+CONTA", re.IGNORECASE),
    re.compile(r"PAG(?:AMENTO|TO)?\.?\s*CART[AÃ]O", re.IGNORECASE),
    re.compile(r"D[EÉ]BITO\s+AUTOM[AÁ]TICO.*FATURA", re.IGNORECASE),
    re.compile(r"PAG(?:AMENTO|TO)?\.?\s+(?:DE\s+)?FATURA", re.IGNORECASE),
]


def _eh_pagamento_fatura(descricao: str) -> bool:
    return any(padrao.search(descricao) for padrao in PADROES_PAGAMENTO_FATURA)


@dataclass
class LinhaTransacao:
    data: str | None
    data_iso: str | None
    descricao: str
    valor: float | None
    parcela_atual: int | None = None
    parcela_total: int | None = None
    tipo: str | None = None
    categoria_banco: str | None = None
    cidade_fatura: str | None = None


def _separar_parcela(descricao: str) -> tuple[str, int | None, int | None]:
    """Separa o indicador de parcela do nome do estabelecimento."""
    match = PARCELA_RE.search(descricao)
    if not match:
        return descricao, None, None

    atual, total = int(match.group(1)), int(match.group(2))
    if atual < 1 or total < 1 or atual > total or total > 99:
        return descricao, None, None

    descricao_limpa = descricao[: match.start()].strip(" -\t*")
    if not descricao_limpa:
        return descricao, None, None

    return descricao_limpa, atual, total


def _limpar_nome_estabelecimento(descricao: str, cidade_fatura: str | None = None) -> str:
    """Remove cidades e o sufixo BR agregados ao nome do estabelecimento."""
    texto = descricao.strip()

    if cidade_fatura:
        cidade_limpa = re.sub(r"[^\w\s]", "", cidade_fatura).strip()
        padrao_cidade = re.compile(rf"(?:\s*)?{re.escape(cidade_limpa)}(?:\s*BR)?$", re.IGNORECASE)
        texto_sem_cidade = padrao_cidade.sub("", texto).strip()
        if texto_sem_cidade:
            texto = texto_sem_cidade

    match_br = re.search(r"([A-ZÀ-Ÿ\s]{3,})BR$", texto)
    if match_br:
        candidato_cidade = match_br.group(1).strip()
        cidades_comuns = (
            "RECIFE", "JABOATAO", "JABOATAO DOS", "JABOATAO DOS GU", "OLINDA",
            "PAULISTA", "FORTALEZA", "SAO PAULO", "RIO DE JANEIRO", "SALVADOR",
            "BRASILIA", "CURITIBA", "BELO HORIZONTE", "MARACANAU",
        )
        for cidade in cidades_comuns:
            if candidato_cidade.endswith(cidade):
                texto = re.sub(
                    rf"(?:\s*)?{re.escape(cidade)}\s*BR$", "", texto, flags=re.IGNORECASE
                ).strip()
                break

    return re.sub(r"\s+BR$", "", texto, flags=re.IGNORECASE).strip()


def _valor_para_float(valor_str: str) -> float:
    negativo = "-" in valor_str
    limpo = valor_str.replace("R$", "").replace("$", "").replace("-", "").strip()
    limpo = limpo.replace(".", "").replace(",", ".")
    numero = float(limpo)
    return -numero if negativo else numero


def _data_completa_para_iso(data_str: str) -> str | None:
    try:
        dia, mes, ano = data_str.split("/")
        if len(ano) == 2:
            ano = "20" + ano
        dia_i, mes_i, ano_i = int(dia), int(mes), int(ano)
        if not (1 <= dia_i <= 31 and 1 <= mes_i <= 12):
            return None
        return f"{ano_i:04d}-{mes_i:02d}-{dia_i:02d}"
    except (ValueError, AttributeError):
        return None


def _data_curta_para_iso(data_str: str, ano_referencia: int, mes_referencia: int) -> str | None:
    """Converte dd/mm para aaaa-mm-dd, inferindo o ano pela referência da fatura."""
    try:
        dia, mes = data_str.split("/")
        dia_i, mes_i = int(dia), int(mes)
        if not (1 <= dia_i <= 31 and 1 <= mes_i <= 12):
            return None
        ano_i = ano_referencia if mes_i <= mes_referencia else ano_referencia - 1
        return f"{ano_i:04d}-{mes_i:02d}-{dia_i:02d}"
    except (ValueError, AttributeError):
        return None


def extrair_texto(caminho_arquivo: str) -> str:
    partes = []
    with pdfplumber.open(caminho_arquivo) as pdf:
        for pagina in pdf.pages:
            texto = pagina.extract_text() or ""
            partes.append(texto)
    return "\n".join(partes)


def extrair_transacoes_extrato(texto: str) -> list[LinhaTransacao]:
    """Extratos: uma transação por linha, no formato 'DD/MM/AAAA DESCRICAO VALOR'."""
    resultados: list[LinhaTransacao] = []

    for linha in texto.splitlines():
        linha_limpa = linha.strip()
        if not linha_limpa:
            continue
        if any(marcador in linha_limpa.upper() for marcador in LINHAS_IGNORADAS_EXTRATO):
            continue

        match_data = DATA_COMPLETA_RE.match(linha_limpa)
        if not match_data:
            continue

        resto = linha_limpa[match_data.end():].strip()
        match_valor = VALOR_RE.search(resto)
        if not match_valor:
            continue

        descricao = resto[: match_valor.start()].strip(" -\t")
        if not descricao:
            continue

        try:
            valor = _valor_para_float(match_valor.group(1))
        except ValueError:
            continue

        tipo = "pagamento_fatura" if _eh_pagamento_fatura(descricao) else None
        data_str = match_data.group(1)
        resultados.append(
            LinhaTransacao(
                data=data_str,
                data_iso=_data_completa_para_iso(data_str),
                descricao=descricao,
                valor=valor,
                tipo=tipo,
            )
        )

    return resultados


def _detectar_ancoras_coluna(pagina, minimo: int = 8) -> list[float]:
    """Encontra as posições x onde começam colunas de lançamentos."""
    palavras = pagina.extract_words()
    datas = [w for w in palavras if DATA_CURTA_RE.match(w["text"])]
    contagem = Counter(round(w["x0"]) for w in datas)

    grupos: list[list[int]] = []
    for x in sorted(contagem):
        if grupos and x - grupos[-1][-1] <= 10:
            grupos[-1].append(x)
        else:
            grupos.append([x])

    ancoras = []
    for grupo in grupos:
        total = sum(contagem[x] for x in grupo)
        if total >= minimo:
            media = sum(x * contagem[x] for x in grupo) / total
            ancoras.append(media)
    return ancoras


def _texto_por_coluna(pagina) -> list[str]:
    ancoras = _detectar_ancoras_coluna(pagina)
    if len(ancoras) <= 1:
        return [pagina.extract_text() or ""]

    largura, altura = pagina.width, pagina.height
    cortes = [0.0] + [ancoras[i + 1] - 10 for i in range(len(ancoras) - 1)] + [largura]
    textos = []
    for i in range(len(cortes) - 1):
        regiao = pagina.crop((cortes[i], 0, cortes[i + 1], altura))
        textos.append(regiao.extract_text() or "")
    return textos


def _data_referencia_fatura(primeira_pagina_texto: str) -> tuple[int, int, int]:
    """Retorna a data de competência da fatura (ano, mês, dia)."""
    match = EMISSAO_RE.search(primeira_pagina_texto) or VENCIMENTO_RE.search(primeira_pagina_texto)
    if match:
        dia, mes, ano = match.group(1).split("/")
        return int(ano), int(mes), int(dia)
    hoje = date.today()
    return hoje.year, hoje.month, hoje.day


def extrair_transacoes_fatura(caminho_arquivo: str) -> list[LinhaTransacao]:
    """Extrai lançamentos de faturas de cartão com datas sem ano."""
    resultados: list[LinhaTransacao] = []

    with pdfplumber.open(caminho_arquivo) as pdf:
        primeira_pagina_texto = pdf.pages[0].extract_text() or ""
        ano_ref, mes_ref, dia_ref = _data_referencia_fatura(primeira_pagina_texto)
        data_iso_competencia = f"{ano_ref:04d}-{mes_ref:02d}-{dia_ref:02d}"

        for pagina in pdf.pages:
            for texto_coluna in _texto_por_coluna(pagina):
                indice_marcador = texto_coluna.upper().find(MARCADOR_PARCELAS_FUTURAS)
                texto_valido = (
                    texto_coluna if indice_marcador == -1 else texto_coluna[:indice_marcador]
                )

                match_secao = MARCADOR_COMPRAS_E_SAQUES.search(texto_valido)
                texto_compras = texto_valido[match_secao.start():] if match_secao else texto_valido
                linhas_texto = texto_compras.splitlines()
                for indice, linha in enumerate(linhas_texto):
                    linha_limpa = linha.strip()
                    if not linha_limpa:
                        continue

                    match = ENTRADA_FATURA_RE.match(linha_limpa)
                    if not match:
                        continue

                    data_str, descricao, valor_str = match.groups()
                    descricao = descricao.strip(" -\t")
                    if not descricao:
                        continue

                    try:
                        valor = _valor_para_float(valor_str)
                    except ValueError:
                        continue

                    # Inverte o sinal para gastos ficarem negativos e créditos positivos.
                    valor = -valor
                    descricao, parcela_atual, parcela_total = _separar_parcela(descricao)
                    tipo = "pagamento_fatura" if _eh_pagamento_fatura(descricao) else None
                    data_iso_real = _data_curta_para_iso(data_str, ano_ref, mes_ref)

                    categoria_banco = None
                    cidade_fatura = None
                    if indice + 1 < len(linhas_texto):
                        proxima_linha = linhas_texto[indice + 1].strip()
                        match_meta = CATEGORIA_CIDADE_RE.match(proxima_linha)
                        if match_meta:
                            categoria_banco = match_meta.group(1).strip()
                            cidade_fatura = match_meta.group(2).strip()

                    descricao_limpa = _limpar_nome_estabelecimento(descricao, cidade_fatura)
                    resultados.append(
                        LinhaTransacao(
                            data=data_str,
                            data_iso=data_iso_real or data_iso_competencia,
                            descricao=descricao_limpa,
                            valor=valor,
                            parcela_atual=parcela_atual,
                            parcela_total=parcela_total,
                            tipo=tipo,
                            categoria_banco=categoria_banco,
                            cidade_fatura=cidade_fatura,
                        )
                    )

    return resultados