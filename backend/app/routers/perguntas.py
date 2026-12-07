from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..categorias import sugerir_categoria
from ..database import get_db
from ..models import Categoria, NotaTransacao, SugestaoDispensada, Transacao
from ..perguntas import detectar_perguntas
from ..schemas import PerguntaDispensar, PerguntaResposta, PerguntasOut

router = APIRouter(prefix="/api/perguntas", tags=["perguntas"])


def _sugerir_categoria_da_resposta(db: Session, resposta: str, apelido: str) -> str | None:
    """Tenta achar uma categoria pra aplicar junto com o apelido, a partir do
    que o usuário escreveu — primeiro olhando se o nome de uma categoria que
    ele já tem aparece no texto (ex: resposta menciona "artesanato" e existe
    uma categoria "Artesanato"), senão caindo pras palavras-chave padrão (ex:
    "psicóloga" -> Saúde). Nunca sugere nada se não achar uma pista clara."""
    texto = f"{resposta} {apelido}".lower()

    for categoria in db.query(Categoria).all():
        if categoria.nome.lower() in texto:
            return categoria.nome

    sugestao = sugerir_categoria(texto)
    return sugestao if sugestao != "Outros" else None


@router.get("", response_model=PerguntasOut)
def listar_perguntas(db: Session = Depends(get_db)):
    return PerguntasOut(itens=detectar_perguntas(db))


@router.post("/responder")
def responder_pergunta(payload: PerguntaResposta, db: Session = Depends(get_db)):
    resposta = payload.resposta.strip()
    if not resposta:
        raise HTTPException(400, "A resposta não pode ser vazia.")

    for decisao in payload.decisoes:
        transacao = db.get(Transacao, decisao.id)
        if not transacao:
            continue
        db.add(NotaTransacao(transacao_id=transacao.id, texto=resposta))
        if decisao.aceitar:
            apelido = (decisao.apelido or payload.apelido or "").strip() or resposta
            transacao.apelido = apelido
            categoria_sugerida = _sugerir_categoria_da_resposta(db, resposta, apelido)
            if categoria_sugerida:
                transacao.categoria = categoria_sugerida

    if not db.query(SugestaoDispensada).filter(SugestaoDispensada.chave == payload.chave).first():
        db.add(SugestaoDispensada(chave=payload.chave))

    db.commit()
    return {"ok": True}


@router.post("/dispensar")
def dispensar_pergunta(payload: PerguntaDispensar, db: Session = Depends(get_db)):
    if not db.query(SugestaoDispensada).filter(SugestaoDispensada.chave == payload.chave).first():
        db.add(SugestaoDispensada(chave=payload.chave))
        db.commit()
    return {"ok": True}
