/** Küçük ortak parçalar. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Color } from '@/domain/types';
import { playSound, setSoundPrefs, useSoundPrefs } from '@/audio/player';
import { Icon } from './Icon';

export function Progress({ value, total }: { value: number; total: number }) {
  return <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemax={total}><div style={{ width: `${total ? (value / total) * 100 : 0}%` }} /></div>;
}

/** Oynanan renk: karo biçiminde küçük işaret */
export function Side({ color }: { color: Color }) {
  return <span className={`side ${color}`} role="img" aria-label={color === 'w' ? 'Beyaz' : 'Siyah'} title={color === 'w' ? 'Beyaz' : 'Siyah'} />;
}

export function WdlBar({ w, d, l }: { w: number; d: number; l: number }) {
  const t = w + d + l || 1;
  const text = `${w} galibiyet, ${d} beraberlik, ${l} yenilgi`;
  return <span className="wdl" role="img" aria-label={text} title={text}>{[w, d, l].map((n, i) => <i key={i} style={{ width: `${(n / t) * 100}%` }} />)}</span>;
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

export function Prose({ text }: { text: string }) {
  return <div className="prose">{text.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>;
}

export function SoundToggle() {
  const { muted } = useSoundPrefs();
  return (
    <button className="icon ghost" aria-label={muted ? 'Sesi aç' : 'Sesi kapat'} title={muted ? 'Sesi aç' : 'Sesi kapat'} onClick={() => { setSoundPrefs({ muted: !muted }); if (muted) playSound('move'); }}>
      <Icon name={muted ? 'mute' : 'volume'} />
    </button>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('textarea, input, button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => (window.removeEventListener('keydown', onKey), before?.focus());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="modal-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal aria-label={title} ref={box}>
        <div className="row"><h2>{title}</h2><span className="spacer" /><button className="ghost icon" onClick={onClose} aria-label="Kapat"><Icon name="close" /></button></div>
        {children}
      </div>
    </div>
  );
}
