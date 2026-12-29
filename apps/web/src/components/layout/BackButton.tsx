import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

/** Goes back to where the reader came from. */
export function BackButton() {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => navigate(-1)}
      className="link -my-2 inline-flex min-h-10 items-center gap-1.5 self-start text-sm"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Voltar
    </button>
  );
}
