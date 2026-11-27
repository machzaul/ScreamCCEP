import React from 'react';
import { SessionResult } from '../../types/scream';

interface ResultScreenProps {
  visible: boolean;
  result: SessionResult | null;
}

export const ResultScreen: React.FC<ResultScreenProps> = ({ visible, result }) => {
  const pct = result ? Math.round(result.finalPeak) : 0;
  const v = pct / 100;
  const headline =
    v >= 0.98
      ? 'Unstoppable!'
      : v >= 0.75
        ? 'Ultra hero!'
        : v >= 0.5
          ? 'Super hero!'
          : 'Hero charging up!';

  return (
    <div className={`res${visible && result ? ' on' : ''}`} id="res" aria-live="polite">
      <b id="resB">{headline}</b>
      <small id="resS">Hero energy {pct}% · thank you, hero!</small>
    </div>
  );
};
