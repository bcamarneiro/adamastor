import type { ReactNode } from 'react';
import { OTHER_THEME, THEMES } from 'shared';
import { cn } from '@/lib/utils';
import { findThemeInfo } from '@/services/themes/themes';

/**
 * The filters of a list page, always in this order: the search field, the fields that open
 * a long list (theme, type, entity), the groups of buttons, and last what the address
 * restricts without a control of its own.
 */
export function ListFilters({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-testid="list-filters" className={cn('mb-8 space-y-5', className)}>
      {children}
    </div>
  );
}

/** Fields side by side on a wide screen, one under the other on a phone. */
export function FilterFields({ children }: { children: ReactNode }) {
  return <div className="grid max-w-3xl gap-x-5 gap-y-5 sm:grid-cols-2">{children}</div>;
}

interface SearchFieldProps {
  id: string;
  label: string;
  /** What the search looks at. */
  hint: string;
  value: string;
  onChange: (value: string) => void;
}

export function SearchField({ id, label, hint, value, onChange }: SearchFieldProps) {
  return (
    <div className="max-w-xl">
      <label htmlFor={id} className="mb-1 block font-semibold text-sm">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) onChange('');
        }}
        aria-describedby={`${id}-hint`}
        className="field"
      />
      <p id={`${id}-hint`} className="mt-1 text-neutral-10 text-sm">
        {hint}
      </p>
    </div>
  );
}

interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** The first option is the one that filters nothing; its value is the empty string. */
  options: readonly { value: string; label: string }[];
  hint?: string;
}

export function SelectField({ id, label, value, onChange, options, hint }: SelectFieldProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block font-semibold text-sm">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="field"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-neutral-10 text-sm">
          {hint}
        </p>
      )}
    </div>
  );
}

const THEME_OPTIONS = [
  { value: '', label: 'Todos os temas' },
  ...THEMES.map((theme) => ({ value: theme.id as string, label: theme.name as string })),
  { value: OTHER_THEME, label: findThemeInfo(OTHER_THEME)?.name ?? OTHER_THEME },
];

/** The word in the address that holds the theme, on every list. */
export const THEME_PARAM = 'tema';

/** A theme the site knows, or nothing: an address can carry any word. */
export function readTheme(param: string): string | null {
  return param && findThemeInfo(param) ? param : null;
}

/**
 * The same theme control on every list. Themes come in the alphabetical order the site uses
 * everywhere, with the catch-all last.
 */
export function ThemeSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string | null;
  onChange: (theme: string | null) => void;
}) {
  return (
    <SelectField
      id={id}
      label="Tema"
      value={value ?? ''}
      onChange={(next) => onChange(next || null)}
      options={THEME_OPTIONS}
      hint="Temas por ordem alfabética."
    />
  );
}
