import type { ReactNode } from 'react';

import { MAIN_ID, useKeepMainFocused } from '@/components/a11y/RouteFocus';
import { DataFreshnessBanner } from '@/components/DataFreshnessBanner';
import Footer from '@/components/Footer';
import MainNav from '@/components/MainNav';
import { cn } from '@/lib/utils';
import { SectionTabs } from './SectionTabs';

interface PageProps {
  /** The yellow cover, usually a PageHeader. Runs edge to edge. */
  cover?: ReactNode;
  children?: ReactNode;
  /** Applied to the white column under the cover. */
  className?: string;
}

/** Navigation, cover, section tabs, white page and footer. Every route is built on it. */
export function Page({ cover, children, className }: PageProps) {
  useKeepMainFocused();

  return (
    <div className="flex min-h-dvh flex-col bg-neutral-1 text-neutral-12">
      <MainNav />
      <DataFreshnessBanner />
      <main id={MAIN_ID} tabIndex={-1} className="flex-1 focus:outline-none">
        {cover}
        <SectionTabs />
        {children && (
          <div className={cn('page-width pt-8 pb-16 md:pt-10 md:pb-24', className)}>{children}</div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default Page;
