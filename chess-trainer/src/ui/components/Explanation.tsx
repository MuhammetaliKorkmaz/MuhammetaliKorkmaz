export function Explanation({ text }: { text: string }) {
  return (
    <div className="explanation">
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}

export function Progress({ value, total }: { value: number; total: number }) {
  return (
    <div className="progress">
      <div style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
    </div>
  );
}
