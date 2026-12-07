import { cloneElement, useState } from "react";
import { createPortal } from "react-dom";

// Tooltip "flutuante" via portal pro <body> — não pode ser um simples CSS
// ::after preso ao elemento, porque tabelas com scroll (overflow: auto)
// cortam qualquer coisa absolutamente posicionada que escape da área
// visível, escondendo o tooltip mesmo com z-index alto.
export default function Tooltip({ texto, children }) {
  const [pos, setPos] = useState(null);

  function mostrar(e) {
    const r = e.currentTarget.getBoundingClientRect();
    setPos({ top: r.bottom + 6, left: r.left });
  }

  function esconder() {
    setPos(null);
  }

  return (
    <>
      {cloneElement(children, {
        onMouseEnter: (e) => {
          children.props.onMouseEnter?.(e);
          mostrar(e);
        },
        onMouseLeave: (e) => {
          children.props.onMouseLeave?.(e);
          esconder();
        },
      })}
      {pos &&
        createPortal(
          <div className="tooltip-flutuante" style={{ top: pos.top, left: pos.left }}>
            {texto}
          </div>,
          document.body
        )}
    </>
  );
}
