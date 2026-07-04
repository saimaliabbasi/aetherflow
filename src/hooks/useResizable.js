import { useState, useCallback, useRef } from 'react';

/**
 * useResizable – drag-to-resize for any panel
 * Returns { size, startDrag } where size is a pixel width/height.
 */
export function useResizable({ initial, min, max, direction = 'horizontal', invert = false }) {
  const [size, setSize] = useState(initial);
  const dragRef = useRef(null);

  const startDrag = useCallback((e) => {
    e.preventDefault();
    const startPos = direction === 'horizontal' ? e.clientX : e.clientY;
    const startSize = size;

    const onMove = (moveEvent) => {
      const delta = direction === 'horizontal'
        ? moveEvent.clientX - startPos
        : moveEvent.clientY - startPos;
      const newSize = Math.min(max, Math.max(min, startSize + (invert ? -delta : delta)));
      setSize(newSize);
    };

    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, [size, min, max, direction, invert]);

  return { size, setSize, startDrag };
}
