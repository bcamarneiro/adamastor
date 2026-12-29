/**
 * The mark: one eye, looking down. The lower lid is a straight line, so the eye
 * can rest on the edge of whatever it is watching. The lids and the pupil take
 * currentColor, which has to be dark: the white of the eye is always white. On a
 * dark ground, give it the yellow tile (bg-yellow p-1 text-ink).
 *
 * Sizes: sm (24px), md (32px), lg (48px). A width or height class overrides them.
 */

interface DebaixoDolhoLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Hide it from assistive technology when the name is written next to it. */
  decorative?: boolean;
}

const sizes = {
  sm: 24,
  md: 32,
  lg: 48,
};

const DebaixoDolhoLogo = ({
  className = '',
  size = 'md',
  decorative = false,
}: DebaixoDolhoLogoProps) => {
  const dimension = sizes[size];

  return (
    <svg
      viewBox="0 0 32 32"
      width={dimension}
      height={dimension}
      fill="currentColor"
      className={className}
      role="img"
      aria-label="Debaixo d'olho"
      aria-hidden={decorative || undefined}
    >
      <path fill="#fff" d="M2 23.5C7 14 11 9 16 9s9 5 14 14.5z" />
      <path d="M0 24C4.5 11.5 9.8 5.5 16 5.5S27.5 11.5 32 24h-3.2C24.2 14.8 20.4 10 16 10S7.8 14.8 3.2 24z" />
      <path
        fillRule="evenodd"
        d="M10.6 24a6.7 6.7 0 1 1 10.8 0zm2.7-7.4a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z"
      />
      <path d="M0 23h32v3.5H0z" />
    </svg>
  );
};

export default DebaixoDolhoLogo;
