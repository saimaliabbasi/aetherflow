import { useState, useCallback, useEffect } from 'react';

export function useContextMenu() {
  const [menu, setMenu] = useState(null); // { x, y, target }

  const openMenu = useCallback((e, target) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, target });
  }, []);

  const closeMenu = useCallback(() => setMenu(null), []);

  // Close on any click outside
  useEffect(() => {
    if (!menu) return;
    const handler = () => closeMenu();
    document.addEventListener('click', handler, { once: true });
    return () => document.removeEventListener('click', handler);
  }, [menu, closeMenu]);

  return { menu, openMenu, closeMenu };
}
