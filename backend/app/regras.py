"""Regras do usuário: "se a descrição contém [texto], preenche [campo]" —
aplicadas na revisão de faturas/extratos, antes de qualquer heurística
automática (ex: sugerir_categoria), porque o usuário sabe mais sobre a
própria vida financeira do que qualquer regra genérica."""
from sqlalchemy.orm import Session

from .models import RegraClassificacao


def aplicar_regras(descricao: str, db: Session) -> dict:
    """Primeira regra cujo texto aparece na descrição (sem diferenciar
    maiúscula/minúscula) vence — devolve só os campos que ela define."""
    texto_descricao = (descricao or "").lower()
    regras = db.query(RegraClassificacao).order_by(RegraClassificacao.id).all()

    for regra in regras:
        if regra.texto.lower() in texto_descricao:
            resultado = {}
            if regra.local:
                resultado["local"] = regra.local
            if regra.apelido:
                resultado["apelido"] = regra.apelido
            if regra.categoria:
                resultado["categoria"] = regra.categoria
            if resultado:
                return resultado

    return {}
