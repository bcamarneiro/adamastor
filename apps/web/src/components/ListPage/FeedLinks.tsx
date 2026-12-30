import { Rss } from 'lucide-react';

export interface Feed {
  /** Address on this site, answered by api/feeds.ts. */
  href: string;
  /** What the reader follows, such as «Novas leis». */
  label: string;
}

/**
 * The Atom feeds of a page: one link each, and the head entry that lets a feed reader find
 * them from the address of the page.
 */
export function FeedLinks({ feeds }: { feeds: Feed[] }) {
  return (
    <div data-testid="feed-links" className="mt-6 max-w-[75ch] text-sm">
      {/* React moves these to the document head. */}
      {feeds.map((feed) => (
        <link
          key={feed.href}
          rel="alternate"
          type="application/atom+xml"
          title={feed.label}
          href={feed.href}
        />
      ))}
      <p className="font-semibold">Seguir num leitor de notícias (Atom)</p>
      <ul className="flex flex-wrap gap-x-5">
        {feeds.map((feed) => (
          <li key={feed.href}>
            <a
              href={feed.href}
              type="application/atom+xml"
              className="link inline-flex min-h-11 items-center"
            >
              <Rss className="mr-1.5 size-4 shrink-0" aria-hidden="true" />
              {feed.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
