// Mots farfelus affichés pendant que le chat réfléchit (maquette « Pendant que le chat réfléchit »,
// 21 déc. 2026). Surtout du français autour de la mémoire, avec quelques verbes anglais à la
// Claude, environ un mot sur cinq. Même liste sur le site (`web/src/lib/thinkingWords.ts` de
// NeoBrainOrg/neobrain) : garde les deux identiques.

export const FR_WORDS = [
  "Cogite", "Gamberge", "Rumine", "Mijote", "Ressasse", "Turbine", "Carbure", "Phosphore", "Mouline",
  "Farfouille", "Fouine", "Furète", "Butine", "Picore", "Grappille", "Feuillette", "Dépoussière",
  "Déterre", "Exhume", "Rembobine", "Remonte le temps", "Démêle", "Dénoue", "Tricote", "Tisse",
  "Recoud les souvenirs", "Relie les étoiles", "Scintille", "Neuronne", "Synapse", "Madeleinise",
  "Proustifie", "Hippocampe", "Remue les méninges", "Ouvre les vieux cartons", "Farfouille dans les tiroirs",
  "Secoue la boîte à souvenirs", "Compte les étoiles", "Cherche ses clés", "Vagabonde", "Rêvasse",
  "Bidouille", "Turlupine", "Zigzague", "Ratiocine",
];

export const EN_WORDS = [
  "Pondering", "Noodling", "Percolating", "Ruminating", "Mulling", "Brewing", "Musing", "Moseying",
  "Puzzling", "Tinkering",
];

/** Part des mots anglais. */
export const EN_SHARE = 0.2;
/** Un nouveau mot toutes les 3 s. */
export const THINK_MS = 3000;

/** Tire le mot suivant (sans les points de suspension), jamais deux fois le même de suite. */
export function nextWord(prev: string | null, rand: () => number = Math.random): string {
  const list = rand() < EN_SHARE ? EN_WORDS : FR_WORDS;
  let word = list[Math.floor(rand() * list.length) % list.length];
  if (word === prev) word = list[(list.indexOf(word) + 1) % list.length];
  return word;
}
