// Textos de veu (propietari: Enric — P9 Veu).

export const TEXTOS_VEU = {
  activaVeu: 'Resposta per veu',
  parlaAra: 'Toca l’orbe per parlar',
  escoltant: 'Escoltant… Toca l’orbe per acabar',
  preparantMicro: 'Preparant el micròfon…',
  parlant: 'Parlant…',
  tornaHoADir: 'Torna-ho a dir',
  // Etiqueta sota l'orbe del xat: què fa ara i què passa si el toques.
  etiquetaOrbe: {
    repos: 'Toca per parlar',
    escoltant: 'T’escolto…',
    processant: 'Un moment…',
    pensant: 'Pensant…',
    parlant: 'Parlant · toca per interrompre',
    error: 'Toca per tornar-ho a provar',
  },
  dreceraEspai: 'o prem Espai',
  // Mode de parlar (l'orbe al centre mentre l'usuari parla)
  modeVeuAjuda: 'Parla amb calma. Quan callis, t’entenc i et responc.',
  modeVeuAcabar: 'Toca l’orbe o prem Esc per acabar',
  // Errors
  microDenegat: 'Necessito permís per fer servir el micròfon. Activa’l al navegador.',
  microNoTrobat: 'No he trobat cap micròfon connectat.',
  microNoSuportat: 'Aquest navegador no permet gravar àudio.',
  errorGravacio: 'No he pogut gravar l’àudio. Torna-ho a provar.',
  senseVeu: 'No t’he sentit. Toca l’orbe i torna-ho a provar.',
  errorEnviament: 'No he pogut enviar l’àudio. Torna-ho a provar.',
} as const;
