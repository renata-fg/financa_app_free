from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class CategoriaEntrada(BaseModel):
    nome: str


class CategoriaOut(BaseModel):
    nome: str
    criada: bool


class CategoriaDetalheOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    descricao: Optional[str] = None
    cor: Optional[str] = None
    quantidade_transacoes: int = 0


class CategoriaAtualizacao(BaseModel):
    nome: Optional[str] = None
    descricao: Optional[str] = None
    cor: Optional[str] = None


class CategoriaGrupoEntrada(BaseModel):
    grupo: str  # "essencial" | "estilo_vida" | "poupanca"


class CategoriaGrupoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    categoria: str
    grupo: str


class MetaEntrada(BaseModel):
    categoria: str
    valor_limite: float
    mes_inicio: str  # YYYY-MM
    mes_fim: str  # YYYY-MM
    tipo: str = "manual"  # "manual" | "smart"


class MetaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    categoria: str
    valor_limite: float
    mes_inicio: Optional[str] = None
    mes_fim: Optional[str] = None
    tipo: str = "manual"


class MetaProgresso(BaseModel):
    id: int
    categoria: str
    valor_limite: float
    mes_inicio: Optional[str] = None
    mes_fim: Optional[str] = None
    tipo: str = "manual"
    gasto: float
    percentual: float
    status: str  # "ativa" | "futura" | "encerrada"


class MesGastoCategoria(BaseModel):
    mes: str
    gasto: float


class MetaSugestao(BaseModel):
    categoria: str
    valor_sugerido: Optional[float] = None
    media_mensal: Optional[float] = None
    numero_meses_periodo: int = 0
    valor_projetado: Optional[float] = None  # média projetada sem corte de economia
    percentual_economia: float = 0.0
    meses_historico: list[MesGastoCategoria] = []


class GastoRecorrenteEntrada(BaseModel):
    nome: str
    categoria: Optional[str] = None


class GastoRecorrenteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    categoria: Optional[str] = None
    ordem: int
    ativo: bool = True


class PagamentoMesEntrada(BaseModel):
    valor: Optional[float] = None
    pago: bool = False


class PagamentoMensalLinha(BaseModel):
    gasto_id: int
    nome: str
    categoria: Optional[str] = None
    ordem: int
    valor: Optional[float] = None
    pago: bool = False
    valor_extrato: Optional[float] = None
    transacoes_extrato: int = 0


class RecebimentoMesEntrada(BaseModel):
    valor: Optional[float] = None


class RecebimentoMesOut(BaseModel):
    mes: str
    valor: Optional[float] = None
    valor_extrato: Optional[float] = None
    transacoes_extrato: int = 0


class EvolucaoPagamentoMensal(BaseModel):
    mes: str
    pago: float
    nao_pago: float
    recebido: Optional[float] = None


class PontoEvolucaoGasto(BaseModel):
    mes: str
    valores: dict[str, float]


class EvolucaoPorGastoOut(BaseModel):
    nomes_gastos: list[str]
    pontos: list[PontoEvolucaoGasto]


class PontoComparacaoAnual(BaseModel):
    mes_num: str  # "01".."12"
    valores: dict[str, float]  # ano -> total


class ComparacaoAnualOut(BaseModel):
    anos: list[str]
    pontos: list[PontoComparacaoAnual]


class ArquivoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome_arquivo: str
    nome_original: Optional[str] = None
    enviado_em: datetime
    status: str
    erro: Optional[str] = None


class ArquivoDetalheOut(ArquivoOut):
    origem: str
    quantidade_transacoes: int


class ArquivoRenomear(BaseModel):
    nome_arquivo: str


class NotaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    texto: str
    criado_em: datetime


class TransacaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    origem: str
    nome_origem: Optional[str] = None  # nome do arquivo (fatura/extrato) de onde veio
    data: Optional[str] = None
    data_iso: Optional[str] = None
    descricao: str
    apelido: Optional[str] = None
    local: Optional[str] = None
    # Uma transação pode acumular várias notas ao longo do tempo (ex: respostas
    # diferentes do assistente de perguntas) — nunca uma sobrescreve a outra.
    notas: list[NotaOut] = []
    categoria: Optional[str] = None
    valor: Optional[float] = None
    parcela_atual: Optional[int] = None
    parcela_total: Optional[int] = None
    tipo: Optional[str] = None  # None | "pagamento_fatura"
    categoria_banco: Optional[str] = None
    cidade_fatura: Optional[str] = None
    fatura_id: Optional[int] = None
    extrato_id: Optional[int] = None


class NotaCriar(BaseModel):
    texto: str


class TransacaoAtualizacao(BaseModel):
    """Edição pontual de uma transação já salva (aba Histórico)."""

    data_iso: Optional[str] = None
    descricao: Optional[str] = None
    apelido: Optional[str] = None
    local: Optional[str] = None  # sempre enviado, igual o apelido — pode "limpar" de volta pro vazio
    categoria: Optional[str] = None
    valor: Optional[float] = None
    tipo: Optional[str] = None  # None | "pagamento_fatura" — sempre enviado, pode "limpar" de volta pra normal
    parcela_atual: Optional[int] = None
    parcela_total: Optional[int] = None


class TransacaoEdicaoEmMassa(BaseModel):
    """Edição em massa (Histórico) — só os campos enviados (não-None) são
    aplicados a todas as transações em `ids`; os demais ficam como estavam."""

    ids: list[int]
    categoria: Optional[str] = None
    descricao: Optional[str] = None
    apelido: Optional[str] = None
    data_iso: Optional[str] = None
    local: Optional[str] = None

class TransacaoEdicao(BaseModel):
    """Linha editável usada tanto na pré-visualização quanto ao salvar."""

    data: Optional[str] = None
    data_iso: Optional[str] = None
    descricao: str
    apelido: Optional[str] = None
    local: Optional[str] = None
    categoria: Optional[str] = None
    valor: float
    parcela_atual: Optional[int] = None
    parcela_total: Optional[int] = None
    tipo: Optional[str] = None  # None | "pagamento_fatura"
    categoria_banco: Optional[str] = None
    cidade_fatura: Optional[str] = None


class RevisaoOut(BaseModel):
    nome_arquivo: str
    status: str
    transacoes: list[TransacaoEdicao]


class TotalPorMes(BaseModel):
    mes: str
    entradas: float
    saidas: float


class TotalPorDia(BaseModel):
    dia: str  # YYYY-MM-DD
    entradas: float
    saidas: float


class TotalPorOrigem(BaseModel):
    origem: str
    total: float
    quantidade: int


class TotalPorDescricao(BaseModel):
    descricao: str
    total: float
    quantidade: int


class TotalPorCategoria(BaseModel):
    categoria: str
    total: float
    quantidade: int


class PontoEvolucao(BaseModel):
    mes: str
    saldo_mes: float
    saldo_acumulado: float


class PontoEvolucaoCategoria(BaseModel):
    mes: str
    categorias: dict[str, float]


class ResumoOut(BaseModel):
    total_entradas: float
    total_saidas: float
    saldo: float
    quantidade_transacoes: int
    por_mes: list[TotalPorMes]
    por_dia: list[TotalPorDia]
    por_origem: list[TotalPorOrigem]
    top_descricoes: list[TotalPorDescricao]
    por_categoria: list[TotalPorCategoria]
    evolucao_saldo: list[PontoEvolucao]
    evolucao_categorias: list[PontoEvolucaoCategoria]
    categorias_evolucao: list[str]


class Distribuicao503020Out(BaseModel):
    total_entradas: float
    essencial_valor: float
    essencial_percentual: float
    estilo_vida_valor: float
    estilo_vida_percentual: float
    poupanca_valor: float
    poupanca_percentual: float
    meta_essencial: float = 50.0
    meta_estilo_vida: float = 30.0
    meta_poupanca: float = 20.0
    valor_a_cortar: float  # quanto cortar de estilo de vida pra bater 20% de poupança (0 se já bate)


class EstabelecimentoRepetido(BaseModel):
    nome: str
    quantidade: int
    valor_total: float
    ticket_medio: float


class GastosRepetidosOut(BaseModel):
    itens: list[EstabelecimentoRepetido]


class AssinaturaItemOut(BaseModel):
    nome: str
    categoria: str
    valor_mensal: float
    valor_anual: float
    meses_detectados: int


class AssinaturasRecorrentesOut(BaseModel):
    total_mensal: float
    total_anual: float
    itens: list[AssinaturaItemOut]


class GastoPorDiaSemana(BaseModel):
    dia_semana: int  # 0 = segunda ... 6 = domingo (ISO)
    dia_label: str
    total: float
    percentual: float


class GastosPorDiaSemanaOut(BaseModel):
    total_variavel: float
    dias: list[GastoPorDiaSemana]
    dia_destaque: Optional[str] = None
    categoria_destaque: Optional[str] = None
    percentual_destaque: float = 0.0
    insight: Optional[str] = None


class EvidenciaSugestao(BaseModel):
    descricao: str
    data: Optional[str] = None
    valor: float


class SugestaoOut(BaseModel):
    chave: str  # identifica essa sugestão (regra + alvo + período) — usado pra dispensar
    regra: str  # "categoria_acima_media" | "assinatura_valor_subiu"
    titulo: str
    explicacao: str  # por que a sugestão apareceu, de forma objetiva
    economia_estimada: float  # estimativa, nunca garantida — o texto da UI deixa isso claro
    evidencias: list[EvidenciaSugestao]


class SugestoesOut(BaseModel):
    itens: list[SugestaoOut]


class SugestaoDispensar(BaseModel):
    chave: str


class PadraoRecorrenciaOut(BaseModel):
    """US-26: possível recorrência detectada por descrição/estabelecimento +
    regularidade de valor e intervalo entre as datas — nunca afirma que é
    assinatura/cobrança fixa, só sinaliza o padrão com um nível de confiança."""

    chave: str  # nome normalizado do estabelecimento — identifica o padrão
    nome: str
    confianca: str  # "alta" | "media" — "baixa" nunca é retornada (fica inconclusiva/oculta)
    frequencia_estimada: Optional[str] = None  # só preenchida com dados suficientes (3+ intervalos)
    quantidade_ocorrencias: int
    valor_medio: float
    transacao_ids: list[int]  # transações que compõem o padrão (consultáveis, nunca alteradas)

class PerguntaOut(BaseModel):
    """Pergunta do assistente de contexto diário (US de "facilitador de
    transferências" + notas por dia) — gerada a partir de padrões no próprio
    histórico (dia com muitos PIX QRS, ou nome de PIX TRANSF recorrente sem
    apelido), nunca armazenada: recalculada a cada listagem."""

    chave: str  # identifica a pergunta (dia ou nome do PIX) — usado pra dispensar/responder
    tipo: str  # "dia_movimentado" | "pix_desconhecido"
    pergunta: str
    transacoes: list[TransacaoOut]


class PerguntasOut(BaseModel):
    itens: list[PerguntaOut]


class DecisaoTransacaoPergunta(BaseModel):
    id: int
    aceitar: bool  # True = aplica o apelido; False = só grava a resposta como nota
    # Apelido editado pra essa transação especificamente — cada linha tem o
    # seu próprio campo editável na tela de sugestões, em vez de um só valor
    # compartilhado por todas. Se vazio, cai pro `apelido` geral do payload.
    apelido: Optional[str] = None


class PerguntaResposta(BaseModel):
    chave: str
    resposta: str  # texto completo — vira a nota em todas as transações relacionadas
    # apelido curto sugerido a partir da resposta, mas editável pelo usuário
    # antes de salvar — nunca aplicamos a resposta inteira como apelido sem
    # o usuário ver e poder ajustar. Se vazio, cai pra resposta mesmo.
    apelido: Optional[str] = None
    decisoes: list[DecisaoTransacaoPergunta]


class PerguntaDispensar(BaseModel):
    chave: str


class RegraClassificacaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    texto: str
    local: Optional[str] = None
    apelido: Optional[str] = None
    categoria: Optional[str] = None


class RegraClassificacaoEntrada(BaseModel):
    texto: str
    local: Optional[str] = None
    apelido: Optional[str] = None
    categoria: Optional[str] = None
