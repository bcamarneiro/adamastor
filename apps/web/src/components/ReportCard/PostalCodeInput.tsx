import { useCallback, useRef, useState } from 'react';

interface PostalCodeInputProps {
  onSubmit: (postalCode: string) => void;
  isLoading?: boolean;
  error?: string | null;
}

export function PostalCodeInput({ onSubmit, isLoading, error }: PostalCodeInputProps) {
  const [value, setValue] = useState('');
  const [isTooShort, setIsTooShort] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const message = isTooShort ? 'Escreve pelo menos os quatro primeiros algarismos.' : error;

  const formatPostalCode = useCallback((input: string) => {
    // Remove non-digits
    const digits = input.replace(/\D/g, '');

    // Format as XXXX-XXX
    if (digits.length <= 4) {
      return digits;
    }
    return `${digits.slice(0, 4)}-${digits.slice(4, 7)}`;
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPostalCode(e.target.value);
    setValue(formatted);
    setIsTooShort(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = value.replace(/\D/g, '');
    if (digits.length < 4) {
      setIsTooShort(true);
      inputRef.current?.focus();
      return;
    }
    onSubmit(digits.substring(0, 4));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full max-w-sm">
      <label htmlFor="postal-code" className="mb-1.5 block font-semibold text-sm">
        O teu código postal
      </label>
      <div className="flex">
        <input
          ref={inputRef}
          id="postal-code"
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="1000-001"
          value={value}
          onChange={handleChange}
          maxLength={8}
          aria-invalid={Boolean(message)}
          aria-describedby={message ? 'postal-code-error' : undefined}
          className={`h-14 w-full min-w-0 flex-1 border-2 border-r-0 bg-white px-4 text-ink text-xl tabular-nums placeholder:text-[#6a675d] ${
            message ? 'border-danger-9' : 'border-ink'
          }`}
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading}
          className="grid h-14 min-w-24 place-items-center bg-ink px-6 font-bold text-lg text-yellow hover:bg-[#35332b] disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <span
                aria-hidden="true"
                className="block size-5 animate-spin rounded-full border-2 border-yellow border-t-transparent"
              />
              <span className="sr-only">A procurar</span>
            </>
          ) : (
            'Ver'
          )}
        </button>
      </div>
      {message && (
        <p id="postal-code-error" role="alert" className="mt-2 font-semibold text-sm">
          {message}
        </p>
      )}
    </form>
  );
}
