import { CURRENT_LEGISLATURE_LABEL } from 'shared';
import { Section } from '@/components/layout';
import { type DecreeProcess, INITIATIVES_OPEN_DATA_URL } from '@/services/decrees/decrees';
import { formatPortugueseDate } from '@/services/freshness/freshness';
import { DecreeTimeline } from './DecreeTimeline';

/** Source, scope and data date of the steps, the same wherever they are shown. */
export function DecreeStepsSource({ lastSyncedAt }: { lastSyncedAt: string | null | undefined }) {
  return (
    <>
      Âmbito: decretos da Assembleia da República da {CURRENT_LEGISLATURE_LABEL}. Dados atualizados
      a {lastSyncedAt ? formatPortugueseDate(new Date(lastSyncedAt)) : 'sem dados'}. Fonte:{' '}
      <a
        href={INITIATIVES_OPEN_DATA_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="link"
      >
        Iniciativas no parlamento.pt
      </a>
      .
    </>
  );
}

interface DecreeStepsSectionProps {
  decrees: DecreeProcess[] | undefined;
  lastSyncedAt: string | null | undefined;
  /** Shown when there is no decree to list; without it the section is left out. */
  emptyText?: string;
  currentDiplomaId?: string;
  currentInitiativeId?: string;
}

/** "Depois da votação" on the page of one diploma or one initiative. */
export function DecreeStepsSection({
  decrees,
  lastSyncedAt,
  emptyText,
  currentDiplomaId,
  currentInitiativeId,
}: DecreeStepsSectionProps) {
  const rows = decrees ?? [];
  if (rows.length === 0 && !emptyText) return null;

  return (
    <Section
      id="depois-da-votacao"
      title="Depois da votação"
      note={
        <>
          O que o registo oficial diz que aconteceu a cada decreto depois de aprovado, passo a
          passo. O estado é de cada decreto, não da iniciativa. O ficheiro não indica o tipo de
          veto; quando o registo do veto refere um acórdão do Tribunal Constitucional, mostramos
          essa referência tal como está escrita. <DecreeStepsSource lastSyncedAt={lastSyncedAt} />
        </>
      }
    >
      {rows.length > 0 ? (
        rows.map((decree) => (
          <DecreeTimeline
            key={decree.decree_key}
            decree={decree}
            currentDiplomaId={currentDiplomaId}
            currentInitiativeId={currentInitiativeId}
          />
        ))
      ) : (
        <p className="text-neutral-10 text-sm">{emptyText}</p>
      )}
    </Section>
  );
}

export default DecreeStepsSection;
