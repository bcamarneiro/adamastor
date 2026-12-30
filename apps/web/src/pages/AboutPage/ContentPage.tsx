import { ArrowLeft } from 'lucide-react';
import Markdown, { type Components } from 'react-markdown';
import { Link } from 'react-router-dom';
import remarkGfm from 'remark-gfm';
import { Page } from '@/components/layout/Page';
import { PageHeader } from '@/components/layout/PageHeader';

function headingId(text: string): string | undefined {
  return /^\p{L}+$/u.test(text) ? text.toLowerCase() : undefined;
}

interface TextNode {
  type: string;
  tagName?: string;
  value?: string;
  children?: TextNode[];
}

const textOf = (node: TextNode): string => node.value ?? (node.children ?? []).map(textOf).join('');

function firstHeader(node: TextNode): TextNode | undefined {
  if (node.tagName === 'th') return node;
  for (const child of node.children ?? []) {
    const found = firstHeader(child);
    if (found) return found;
  }
  return undefined;
}

/** Several tables on one page are told apart by their first column: «Tabela: Comissão». */
function tableLabel(node: unknown): string {
  const header = node ? firstHeader(node as TextNode) : undefined;
  const text = header ? textOf(header).trim() : '';
  return text ? `Tabela: ${text}` : 'Tabela';
}

/** Whatever scrolls sideways can also be reached and scrolled with the keyboard. */
const components: Components = {
  // A section named by a single word can be linked to: «## Temas» answers to #temas.
  h2: ({ node: _node, children, ...props }) => (
    <h2 id={typeof children === 'string' ? headingId(children) : undefined} {...props}>
      {children}
    </h2>
  ),
  pre: ({ node: _node, ...props }) => (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling area needs keyboard access
    <pre tabIndex={0} {...props} />
  ),
  table: ({ node, ...props }) => (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling area needs keyboard access
    <section className="table-scroll" tabIndex={0} aria-label={tableLabel(node)}>
      <table {...props} />
    </section>
  ),
};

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
        <Markdown remarkPlugins={[remarkGfm]} components={components}>
          {markdown}
        </Markdown>
      </article>
    </Page>
  );
}
