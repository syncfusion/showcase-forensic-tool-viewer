/** The categories of a pie or donut chart, in slice order: a swatch in the slice colour, the name and the count. */
export function PieLegend({ label, items }: { label: string; items: { Name: string; Value: number; color: string }[] }) {
  return (
    <ul className="fv-pie-legend" aria-label={label}>
      {items.map((item) => (
        <li key={item.Name}>
          <span className="fv-pie-swatch" style={{ background: item.color }} aria-hidden="true" />
          <span className="fv-pie-name">{item.Name}</span>
          <span className="fv-pie-value">{item.Value.toLocaleString('en-US')}</span>
        </li>
      ))}
    </ul>
  );
}
