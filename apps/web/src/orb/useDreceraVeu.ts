import { useEffect } from 'react';

import { useVida } from '@/state/store';

// Dreceres de veu (Enric): Espai = tocar l'orbe (parlar / acabar / interrompre); Esc = acabar
// de parlar. No fan res mentre s'escriu en un camp, sobre un botó (allà Espai ja el prem) ni
// dins d'un diàleg o menú obert.

function escrivint(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  return (
    ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(el.tagName) ||
    !!el.closest('[role="menu"], [role="listbox"], [role="dialog"]')
  );
}

export function useDreceraVeu(): void {
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const estat = useVida.getState();
      if (ev.code === 'Space' && !escrivint(ev.target)) {
        ev.preventDefault(); // que no faci scroll
        estat.alternarGravacio();
      } else if (ev.key === 'Escape' && estat.estatOrbe === 'escoltant') {
        estat.alternarGravacio();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
