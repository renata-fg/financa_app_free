"""US-25: Sugestões de economia fundamentadas no histórico de transações.

Cada regra só gera uma sugestão quando há dados suficientes pra sustentá-la,
sempre cita as transações que a embasam, trata a economia como estimativa (não
garantia) e nunca mexe em categorias "essenciais" — a sugestão aponta um
padrão, não presume que ele é um erro do usuário.
"""
from collections import defaultdict
from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..categorias import grupo_padrao, normalizar_estabelecimento
from ..database import get_db
from ..models import CategoriaGrupo, SugestaoDispensada, Transacao
from ..schemas import EvidenciaSugestao, SugestaoDispensar, SugestaoOut, SugestoesOut
from .processar import CATEGORIAS_ASSINATURAS

router = APIRouter(prefix="/api/sugestoes", tags=["sugestoes"])

# Quantos meses de histórico (além do mês avaliado) uma categoria precisa ter
# pra que a média seja considerada uma base razoável de comparação.
MESES_MINIMOS_HISTORICO = 3
# Só sugere quando o mês atual está pelo menos X% acima da média...
LIMIAR_PERCENTUAL = 1.3
# ...e a diferença em reais também é relevante (evita alarme por R$ 2,00 a mais).
LIMIAR_VALOR_MINIMO = 50.0

LIMIAR_AUMENTO_ASSINATURA = 1.15
LIMIAR_AUMENTO_VALOR_MINIMO = 5.0


def _formatar_mes(mes_iso: str) -> str:
    try:
        ano, mes = mes_iso.split("-")
        nomes = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
        return f"{nomes[int(mes) - 1]}/{ano[2:]}"
    except (ValueError, IndexError):
        return mes_iso


def _sugestoes_categoria_acima_media(transacoes: list[Transacao], grupos_por_categoria: dict) -> list[SugestaoOut]:
    """Categoria de gasto variável com o mês mais recente bem acima da própria
    média histórica do usuário — nunca compara usuários entre si, só o usuário
    com o próprio passado."""
    por_categoria_mes: dict[str, dict[str, list[Transacao]]] = defaultdict(lambda: defaultdict(list))
    for t in transacoes:
        if not t.data_iso:
            continue
        categoria = t.categoria or "Outros"
        grupo = grupos_por_categoria.get(categoria) or grupo_padrao(categoria)
        if grupo != "estilo_vida":
            continue  # nunca sugere em cima de categoria essencial
        mes = t.data_iso[:7]
        por_categoria_mes[categoria][mes].append(t)

    sugestoes = []
    for categoria, por_mes in por_categoria_mes.items():
        meses_ordenados = sorted(por_mes.keys())
        if len(meses_ordenados) < MESES_MINIMOS_HISTORICO + 1:
            continue  # dados insuficientes pra estabelecer uma média confiável

        mes_atual = meses_ordenados[-1]
        meses_anteriores = meses_ordenados[:-1]

        total_atual = sum(-(t.valor or 0.0) for t in por_mes[mes_atual])
        totais_anteriores = [sum(-(t.valor or 0.0) for t in por_mes[m]) for m in meses_anteriores]
        media_anterior = sum(totais_anteriores) / len(totais_anteriores)

        diferenca = total_atual - media_anterior
        if media_anterior <= 0 or total_atual < media_anterior * LIMIAR_PERCENTUAL or diferenca < LIMIAR_VALOR_MINIMO:
            continue

        percentual = (diferenca / media_anterior) * 100
        evidencias = sorted(por_mes[mes_atual], key=lambda t: t.valor or 0.0)[:3]

        sugestoes.append(
            SugestaoOut(
                chave=f"categoria_acima_media:{categoria}:{mes_atual}",
                regra="categoria_acima_media",
                titulo=f"{categoria} acima do seu padrão em {_formatar_mes(mes_atual)}",
                explicacao=(
                    f"Em {_formatar_mes(mes_atual)} você gastou R$ {total_atual:.2f} em {categoria}, "
                    f"{percentual:.0f}% acima da sua média dos últimos {len(meses_anteriores)} meses "
                    f"(R$ {media_anterior:.2f}). Isso não significa que o gasto foi errado — só que fugiu "
                    f"do seu padrão habitual nessa categoria, vale dar uma olhada."
                ),
                economia_estimada=round(diferenca, 2),
                evidencias=[
                    EvidenciaSugestao(descricao=t.apelido or t.descricao, data=t.data_iso, valor=-(t.valor or 0.0))
                    for t in evidencias
                ],
            )
        )

    return sugestoes


def _sugestoes_assinatura_valor_subiu(transacoes: list[Transacao], grupos_por_categoria: dict) -> list[SugestaoOut]:
    """Cobrança recorrente (assinatura/serviço) cujo valor mais recente subiu
    em relação às cobranças anteriores do mesmo estabelecimento — descreve o
    fato (o valor mudou), sem presumir que a assinatura deva ser cancelada."""
    por_estabelecimento: dict[str, list[Transacao]] = defaultdict(list)
    for t in transacoes:
        if not t.data_iso:
            continue
        categoria = t.categoria or "Outros"
        grupo = grupos_por_categoria.get(categoria) or grupo_padrao(categoria)
        if grupo != "estilo_vida":
            continue
        nome = normalizar_estabelecimento(t.apelido or t.descricao)
        por_estabelecimento[nome].append(t)

    sugestoes = []
    for nome, itens in por_estabelecimento.items():
        itens_ordenados = sorted(itens, key=lambda t: t.data_iso)
        meses_distintos = {t.data_iso[:7] for t in itens_ordenados}
        if len(itens_ordenados) < 3 or len(meses_distintos) < 3:
            continue  # precisa de histórico mínimo pra não acusar variação de pontual

        cat_lower = (itens_ordenados[-1].categoria or "").lower()
        e_assinatura = any(alvo in cat_lower for alvo in CATEGORIAS_ASSINATURAS)
        if not e_assinatura:
            continue  # só se aplica a cobranças do tipo assinatura/serviço, não a qualquer loja repetida

        ultima = itens_ordenados[-1]
        anteriores = itens_ordenados[:-1]
        valor_ultimo = -(ultima.valor or 0.0)
        media_anterior = sum(-(t.valor or 0.0) for t in anteriores) / len(anteriores)

        diferenca = valor_ultimo - media_anterior
        if media_anterior <= 0 or valor_ultimo < media_anterior * LIMIAR_AUMENTO_ASSINATURA or diferenca < LIMIAR_AUMENTO_VALOR_MINIMO:
            continue

        mes_ultimo = ultima.data_iso[:7]
        evidencias = anteriores[-2:] + [ultima]

        sugestoes.append(
            SugestaoOut(
                chave=f"assinatura_valor_subiu:{nome}:{mes_ultimo}",
                regra="assinatura_valor_subiu",
                titulo=f"{nome}: valor da cobrança mudou",
                explicacao=(
                    f"A última cobrança de {nome} foi R$ {valor_ultimo:.2f}, contra uma média de "
                    f"R$ {media_anterior:.2f} nas cobranças anteriores — uma diferença de R$ {diferenca:.2f}. "
                    f"Pode ser reajuste de plano, promoção que acabou ou mudança de pacote; vale "
                    f"conferir se ainda faz sentido pra você nesse valor."
                ),
                economia_estimada=round(diferenca, 2),
                evidencias=[
                    EvidenciaSugestao(descricao=t.apelido or t.descricao, data=t.data_iso, valor=-(t.valor or 0.0))
                    for t in evidencias
                ],
            )
        )

    return sugestoes


@router.get("", response_model=SugestoesOut)
def listar_sugestoes(db: Session = Depends(get_db)):
    transacoes = (
        db.query(Transacao)
        .filter(Transacao.valor < 0)
        .filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))
        .all()
    )
    grupos_por_categoria = {g.categoria: g.grupo for g in db.query(CategoriaGrupo).all()}

    candidatas = _sugestoes_categoria_acima_media(transacoes, grupos_por_categoria) + \
        _sugestoes_assinatura_valor_subiu(transacoes, grupos_por_categoria)

    dispensadas = {d.chave for d in db.query(SugestaoDispensada).all()}
    itens = [s for s in candidatas if s.chave not in dispensadas]
    itens.sort(key=lambda s: s.economia_estimada, reverse=True)

    return SugestoesOut(itens=itens)


@router.post("/dispensar")
def dispensar_sugestao(payload: SugestaoDispensar, db: Session = Depends(get_db)):
    if db.query(SugestaoDispensada).filter(SugestaoDispensada.chave == payload.chave).first():
        return {"ok": True}
    db.add(SugestaoDispensada(chave=payload.chave))
    db.commit()
    return {"ok": True}
