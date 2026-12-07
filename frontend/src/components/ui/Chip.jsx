// Chip reutilizável (filtros ativos removíveis, tags de origem/tipo, status de upload)
// — por baixo usa `badge` sólido do daisyUI (fundo na cor cheia + texto no
// "-content" certo de cada cor, definido no tema pra sempre ter contraste bom).
// badge-soft (fundo bem fraquinho) ficava ilegível no tema claro, por isso não usamos.
// tone segue as cores semânticas do design system; size "sm" é a variante compacta.
import { X } from "lucide-react";

const TONE_CLASSES = {
  accent: "badge-primary",
  neutral: "badge-neutral",
  success: "badge-success",
  danger: "badge-error",
  warning: "badge-warning",
  info: "badge-info",
};

export default function Chip({ children, tone = "accent", size = "md", onRemove, className = "", ...props }) {
  const classes = [
    "badge",
    "border-transparent",
    "whitespace-nowrap",
    TONE_CLASSES[tone] || TONE_CLASSES.accent,
    size === "sm" ? "badge-md" : "badge-lg",
    "font-semibold",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} {...props}>
      {children}
      {onRemove && (
        <button
          type="button"
          className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] opacity-80 hover:opacity-100 hover:bg-black/15"
          onClick={onRemove}
          aria-label="Remover filtro"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
