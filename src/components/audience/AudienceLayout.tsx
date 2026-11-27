import React, { ReactNode, useEffect } from 'react';

interface AudienceLayoutProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  shakeRef: React.RefObject<HTMLDivElement | null>;
  dip: boolean;
  header: ReactNode;
  copy: ReactNode;
  bottle: ReactNode;
  readout: ReactNode;
  fxCanvas: ReactNode;
  overlays?: ReactNode;
  operatorDrawer?: ReactNode;
}

export const AudienceLayout: React.FC<AudienceLayoutProps> = ({
  stageRef,
  shakeRef,
  dip,
  header,
  copy,
  bottle,
  readout,
  fxCanvas,
  overlays,
  operatorDrawer,
}) => {
  useEffect(() => {
    const fit = () => {
      if (!stageRef.current) return;
      const k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      stageRef.current.style.transform = `translate(-50%, -50%) scale(${k})`;
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [stageRef]);

  return (
    <>
      <div className={`stage${dip ? ' dip' : ''}`} id="stage" ref={stageRef}>
        <div className="shake" id="shake" ref={shakeRef}>
          <div className="kv" id="kv" aria-hidden="true" />
          <div className="dim" aria-hidden="true" />
          <div className="glow" id="glow" aria-hidden="true" />

          {header}
          {copy}
          {bottle}
          {readout}
          {fxCanvas}
          {overlays}
        </div>
      </div>

      {operatorDrawer}
    </>
  );
};
