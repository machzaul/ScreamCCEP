import React from 'react';

interface ScreamHeaderProps {
  onOpenOperator: () => void;
}

export const ScreamHeader: React.FC<ScreamHeaderProps> = ({
  onOpenOperator,
}) => {
  return (
    <header className="head">
      <img
        className="ccep"
        src="/assets/hero/ccep.png"
        alt="Coca-Cola Europacific Partners Indonesia"
      />
      <div className="head-r">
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
