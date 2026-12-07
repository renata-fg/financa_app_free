import { Goal, Search, FileChartPie, Upload, History } from "lucide-react";

// Ilustrações simples de linha, no estilo do design system do app:
// traço em --border, destaque em --accent. Mesmo viewBox, mesmo peso de traço.
const ILUSTRACOES = {
  upload: (
    <Upload size={32} strokeWidth={2.25} />
  ),
  chart: (
    <FileChartPie size={32} strokeWidth={2.25} />
  ),
  search: (
    <Search size={32} strokeWidth={2.25} />
  ),
  goal: (
    <Goal size={32} strokeWidth={2.25} />
  ),
  transaction: (
    <History size={32} strokeWidth={1.25} />
  ),
};

export default function EmptyState({ variant = "chart", title, description, action }) {
  return (
    <div className="empty-state">
      {ILUSTRACOES[variant] || ILUSTRACOES.chart}
      {title && <h3 className="empty-state-titulo">{title}</h3>}
      {description && <p className="empty-state-descricao">{description}</p>}
      {action && <div className="empty-state-acao">{action}</div>}
    </div>
  );
}