import { useEffect, useState } from "react";
import {
  listarFaturasDetalhadas,
  listarExtratosDetalhados,
  renomearFatura,
  renomearExtrato,
} from "../../api";
import EmptyState from "../ui/EmptyState";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import ConfirmDialog from "../ui/ConfirmDialog";
import { Pencil, Trash2, Check, X } from "lucide-react";

const STATUS_LABEL = {
  recebido: "Recebido",
  em_revisao: "Em revisão",
  processado: "Processado",
  erro: "Erro",
};

const STATUS_TONE = {
  recebido: "warning",
  em_revisao: "info",
  processado: "success",
  erro: "danger",
};

const ACAO_LABEL = {
  processado: "Editar",
  em_revisao: "Continuar",
};

export default function DadosEnviadosView({versaoLista, onRevisar, onRemoverFatura, onRemoverExtrato }) {
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [removendo, setRemovendo] = useState(null);
  const [renomeando, setRenomeando] = useState(null);
  const [nomeTexto, setNomeTexto] = useState("");
  const [erroRenomear, setErroRenomear] = useState(null);

  useEffect(() => {
    setCarregando(true);
    Promise.all([listarFaturasDetalhadas(), listarExtratosDetalhados()])
      .then(([faturas, extratos]) => {
        const combinado = [...faturas, ...extratos].sort(
          (a, b) => new Date(b.enviado_em) - new Date(a.enviado_em)
        );
        setItens(combinado);
      })
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, [versaoLista]);


  function iniciarRenomeio(item) {
    setRenomeando(`${item.origem}-${item.id}`);
    setNomeTexto(item.nome_arquivo);
    setErroRenomear(null);
  }

  function cancelarRenomeio() {
    setRenomeando(null);
    setNomeTexto("");
    setErroRenomear(null);
  }

  async function confirmarRenomeio(item) {
    const nome = nomeTexto.trim();
    if (!nome) {
      setErroRenomear("O nome não pode ser vazio.");
      return;
    }
    try {
      const renomear = item.origem === "fatura" ? renomearFatura : renomearExtrato;
      await renomear(item.id, nome);
      setItens((atual) =>
        atual.map((i) => (i.origem === item.origem && i.id === item.id ? { ...i, nome_arquivo: nome } : i))
      );
      cancelarRenomeio();
    } catch (e) {
      setErroRenomear(e.message);
    }
  }

  function pedirRemocao(item) {
    setRemovendo(item);
  }

  function cancelarRemocao() {
    setRemovendo(null);
  }

  function confirmarRemocao() {
    const item = removendo;
    if (!item) return;
    if (item.origem === "fatura") onRemoverFatura(item.id);
    else onRemoverExtrato(item.id);
    setRemovendo(null);
  }

  if (carregando) return <p className="estado-info">Carregando...</p>;
  if (erro) return <p className="erro-msg">{erro}</p>;

  return (
    <div className="dados-enviados">
      <p className="subtitulo">{itens.length} arquivo(s) enviado(s) no total.</p>

      {itens.length === 0 ? (
        <EmptyState
          variant="upload"
          title="Nenhum arquivo enviado ainda"
          description="Envie uma fatura ou extrato em PDF acima para começar."
        />
      ) : (
        <div className="tabela-wrapper">
          <table className="tabela-transacoes">
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Tipo</th>
                <th>Enviado em</th>
                <th>Status</th>
                <th>Transações</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item) => {
                const chaveItem = `${item.origem}-${item.id}`;
                const emEdicao = renomeando === chaveItem;
                return (
                <tr key={chaveItem}>
                  <td>
                    {emEdicao ? (
                      <div className="nova-categoria-form">
                        <input
                          type="text"
                          autoFocus
                          className={erroRenomear ? "campo-com-erro" : ""}
                          value={nomeTexto}
                          onChange={(e) => setNomeTexto(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              confirmarRenomeio(item);
                            } else if (e.key === "Escape") {
                              cancelarRenomeio();
                            }
                          }}
                        />
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          iconOnly
                          onClick={() => confirmarRenomeio(item)}
                          title="Confirmar"
                        >
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          iconOnly
                          onClick={cancelarRenomeio}
                          title="Cancelar"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                        {erroRenomear && <span className="erro-msg erro-categoria">{erroRenomear}</span>}
                      </div>
                    ) : (
                      <div className="arquivo-nome-coluna">
                        <span className="arquivo-nome-editavel" onClick={() => iniciarRenomeio(item)} title="Clique para renomear">
                          {item.nome_arquivo}
                        </span>
                        {item.nome_original && item.nome_original !== item.nome_arquivo && (
                          <span className="arquivo-nome-original" title="Nome do arquivo enviado originalmente">
                            {item.nome_original}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td>
                    <Chip tone={item.origem === "fatura" ? "accent" : "info"} size="sm">
                      {item.origem}
                    </Chip>
                  </td>
                  <td>{new Date(item.enviado_em).toLocaleString("pt-BR")}</td>
                  <td>
                    <Chip tone={STATUS_TONE[item.status] || "neutral"} size="sm">
                      {STATUS_LABEL[item.status] || item.status}
                    </Chip>
                  </td>
                  <td>{item.quantidade_transacoes}</td>
                  <td className="acoes-linha">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onRevisar(item.origem, item.id, item.nome_arquivo)}
                    >
                      {ACAO_LABEL[item.status] || "Revisar"}
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      iconOnly
                      onClick={() => pedirRemocao(item)}
                      title="Remover"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        aberto={!!removendo}
        titulo="Remover arquivo"
        mensagem={
          removendo &&
          `Remover "${removendo.nome_arquivo}"? Isso vai apagar também ${removendo.quantidade_transacoes} transação(ões) vinculada(s) a ele. Essa ação não pode ser desfeita.`
        }
        confirmarLabel="Remover"
        onConfirmar={confirmarRemocao}
        onCancelar={cancelarRemocao}
      />
    </div>
  );
}
