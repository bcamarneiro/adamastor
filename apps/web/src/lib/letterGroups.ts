export interface LetterGroup<T> {
  letter: string;
  items: T[];
}

/** The letter a name is filed under: «Álvaro» is under A. */
export function indexLetter(name: string): string {
  return name
    .trim()
    .charAt(0)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

/** Splits an alphabetical list into its letters, keeping the order it came in. */
export function groupByLetter<T>(items: T[], nameOf: (item: T) => string): LetterGroup<T>[] {
  const groups: LetterGroup<T>[] = [];
  for (const item of items) {
    const letter = indexLetter(nameOf(item));
    const last = groups[groups.length - 1];
    if (last?.letter === letter) last.items.push(item);
    else groups.push({ letter, items: [item] });
  }
  return groups;
}
