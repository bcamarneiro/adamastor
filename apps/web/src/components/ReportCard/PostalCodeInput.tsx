import { useCallback, useState } from 'react';

interface PostalCodeInputProps {
  onSubmit: (postalCode: string) => void;
  isLoading?: boolean;
  error?: string | null;
}

export function PostalCodeInput({ onSubmit, isLoading, error }: PostalCodeInputProps) {
  const [value, setValue] = useState('');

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
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = value.replace(/\D/g, '');
    if (digits.length >= 4) {
      onSubmit(digits.substring(0, 4));
    }
  };

  const isValid = value.replace(/\D/g, '').length >= 4;

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-sm">
      <label htmlFor="postal-code" className="mb-1.5 block font-semibold text-sm">
        O teu código postal
      </label>
      <div className="flex">
        <input
          id="postal-code"
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="1000-001"
          value={value}
          onChange={handleChange}
          maxLength={8}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'postal-code-error' : undefined}
          className={`h-14 w-full min-w-0 flex-1 border-2 border-r-0 bg-white px-4 text-ink text-xl tabular-nums placeholder:text-[#6a675d] ${
            error ? 'border-danger-9' : 'border-ink'
          }`}
          disabled={isLoading}
        />
        {/* Stays black before it is valid: a greyed-out main action reads as broken. */}
        <button
          type="submit"
          disabled={!isValid || isLoading}
          className="grid h-14 min-w-24 place-items-center bg-ink px-6 font-bold text-lg text-yellow hover:bg-[#35332b] disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <span className="block size-5 animate-spin rounded-full border-2 border-yellow border-t-transparent" />
          ) : (
            'Ver'
          )}
        </button>
      </div>
      {error && (
        <p id="postal-code-error" className="mt-2 font-semibold text-sm">
          {error}
        </p>
      )}
    </form>
  );
}
