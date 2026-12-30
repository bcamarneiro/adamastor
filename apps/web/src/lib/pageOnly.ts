import { withoutQuery } from './withoutQuery';

/**
 * The page, and nothing about the reader: no search, and no electoral circle either. The site
 * promises that the circle somebody chose never reaches the statistics, and the choice leads
 * straight to pages that carry it in their address.
 */
export function pageOnly(address: string): string {
  return withoutQuery(address).replace(/\/(semana|distrito)\/[^/\s"'<>]+/g, '/$1/:circulo');
}
