import { expect } from 'vitest';

/**
 * Words the site must not show any more: a score in points, a position,
 * a grade, a best/worst list or a winner.
 */
export const SCORE_LANGUAGE =
  /pontua\u00e7|\bpt[s]\b|\bpontos\b|ranking|#\d+|\bnota\b|\bmelhor|\bpior|venceu|vit\u00f3ria|empate/i;

/** A lone grade letter, as the old grade circle and badges showed it. */
export const GRADE_LETTER = /^\s*[A-F]\s*$/;

export function expectNoScoreLanguage(text: string | null | undefined): void {
  expect(text ?? '').not.toMatch(SCORE_LANGUAGE);
}

/** Fails if any element's own text is a lone grade letter. */
export function expectNoGradeLetter(container: HTMLElement): void {
  const letters = Array.from(container.querySelectorAll('*')).filter(
    (element) => element.children.length === 0 && GRADE_LETTER.test(element.textContent ?? '')
  );
  expect(letters.map((element) => element.textContent)).toEqual([]);
}
