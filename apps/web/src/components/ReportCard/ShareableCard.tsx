import { QRCodeSVG } from 'qrcode.react';
import { forwardRef } from 'react';
import { formatAttendanceRate, initiativesLabel } from '../../lib/deputyIndicators';
import type { DeputyDetail } from '../../lib/supabase';

interface ShareableCardProps {
  deputy: DeputyDetail;
}

export const ShareableCard = forwardRef<HTMLDivElement, ShareableCardProps>(({ deputy }, ref) => {
  const attendance = formatAttendanceRate(deputy);
  const profileUrl = `${window.location.origin}/deputado/${deputy.id}`;

  // Fixed colours: the image looks the same whatever theme it was made in.
  return (
    <div
      ref={ref}
      className="flex h-[1080px] w-[1080px] flex-col justify-between bg-yellow p-16 font-sans text-ink"
    >
      <div className="flex items-center justify-between">
        <div className="type-wide text-4xl">Debaixo d'olho</div>
        <div className="text-2xl">{window.location.host}</div>
      </div>

      {/* No photo: parlamento.pt does not let other sites draw its pictures into an image. */}
      <div>
        <h1 className="type-wide text-8xl">{deputy.short_name}</h1>
        <p className="mt-6 text-4xl">
          {deputy.party_acronym} | {deputy.district_name}
        </p>
      </div>

      {/* Two separate facts, with no grade and no position. */}
      <div className="type-narrow flex flex-col gap-4 border-ink border-t-4 pt-6 text-4xl">
        <div className="flex items-baseline gap-4" data-testid="share-attendance">
          <span>Presenças em plenário</span>
          <span className="leader" aria-hidden="true" />
          <span className="font-bold text-6xl">{attendance ?? 'sem dados'}</span>
        </div>
        <div className="flex items-baseline gap-4" data-testid="share-initiatives">
          <span className="first-letter:uppercase">{initiativesLabel(deputy.proposal_count)}</span>
          <span className="leader" aria-hidden="true" />
          <span className="font-bold text-6xl">{deputy.proposal_count}</span>
        </div>
      </div>

      <div className="flex items-end justify-between text-2xl">
        <div>Fonte: parlamento.pt</div>
        <div className="flex items-center gap-5">
          <div>Lê o código para ver mais</div>
          <QRCodeSVG value={profileUrl} size={110} bgColor="transparent" fgColor="#16150f" />
        </div>
      </div>
    </div>
  );
});

ShareableCard.displayName = 'ShareableCard';
