import { Link } from 'react-router-dom';
import { type Theme, useAppSettingsStore } from '@/store/useAppSettingsStore';
import DebaixoDolhoLogo from './ui/Icons/DebaixoDolhoLogo';

const REPO = 'https://github.com/bcamarneiro/debaixo-dolho';

interface FooterLink {
  label: string;
  /** A route of this site, or the full address of another one. */
  to: string;
}

const groups: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Consultar',
    links: [
      { to: '/report-card', label: 'Deputados do teu círculo' },
      { to: '/lista', label: 'Deputados' },
      { to: '/distritos', label: 'Círculos' },
      { to: '/partidos', label: 'Partidos' },
      { to: '/votacoes', label: 'Votações' },
      { to: '/como-votavas', label: 'E tu, como votavas?' },
      { to: '/temas', label: 'Temas' },
      { to: '/agenda', label: 'Agenda' },
      { to: '/initiatives', label: 'Iniciativas' },
      { to: '/diplomas', label: 'Do voto à lei (Diplomas)' },
      { to: '/perguntas', label: 'Perguntas ao Governo' },
      { to: '/peticoes', label: 'Petições' },
      { to: '/parliament', label: 'Parlamento' },
    ],
  },
  {
    title: 'O projeto',
    links: [
      { to: '/missao', label: 'A nossa missão' },
      { to: '/about', label: 'Sobre' },
      { to: '/metodologia', label: 'Metodologia' },
      { to: '/dados', label: 'Estado dos dados' },
      { to: '/contribuir', label: 'Contribuir' },
      { to: '/privacidade', label: 'Privacidade' },
      { to: REPO, label: 'Código fonte (GitHub)' },
    ],
  },
  {
    title: 'Fontes oficiais',
    links: [
      { to: 'https://www.parlamento.pt/', label: 'Assembleia da República' },
      {
        to: 'https://www.parlamento.pt/DeputadoGP/Paginas/Deputados.aspx',
        label: 'Lista oficial de deputados',
      },
      {
        to: 'https://www.parlamento.pt/Legislacao/Paginas/ConstituicaoRepublicaPortuguesa.aspx',
        label: 'Constituição da República',
      },
    ],
  },
];

const linkClass = 'inline-block py-1.5 hover:text-yellow hover:underline underline-offset-4';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Como no aparelho' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

function ThemeChoice() {
  const { theme, setTheme } = useAppSettingsStore();

  return (
    <fieldset className="mt-10">
      <legend className="mb-1 font-bold text-white">Aspeto</legend>
      <div className="type-narrow flex flex-wrap gap-x-5">
        {THEMES.map(({ value, label }) => (
          <label key={value} className="inline-flex min-h-8 cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="tema"
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
              className="size-4 accent-yellow"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const Footer = () => {
  return (
    <footer className="bg-ink text-[#d5d3ca]">
      <div className="page-width pt-12 pb-8 md:pt-16">
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-bold text-lg text-yellow tracking-tight"
            >
              <DebaixoDolhoLogo size="md" decorative className="bg-yellow p-1 text-ink" />
              Debaixo d'olho
            </Link>
            <p className="mt-3 max-w-[34ch]">
              Projeto aberto de cidadania ativa, feito com os dados públicos da Assembleia da
              República.
            </p>
          </div>

          {groups.map((group) => (
            <div key={group.title}>
              <h2 className="mb-2 font-bold text-white">{group.title}</h2>
              <ul className="type-narrow">
                {group.links.map((link) => (
                  <li key={link.to}>
                    {link.to.startsWith('http') ? (
                      <a
                        href={link.to}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={linkClass}
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link to={link.to} className={linkClass}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <ThemeChoice />

        <div className="type-narrow mt-6 flex flex-wrap justify-between gap-x-6 gap-y-1 border-[#4a483f] border-t pt-4 text-sm">
          <p>© {new Date().getFullYear()} Debaixo d'olho. Fonte: dados públicos da AR.</p>
          <p>v{__APP_VERSION__}</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
