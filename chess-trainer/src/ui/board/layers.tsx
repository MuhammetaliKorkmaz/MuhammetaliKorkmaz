/** Tahta katmanı anahtarları (tehditler, etki alanı) ve lejantı. Seçim tarayıcıda hatırlanır. */
import { useEffect, useState } from 'react';

export interface LayerToggles {
  threats: boolean;
  influence: boolean;
}
type Layer = keyof LayerToggles;
const KEY = 'board-layers';

export function useLayerToggles(): [LayerToggles, (k: Layer) => void] {
  const [state, setState] = useState<LayerToggles>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<LayerToggles>;
      return { threats: saved.threats ?? true, influence: saved.influence ?? true };
    } catch {
      return { threats: true, influence: true };
    }
  });
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state]);
  return [state, (k) => setState((s) => ({ ...s, [k]: !s[k] }))];
}

const LABELS: Record<Layer, [label: string, title: string]> = {
  threats: ['Tehditler', 'Korumasız taşlara yönelik saldırıları okla göster'],
  influence: ['Etki alanı', 'Hamleden sonra taşın tehdit ettiği, koruduğu kareleri ve açılan hatları kısa süre göster'],
};

export function LayerToggleBar({ toggles, onToggle, only = Object.keys(LABELS) as Layer[] }: { toggles: LayerToggles; onToggle: (k: Layer) => void; only?: Layer[] }) {
  return only.map((k) => (
    <button key={k} className="toggle" aria-pressed={toggles[k]} title={LABELS[k][1]} onClick={() => onToggle(k)}>{LABELS[k][0]}</button>
  ));
}

const Swatch = ({ color, children }: { color: string; children: string }) => <span><i style={{ background: color }} />{children}</span>;

export function BoardLegend({ toggles }: { toggles: LayerToggles }) {
  return (
    <div className="legend">
      {toggles.threats && <><Swatch color="var(--arrow-threat)">tehlikedeki taşın</Swatch><Swatch color="var(--arrow-chance)">alınabilir taş</Swatch></>}
      {toggles.influence && (
        <><Swatch color="rgb(var(--ov-threat))">tehdit</Swatch><Swatch color="rgb(var(--ov-defend))">koruma</Swatch><Swatch color="rgb(var(--ov-control))">kontrol</Swatch>
          <Swatch color="rgb(var(--ov-opened))">açılan hat</Swatch><Swatch color="rgb(var(--ov-opp))">rakibe açılan</Swatch></>
      )}
    </div>
  );
}
