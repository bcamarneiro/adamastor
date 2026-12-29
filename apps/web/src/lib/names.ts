const PARTICLES = new Set(['a', 'da', 'das', 'de', 'do', 'dos', 'e']);

/** The Parliament writes names in capitals: «JOÃO DA SILVA» becomes «João da Silva». */
export function readableName(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name
    .toLowerCase()
    .split(' ')
    .map((word, index) =>
      index > 0 && PARTICLES.has(word)
        ? word
        : word.replace(/(^|[-'’(])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
    )
    .join(' ');
}
