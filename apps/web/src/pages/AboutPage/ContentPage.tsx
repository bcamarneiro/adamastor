import { ArrowLeft } from 'lucide-react';
import Markdown from 'react-markdown';
import { Link } from 'react-router-dom';
import remarkGfm from 'remark-gfm';
import { Page } from '@/components/layout/Page';
import { PageHeader } from '@/components/layout/PageHeader';

interface ContentPageProps {
  /** The only h1 of the page: the Markdown starts below it. */
  title: string;
  description: string;
  markdown: string;
}

/** A long text under the cover. */
export function ContentPage({ title, description, markdown }: ContentPageProps) {
  return (
    <Page cover={<PageHeader title={title} description={description} />}>
      <Link to="/" className="link -mt-2 mb-6 inline-flex min-h-10 items-center gap-1.5 text-sm">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar
      </Link>

      {/* A section already opens with a rule, so the Markdown rule before it is dropped. */}
      <article className="prose [&>h2:first-child]:mt-0 [&>hr:has(+h2)]:hidden">
        <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
      </article>
    </Page>
  );
}
