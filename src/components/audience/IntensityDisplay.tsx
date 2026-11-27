import React from 'react';
import { SessionState } from '../../types/scream';
import { heroTierOf } from './heroGeometry';

interface IntensityDisplayProps {
  sessionState: SessionState;
  displayValue: number; // 0..100
  remainingSec: number;
  durationSec: number;
}

const CIRCUMFERENCE = 276.5;

export const IntensityDisplay: React.FC<IntensityDisplayProps> = ({
  sessionState,
  displayValue,
  remainingSec,
  durationSec,
}) => {
  const isIdle = sessionState === 'IDLE' || sessionState === 'READY' || sessionState === 'COUNTDOWN';
  const isResult = sessionState === 'RESULT' || sessionState === 'FINISHING';
  const hideTimer = sessionState !== 'RUNNING';

  const clamped = Math.max(0, Math.min(100, Math.round(displayValue)));
  const fraction = clamped / 100;
  const tier = heroTierOf(fraction);

  const tierClass = [
    'tier',
    fraction >= 0.5 ? 'on' : '',
    tier.kind === 'unstoppable' ? 'gold' : tier.kind === 'ultra' ? 'ultra' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const progress = durationSec > 0 ? Math.max(0, Math.min(1, remainingSec / durationSec)) : 0;
  const dashOffset = CIRCUMFERENCE * (1 - progress);
  const secsDisplay = Math.max(0, Math.ceil(remainingSec));

  return (
    <>
      <div className={`wait${isIdle ? '' : ' off'}`} id="wait">
        <b>
          Waiting for
          <br />
          our hero
        </b>
        <small>Shout to fill the bottle</small>
      </div>

      <section
        className={`read${isIdle ? ' idle' : ''}${hideTimer ? ' hide-t' : ''}${isResult ? ' res-on' : ''}`}
        id="read"
      >
        <div className="lbl">Hero energy</div>
        <div className="pct">
          <span id="pct">{clamped}</span>
          <sup>%</sup>
        </div>
        <div className={tierClass} id="tier">
          <span id="tierT">{tier.label}</span>
        </div>
        <div className="timer">
          <div className="lbl">
            Time
            <br />
            left
          </div>
          <div className="ring">
            <svg viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="rgba(255,255,255,.12)"
                strokeWidth="7"
              />
              <circle
                id="ringC"
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="#e4000f"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={dashOffset.toFixed(1)}
              />
            </svg>
            <b id="secs">{secsDisplay}</b>
          </div>
        </div>
      </section>
    </>
  );
};
