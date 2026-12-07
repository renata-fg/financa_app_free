from collections import defaultdict
from datetime import date
from statistics import mean, pstdev
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..categorias import grupo_padrao, normalizar_estabelecimento
from ..database import get_db
from ..models import CategoriaGrupo, NotaTransacao, Transacao
from ..schemas import (
    TransacaoOut,
    TransacaoAtualizacao,
    TransacaoEdicaoEmMassa,
    NotaCriar,
    ResumoOut,
    TotalPorMes,
    TotalPorDia,
    TotalPorOrigem,
    TotalPorDescricao,
    TotalPorCategoria,
    PontoEvolucao,
    PontoEvolucaoCategoria,
    Distribuicao503020Out,
    EstabelecimentoRepetido,
    GastosRepetidosOut,
    AssinaturaItemOut,
    AssinaturasRecorrentesOut,
    GastoPorDiaSemana,
    GastosPorDiaSemanaOut,
    PadraoRecorrenciaOut,
)

router = APIRouter(prefix="/api", tags=["processar"])

DIAS_SEMANA_LABELS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]

CATEGORIAS_ASSINATURAS = {
    "assinaturas",
    "assinaturas / serviços",
    "assinaturas e servicos",
    "tarifas",
    "servicos",
    "streaming",
}


@router.get("/transacoes", response_model=list[TransacaoOut])
def listar_transacoes(db: Session = Depends(get_db)):
    return db.query(Transacao).order_by(Transacao.id.desc()).all()


# US-26: quantas ocorrências do mesmo estabelecimento são o mínimo pra sequer
# considerar um padrão — abaixo disso não há evidência (critério 5/6).
OCORRENCIAS_MINIMAS_PADRAO = 3


def _detectar_padroes_recorrencia(transacoes: list[Transacao]) -> list[PadraoRecorrenciaOut]:
    """Agrupa despesas pelo nome normalizado do estabelecimento e sinaliza como
    "possível recorrência" só quando valor e intervalo entre datas são
    regulares o bastante — nunca afirma que é assinatura/cobrança fixa, e
    padrões com variação alta demais ficam de fora (baixa confiança = oculto)."""
    por_estabelecimento: dict[str, list[Transacao]] = defaultdict(list)
    for t in transacoes:
        if (t.valor or 0.0) >= 0 or not t.data_iso:
            continue
        nome = normalizar_estabelecimento(t.apelido or t.descricao)
        por_estabelecimento[nome].append(t)

    padroes = []
    for nome, itens in por_estabelecimento.items():
        if len(itens) < OCORRENCIAS_MINIMAS_PADRAO:
            continue

        itens_ordenados = sorted(itens, key=lambda t: t.data_iso)
        valores = [-(t.valor or 0.0) for t in itens_ordenados]
        media_valor = mean(valores)
        if media_valor <= 0:
            continue
        variacao_valor = (pstdev(valores) / media_valor) if len(valores) > 1 else 0.0

        try:
            datas = [date.fromisoformat(t.data_iso[:10]) for t in itens_ordenados]
        except ValueError:
            continue
        intervalos = [(b - a).days for a, b in zip(datas, datas[1:])]
        intervalos = [i for i in intervalos if i > 0]
        if not intervalos:
            continue
        media_intervalo = mean(intervalos)
        variacao_intervalo = (pstdev(intervalos) / media_intervalo) if len(intervalos) > 1 else 0.0

        if variacao_valor <= 0.2 and variacao_intervalo <= 0.3:
            confianca = "alta"
        elif variacao_valor <= 0.4 and variacao_intervalo <= 0.5:
            confianca = "media"
        else:
            continue  # critério 6: confiança baixa — não exibe, fica inconclusivo

        # Critério 4: só estima frequência com dados suficientes (2+ intervalos).
        frequencia_estimada = f"a cada ~{round(media_intervalo)} dias" if len(intervalos) >= 2 else None

        padroes.append(
            PadraoRecorrenciaOut(
                chave=nome,
                nome=nome,
                confianca=confianca,
                frequencia_estimada=frequencia_estimada,
                quantidade_ocorrencias=len(itens_ordenados),
                valor_medio=round(media_valor, 2),
                transacao_ids=[t.id for t in itens_ordenados],
            )
        )

    padroes.sort(key=lambda p: (p.confianca == "alta", p.quantidade_ocorrencias), reverse=True)
    return padroes


@router.get("/transacoes/recorrencias", response_model=list[PadraoRecorrenciaOut])
def listar_recorrencias(db: Session = Depends(get_db)):
    """US-26: possíveis recorrências — nunca altera categoria/dados da
    transação (critério 7), só sinaliza o padrão identificado."""
    transacoes = (
        db.query(Transacao)
        .filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))
        .all()
    )
    return _detectar_padroes_recorrencia(transacoes)


@router.patch("/transacoes/bulk", response_model=list[TransacaoOut])
def atualizar_transacoes_em_massa(dados: TransacaoEdicaoEmMassa, db: Session = Depends(get_db)):
    """Edição em massa do Histórico — aplica categoria, descrição, apelido,
    data e/ou local a várias transações selecionadas de uma vez (o mesmo
    valor pra todas). Pelo menos um campo precisa vir preenchido, senão não
    há nada pra mudar."""
    if not dados.ids:
        raise HTTPException(400, "Selecione ao menos uma transação.")
    campos_enviados = (
        dados.categoria,
        dados.descricao,
        dados.apelido,
        dados.data_iso,
        dados.local,
    )
    if all(campo is None for campo in campos_enviados):
        raise HTTPException(400, "Informe ao menos um campo a aplicar.")
    if dados.descricao is not None and not dados.descricao.strip():
        raise HTTPException(400, "A descrição não pode ser vazia.")
    if dados.data_iso is not None and not dados.data_iso.strip():
        raise HTTPException(400, "A data não pode ser vazia.")

    transacoes = db.query(Transacao).filter(Transacao.id.in_(dados.ids)).all()
    if not transacoes:
        raise HTTPException(404, "Nenhuma das transações selecionadas foi encontrada.")

    for t in transacoes:
        if dados.categoria is not None:
            t.categoria = dados.categoria or None
        if dados.descricao is not None:
            t.descricao = dados.descricao.strip()
        if dados.apelido is not None:
            t.apelido = dados.apelido.strip() or None
        if dados.data_iso is not None:
            t.data_iso = dados.data_iso.strip()
            ano, mes, dia = dados.data_iso.strip().split("-")
            t.data = f"{dia}/{mes}/{ano}"
        if dados.local is not None:
            t.local = dados.local.strip() or None

    db.commit()
    for t in transacoes:
        db.refresh(t)

    # Mantém a mesma ordem dos ids pedidos, pra facilitar conferência no front.
    por_id = {t.id: t for t in transacoes}
    return [por_id[i] for i in dados.ids if i in por_id]


@router.patch("/transacoes/{transacao_id}", response_model=TransacaoOut)
def atualizar_transacao(
    transacao_id: int, dados: TransacaoAtualizacao, db: Session = Depends(get_db)
):
    transacao = db.query(Transacao).filter(Transacao.id == transacao_id).first()
    if not transacao:
        raise HTTPException(status_code=404, detail="Transação não encontrada.")

    if dados.data_iso is not None:
        transacao.data_iso = dados.data_iso or None
        if dados.data_iso:
            ano, mes, dia = dados.data_iso.split("-")
            transacao.data = f"{dia}/{mes}/{ano}"
    if dados.descricao is not None:
        transacao.descricao = dados.descricao
    if dados.categoria is not None:
        transacao.categoria = dados.categoria or None
    if dados.valor is not None:
        transacao.valor = dados.valor
    # tipo e parcela são sempre enviados pelo form de edição (mesmo como null,
    # pra "limpar" a classificação/parcela), diferente dos campos acima que só
    # atualizam quando vêm preenchidos.
    transacao.apelido = dados.apelido
    transacao.local = dados.local
    transacao.tipo = dados.tipo
    transacao.parcela_atual = dados.parcela_atual
    transacao.parcela_total = dados.parcela_total

    db.commit()
    db.refresh(transacao)
    return transacao


@router.post("/transacoes/{transacao_id}/notas", response_model=TransacaoOut)
def adicionar_nota(transacao_id: int, dados: NotaCriar, db: Session = Depends(get_db)):
    """Nota avulsa, adicionada direto na transação (fora do fluxo de
    perguntas) — útil pra registrar contexto na hora, sem depender de uma
    pergunta ter sido gerada pro padrão dessa transação."""
    transacao = db.query(Transacao).filter(Transacao.id == transacao_id).first()
    if not transacao:
        raise HTTPException(status_code=404, detail="Transação não encontrada.")

    texto = dados.texto.strip()
    if not texto:
        raise HTTPException(status_code=400, detail="A nota não pode ser vazia.")

    db.add(NotaTransacao(transacao_id=transacao_id, texto=texto))
    db.commit()
    db.refresh(transacao)
    return transacao


@router.delete("/transacoes/{transacao_id}/notas/{nota_id}", response_model=TransacaoOut)
def remover_nota(transacao_id: int, nota_id: int, db: Session = Depends(get_db)):
    transacao = db.query(Transacao).filter(Transacao.id == transacao_id).first()
    if not transacao:
        raise HTTPException(status_code=404, detail="Transação não encontrada.")

    nota = (
        db.query(NotaTransacao)
        .filter(NotaTransacao.id == nota_id, NotaTransacao.transacao_id == transacao_id)
        .first()
    )
    if not nota:
        raise HTTPException(status_code=404, detail="Nota não encontrada.")

    db.delete(nota)
    db.commit()
    db.refresh(transacao)
    return transacao


@router.delete("/transacoes/{transacao_id}", status_code=204)
def remover_transacao(transacao_id: int, db: Session = Depends(get_db)):
    transacao = db.query(Transacao).filter(Transacao.id == transacao_id).first()
    if not transacao:
        raise HTTPException(status_code=404, detail="Transação não encontrada.")
    db.delete(transacao)
    db.commit()


@router.get("/resumo", response_model=ResumoOut)
def resumo(
    data_inicio: Optional[str] = Query(None, description="YYYY-MM-DD"),
    data_fim: Optional[str] = Query(None, description="YYYY-MM-DD"),
    origem: Optional[str] = Query(None, description="fatura | extrato"),
    categoria: Optional[str] = Query(None),
    tipo: Optional[str] = Query(None, description="entrada | saida"),
    db: Session = Depends(get_db),
):
    consulta = db.query(Transacao)
    if data_inicio:
        consulta = consulta.filter(Transacao.data_iso >= data_inicio)
    if data_fim:
        consulta = consulta.filter(Transacao.data_iso <= data_fim)
    if origem:
        consulta = consulta.filter(Transacao.origem == origem)
    if categoria:
        consulta = consulta.filter(Transacao.categoria == categoria)
    if tipo == "entrada":
        consulta = consulta.filter(Transacao.valor >= 0)
    elif tipo == "saida":
        consulta = consulta.filter(Transacao.valor < 0)
    # Pagamento da própria fatura de cartão é abatimento/transferência, não
    # renda nem gasto novo — nunca entra nos totais de entradas/saídas.
    consulta = consulta.filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))
    transacoes = consulta.all()

    total_entradas = 0.0
    total_saidas = 0.0
    por_mes: dict[str, dict[str, float]] = defaultdict(lambda: {"entradas": 0.0, "saidas": 0.0})
    por_dia: dict[str, dict[str, float]] = defaultdict(lambda: {"entradas": 0.0, "saidas": 0.0})
    por_origem: dict[str, dict[str, float]] = defaultdict(lambda: {"total": 0.0, "quantidade": 0})
    por_descricao: dict[str, dict[str, float]] = defaultdict(lambda: {"total": 0.0, "quantidade": 0})
    por_categoria: dict[str, dict[str, float]] = defaultdict(lambda: {"total": 0.0, "quantidade": 0})

    for t in transacoes:
        valor = t.valor or 0.0
        if valor >= 0:
            total_entradas += valor
        else:
            total_saidas += -valor

        mes = t.data_iso[:7] if t.data_iso else "sem-data"
        if valor >= 0:
            por_mes[mes]["entradas"] += valor
        else:
            por_mes[mes]["saidas"] += -valor

        dia = t.data_iso if t.data_iso else "sem-data"
        if valor >= 0:
            por_dia[dia]["entradas"] += valor
        else:
            por_dia[dia]["saidas"] += -valor

        por_origem[t.origem]["total"] += valor
        por_origem[t.origem]["quantidade"] += 1

        if valor < 0:
            por_descricao[t.descricao]["total"] += -valor
            por_descricao[t.descricao]["quantidade"] += 1

            cat = t.categoria or "Sem categoria"
            por_categoria[cat]["total"] += -valor
            por_categoria[cat]["quantidade"] += 1

    lista_por_mes = [
        TotalPorMes(mes=mes, entradas=v["entradas"], saidas=v["saidas"])
        for mes, v in sorted(por_mes.items())
    ]
    lista_por_dia = [
        TotalPorDia(dia=dia, entradas=v["entradas"], saidas=v["saidas"])
        for dia, v in sorted(por_dia.items())
        if dia != "sem-data"
    ]
    lista_por_origem = [
        TotalPorOrigem(origem=origem, total=v["total"], quantidade=int(v["quantidade"]))
        for origem, v in sorted(por_origem.items())
    ]
    top_descricoes = sorted(
        (
            TotalPorDescricao(descricao=desc, total=v["total"], quantidade=int(v["quantidade"]))
            for desc, v in por_descricao.items()
        ),
        key=lambda x: x.total,
        reverse=True,
    )[:8]

    lista_por_categoria = sorted(
        (
            TotalPorCategoria(categoria=cat, total=v["total"], quantidade=int(v["quantidade"]))
            for cat, v in por_categoria.items()
        ),
        key=lambda x: x.total,
        reverse=True,
    )

    categorias_evolucao = [c.categoria for c in lista_por_categoria]

    por_mes_categoria: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    for t in transacoes:
        valor = t.valor or 0.0
        if valor >= 0:
            continue
        mes = t.data_iso[:7] if t.data_iso else "sem-data"
        cat = t.categoria or "Sem categoria"
        por_mes_categoria[mes][cat] += -valor

    evolucao_categorias = [
        PontoEvolucaoCategoria(mes=mes, categorias=dict(valores))
        for mes, valores in sorted(por_mes_categoria.items())
    ]

    saldo_acumulado = 0.0
    evolucao_saldo = []
    for item in lista_por_mes:
        saldo_mes = item.entradas - item.saidas
        saldo_acumulado += saldo_mes
        evolucao_saldo.append(
            PontoEvolucao(mes=item.mes, saldo_mes=saldo_mes, saldo_acumulado=saldo_acumulado)
        )

    return ResumoOut(
        total_entradas=total_entradas,
        total_saidas=total_saidas,
        saldo=total_entradas - total_saidas,
        quantidade_transacoes=len(transacoes),
        por_mes=lista_por_mes,
        por_dia=lista_por_dia,
        por_origem=lista_por_origem,
        top_descricoes=top_descricoes,
        por_categoria=lista_por_categoria,
        evolucao_saldo=evolucao_saldo,
        evolucao_categorias=evolucao_categorias,
        categorias_evolucao=categorias_evolucao,
    )


@router.get("/resumo/50-30-20", response_model=Distribuicao503020Out)
def distribuicao_50_30_20(
    data_inicio: Optional[str] = Query(None, description="YYYY-MM-DD"),
    data_fim: Optional[str] = Query(None, description="YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    """Orçamento 50-30-20: quanto da renda foi pra gastos essenciais/fixos,
    quanto pra estilo de vida/variável, e quanto sobrou (poupança — tudo que
    não foi classificado como gasto essencial nem de estilo de vida)."""
    consulta = db.query(Transacao)
    if data_inicio:
        consulta = consulta.filter(Transacao.data_iso >= data_inicio)
    if data_fim:
        consulta = consulta.filter(Transacao.data_iso <= data_fim)
    consulta = consulta.filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))
    transacoes = consulta.all()

    grupos_por_categoria = {g.categoria: g.grupo for g in db.query(CategoriaGrupo).all()}

    total_entradas = 0.0
    essencial_valor = 0.0
    estilo_vida_valor = 0.0
    for t in transacoes:
        valor = t.valor or 0.0
        if valor >= 0:
            total_entradas += valor
            continue

        categoria = t.categoria or "Outros"
        grupo = grupos_por_categoria.get(categoria) or grupo_padrao(categoria)
        if grupo == "essencial":
            essencial_valor += -valor
        elif grupo == "estilo_vida":
            estilo_vida_valor += -valor
        # grupo == "poupanca": não conta como gasto, fica fora da soma (vira
        # parte do "sobrou" calculado abaixo).

    poupanca_valor = total_entradas - essencial_valor - estilo_vida_valor

    def percentual(valor: float) -> float:
        return (valor / total_entradas * 100) if total_entradas > 0 else 0.0

    meta_poupanca_valor = total_entradas * 0.20
    valor_a_cortar = max(0.0, min(estilo_vida_valor, meta_poupanca_valor - poupanca_valor))

    return Distribuicao503020Out(
        total_entradas=total_entradas,
        essencial_valor=essencial_valor,
        essencial_percentual=percentual(essencial_valor),
        estilo_vida_valor=estilo_vida_valor,
        estilo_vida_percentual=percentual(estilo_vida_valor),
        poupanca_valor=poupanca_valor,
        poupanca_percentual=percentual(poupanca_valor),
        valor_a_cortar=valor_a_cortar,
    )


@router.get("/resumo/gastos-por-dia-semana", response_model=GastosPorDiaSemanaOut)
def gastos_por_dia_semana(
    data_inicio: Optional[str] = Query(None, description="YYYY-MM-DD"),
    data_fim: Optional[str] = Query(None, description="YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    """Em quais dias da semana os gastos variáveis (não fixos) se concentram —
    ajuda a identificar padrões de consumo por impulso, tipo picos de
    delivery/lazer na sexta/sábado, pra quem quer se planejar melhor."""
    consulta = db.query(Transacao).filter(Transacao.valor < 0).filter(Transacao.data_iso.isnot(None))
    if data_inicio:
        consulta = consulta.filter(Transacao.data_iso >= data_inicio)
    if data_fim:
        consulta = consulta.filter(Transacao.data_iso <= data_fim)
    consulta = consulta.filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))

    grupos_por_categoria = {g.categoria: g.grupo for g in db.query(CategoriaGrupo).all()}

    totais_por_dia: dict[int, float] = defaultdict(float)
    por_dia_categoria: dict[int, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    total_variavel = 0.0

    for t in consulta.all():
        categoria = t.categoria or "Outros"
        grupo = grupos_por_categoria.get(categoria) or grupo_padrao(categoria)
        if grupo != "estilo_vida":
            continue  # só gastos variáveis — exclui fixos (essencial) e poupança

        try:
            dia_semana = date.fromisoformat(t.data_iso[:10]).weekday()
        except ValueError:
            continue

        valor = -(t.valor or 0.0)
        totais_por_dia[dia_semana] += valor
        por_dia_categoria[dia_semana][categoria] += valor
        total_variavel += valor

    dias = [
        GastoPorDiaSemana(
            dia_semana=i,
            dia_label=DIAS_SEMANA_LABELS[i],
            total=totais_por_dia.get(i, 0.0),
            percentual=(totais_por_dia.get(i, 0.0) / total_variavel * 100) if total_variavel > 0 else 0.0,
        )
        for i in range(7)
    ]

    dia_destaque = None
    categoria_destaque = None
    percentual_destaque = 0.0
    insight = None
    if total_variavel > 0:
        melhor = max(dias, key=lambda d: d.total)
        if melhor.total > 0:
            dia_destaque = melhor.dia_label
            percentual_destaque = melhor.percentual
            categorias_do_dia = por_dia_categoria[melhor.dia_semana]
            if categorias_do_dia:
                categoria_destaque = max(categorias_do_dia.items(), key=lambda item: item[1])[0]
            insight = (
                f"{dia_destaque} concentra {percentual_destaque:.0f}% dos seus gastos variáveis"
                + (f" — principalmente em {categoria_destaque}" if categoria_destaque else "")
                + "."
            )

    return GastosPorDiaSemanaOut(
        total_variavel=total_variavel,
        dias=dias,
        dia_destaque=dia_destaque,
        categoria_destaque=categoria_destaque,
        percentual_destaque=percentual_destaque,
        insight=insight,
    )


@router.get("/resumo/gastos-repetidos", response_model=GastosRepetidosOut)
def gastos_repetidos(
    data_inicio: Optional[str] = Query(None, description="YYYY-MM-DD"),
    data_fim: Optional[str] = Query(None, description="YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    """Radar de gastos formiguinha: agrupa as compras pelo nome normalizado do
    estabelecimento (unificando variações como "UBER *TRIP"/"UBER *PENDING")
    e retorna os 5 estabelecimentos com mais compras repetidas no período —
    o objetivo não é achar o maior gasto único, é mostrar o efeito acumulado
    de várias compras pequenas no mesmo lugar."""
    consulta = db.query(Transacao).filter(Transacao.valor < 0)
    if data_inicio:
        consulta = consulta.filter(Transacao.data_iso >= data_inicio)
    if data_fim:
        consulta = consulta.filter(Transacao.data_iso <= data_fim)
    consulta = consulta.filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))

    agrupado: dict[str, dict[str, float]] = defaultdict(lambda: {"quantidade": 0, "valor_total": 0.0})
    for t in consulta.all():
        nome = normalizar_estabelecimento(t.apelido or t.descricao)
        agrupado[nome]["quantidade"] += 1
        agrupado[nome]["valor_total"] += -(t.valor or 0.0)

    itens = [
        EstabelecimentoRepetido(
            nome=nome,
            quantidade=int(dados["quantidade"]),
            valor_total=dados["valor_total"],
            ticket_medio=dados["valor_total"] / dados["quantidade"],
        )
        for nome, dados in agrupado.items()
        if dados["quantidade"] >= 2
    ]
    itens.sort(key=lambda i: (i.quantidade, i.valor_total), reverse=True)

    return GastosRepetidosOut(itens=itens[:5])


@router.get("/resumo/assinaturas-recorrentes", response_model=AssinaturasRecorrentesOut)
def assinaturas_recorrentes(
    data_inicio: Optional[str] = Query(None, description="YYYY-MM-DD"),
    data_fim: Optional[str] = Query(None, description="YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    """US-23: Detecta assinaturas, serviços recorrentes e tarifas.
    Calcula o valor médio mensal e projeta o custo anualizado (x 12).
    """
    consulta = db.query(Transacao).filter(Transacao.valor < 0)
    if data_inicio:
        consulta = consulta.filter(Transacao.data_iso >= data_inicio)
    if data_fim:
        consulta = consulta.filter(Transacao.data_iso <= data_fim)
    consulta = consulta.filter(or_(Transacao.tipo.is_(None), Transacao.tipo != "pagamento_fatura"))
    transacoes = consulta.all()

    por_estabelecimento: dict[str, dict] = defaultdict(
        lambda: {"meses": set(), "valores": [], "categorias": defaultdict(int)}
    )

    for t in transacoes:
        nome = normalizar_estabelecimento(t.apelido or t.descricao)
        mes = t.data_iso[:7] if t.data_iso else "sem-data"
        valor = -(t.valor or 0.0)
        cat = (t.categoria or "Outros").strip()

        por_estabelecimento[nome]["meses"].add(mes)
        por_estabelecimento[nome]["valores"].append(valor)
        por_estabelecimento[nome]["categorias"][cat] += 1

    itens: list[AssinaturaItemOut] = []

    for nome, dados in por_estabelecimento.items():
        qtd_meses = len(dados["meses"])
        qtd_cobrancas = len(dados["valores"])
        cat_principal = max(dados["categorias"].items(), key=lambda x: x[1])[0]
        cat_lower = cat_principal.lower()

        e_categoria_alvo = any(alvo in cat_lower for alvo in CATEGORIAS_ASSINATURAS)
        e_recorrente = e_categoria_alvo or (qtd_meses >= 2 and qtd_cobrancas >= 2)

        if e_recorrente:
            valor_mensal_medio = sum(dados["valores"]) / max(qtd_meses, 1)
            valor_anual_projetado = valor_mensal_medio * 12

            itens.append(
                AssinaturaItemOut(
                    nome=nome,
                    categoria=cat_principal,
                    valor_mensal=round(valor_mensal_medio, 2),
                    valor_anual=round(valor_anual_projetado, 2),
                    meses_detectados=qtd_meses,
                )
            )

    itens.sort(key=lambda x: x.valor_anual, reverse=True)

    total_mensal = sum(i.valor_mensal for i in itens)
    total_anual = total_mensal * 12

    return AssinaturasRecorrentesOut(
        total_mensal=round(total_mensal, 2),
        total_anual=round(total_anual, 2),
        itens=itens,
    )