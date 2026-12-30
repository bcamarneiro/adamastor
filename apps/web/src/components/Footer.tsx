import { Link } from 'react-router-dom';
import { type Theme, useAppSettingsStore } from '@/store/useAppSettingsStore';
import { PROJECT_PAGES, type ProjectPage, pagesUnder, SECTIONS } from './layout/siteMap';
import DebaixoDolhoLogo from './ui/Icons/DebaixoDolhoLogo';

const SOURCES: ProjectPage[] = [
  { path: 'https://www.parlamento.pt/', label: 'Assembleia da República' },
  {
    path: 'https://www.parlamento.pt/DeputadoGP/Paginas/Deputados.aspx',
    label: 'Lista oficial de deputados',
  },
  {
    path: 'https://www.parlamento.pt/Legislacao/Paginas/ConstituicaoRepublicaPortuguesa.aspx',
    label: 'Constituição da República',
  },
];

const linkClass = 'inline-block py-1.5 hover:text-yellow hover:underline underline-offset-4';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Como no aparelho' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

function FooterLink({ path, label }: ProjectPage) {
  return path.startsWith('http') ? (
    <a href={path} target="_blank" rel="noopener noreferrer" className={linkClass}>
      {label}
    </a>
  ) : (
    <Link to={path} className={linkClass}>
      {label}
    </Link>
  );
}

function LinkGroup({ title, links }: { title: string; links: ProjectPage[] }) {
  return (
    <div>
      <h2 className="mb-2 font-bold text-white">{title}</h2>
      <ul className="type-narrow">
        {links.map((link) => (
          <li key={link.path}>
            <FooterLink {...link} />
          </li>
        ))}
      </ul>
    </div>
  );
}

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

          <div>
            <h2 className="mb-2 font-bold text-white">Consultar</h2>
            <ul className="type-narrow">
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <FooterLink path={section.path} label={section.label} />
                  {pagesUnder(section).length > 0 && (
                    <ul className="flex flex-wrap gap-x-4 pb-1.5 pl-4">
                      {pagesUnder(section).map((page) => (
                        <li key={page.path}>
                          <FooterLink path={page.path} label={page.label} />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <LinkGroup title="O projeto" links={PROJECT_PAGES} />
          <LinkGroup title="Fontes oficiais" links={SOURCES} />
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
