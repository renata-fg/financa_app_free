from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    DateTime,
    Text,
    Boolean,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


class Categoria(Base):
    __tablename__ = "categorias"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String, nullable=False, unique=True)
    descricao = Column(Text, nullable=True)
    cor = Column(String, nullable=True)  # hex, ex: "#7c3aed"


class CategoriaGrupo(Base):
    """Classificação de cada categoria no orçamento 50-30-20: essencial (gasto
    fixo/necessário), estilo_vida (gasto variável/cortável) ou poupanca (não
    conta como gasto — dinheiro investido/guardado ou renda)."""

    __tablename__ = "categoria_grupos"

    id = Column(Integer, primary_key=True, index=True)
    categoria = Column(String, nullable=False, unique=True)
    grupo = Column(String, nullable=False)  # "essencial" | "estilo_vida" | "poupanca"


class MetaCategoria(Base):
    """Meta de gasto por categoria, válida num período (mês início–fim)."""

    __tablename__ = "metas"

    id = Column(Integer, primary_key=True, index=True)
    categoria = Column(String, nullable=False)
    valor_limite = Column(Float, nullable=False)
    mes_inicio = Column(String, nullable=True)  # YYYY-MM; None = meta antiga, sem prazo definido
    mes_fim = Column(String, nullable=True)  # YYYY-MM
    tipo = Column(String, default="manual")  # "manual" | "smart"


class GastoRecorrente(Base):
    """Uma linha da lista de pagamentos mensais (ex: aluguel, plano de saúde)."""

    __tablename__ = "gastos_recorrentes"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String, nullable=False)
    categoria = Column(String, nullable=True)
    ordem = Column(Integer, default=0)
    # "Remover" um gasto não apaga o histórico — só marca como inativo, pra
    # sumir dos meses novos sem derrubar o que já foi pago em meses antigos
    # (cada mês fica independente: ver PagamentoMes).
    ativo = Column(Boolean, default=True, nullable=False)


class PagamentoMes(Base):
    """Valor e status de pago de um gasto recorrente num mês específico."""

    __tablename__ = "pagamentos_mes"
    __table_args__ = (UniqueConstraint("gasto_id", "mes", name="uq_pagamento_gasto_mes"),)

    id = Column(Integer, primary_key=True, index=True)
    gasto_id = Column(Integer, ForeignKey("gastos_recorrentes.id"), nullable=False)
    mes = Column(String, nullable=False)  # YYYY-MM
    valor = Column(Float, nullable=True)
    pago = Column(Boolean, default=False)


class RecebimentoMes(Base):
    """Valor total recebido num mês, usado como referência na tela de pagamentos mensais."""

    __tablename__ = "recebimentos_mes"

    id = Column(Integer, primary_key=True, index=True)
    mes = Column(String, nullable=False, unique=True)  # YYYY-MM
    valor = Column(Float, nullable=True)


class Fatura(Base):
    __tablename__ = "faturas"

    id = Column(Integer, primary_key=True, index=True)
    nome_arquivo = Column(String, nullable=False)
    # Nome do arquivo como foi enviado, nunca alterado — "nome_arquivo" pode
    # ser renomeado pelo usuário na tela de Enviar, então esse é o único jeito
    # de ainda saber qual PDF de verdade foi importado.
    nome_original = Column(String, nullable=True)
    caminho_arquivo = Column(String, nullable=False)
    enviado_em = Column(DateTime, default=datetime.utcnow)
    texto_extraido = Column(Text, nullable=True)
    status = Column(String, default="recebido")  # recebido | em_revisao | processado | erro
    erro = Column(Text, nullable=True)
    # Rascunho das linhas editadas na tela de revisão (JSON), salvo quando o
    # usuário clica em "Ver depois" em vez de "Salvar" — permite retomar a
    # edição de onde parou sem reprocessar o PDF nem gravar em `transacoes`.
    rascunho_transacoes = Column(Text, nullable=True)

    transacoes = relationship("Transacao", back_populates="fatura")


class Extrato(Base):
    __tablename__ = "extratos"

    id = Column(Integer, primary_key=True, index=True)
    nome_arquivo = Column(String, nullable=False)
    nome_original = Column(String, nullable=True)
    caminho_arquivo = Column(String, nullable=False)
    enviado_em = Column(DateTime, default=datetime.utcnow)
    texto_extraido = Column(Text, nullable=True)
    status = Column(String, default="recebido")  # recebido | em_revisao | processado | erro
    erro = Column(Text, nullable=True)
    rascunho_transacoes = Column(Text, nullable=True)

    transacoes = relationship("Transacao", back_populates="extrato")


class Transacao(Base):
    """Tabela unificada gerada a partir de faturas e extratos processados."""

    __tablename__ = "transacoes"

    id = Column(Integer, primary_key=True, index=True)
    origem = Column(String, nullable=False)  # "fatura" | "extrato"
    data = Column(String, nullable=True)  # texto bruto da data encontrada (ex: 12/05/2026)
    data_iso = Column(String, nullable=True)  # normalizada para YYYY-MM-DD, usada em ordenação/gráficos
    descricao = Column(String, nullable=False)
    # Nome original vindo da fatura/extrato — nunca editado. O apelido é um
    # rótulo opcional, definido na revisão, pra deixar a transação mais
    # legível sem perder o texto original como veio do banco.
    apelido = Column(String, nullable=True)
    # Local definido manualmente pelo usuário — tem prioridade sobre as
    # estimativas automáticas (cidade_fatura, nome do estabelecimento, nota).
    local = Column(String, nullable=True)
    categoria = Column(String, nullable=True)
    valor = Column(Float, nullable=True)
    parcela_atual = Column(Integer, nullable=True)  # ex: 8 em "parcela 8 de 10"
    parcela_total = Column(Integer, nullable=True)  # ex: 10 em "parcela 8 de 10"
    tipo = Column(String, nullable=True)  # None = normal; "pagamento_fatura" = abatimento/transferência, neutro
    categoria_banco = Column(String, nullable=True)  # categoria que o próprio banco já atribuiu na fatura (ex: "outros")
    cidade_fatura = Column(String, nullable=True)  # cidade/local da compra, extraído da fatura (ex: "SAO PAULO")
    criado_em = Column(DateTime, default=datetime.utcnow)

    fatura_id = Column(Integer, ForeignKey("faturas.id"), nullable=True)
    extrato_id = Column(Integer, ForeignKey("extratos.id"), nullable=True)

    fatura = relationship("Fatura", back_populates="transacoes")
    extrato = relationship("Extrato", back_populates="transacoes")
    # Contexto em texto livre sobre a transação — uma transação pode acumular
    # várias notas ao longo do tempo (ex: respostas diferentes do assistente
    # de perguntas), nunca sobrescrevendo a anterior.
    notas = relationship(
        "NotaTransacao", back_populates="transacao", order_by="NotaTransacao.criado_em",
        cascade="all, delete-orphan",
    )

    @property
    def nome_origem(self) -> str | None:
        """Nome do arquivo (fatura/extrato) de onde essa transação veio —
        exibido no lugar do genérico "fatura"/"extrato", e renomeável na
        página Enviar."""
        if self.fatura is not None:
            return self.fatura.nome_arquivo
        if self.extrato is not None:
            return self.extrato.nome_arquivo
        return None


class NotaTransacao(Base):
    """Uma nota de contexto em texto livre associada a uma transação —
    várias podem se acumular na mesma transação (ex: respostas diferentes do
    assistente de perguntas ao longo do tempo), nenhuma sobrescreve a outra."""

    __tablename__ = "notas_transacao"

    id = Column(Integer, primary_key=True, index=True)
    transacao_id = Column(Integer, ForeignKey("transacoes.id"), nullable=False)
    texto = Column(String, nullable=False)
    criado_em = Column(DateTime, default=datetime.utcnow)

    transacao = relationship("Transacao", back_populates="notas")


class RegraClassificacao(Base):
    """Regra do usuário pra preencher automaticamente apelido/local/categoria
    na revisão de faturas/extratos: "se a descrição contém [texto], então
    preenche [local/apelido/categoria]". Pelo menos um dos três precisa estar
    preenchido — regra sem nada pra aplicar não faz sentido."""

    __tablename__ = "regras_classificacao"

    id = Column(Integer, primary_key=True, index=True)
    texto = Column(String, nullable=False)  # trecho buscado na descrição (sem diferenciar maiúscula/acento)
    local = Column(String, nullable=True)
    apelido = Column(String, nullable=True)
    categoria = Column(String, nullable=True)
    criado_em = Column(DateTime, default=datetime.utcnow)


class SugestaoDispensada(Base):
    """Sugestão de economia que o usuário dispensou — a `chave` identifica a
    regra + categoria/estabelecimento + período (ex: "categoria_acima_media:
    Lazer:2026-01"), então uma nova ocorrência em outro mês volta a aparecer."""

    __tablename__ = "sugestoes_dispensadas"

    id = Column(Integer, primary_key=True, index=True)
    chave = Column(String, nullable=False, unique=True)
    criado_em = Column(DateTime, default=datetime.utcnow)
