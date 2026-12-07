// Sub-abas dentro de uma página (ex: Enviar/Dados enviados, Lista/Gráficos).
// items: [{ id, label }] — usa `tabs tabs-border` do daisyUI.
export default function Tabs({ items, ativa, onSelecionar }) {
  return (
    <div role="tablist" className="tabs tabs-border mb-5">
      {items.map((item) => (
        <button
          key={item.id}
          role="tab"
          className={`tab ${ativa === item.id ? "tab-active" : ""}`}
          onClick={() => onSelecionar(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
