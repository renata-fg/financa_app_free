from collections import defaultdict
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import GastoRecorrente, PagamentoMes, RecebimentoMes, Transacao
from ..schemas import (
    GastoRecorrenteEntrada,
    GastoRecorrenteOut,
    PagamentoMesEntrada,
    PagamentoMensalLinha,
    RecebimentoMesEntrada,
    RecebimentoMesOut,
    EvolucaoPagamentoMensal,
    PontoEvolucaoGasto,
    EvolucaoPorGastoOut,
    PontoComparacaoAnual,
    ComparacaoAnualOut,
)

router = APIRouter(prefix="/api/pagamentos-mensais", tags=["pagamentos"])


@router.get("", response_model=list[PagamentoMensalLinha])
def listar_pagamentos_do_mes(mes: str = Query(..., description="YYYY-MM"), db: Session = Depends(get_db)):
    pagamentos = {
        p.gasto_id: p for p in db.query(PagamentoMes).filter(PagamentoMes.mes == mes).all()
    }

    # "Remover" um gasto só o marca inativo (não apaga PagamentoMes) — então
    # cada mês continua independente: um mês antigo que já tinha pagamento
    # lançado pra esse gasto continua mostrando a linha com o valor histórico,
    # mesmo depois que o gasto some dos meses novos.
    todos_gastos = db.query(GastoRecorrente).order_by(GastoRecorrente.ordem, GastoRecorrente.id).all()
    gastos = [g for g in todos_gastos if g.ativo or g.id in pagamentos]

    # Para cada categoria usada por algum gasto recorrente, soma quanto já foi
    # gasto naquela categoria no mês (via fatura/extrato importados) — permite
    # sugerir o valor automaticamente em vez de digitar todo mês.
    categorias_usadas = {g.categoria for g in gastos if g.categoria}
    por_categoria: dict[str, dict[str, float]] = defaultdict(lambda: {"total": 0.0, "quantidade": 0})
    if categorias_usadas:
        transacoes_mes = (
            db.query(Transacao)
            .filter(Transacao.categoria.in_(categorias_usadas))
            .filter(Transacao.data_iso.like(f"{mes}%"))
            .filter(Transacao.valor < 0)
            .filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))
            .all()
        )
        for t in transacoes_mes:
            por_categoria[t.categoria]["total"] += -t.valor
            por_categoria[t.categoria]["quantidade"] += 1

    return [
        PagamentoMensalLinha(
            gasto_id=g.id,
            nome=g.nome,
            categoria=g.categoria,
            ordem=g.ordem,
            valor=pagamentos[g.id].valor if g.id in pagamentos else None,
            pago=pagamentos[g.id].pago if g.id in pagamentos else False,
            valor_extrato=por_categoria[g.categoria]["total"] if g.categoria in por_categoria else None,
            transacoes_extrato=int(por_categoria[g.categoria]["quantidade"]) if g.categoria in por_categoria else 0,
        )
        for g in gastos
    ]


@router.get("/recebimento", response_model=RecebimentoMesOut)
def buscar_recebimento(mes: str = Query(..., description="YYYY-MM"), db: Session = Depends(get_db)):
    recebimento = db.query(RecebimentoMes).filter(RecebimentoMes.mes == mes).first()

    # Soma as entradas (valor >= 0) do extrato/fatura do mês — vira uma
    # sugestão clicável, igual ao que já existe pros gastos, em vez do campo
    # ficar sempre em branco esperando digitação manual todo mês.
    entradas = (
        db.query(Transacao)
        .filter(Transacao.valor >= 0)
        .filter(Transacao.data_iso.like(f"{mes}%"))
        .filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))
        .all()
    )
    valor_extrato = sum(t.valor or 0.0 for t in entradas) if entradas else None

    return RecebimentoMesOut(
        mes=mes,
        valor=recebimento.valor if recebimento else None,
        valor_extrato=valor_extrato,
        transacoes_extrato=len(entradas),
    )


@router.put("/recebimento", response_model=RecebimentoMesOut)
def salvar_recebimento(
    payload: RecebimentoMesEntrada,
    mes: str = Query(..., description="YYYY-MM"),
    db: Session = Depends(get_db),
):
    recebimento = db.query(RecebimentoMes).filter(RecebimentoMes.mes == mes).first()
    if recebimento:
        recebimento.valor = payload.valor
    else:
        recebimento = RecebimentoMes(mes=mes, valor=payload.valor)
        db.add(recebimento)
    db.commit()
    return RecebimentoMesOut(mes=mes, valor=recebimento.valor)


@router.get("/evolucao", response_model=list[EvolucaoPagamentoMensal])
def evolucao_pagamentos(
    data_inicio: Optional[str] = Query(None, description="YYYY-MM"),
    data_fim: Optional[str] = Query(None, description="YYYY-MM"),
    db: Session = Depends(get_db),
):
    consulta_pagamentos = db.query(PagamentoMes)
    consulta_recebimentos = db.query(RecebimentoMes)
    if data_inicio:
        consulta_pagamentos = consulta_pagamentos.filter(PagamentoMes.mes >= data_inicio)
        consulta_recebimentos = consulta_recebimentos.filter(RecebimentoMes.mes >= data_inicio)
    if data_fim:
        consulta_pagamentos = consulta_pagamentos.filter(PagamentoMes.mes <= data_fim)
        consulta_recebimentos = consulta_recebimentos.filter(RecebimentoMes.mes <= data_fim)

    por_mes: dict[str, dict[str, float]] = defaultdict(lambda: {"pago": 0.0, "nao_pago": 0.0})
    for p in consulta_pagamentos.all():
        valor = p.valor or 0.0
        if valor == 0:
            continue
        if p.pago:
            por_mes[p.mes]["pago"] += valor
        else:
            por_mes[p.mes]["nao_pago"] += valor

    recebimentos = {r.mes: r.valor for r in consulta_recebimentos.all() if r.valor}

    meses = sorted(set(por_mes.keys()) | set(recebimentos.keys()))
    return [
        EvolucaoPagamentoMensal(
            mes=mes,
            pago=por_mes[mes]["pago"],
            nao_pago=por_mes[mes]["nao_pago"],
            recebido=recebimentos.get(mes),
        )
        for mes in meses
    ]


@router.get("/evolucao-por-gasto", response_model=EvolucaoPorGastoOut)
def evolucao_por_gasto(
    data_inicio: Optional[str] = Query(None, description="YYYY-MM"),
    data_fim: Optional[str] = Query(None, description="YYYY-MM"),
    db: Session = Depends(get_db),
):
    gastos = db.query(GastoRecorrente).order_by(GastoRecorrente.ordem, GastoRecorrente.id).all()
    nomes_por_id = {g.id: g.nome for g in gastos}

    consulta = db.query(PagamentoMes)
    if data_inicio:
        consulta = consulta.filter(PagamentoMes.mes >= data_inicio)
    if data_fim:
        consulta = consulta.filter(PagamentoMes.mes <= data_fim)

    por_mes: dict[str, dict[str, float]] = defaultdict(dict)
    for p in consulta.all():
        if p.valor is None or p.gasto_id not in nomes_por_id:
            continue
        por_mes[p.mes][nomes_por_id[p.gasto_id]] = p.valor

    pontos = [
        PontoEvolucaoGasto(mes=mes, valores=valores) for mes, valores in sorted(por_mes.items())
    ]

    return EvolucaoPorGastoOut(nomes_gastos=[g.nome for g in gastos], pontos=pontos)


@router.get("/comparacao-anual", response_model=ComparacaoAnualOut)
def comparacao_anual(db: Session = Depends(get_db)):
    """Soma dos custos (pago + não pago) por mês do ano, um valor por ano — para comparar
    o mesmo mês entre anos diferentes (ex: Janeiro/24 x Janeiro/25 x Janeiro/26)."""
    por_mes_ano: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    anos_vistos = set()

    for p in db.query(PagamentoMes).all():
        valor = p.valor or 0.0
        if valor == 0 or "-" not in p.mes:
            continue
        ano, mes_num = p.mes.split("-")
        por_mes_ano[mes_num][ano] += valor
        anos_vistos.add(ano)

    anos = sorted(anos_vistos)
    pontos = [
        PontoComparacaoAnual(mes_num=mes_num, valores=dict(por_mes_ano.get(mes_num, {})))
        for mes_num in [f"{i:02d}" for i in range(1, 13)]
        if mes_num in por_mes_ano
    ]

    return ComparacaoAnualOut(anos=anos, pontos=pontos)


@router.post("/gastos", response_model=GastoRecorrenteOut)
def criar_gasto(payload: GastoRecorrenteEntrada, db: Session = Depends(get_db)):
    nome = payload.nome.strip()
    if not nome:
        raise HTTPException(400, "O nome do gasto não pode ser vazio.")

    maior_ordem = db.query(func.max(GastoRecorrente.ordem)).scalar() or 0
    gasto = GastoRecorrente(nome=nome, categoria=payload.categoria, ordem=maior_ordem + 1)
    db.add(gasto)
    db.commit()
    db.refresh(gasto)
    return gasto


@router.patch("/gastos/{gasto_id}", response_model=GastoRecorrenteOut)
def editar_gasto(gasto_id: int, payload: GastoRecorrenteEntrada, db: Session = Depends(get_db)):
    gasto = db.get(GastoRecorrente, gasto_id)
    if not gasto:
        raise HTTPException(404, "Gasto não encontrado.")

    nome = payload.nome.strip()
    if not nome:
        raise HTTPException(400, "O nome do gasto não pode ser vazio.")

    gasto.nome = nome
    gasto.categoria = payload.categoria
    db.commit()
    db.refresh(gasto)
    return gasto


@router.delete("/gastos/{gasto_id}")
def remover_gasto(gasto_id: int, db: Session = Depends(get_db)):
    gasto = db.get(GastoRecorrente, gasto_id)
    if not gasto:
        raise HTTPException(404, "Gasto não encontrado.")
    # Não apaga de verdade: só marca inativo, pra sumir dos meses daqui pra
    # frente sem derrubar o histórico de pagamento de meses anteriores (cada
    # mês é independente — ver listar_pagamentos_do_mes).
    gasto.ativo = False
    db.commit()
    return {"ok": True}


@router.put("/{gasto_id}", response_model=PagamentoMensalLinha)
def salvar_pagamento_mes(
    gasto_id: int,
    payload: PagamentoMesEntrada,
    mes: str = Query(..., description="YYYY-MM"),
    db: Session = Depends(get_db),
):
    gasto = db.get(GastoRecorrente, gasto_id)
    if not gasto:
        raise HTTPException(404, "Gasto não encontrado.")

    pagamento = (
        db.query(PagamentoMes)
        .filter(PagamentoMes.gasto_id == gasto_id, PagamentoMes.mes == mes)
        .first()
    )
    if pagamento:
        pagamento.valor = payload.valor
        pagamento.pago = payload.pago
    else:
        pagamento = PagamentoMes(gasto_id=gasto_id, mes=mes, valor=payload.valor, pago=payload.pago)
        db.add(pagamento)
    db.commit()

    return PagamentoMensalLinha(
        gasto_id=gasto.id,
        nome=gasto.nome,
        categoria=gasto.categoria,
        ordem=gasto.ordem,
        valor=pagamento.valor,
        pago=pagamento.pago,
    )
