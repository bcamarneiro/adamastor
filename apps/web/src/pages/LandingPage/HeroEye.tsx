import { useEffect, useRef } from 'react';

/** How far the pupil travels, in viewBox units. */
const REACH_X = 34;
const REACH_Y = 10;

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

/**
 * The mark, large. The lower lid is the edge of the cover itself, so the eye
 * rests on the page and looks down at the listing. The pupil follows the pointer
 * a little; without a pointer, or with reduced motion, it stays put.
 */
export function HeroEye({ className }: { className?: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pupilRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const canFollow = window.matchMedia?.(
      '(pointer: fine) and (prefers-reduced-motion: no-preference)'
    ).matches;
    if (!canFollow) return;

    let frame = 0;
    const follow = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = svgRef.current?.getBoundingClientRect();
        if (!box || !pupilRef.current) return;
        const x = clamp((event.clientX - (box.left + box.width / 2)) / (window.innerWidth / 2));
        const y = clamp((event.clientY - box.bottom) / (window.innerHeight / 2));
        pupilRef.current.style.transform = `translate(${x * REACH_X}px, ${y * REACH_Y}px)`;
      });
    };

    window.addEventListener('pointermove', follow, { passive: true });
    return () => {
      window.removeEventListener('pointermove', follow);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <svg ref={svgRef} viewBox="0 0 400 186" className={className} aria-hidden="true">
      <clipPath id="hero-eye-opening">
        <path d="M31 186C82 94 136 46 200 46s118 48 169 140z" />
      </clipPath>
      <path d="M0 186C54 66 122 0 200 0s146 66 200 186z" fill="var(--color-ink)" />
      <g clipPath="url(#hero-eye-opening)">
        <rect width="400" height="186" fill="#fff" />
        <g
          ref={pupilRef}
          className="transition-transform duration-200 ease-out"
          style={{ transform: `translate(${-REACH_X * 0.6}px, ${REACH_Y * 0.6}px)` }}
        >
          <circle cx="200" cy="148" r="70" fill="var(--color-ink)" />
          <circle cx="176" cy="122" r="14" fill="#fff" />
        </g>
      </g>
    </svg>
  );
}
