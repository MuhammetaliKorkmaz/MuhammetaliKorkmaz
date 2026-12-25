/** Boş, yükleniyor ve hata ekranları. Karo dili burada da sürer: ham karo = boş, pişen karo = yükleniyor. */
import { Component, type ReactNode } from 'react';
import { Karo } from './Karo';

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="state">
      <div className="state-tiles"><Karo level={1} /><Karo level={0} /><Karo level={0} /></div>
      <h3>{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function LoadingState({ what }: { what: string }) {
  return (
    <div className="state loading" role="status">
      <div className="state-tiles"><Karo level={1} /><Karo level={2} /><Karo level={3} /></div>
      <p className="muted">{what}</p>
    </div>
  );
}

export function ErrorState({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <div className="state" role="alert">
      <div className="notice bad"><span><b>{title}</b>{detail && <><br />{detail}</>}</span></div>
      {action}
    </div>
  );
}

/** Beklenmeyen bir hatada beyaz ekran yerine ne yapılacağını söyler. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  override state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page narrow">
        <ErrorState title="Bu ekran açılamadı." detail={`Verilerin duruyor. Ayrıntı: ${this.state.error.message}`}
          action={<button className="primary" onClick={() => location.reload()}>Sayfayı yenile</button>} />
      </div>
    );
  }
}
