import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const init = vi.fn();
const capture = vi.fn();
vi.mock('posthog-js/dist/module.slim.no-external', () => ({ posthog: { init, capture } }));

/** A fresh copy: the module starts the library once and remembers it. */
async function fresh() {
  vi.resetModules();
  return import('./measure');
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(() => {
  init.mockClear();
  capture.mockClear();
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('onlyAllowed', () => {
  it('lets through only what the privacy page describes', async () => {
    const { onlyAllowed } = await fresh();
    const event = {
      uuid: '1',
      event: '$pageview',
      properties: {
        token: 'phc_test',
        $current_url: 'https://site.pt/semana/porto?q=aborto',
        $pathname: '/distrito/porto',
        $referring_domain: 'www.publico.pt',
        $referrer: 'https://www.publico.pt/artigo',
        $screen_height: 900,
        title: 'Porto',
      },
      $set: { $initial_current_url: 'https://site.pt/?q=aborto' },
      $set_once: { $initial_referrer: 'x' },
    };
    const sent = onlyAllowed(event as never);
    expect(sent).toEqual({
      uuid: '1',
      event: '$pageview',
      properties: {
        token: 'phc_test',
        $current_url: 'https://site.pt/semana/:circulo',
        $pathname: '/distrito/:circulo',
        $referring_domain: 'www.publico.pt',
        $geoip_disable: true,
      },
    });
  });

  it('keeps an event already dropped as dropped', async () => {
    const { onlyAllowed } = await fresh();
    expect(onlyAllowed(null)).toBeNull();
  });
});

describe('measuring', () => {
  it('starts without cookies, once, and counts the page that was open', async () => {
    const { measurePage, measure } = await fresh();
    window.history.replaceState(null, '', '/votacoes');
    measurePage();
    window.history.replaceState(null, '', '/agenda');
    measure('descarregou', { kind: 'csv' });
    await vi.waitFor(() => expect(capture).toHaveBeenCalledTimes(2));

    expect(init).toHaveBeenCalledTimes(1);
    expect(init.mock.calls[0][1]).toMatchObject({
      api_host: '/ingest',
      cookieless_mode: 'always',
      person_profiles: 'never',
      disable_session_recording: true,
      autocapture: false,
    });
    expect(capture).toHaveBeenCalledWith(
      '$pageview',
      expect.objectContaining({ $pathname: '/votacoes' })
    );
    expect(capture).toHaveBeenCalledWith('descarregou', { kind: 'csv' });
  });

  it('does nothing without a key', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', '');
    const { measurePage } = await fresh();
    measurePage();
    await settle();
    expect(init).not.toHaveBeenCalled();
  });

  it.each([
    { doNotTrack: '1' },
    { globalPrivacyControl: true },
  ])('does nothing when the browser asks not to be measured: %o', async (browser) => {
    vi.stubGlobal('navigator', browser);
    const { measurePage } = await fresh();
    measurePage();
    await settle();
    expect(init).not.toHaveBeenCalled();
  });
});

describe('siteOf', () => {
  it('names only the site, and only when the link leaves this one', async () => {
    const { siteOf } = await fresh();
    document.body.innerHTML = `
      <a id="out" href="https://www.parlamento.pt/a?b=c"><span>Fonte</span></a>
      <a id="in" href="/votacoes">Votações</a>
      <a id="mail" href="mailto:a@b.pt">Email</a>
      <p>Texto</p>`;
    expect(siteOf(document.querySelector('#out span'))).toBe('www.parlamento.pt');
    expect(siteOf(document.querySelector('#in'))).toBeNull();
    expect(siteOf(document.querySelector('#mail'))).toBeNull();
    expect(siteOf(document.querySelector('p'))).toBeNull();
    expect(siteOf(null)).toBeNull();
  });
});
