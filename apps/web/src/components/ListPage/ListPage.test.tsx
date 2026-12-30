import { fireEvent, render, screen, within } from '@testing-library/react';
import { useRef } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { OTHER_THEME, THEMES } from 'shared';
import { describe, expect, it, vi } from 'vitest';
import {
  Choice,
  ChoiceGroup,
  CountLine,
  LIST_SOURCE_TITLE,
  ListRow,
  ListSource,
  LoadMore,
  readTheme,
  SearchField,
  SelectField,
  ThemeSelect,
  useFocusFirstNew,
} from './index';

const FIRST_THEME = THEMES[0];
const SECOND_THEME = THEMES[1];

describe('Choice and ChoiceGroup', () => {
  it('names the group and says which choice is on', () => {
    const onClick = vi.fn();
    render(
      <ChoiceGroup legend="Filtrar por estado">
        <Choice active onClick={onClick}>
          Todas
        </Choice>
        <Choice active={false} onClick={onClick}>
          Respondidas
        </Choice>
      </ChoiceGroup>
    );

    const group = screen.getByRole('group', { name: 'Filtrar por estado' });
    expect(within(group).getByRole('button', { name: 'Todas' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    const off = within(group).getByRole('button', { name: 'Respondidas' });
    expect(off).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(off);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('SearchField', () => {
  it('ties the label and the hint to the field and clears with Escape', () => {
    const onChange = vi.fn();
    render(
      <SearchField
        id="sample-search"
        label="Pesquisar petições"
        hint="Procura no assunto."
        value="saude"
        onChange={onChange}
      />
    );

    const field = screen.getByLabelText('Pesquisar petições');
    expect(field).toHaveAttribute('type', 'search');
    expect(field).toHaveAccessibleDescription('Procura no assunto.');

    fireEvent.change(field, { target: { value: 'escola' } });
    expect(onChange).toHaveBeenLastCalledWith('escola');
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('leaves Escape alone when the field is empty', () => {
    const onChange = vi.fn();
    render(
      <SearchField id="empty-search" label="Pesquisar" hint="" value="" onChange={onChange} />
    );
    fireEvent.keyDown(screen.getByLabelText('Pesquisar'), { key: 'Escape' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('SelectField and ThemeSelect', () => {
  it('lists the options in the order given', () => {
    const onChange = vi.fn();
    render(
      <SelectField
        id="sample-type"
        label="Tipo"
        value=""
        onChange={onChange}
        options={[
          { value: '', label: 'Todos os tipos' },
          { value: 'a', label: 'Projeto de Lei' },
        ]}
      />
    );
    const select = screen.getByLabelText('Tipo');
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent)
    ).toEqual(['Todos os tipos', 'Projeto de Lei']);
    fireEvent.change(select, { target: { value: 'a' } });
    expect(onChange).toHaveBeenCalledWith('a');
  });

  it('offers every theme in the order of the site, the catch-all last, and says the order', () => {
    const onChange = vi.fn();
    render(<ThemeSelect id="sample-theme" value={null} onChange={onChange} />);

    const select = screen.getByLabelText('Tema') as HTMLSelectElement;
    const values = within(select)
      .getAllByRole('option')
      .map((option) => (option as HTMLOptionElement).value);
    expect(values).toEqual(['', ...THEMES.map((theme) => theme.id), OTHER_THEME]);
    expect(select).toHaveAccessibleDescription('Temas por ordem alfabética.');

    fireEvent.change(select, { target: { value: FIRST_THEME.id } });
    expect(onChange).toHaveBeenLastCalledWith(FIRST_THEME.id);
  });

  it('gives back nothing when the reader returns to all themes', () => {
    const onChange = vi.fn();
    render(<ThemeSelect id="sample-theme" value={FIRST_THEME.id} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Tema'), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('reads only themes the site knows from the address', () => {
    expect(readTheme(FIRST_THEME.id)).toBe(FIRST_THEME.id);
    expect(readTheme(OTHER_THEME)).toBe(OTHER_THEME);
    expect(readTheme('')).toBeNull();
    expect(readTheme('not-a-theme')).toBeNull();
  });
});

describe('CountLine', () => {
  it('announces the sentence and offers to clear only while a filter is on', () => {
    const onClear = vi.fn();
    const { rerender } = render(
      <CountLine onClear={onClear} actions={<button type="button">Descarregar CSV</button>}>
        A mostrar 30 de 120 petições
      </CountLine>
    );

    expect(screen.getByRole('status')).toHaveTextContent('A mostrar 30 de 120 petições');
    expect(screen.getByRole('button', { name: 'Descarregar CSV' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(onClear).toHaveBeenCalledTimes(1);

    rerender(<CountLine>120 petições</CountLine>);
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull();
  });
});

describe('ListRow', () => {
  const renderRow = (row: React.ReactNode) => render(<MemoryRouter>{row}</MemoryRouter>);

  it('puts the title first, then date, type and state in that order, then the themes', () => {
    renderRow(
      <ListRow
        data-testid="sample-row"
        title="Texto de exemplo"
        to="/exemplo/1"
        date="12 de março de 2026"
        kind="Projeto de Lei n.º 10"
        state="Em comissão"
        themes={[FIRST_THEME.id, SECOND_THEME.id]}
        aside={<p>Ao lado</p>}
      >
        <p>Outros factos</p>
      </ListRow>
    );

    const row = screen.getByTestId('sample-row');
    expect(row.tagName).toBe('ARTICLE');
    const heading = within(row).getByRole('heading', { level: 2, name: 'Texto de exemplo' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(within(heading).getByRole('link')).toHaveAttribute('href', '/exemplo/1');

    const facts = within(row).getByTestId('row-facts');
    expect(
      [...facts.querySelectorAll('[data-fact]')].map((el) => el.getAttribute('data-fact'))
    ).toEqual(['date', 'kind', 'state']);
    expect(facts).toHaveTextContent('12 de março de 2026 · Projeto de Lei n.º 10 · Em comissão');

    const themes = within(row).getByTestId('row-themes');
    expect(themes).toHaveTextContent(`Temas: ${FIRST_THEME.name}, ${SECOND_THEME.name}`);
    expect(within(themes).getByRole('link', { name: FIRST_THEME.name })).toHaveAttribute(
      'href',
      `/temas/${FIRST_THEME.id}`
    );

    // Title, facts, themes, then the rest: the same reading order on every list.
    const order = [heading, facts, themes, within(row).getByText('Outros factos')];
    for (let index = 1; index < order.length; index++) {
      expect(
        order[index - 1].compareDocumentPosition(order[index]) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
    expect(within(row).getByText('Ao lado')).toBeInTheDocument();
  });

  it('writes no link when the item has no page, and no line for what is not known', () => {
    renderRow(<ListRow level="h3" title="Sem página própria" kind="Pergunta n.º 5" themes={[]} />);

    const heading = screen.getByRole('heading', { level: 3, name: 'Sem página própria' });
    expect(within(heading).queryByRole('link')).toBeNull();
    expect(screen.getByTestId('row-facts')).toHaveTextContent(/^Pergunta n\.º 5$/);
    expect(screen.queryByTestId('row-themes')).toBeNull();
  });

  it('says «Tema» for one theme and skips ids the site does not know', () => {
    renderRow(<ListRow title="Um tema" themes={[FIRST_THEME.id, 'not-a-theme']} />);
    expect(screen.getByTestId('row-themes')).toHaveTextContent(`Tema: ${FIRST_THEME.name}`);
    expect(screen.queryByTestId('row-facts')).toBeNull();
  });
});

describe('LoadMore and useFocusFirstNew', () => {
  it('asks for more once, and not again while loading', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <LoadMore label="Ver mais votações" loading={false} onClick={onClick} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais votações' }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<LoadMore label="Ver mais votações" loading onClick={onClick} />);
    const busy = screen.getByRole('button', { name: 'A carregar…' });
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(busy);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  function Sample({ titles }: { titles: string[] }) {
    const list = useRef<HTMLDivElement>(null);
    const markFirstNew = useFocusFirstNew(list, titles.length);
    return (
      <>
        <div ref={list}>
          {titles.map((title) => (
            <ListRow key={title} title={title} />
          ))}
        </div>
        <button type="button" onClick={markFirstNew}>
          Ver mais
        </button>
      </>
    );
  }

  it('moves the focus to the title of the first new row', () => {
    const { rerender } = render(<Sample titles={['Primeira', 'Segunda']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais' }));
    rerender(<Sample titles={['Primeira', 'Segunda', 'Terceira', 'Quarta']} />);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Terceira' }));
  });

  it('leaves the focus where it is when rows arrive without the button', () => {
    const { rerender } = render(<Sample titles={['Primeira']} />);
    rerender(<Sample titles={['Primeira', 'Segunda']} />);
    expect(document.activeElement).toBe(document.body);
  });
});

describe('ListSource', () => {
  it('has the same title on every list page', () => {
    render(
      <ListSource id="como-contamos">
        <p>Conta as petições da XVII Legislatura.</p>
      </ListSource>
    );
    expect(LIST_SOURCE_TITLE).toBe('Como contamos');
    expect(screen.getByRole('heading', { name: 'Como contamos' })).toBeInTheDocument();
    expect(screen.getByTestId('list-source')).toHaveTextContent(
      'Conta as petições da XVII Legislatura.'
    );
  });
});
