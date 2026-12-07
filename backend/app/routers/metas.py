from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import MetaCategoria, Transacao
from ..schemas import MetaEntrada, MetaOut, MetaProgresso, MesGastoCategoria, MetaSugestao

router = APIRouter(prefix="/api/metas", tags=["metas"])


def _mes_para_numero(mes: str) -> int:
    ano, m = (int(p) for p in mes.split("-"))
    return ano * 12 + (m - 1)


def _mes_anterior(mes: str, n: int) -> str:
    """Retorna o mês YYYY-MM que fica `n` meses antes de `mes`."""
    total = _mes_para_numero(mes) - n
    novo_ano, novo_mes = divmod(total, 12)
    return f"{novo_ano:04d}-{novo_mes + 1:02d}"


def _numero_meses_periodo(mes_inicio: str, mes_fim: str) -> int:
    return max(1, _mes_para_numero(mes_fim) - _mes_para_numero(mes_inicio) + 1)


def _gasto_categoria_periodo(db: Session, categoria: str, mes_inicio: str, mes_fim: str) -> float:
    transacoes = (
        db.query(Transacao)
        .filter(Transacao.categoria == categoria)
        .filter(Transacao.valor < 0)
        .filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))
        .filter(Transacao.data_iso.isnot(None))
        .filter(Transacao.data_iso >= f"{mes_inicio}-00")
        .filter(Transacao.data_iso <= f"{mes_fim}-99")
        .all()
    )
    return sum(-(t.valor or 0.0) for t in transacoes)


def _status_meta(mes_inicio: str | None, mes_fim: str | None, mes_referencia: str) -> str:
    if not mes_inicio or not mes_fim:
        return "ativa"  # meta antiga, sem prazo definido — sempre considerada ativa
    if mes_referencia < mes_inicio:
        return "futura"
    if mes_referencia > mes_fim:
        return "encerrada"
    return "ativa"


@router.get("", response_model=list[MetaOut])
def listar_metas(db: Session = Depends(get_db)):
    return db.query(MetaCategoria).order_by(MetaCategoria.categoria).all()


@router.post("", response_model=MetaOut)
def criar_meta(payload: MetaEntrada, db: Session = Depends(get_db)):
    if payload.valor_limite <= 0:
        raise HTTPException(400, "O valor da meta deve ser maior que zero.")
    if payload.mes_fim < payload.mes_inicio:
        raise HTTPException(400, "O mês final não pode vir antes do mês inicial.")

    meta = MetaCategoria(
        categoria=payload.categoria,
        valor_limite=payload.valor_limite,
        mes_inicio=payload.mes_inicio,
        mes_fim=payload.mes_fim,
        tipo=payload.tipo,
    )
    db.add(meta)
    db.commit()
    db.refresh(meta)
    return meta


@router.delete("/{meta_id}")
def remover_meta(meta_id: int, db: Session = Depends(get_db)):
    meta = db.get(MetaCategoria, meta_id)
    if not meta:
        raise HTTPException(404, "Meta não encontrada.")
    db.delete(meta)
    db.commit()
    return {"ok": True}


@router.get("/progresso", response_model=list[MetaProgresso])
def progresso_metas(
    mes: str = Query(..., description="YYYY-MM — mês de referência, pra saber o que está ativo"),
    db: Session = Depends(get_db),
):
    metas = db.query(MetaCategoria).all()
    if not metas:
        return []

    resultado = []
    for meta in metas:
        if meta.mes_inicio and meta.mes_fim:
            gasto = _gasto_categoria_periodo(db, meta.categoria, meta.mes_inicio, meta.mes_fim)
        else:
            # Meta antiga, sem prazo definido: comportamento legado — gasto só do mês de referência.
            gasto = _gasto_categoria_periodo(db, meta.categoria, mes, mes)
        percentual = (gasto / meta.valor_limite * 100) if meta.valor_limite > 0 else 0.0
        resultado.append(
            MetaProgresso(
                id=meta.id,
                categoria=meta.categoria,
                valor_limite=meta.valor_limite,
                mes_inicio=meta.mes_inicio,
                mes_fim=meta.mes_fim,
                tipo=meta.tipo or "manual",
                gasto=gasto,
                percentual=percentual,
                status=_status_meta(meta.mes_inicio, meta.mes_fim, mes),
            )
        )

    ordem_status = {"ativa": 0, "futura": 1, "encerrada": 2}
    resultado.sort(key=lambda m: (ordem_status.get(m.status, 3), -m.percentual))
    return resultado


@router.get("/sugestao", response_model=MetaSugestao)
def sugerir_meta(
    categoria: str = Query(...),
    mes_inicio: str = Query(..., description="YYYY-MM — início do período da meta"),
    mes_fim: str = Query(..., description="YYYY-MM — fim do período da meta"),
    percentual_economia: float = Query(10.0, ge=0, le=100, description="% a cortar da projeção"),
    db: Session = Depends(get_db),
):
    """Olha a média de gasto da categoria nos 2 meses antes do período
    escolhido, projeta pro tamanho desse período e aplica o corte de economia
    escolhido — simplesmente projetar a mesma média pra frente não é uma
    meta, é só manter o ritmo atual."""
    meses_alvo = [_mes_anterior(mes_inicio, 2), _mes_anterior(mes_inicio, 1)]

    meses_com_dados = []
    for m in meses_alvo:
        gasto = _gasto_categoria_periodo(db, categoria, m, m)
        if gasto:
            meses_com_dados.append(MesGastoCategoria(mes=m, gasto=gasto))

    if not meses_com_dados:
        return MetaSugestao(categoria=categoria, valor_sugerido=None, meses_historico=[])

    media_mensal = sum(m.gasto for m in meses_com_dados) / len(meses_com_dados)
    numero_meses = _numero_meses_periodo(mes_inicio, mes_fim)
    valor_projetado = media_mensal * numero_meses
    valor_sugerido = round(valor_projetado * (1 - percentual_economia / 100), 2)

    return MetaSugestao(
        categoria=categoria,
        valor_sugerido=valor_sugerido,
        media_mensal=round(media_mensal, 2),
        numero_meses_periodo=numero_meses,
        valor_projetado=round(valor_projetado, 2),
        percentual_economia=percentual_economia,
        meses_historico=meses_com_dados,
    )


@router.get("/sem-meta", response_model=list[MetaProgresso])
def categorias_sem_meta(mes: str = Query(..., description="YYYY-MM"), db: Session = Depends(get_db)):
    """Categorias com gasto no mês que não têm meta ativa cobrindo esse mês."""
    categorias_com_meta_ativa = {
        m.categoria
        for m in db.query(MetaCategoria).all()
        if _status_meta(m.mes_inicio, m.mes_fim, mes) == "ativa"
    }

    gastos_do_mes: dict[str, float] = {}
    transacoes = (
        db.query(Transacao)
        .filter(Transacao.data_iso.isnot(None))
        .filter(Transacao.data_iso.like(f"{mes}%"))
        .all()
    )
    for t in transacoes:
        valor = t.valor or 0.0
        if valor >= 0 or t.tipo == "pagamento_fatura":
            continue
        cat = t.categoria or "Sem categoria"
        gastos_do_mes[cat] = gastos_do_mes.get(cat, 0.0) + (-valor)

    resultado = [
        MetaProgresso(
            id=0,
            categoria=cat,
            valor_limite=0.0,
            gasto=gasto,
            percentual=0.0,
            status="sem-meta",
        )
        for cat, gasto in gastos_do_mes.items()
        if cat not in categorias_com_meta_ativa
    ]
    resultado.sort(key=lambda m: m.gasto, reverse=True)
    return resultado
