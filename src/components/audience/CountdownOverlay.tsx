import React from 'react';

interface CountdownOverlayProps {
  visible: boolean;
  label: string;
}

export const CountdownOverlay: React.FC<CountdownOverlayProps> = ({ visible, label }) => {
  if (!visible || !label) return null;
  const isWord = label === 'GO!' || label.length > 1;

  return (
    <div className="ov" role="status" aria-live="assertive">
      <div key={label} className={`cd pop${isWord ? ' word' : ''}`} id="cd">
        {label}
      </div>
    </div>
  );
};
