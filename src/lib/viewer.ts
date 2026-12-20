// Photos à montrer en grand (écran /photos). Les adresses signées sont longues : on les passe par
// ce petit relais en mémoire plutôt que dans l'URL de l'écran.
export type ViewerPhoto = { url: string; memory_id: string; date: string; caption: string };

let current: { photos: ViewerPhoto[]; start: number } = { photos: [], start: 0 };

export function openPhotos(photos: ViewerPhoto[], start = 0) {
  current = { photos, start };
}

export function viewerPhotos() {
  return current;
}
