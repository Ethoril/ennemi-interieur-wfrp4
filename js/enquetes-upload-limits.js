// Limites d'envoi des fichiers d'enquête. Une photo de téléphone est réduite
// (2560 px, JPEG) avant l'envoi : la limite de 10 Mo du serveur porte sur la
// version réduite, pas sur l'original, qui peut dépasser 10 Mo.
export const STORED_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_SOURCE_MAX_BYTES = 50 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function checkSource(file) {
  if (file.type.startsWith('image/')) {
    if (!IMAGE_TYPES.includes(file.type)) throw new Error('Images JPEG, PNG ou WebP requises');
    if (file.size > PHOTO_SOURCE_MAX_BYTES) throw new Error('Photo limitée à 50 Mo');
  } else if (file.size > STORED_MAX_BYTES) throw new Error('Fichier limité à 10 Mo');
}

export function checkReduced(blob) {
  if (!blob) throw new Error('Impossible de préparer la photo');
  if (blob.size > STORED_MAX_BYTES) throw new Error('Photo trop lourde même après réduction (10 Mo)');
}
