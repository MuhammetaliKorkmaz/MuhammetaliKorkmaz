/**
 * Tahta katmanı anahtarları (oklar, tehditler, etki parlaması) ve açıklama (lejant).
 * Seçimler tarayıcıda hatırlanır.
 */
import { useEffect, useState } from 'react';

export interface LayerToggles {
  candidates: boolean;
  threats: boolean;
  influence: boolean;
}

const KEY = 'board-layers';
const DEFAULTS: LayerToggles = { candidates: true, threats: true, influence: true };

export function useLayerToggles(): [LayerToggles, (k: keyof LayerToggles) => void] {
  const [state, setState] = useState<LayerToggles>(() => {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    } catch {
      return DEFAULTS;
    }
  });
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state]);
  return [state, (k) => setState((s) => ({ ...s, [k]: !s[k] }))];
}

const LABELS: Record<keyof LayerToggles, { label: string; title: string }> = {
  candidates: { label: 'Motor okları', title: 'Motorun en iyi 3 adayını renkli oklarla göster' },
  threats: { label: 'Tehditler', title: 'Asılı taşlara yönelik saldırılar: kırmızı = senin taşın tehlikede, sarı = rakibin taşını alabilirsin' },
  influence: { label: 'Etki alanı', title: 'Her hamleden sonra yeni taşın tehdit/koruma alanını ve açılan hatları anlık parlat' },
};

const ALL = Object.keys(LABELS) as (keyof LayerToggles)[];

export function LayerToggleBar({ toggles, onToggle, only = ALL }: { toggles: LayerToggles; onToggle: (k: keyof LayerToggles) => void; only?: (keyof LayerToggles)[] }) {
  return (
    <>
      {only.map((k) => (
        <button key={k} className={`toggle ${toggles[k] ? 'on' : ''}`} title={LABELS[k].title} onClick={() => onToggle(k)}>
          <span className="dot" /> {LABELS[k].label}
        </button>
      ))}
    </>
  );
}

export function BoardLegend({ toggles, only = ALL }: { toggles: LayerToggles; only?: (keyof LayerToggles)[] }) {
  const on = (k: keyof LayerToggles) => toggles[k] && only.includes(k);
  return (
    <div className="legend">
      {on('candidates') && (
        <span><i style={{ background: 'rgb(38,194,129)' }} />1. aday <i style={{ background: 'rgb(92,156,255)' }} />2. <i style={{ background: 'rgb(178,132,255)' }} />3.</span>
      )}
      {on('threats') && (
        <span><i style={{ background: 'rgb(239,77,77)' }} />tehlikedeki taşın <i style={{ background: 'rgb(242,200,75)' }} />alınabilir taş</span>
      )}
      {on('influence') && (
        <span>
          <i style={{ background: 'rgba(239,77,77,.6)' }} />tehdit <i style={{ background: 'rgba(38,194,129,.6)' }} />koruma
          <i style={{ background: 'rgba(0,214,255,.6)' }} />açılan hat <i style={{ background: 'rgba(255,149,0,.6)' }} />rakibe açılan
        </span>
      )}
    </div>
  );
}
