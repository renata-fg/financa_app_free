// Componente de botão unificado do design system — por baixo usa as classes
// `btn` do daisyUI, mas a API (variant/size/iconOnly/dashed) continua a mesma de
// antes, então nenhuma tela precisou mudar.
// variant: primary (ação principal) | secondary (ação neutra, com borda) |
//          ghost (ação discreta, sem borda) | danger (ação destrutiva, discreta —
//          ✕ de remover linha) | danger-solid (ação destrutiva em destaque — botão
//          "Remover"/"Excluir" principal de um diálogo de confirmação)
// size: md (padrão) | sm
const VARIANTE_CLASSES = {
  primary: "btn-primary",
  // btn-outline sozinho usa currentColor na borda (fica preto); forçamos a
  // borda sutil do design system (--color-base-300) em vez do padrão do daisyUI.
  secondary: "btn-outline border-base-300 text-base-content hover:border-base-content hover:bg-transparent",
  ghost: "btn-ghost",
  danger: "btn-ghost text-error hover:bg-error/10",
  "danger-solid": "btn-error",
};

export default function Button({
  variant = "primary",
  size = "md",
  iconOnly = false,
  dashed = false,
  className = "",
  children,
  ...props
}) {
  const classes = [
    "btn",
    VARIANTE_CLASSES[variant] || VARIANTE_CLASSES.primary,
    size === "sm" && "btn-sm",
    iconOnly && "btn-square",
    dashed && "btn-dash",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}
