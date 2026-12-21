import { useEffect, type ReactNode } from 'react';
import { Icon } from './Icon';

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="card-header">
          <h2>{title}</h2>
          <span className="spacer" />
          <button className="ghost icon" onClick={onClose} aria-label="Kapat"><Icon name="close" /></button>
        </div>
        <div className="card-pad">{children}</div>
      </div>
    </div>
  );
}
