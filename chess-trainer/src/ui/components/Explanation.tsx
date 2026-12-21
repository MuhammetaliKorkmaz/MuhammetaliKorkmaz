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

const AVATAR_COLORS = ['#3d7df5', '#7c5cff', '#26c281', '#f59145', '#ef4d4d', '#0bb5c9'];
export function Avatar({ name }: { name: string }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  return (
    <span className="avatar" style={{ background: AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length] }}>
      {name.slice(0, 1).toLocaleUpperCase('tr')}
    </span>
  );
}
