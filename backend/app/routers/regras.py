from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import RegraClassificacao
from ..schemas import RegraClassificacaoEntrada, RegraClassificacaoOut

router = APIRouter(prefix="/api/regras", tags=["regras"])


def _validar(dados: RegraClassificacaoEntrada):
    if not dados.texto.strip():
        raise HTTPException(400, "Informe o texto a buscar na descrição.")
    if not (dados.local or "").strip() and not (dados.apelido or "").strip() and not (dados.categoria or "").strip():
        raise HTTPException(400, "Preencha ao menos um campo (local, apelido ou categoria).")


@router.get("", response_model=list[RegraClassificacaoOut])
def listar_regras(db: Session = Depends(get_db)):
    return db.query(RegraClassificacao).order_by(RegraClassificacao.id).all()


@router.post("", response_model=RegraClassificacaoOut)
def criar_regra(dados: RegraClassificacaoEntrada, db: Session = Depends(get_db)):
    _validar(dados)
    regra = RegraClassificacao(
        texto=dados.texto.strip(),
        local=(dados.local or "").strip() or None,
        apelido=(dados.apelido or "").strip() or None,
        categoria=(dados.categoria or "").strip() or None,
    )
    db.add(regra)
    db.commit()
    db.refresh(regra)
    return regra


@router.patch("/{regra_id}", response_model=RegraClassificacaoOut)
def atualizar_regra(regra_id: int, dados: RegraClassificacaoEntrada, db: Session = Depends(get_db)):
    _validar(dados)
    regra = db.get(RegraClassificacao, regra_id)
    if not regra:
        raise HTTPException(404, "Regra não encontrada.")
    regra.texto = dados.texto.strip()
    regra.local = (dados.local or "").strip() or None
    regra.apelido = (dados.apelido or "").strip() or None
    regra.categoria = (dados.categoria or "").strip() or None
    db.commit()
    db.refresh(regra)
    return regra


@router.delete("/{regra_id}", status_code=204)
def remover_regra(regra_id: int, db: Session = Depends(get_db)):
    regra = db.get(RegraClassificacao, regra_id)
    if not regra:
        raise HTTPException(404, "Regra não encontrada.")
    db.delete(regra)
    db.commit()
