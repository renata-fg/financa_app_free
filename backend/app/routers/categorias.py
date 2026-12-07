from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..categorias import grupo_padrao
from ..database import get_db
from ..models import Categoria, CategoriaGrupo, GastoRecorrente, MetaCategoria, Transacao
from ..schemas import (
    CategoriaEntrada,
    CategoriaOut,
    CategoriaGrupoEntrada,
    CategoriaGrupoOut,
    CategoriaDetalheOut,
    CategoriaAtualizacao,
)

router = APIRouter(prefix="/api/categorias", tags=["categorias"])


@router.get("", response_model=list[str])
def listar_categorias(db: Session = Depends(get_db)):
    linhas = db.query(Categoria).order_by(Categoria.id).all()
    return [c.nome for c in linhas]


@router.get("/detalhadas", response_model=list[CategoriaDetalheOut])
def listar_categorias_detalhadas(db: Session = Depends(get_db)):
    categorias = db.query(Categoria).order_by(Categoria.nome).all()
    contagem = dict(
        db.query(Transacao.categoria, func.count(Transacao.id))
        .group_by(Transacao.categoria)
        .all()
    )
    return [
        CategoriaDetalheOut(
            id=c.id,
            nome=c.nome,
            descricao=c.descricao,
            cor=c.cor,
            quantidade_transacoes=contagem.get(c.nome, 0),
        )
        for c in categorias
    ]


@router.post("", response_model=CategoriaOut)
def criar_categoria(payload: CategoriaEntrada, db: Session = Depends(get_db)):
    nome = payload.nome.strip()
    if not nome:
        raise HTTPException(400, "O nome da categoria não pode ser vazio.")

    existente = db.query(Categoria).filter(func.lower(Categoria.nome) == nome.lower()).first()
    if existente:
        return CategoriaOut(nome=existente.nome, criada=False)

    nova = Categoria(nome=nome)
    db.add(nova)
    db.add(CategoriaGrupo(categoria=nome, grupo=grupo_padrao(nome)))
    db.commit()
    return CategoriaOut(nome=nova.nome, criada=True)


@router.get("/grupos", response_model=list[CategoriaGrupoOut])
def listar_grupos(db: Session = Depends(get_db)):
    return db.query(CategoriaGrupo).order_by(CategoriaGrupo.categoria).all()


@router.put("/grupos/{categoria}", response_model=CategoriaGrupoOut)
def definir_grupo(categoria: str, payload: CategoriaGrupoEntrada, db: Session = Depends(get_db)):
    if payload.grupo not in ("essencial", "estilo_vida", "poupanca"):
        raise HTTPException(400, "Grupo inválido — use essencial, estilo_vida ou poupanca.")

    registro = db.query(CategoriaGrupo).filter(CategoriaGrupo.categoria == categoria).first()
    if registro:
        registro.grupo = payload.grupo
    else:
        registro = CategoriaGrupo(categoria=categoria, grupo=payload.grupo)
        db.add(registro)
    db.commit()
    db.refresh(registro)
    return registro


@router.patch("/{categoria_id}", response_model=CategoriaDetalheOut)
def atualizar_categoria(categoria_id: int, payload: CategoriaAtualizacao, db: Session = Depends(get_db)):
    categoria = db.get(Categoria, categoria_id)
    if not categoria:
        raise HTTPException(404, "Categoria não encontrada.")

    nome_antigo = categoria.nome
    novo_nome = None

    if payload.nome is not None:
        novo_nome = payload.nome.strip()
        if not novo_nome:
            raise HTTPException(400, "O nome da categoria não pode ser vazio.")
        existente = (
            db.query(Categoria)
            .filter(func.lower(Categoria.nome) == novo_nome.lower(), Categoria.id != categoria_id)
            .first()
        )
        if existente:
            raise HTTPException(400, "Já existe uma categoria com esse nome.")
        categoria.nome = novo_nome

    if payload.descricao is not None:
        categoria.descricao = payload.descricao.strip() or None

    if payload.cor is not None:
        categoria.cor = payload.cor.strip() or None

    # Renomear propaga pra todo lugar que guarda o nome da categoria como
    # texto solto (não há FK) — senão transações, gastos recorrentes e metas
    # antigas ficariam "órfãos" apontando pro nome antigo.
    if novo_nome and novo_nome != nome_antigo:
        db.query(Transacao).filter(Transacao.categoria == nome_antigo).update({"categoria": novo_nome})
        db.query(GastoRecorrente).filter(GastoRecorrente.categoria == nome_antigo).update(
            {"categoria": novo_nome}
        )
        db.query(MetaCategoria).filter(MetaCategoria.categoria == nome_antigo).update(
            {"categoria": novo_nome}
        )
        grupo = db.query(CategoriaGrupo).filter(CategoriaGrupo.categoria == nome_antigo).first()
        if grupo:
            grupo.categoria = novo_nome

    db.commit()
    db.refresh(categoria)

    quantidade = db.query(func.count(Transacao.id)).filter(Transacao.categoria == categoria.nome).scalar()
    return CategoriaDetalheOut(
        id=categoria.id,
        nome=categoria.nome,
        descricao=categoria.descricao,
        cor=categoria.cor,
        quantidade_transacoes=quantidade or 0,
    )


@router.delete("/{categoria_id}")
def remover_categoria(categoria_id: int, db: Session = Depends(get_db)):
    categoria = db.get(Categoria, categoria_id)
    if not categoria:
        raise HTTPException(404, "Categoria não encontrada.")

    db.query(CategoriaGrupo).filter(CategoriaGrupo.categoria == categoria.nome).delete()
    db.delete(categoria)
    db.commit()
    return {"ok": True}
