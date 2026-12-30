import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AmbiguousPostalChoice } from '@/components/ReportCard/AmbiguousPostalChoice';
import { PostalCodeInput } from '@/components/ReportCard/PostalCodeInput';
import { slugify } from '@/lib/slug';
import type { CircleChoice, SavedDistrict } from '@/services/circle/savedDistrict';
import { useDistrictStats } from '@/services/districts';
import { useDistrictByPostal } from '@/services/reportCard/useDistrictByPostal';

interface CircleFinderProps {
  choice: CircleChoice;
  /** False when the browser refused to store the choice. */
  isKept: boolean;
  choose: (district: SavedDistrict) => void;
  skip: () => void;
  forget: () => void;
  /** False on pages that need a circle (such as `/semana`) and hide "Usar sem escolher". */
  showSkip?: boolean;
}

const EMIGRATION_CIRCLES = ['Europa', 'Fora da Europa'];

/** The other way in: every circle in a list, for who has no postcode at hand or votes abroad. */
function CircleSelect({ onChoose }: { onChoose: (district: SavedDistrict) => void }) {
  const { data: circles, isLoading, error } = useDistrictStats();
  const [slug, setSlug] = useState('');
  const [isMissing, setIsMissing] = useState(false);
  const select = useRef<HTMLSelectElement>(null);

  if (error) {
    return (
      <p className="mt-5 text-sm">
        Não foi possível carregar a lista de círculos. Usa o código postal ou tenta mais tarde.
      </p>
    );
  }
  if (!isLoading && !circles?.length) return null;

  const options = (circles ?? []).map((circle) => ({
    slug: slugify(circle.name),
    name: circle.name,
  }));
  const hasEmigration = EMIGRATION_CIRCLES.every((name) => options.some((o) => o.name === name));
  const pending = isLoading || options.length === 0;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const chosen = options.find((option) => option.slug === slug);
    if (!chosen) {
      setIsMissing(true);
      select.current?.focus();
      return;
    }
    onChoose(chosen);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-5 w-full max-w-sm">
      <label htmlFor="circle-select" className="mb-1.5 block font-semibold text-sm">
        Ou escolhe o círculo na lista
      </label>
      <div className="flex">
        <select
          ref={select}
          id="circle-select"
          value={slug}
          disabled={pending}
          onChange={(event) => {
            setSlug(event.target.value);
            setIsMissing(false);
          }}
          aria-invalid={isMissing}
          aria-describedby={isMissing ? 'circle-select-error' : 'circle-select-note'}
          className={`h-11 w-full min-w-0 flex-1 border-2 border-r-0 bg-white px-3 text-ink ${
            isMissing ? 'border-danger-9' : 'border-ink'
          }`}
        >
          <option value="">Círculo eleitoral…</option>
          {options.map((option) => (
            <option key={option.slug} value={option.slug}>
              {option.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending}
          className="grid h-11 min-w-24 place-items-center bg-ink px-4 font-bold text-yellow hover:bg-[#35332b] disabled:opacity-60"
        >
          Escolher
        </button>
      </div>
      {isMissing && (
        <p id="circle-select-error" role="alert" className="mt-2 font-semibold text-sm">
          Escolhe um círculo da lista.
        </p>
      )}
      <p id="circle-select-note" className="mt-2 min-h-10 text-sm">
        Por ordem alfabética.
        {hasEmigration && ' Se votas no estrangeiro, escolhe Europa ou Fora da Europa.'}
      </p>
    </form>
  );
}

/**
 * Bloco de topo da landing: o círculo do cidadão, por código postal ou pela lista.
 * Um código postal não corresponde a um deputado, por isso a linguagem é sempre "círculo".
 * O que se escolhe fica neste navegador: nunca vai para o endereço da página.
 */
export function CircleFinder({
  choice,
  isKept,
  choose,
  skip,
  forget,
  showSkip = true,
}: CircleFinderProps) {
  const [postalCode, setPostalCode] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  /** Where the focus goes once the block has changed: the control that was used is gone. */
  const focusNext = useRef<'title' | 'field' | null>(null);

  const { data, isFetching, error, refetch } = useDistrictByPostal(postalCode);

  useEffect(() => {
    if (data?.district && !data.ambiguous) {
      focusNext.current = 'title';
      setNotice(`Círculo escolhido: ${data.district.name}.`);
      choose({ slug: data.district.slug, name: data.district.name });
      setPostalCode(null);
    }
  }, [data?.district, data?.ambiguous, choose]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the block changes shape
  useEffect(() => {
    if (focusNext.current === 'field') document.getElementById('postal-code')?.focus();
    else if (focusNext.current === 'title') title.current?.focus();
    focusNext.current = null;
  }, [choice]);

  const handleChoice = (district: SavedDistrict) => {
    focusNext.current = 'title';
    setNotice(`Círculo escolhido: ${district.name}.`);
    setPostalCode(null);
    choose(district);
  };

  const lookupError =
    data?.error || (error ? 'Não foi possível procurar o círculo. Tenta outra vez' : null);

  return (
    <section aria-labelledby="circle-finder-title" className="max-w-md">
      <h2 ref={title} id="circle-finder-title" tabIndex={-1} className="text-xl md:text-2xl">
        O teu círculo
      </h2>

      {choice.kind === 'district' && (
        <div className="mt-2">
          <p className="text-lg">
            <strong>{choice.name}</strong>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link to={`/distrito/${choice.slug}`} className="btn">
              Ver os deputados eleitos
            </Link>
            <button
              type="button"
              onClick={() => {
                focusNext.current = 'field';
                setNotice('');
                forget();
              }}
              className="link min-h-11"
            >
              Mudar de círculo
            </button>
            <button
              type="button"
              onClick={() => {
                focusNext.current = 'title';
                setNotice('Escolha esquecida: já não há nada guardado neste navegador.');
                forget();
              }}
              className="link min-h-11"
            >
              Esquecer
            </button>
            <Link to="/semana" className="link inline-flex min-h-11 items-center font-semibold">
              A tua semana
            </Link>
          </div>
          <p className="mt-2 text-sm">
            {isKept
              ? 'Guardado só neste navegador, para a próxima visita.'
              : 'O teu navegador não deixou guardar a escolha: vale enquanto esta página estiver aberta.'}
          </p>
        </div>
      )}

      {choice.kind === 'none' && (
        <div className="mt-2">
          <p>Estás a usar o site sem escolher um círculo.</p>
          <button
            type="button"
            onClick={() => {
              focusNext.current = 'field';
              setNotice('');
              forget();
            }}
            className="btn-outline mt-3"
          >
            Escolher um círculo
          </button>
        </div>
      )}

      {choice.kind === 'unset' && (
        <>
          <p className="mt-1 font-semibold">Quem te representa no Parlamento?</p>
          <p className="mb-4">
            Diz-nos onde votas e vês primeiro os deputados eleitos pelo teu círculo. Se preferires,{' '}
            <Link to="/distritos" className="link font-semibold">
              escolhe-o no mapa
            </Link>
            .
          </p>
          <PostalCodeInput
            onSubmit={(code) => {
              setNotice('');
              // The same code again is a second try: the first answer is still in memory.
              if (code === postalCode) refetch();
              else setPostalCode(code);
            }}
            isLoading={isFetching}
            error={lookupError ? `${lookupError}. Também podes escolher o círculo na lista.` : null}
          />
          {data?.ambiguous && data.district && data.alternativeDistrict && (
            <AmbiguousPostalChoice
              postalCode={postalCode || ''}
              districtA={data.district}
              alternativeDistrictName={data.alternativeDistrict}
              onChoice={(slug) =>
                handleChoice({
                  slug,
                  name:
                    slug === data.district?.slug
                      ? data.district.name
                      : (data.alternativeDistrict ?? ''),
                })
              }
            />
          )}
          <CircleSelect onChoose={handleChoice} />
          <p className="mt-4 text-sm">
            Os quatro primeiros algarismos do código postal servem só para encontrar o círculo, e a
            escolha fica guardada apenas neste navegador: não vai para estatísticas, para relatórios
            de erros nem para o endereço da página.
          </p>
          {showSkip && (
            <button
              type="button"
              onClick={() => {
                focusNext.current = 'title';
                setNotice('');
                setPostalCode(null);
                skip();
              }}
              className="link mt-1 min-h-11 font-semibold"
            >
              Usar sem escolher
            </button>
          )}
        </>
      )}

      <p role="status" className={choice.kind === 'unset' ? 'mt-2 text-sm' : 'sr-only'}>
        {notice}
      </p>
    </section>
  );
}
