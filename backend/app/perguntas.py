"""Assistente de contexto diário: detecta dias/nomes ambíguos no histórico e
monta perguntas pra ajudar a dar contexto (e, de quebra, reconhecer
transferências) — nunca pergunta sobre tudo, só sobre transações que a
categorização automática não conseguiu resolver (ficaram em "Outros") e que
ainda não têm apelido nem nota:
- um dia com várias transações assim ainda sem contexto (muito movimento,
  vale perguntar o que rolou nesse dia);
- um nome que se repete sem apelido (vale perguntar quem/o que é).
"""
import re
import unicodedata
from collections import defaultdict

from sqlalchemy.orm import Session

from .models import SugestaoDispensada, Transacao

PIX_TRANSF_RE = re.compile(r"pix\s*transf", re.IGNORECASE)
# Data colada no fim do nome pelo banco, com ou sem espaço antes (ex: "RAFAEL
# 24/10", "IZABELL10/10") — comum em PIX, mas aparece em outras descrições também.
DATA_COLADA_RE = re.compile(r"\d{1,2}\s*/\s*\d{1,2}(?:\s*/\s*\d{2,4})?\s*$")

# Mínimo de transações sem contexto num mesmo dia pra valer a pena perguntar.
MINIMO_TRANSACOES_DIA = 3
# Mínimo de ocorrências do mesmo nome, sem apelido, pra perguntar quem/o que é.
MINIMO_OCORRENCIAS_NOME = 2


def eh_pix_transferencia(descricao: str) -> bool:
    return bool(PIX_TRANSF_RE.search(descricao or ""))


def _sem_contexto(t: Transacao) -> bool:
    """A categorização automática não resolveu (ficou em "Outros", incluindo
    nulo) e o usuário ainda não deu apelido nem nota — candidata a pergunta,
    seja PIX ou não."""
    return (t.categoria or "Outros") == "Outros" and not t.apelido and not t.notas


def _nome_sem_data(descricao: str) -> str:
    texto = PIX_TRANSF_RE.sub("", descricao or "")
    return DATA_COLADA_RE.sub("", texto).strip()


def chave_nome(descricao: str) -> str:
    """Chave normalizada pra comparar o "nome" de uma transação entre outras,
    ignorando acento/caixa/pontuação e a data colada no fim — serve tanto
    pra PIX TRANSF quanto pra qualquer outra descrição recorrente."""
    texto = unicodedata.normalize("NFKD", _nome_sem_data(descricao))
    texto = texto.encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^A-Za-z0-9]", "", texto).upper()


def nome_legivel(descricao: str) -> str:
    return _nome_sem_data(descricao).title() or "esse nome"


def _formatar_data(data_iso: str) -> str:
    try:
        ano, mes, dia = data_iso.split("-")
        return f"{dia}/{mes}/{ano}"
    except ValueError:
        return data_iso


def detectar_perguntas(db: Session) -> list[dict]:
    transacoes = db.query(Transacao).all()
    dispensadas = {d.chave for d in db.query(SugestaoDispensada).all()}
    perguntas: list[dict] = []

    # Dias com várias transações sem contexto — "o que você fez nesse dia?"
    # (antes só contava PIX QRS; agora vale pra qualquer transação que a
    # categorização automática não resolveu).
    por_dia: dict[str, list[Transacao]] = defaultdict(list)
    for t in transacoes:
        if t.data_iso and _sem_contexto(t):
            por_dia[t.data_iso].append(t)

    for data_iso, itens in sorted(por_dia.items(), reverse=True):
        if len(itens) < MINIMO_TRANSACOES_DIA:
            continue
        chave = f"pergunta_dia:{data_iso}"
        if chave in dispensadas:
            continue
        perguntas.append(
            {
                "chave": chave,
                "tipo": "dia_movimentado",
                "pergunta": (
                    f"O que você fez no dia {_formatar_data(data_iso)}? "
                    f"Teve {len(itens)} transação(ões) sem contexto nesse dia."
                ),
                "transacoes": itens,
            }
        )

    # Nomes recorrentes sem apelido — "quem é [nome]?" pra PIX TRANSF (quase
    # sempre pessoa), "o que é [nome]?" pros demais (pode ser estabelecimento).
    por_nome_pix: dict[str, list[Transacao]] = defaultdict(list)
    por_nome_geral: dict[str, list[Transacao]] = defaultdict(list)
    for t in transacoes:
        if eh_pix_transferencia(t.descricao) and not t.apelido:
            por_nome_pix[chave_nome(t.descricao)].append(t)
        elif _sem_contexto(t):
            por_nome_geral[chave_nome(t.descricao)].append(t)

    for chave_grupo, itens in por_nome_pix.items():
        if not chave_grupo or len(itens) < MINIMO_OCORRENCIAS_NOME:
            continue
        chave = f"pergunta_pix:{chave_grupo}"
        if chave in dispensadas:
            continue
        perguntas.append(
            {
                "chave": chave,
                "tipo": "pix_desconhecido",
                "pergunta": f"Quem é {nome_legivel(itens[0].descricao)}?",
                "transacoes": itens,
            }
        )

    for chave_grupo, itens in por_nome_geral.items():
        if not chave_grupo or len(itens) < MINIMO_OCORRENCIAS_NOME:
            continue
        chave = f"pergunta_nome:{chave_grupo}"
        if chave in dispensadas:
            continue
        perguntas.append(
            {
                "chave": chave,
                "tipo": "nome_desconhecido",
                "pergunta": f'O que é "{nome_legivel(itens[0].descricao)}"?',
                "transacoes": itens,
            }
        )

    return perguntas
