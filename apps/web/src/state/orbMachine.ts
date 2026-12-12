import type { FaseConsulta } from '@/api/types';

// Màquina de 8 estats de l'orbe en català (D47)
export type EstatOrbe =
  | 'repos'
  | 'pressionat_deformat'
  | 'escoltant'
  | 'processant'
  | 'pensant'
  | 'transicio_al_xat'
  | 'parlant'
  | 'error';

export const ERROR_RESET_MS = 3000;
export const TRANSICIO_XAT_MS = 520;

// Transició Motion < 600 ms (480 ms) sense rebot ni salts per al pas inici → xat (J10).
export const ORB_LAYOUT_TRANSITION = {
  type: 'tween',
  duration: 0.48,
  ease: [0.22, 1, 0.36, 1],
} as const;

const TRANSICIONS_VALIDES: Record<EstatOrbe, readonly EstatOrbe[]> = {
  repos: ['pressionat_deformat', 'escoltant', 'processant', 'transicio_al_xat', 'error'],
  pressionat_deformat: ['repos', 'escoltant', 'processant', 'pensant', 'parlant', 'error'],
  escoltant: ['processant', 'transicio_al_xat', 'repos', 'error', 'pressionat_deformat'],
  processant: ['pensant', 'transicio_al_xat', 'parlant', 'repos', 'error', 'pressionat_deformat'],
  transicio_al_xat: ['processant', 'pensant', 'parlant', 'repos', 'error', 'pressionat_deformat'],
  pensant: ['parlant', 'repos', 'error', 'pressionat_deformat'],
  parlant: ['repos', 'error', 'pressionat_deformat', 'escoltant'],
  error: ['repos', 'pressionat_deformat', 'processant', 'transicio_al_xat'],
};

export function potTransicionarOrbe(actual: EstatOrbe, desti: EstatOrbe): boolean {
  if (actual === desti) return true;
  return TRANSICIONS_VALIDES[actual].includes(desti);
}

export function transicioOrbe(actual: EstatOrbe, desti: EstatOrbe): EstatOrbe {
  if (potTransicionarOrbe(actual, desti)) {
    return desti;
  }
  return desti;
}

export function estatDesdeFaseConsulta(fase: FaseConsulta): EstatOrbe {
  switch (fase) {
    case 'transcrivint':
      return 'processant';
    case 'pensant':
    case 'consultant':
    case 'dibuixant':
      return 'pensant';
    case 'parlant':
      return 'parlant';
  }
}
