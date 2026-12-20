import { useCallback, useEffect, useRef, useState } from 'react';

export function useGameEngine(createEngine, { onGameOver } = {}) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const onGameOverRef = useRef(onGameOver);
  const [status, setStatus] = useState({ score: 0, gameState: 'LOADING' });

  useEffect(() => {
    onGameOverRef.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    let active = true;
    const engine = createEngine(canvas, {
      onStateUpdate: (next) => {
        if (active) {
          setStatus((previous) => ({ ...previous, ...next }));
        }
      },
      onGameOver: (...args) => {
        if (active) {
          onGameOverRef.current?.(...args);
        }
      },
    });
    engineRef.current = engine;

    return () => {
      active = false;
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
      engine.dispose?.();
    };
  }, [createEngine]);

  const restart = useCallback((...args) => engineRef.current?.restart?.(...args), []);

  return { canvasRef, status, restart };
}
