import React from 'react';
import { AudioConnectionStatus } from '../../types/scream';

interface ScreamHeaderProps {
  mode: 'simulated' | 'live';
  connectionStatus: AudioConnectionStatus;
  onOpenOperator: () => void;
}

export const ScreamHeader: React.FC<ScreamHeaderProps> = ({
  mode,
  connectionStatus,
  onOpenOperator,
}) => {
  const isLiveConnected = mode === 'live' && connectionStatus === 'CONNECTED';
  const isSim = mode === 'simulated';

  const chipClass = isLiveConnected
    ? 'chip mic on'
    : isSim
      ? 'chip mic demo'
      : 'chip mic';

  const chipText = isLiveConnected
    ? 'Mic ready'
    : isSim
      ? 'Simulation mode'
      : connectionStatus === 'CONNECTING'
        ? 'Connecting...'
        : 'Mic off';

  return (
    <header className="head">
      <img
        className="ccep"
        src="/assets/hero/ccep.png"
        alt="Coca-Cola Europacific Partners Indonesia"
      />
      <div className="head-r">
        <div className={chipClass} id="micChip" title="Press O to open Operator Panel">
          <i aria-hidden="true" />
          <span id="micT">{chipText}</span>
        </div>
        <div className="chip">
          <i aria-hidden="true" />
          <span>Ice Breaking #4</span>
        </div>
        <img
          className="rally100"
          src="/assets/hero/rally100.png"
          alt="Sales Rally 2027 · 100 Years"
        />
        <button
          type="button"
          onClick={onOpenOperator}
          aria-label="Open operator controls"
          className="sr-only focus:not-sr-only focus:rounded focus:bg-[#e4000f] focus:px-3 focus:py-1.5 focus:text-xs focus:font-bold focus:text-white"
        >
          Operator
        </button>
      </div>
    </header>
  );
};
