import { Link } from 'react-router-dom';
import { Section } from './Section';

/** Where to go next from a page of the directory. */
export function SeeAlso({ links }: { links: { to: string; label: string }[] }) {
  return (
    <Section title="Ver também" className="mt-14">
      <ul className="flex flex-col gap-x-8 sm:flex-row sm:flex-wrap">
        {links.map((link) => (
          <li key={link.to}>
            <Link to={link.to} className="link inline-flex min-h-11 items-center font-semibold">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
