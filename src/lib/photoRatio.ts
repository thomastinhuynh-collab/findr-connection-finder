/** Bornes du cadre adaptatif : du plus vertical (3/4) au plus horizontal (4/3). */
export const MIN_PHOTO_RATIO = 3 / 4;
export const MAX_PHOTO_RATIO = 4 / 3;
/** Ratio du cadre tant que la photo n'est pas chargée, pour éviter que la page saute. */
export const PLACEHOLDER_PHOTO_RATIO = 4 / 5;

/** Ratio largeur/hauteur du cadre pour une photo de dimensions naturelles données. */
export const clampPhotoRatio = (width: number, height: number): number => {
  if (!(width > 0) || !(height > 0)) return PLACEHOLDER_PHOTO_RATIO;
  return Math.min(MAX_PHOTO_RATIO, Math.max(MIN_PHOTO_RATIO, width / height));
};
