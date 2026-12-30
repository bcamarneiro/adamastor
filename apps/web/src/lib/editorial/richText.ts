/**
 * Inline rich-text runs for structured editorial pages shared by the React app and the
 * server HTML renderer. Keeps links, emphasis and inline code in one place without JSX.
 */
export type InlineRun =
  | string
  | { readonly kind: 'strong'; readonly text: string }
  | { readonly kind: 'em'; readonly text: string }
  | { readonly kind: 'code'; readonly text: string }
  | {
      readonly kind: 'link';
      readonly label: string;
      readonly href: string;
      readonly external?: boolean;
      readonly mono?: boolean;
    };

export type RichText = readonly InlineRun[];
