import { X } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';

export interface PickerOption<T> {
  id: string;
  name: ReactNode;
  detail: ReactNode;
  /** What the search looks into. */
  text: string;
  item: T;
}

interface PickerProps<T> {
  label: string;
  placeholder: string;
  emptyMessage: string;
  options: PickerOption<T>[];
  isLoading: boolean;
  /** What to show once something is picked. */
  selected: ReactNode | null;
  onSelect: (item: T | null) => void;
  excludeId?: string;
}

/** One side of a comparison: search, pick, change your mind. */
export function Picker<T>({
  label,
  placeholder,
  emptyMessage,
  options,
  isLoading,
  selected,
  onSelect,
  excludeId,
}: PickerProps<T>) {
  const inputId = useId();
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const needle = search.trim().toLowerCase();
  const visible = options.filter(
    (option) => option.id !== excludeId && option.text.toLowerCase().includes(needle)
  );

  if (selected) {
    return (
      <div>
        <p className="mb-1 font-semibold text-sm">{label}</p>
        <div className="flex min-h-11 items-center justify-between gap-3 bg-yellow pl-3 text-ink">
          <div className="min-w-0 py-2">{selected}</div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="grid size-11 shrink-0 place-items-center hover:bg-ink hover:text-yellow"
            aria-label="Limpar seleção"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block font-semibold text-sm">
        {label}
      </label>
      <input
        id={inputId}
        type="text"
        autoComplete="off"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder={placeholder}
        className="field"
      />

      {isOpen && (
        <div
          data-testid="picker-results"
          className="max-h-72 overflow-y-auto border-2 border-neutral-12 border-t-0"
        >
          {isLoading && <p className="p-3 text-sm">A carregar...</p>}
          {!isLoading && visible.length === 0 && <p className="p-3 text-sm">{emptyMessage}</p>}
          {!isLoading &&
            visible.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onSelect(option.item);
                  setSearch('');
                  setIsOpen(false);
                }}
                className="type-narrow flex min-h-11 w-full items-baseline gap-3 px-3 py-2 text-left hover:bg-yellow hover:text-ink"
              >
                <div className="shrink-0 font-semibold">{option.name}</div>
                <div className="leader" />
                <div className="shrink-0 text-sm">{option.detail}</div>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
