'use strict';

const { App, appTester, api, bundle, errorText, nock } = require('./helpers');
const { clock } = require('../lib/time');
const { symbolChoices, intradaySymbolChoices } = require('../lib/inputs');

const daily = App.triggers.new_daily_prices.operation.perform;
const alert = App.triggers.new_price_alert.operation.perform;

const latestReply = (rates, timestamp = 1765893603) => ({
  success: true,
  timestamp,
  rates,
  metadata: Object.fromEntries(Object.keys(rates).map((s) => [s, { unit: 'T.oz', quote: 'USD' }])),
});

const at = (iso) => jest.spyOn(clock, 'now').mockReturnValue(new Date(iso));

afterEach(() => {
  nock.cleanAll();
  jest.restoreAllMocks();
});

describe('New Daily Prices', () => {
  const input = { symbols: ['XAU', 'XAG'], hour: '9', weekdays_only: 'true' };

  it('does nothing while Zapier is recording existing items', async () => {
    at('2026-12-16T09:05:00Z');
    const result = await appTester(daily, bundle(input, { isPopulatingDedupe: true }), true);
    expect(result).toEqual([]);
  });

  it('does not call the API outside the chosen hour', async () => {
    at('2026-12-16T10:05:00Z'); // a Wednesday
    const result = await appTester(daily, bundle(input), true);
    expect(result).toEqual([]);
  });

  it('skips weekends unless asked not to', async () => {
    at('2026-12-19T09:05:00Z'); // a Saturday
    expect(await appTester(daily, bundle(input), true)).toEqual([]);

    api().get('/v3/rates/latest').query(true).reply(200, latestReply({ XAU: 1, XAG: 2 }));
    const result = await appTester(daily, bundle({ ...input, weekdays_only: false }), true);
    expect(result).toHaveLength(1);
  });

  it('fetches once inside the hour and reuses the cached result on later polls', async () => {
    const scope = api()
      .get('/v3/rates/latest')
      .query({ symbols: 'XAU,XAG' })
      .once()
      .reply(200, latestReply({ XAU: 4210.55, XAG: 52.13 }));

    at('2026-12-16T09:05:00Z');
    const first = await appTester(daily, bundle(input), true);
    at('2026-12-16T09:20:00Z');
    const second = await appTester(daily, bundle(input)); // cache kept between calls

    expect(scope.isDone()).toBe(true);
    expect(first[0].id).toBe('2026-12-16|XAU,XAG|default');
    expect(second[0]).toEqual(first[0]);
    expect(first[0].summary).toBe('XAU: 4,210.55 USD per T.oz\nXAG: 52.13 USD per T.oz');
  });

  it("uses the user's Zapier time zone for the hour and the date", async () => {
    api().get('/v3/rates/latest').query(true).reply(200, latestReply({ XAU: 1, XAG: 2 }));
    at('2026-12-16T04:10:00Z'); // 09:10 in Karachi (UTC+5)
    const [item] = await appTester(daily, bundle(input, { timezone: 'Asia/Karachi' }), true);
    expect(item.date).toBe('2026-12-16');
    expect(item.time_zone).toBe('Asia/Karachi');
  });

  it('returns live data for the editor test at any time', async () => {
    api().get('/v3/rates/latest').query(true).reply(200, latestReply({ XAU: 1, XAG: 2 }));
    at('2026-12-19T22:00:00Z');
    const result = await appTester(daily, bundle(input, { isLoadingSample: true }), true);
    expect(result).toHaveLength(1);
  });
});

describe('New Price Alert', () => {
  const input = { symbol: 'XAU', condition: 'above', level: '4,200', check_every: '60' };

  it('fires when the price is above the level, with a ready-made message', async () => {
    api().get('/v3/rates/latest').query({ symbols: 'XAU' }).reply(200, latestReply({ XAU: 4210.55 }));
    at('2026-12-16T14:02:00Z');
    const [item] = await appTester(alert, bundle(input), true);
    expect(item).toMatchObject({
      id: 'XAU|above|4200|default|2026-12-16',
      symbol: 'XAU',
      price: 4210.55,
      level: 4200,
      crossed: true,
      message: 'XAU is 4,210.55 USD per T.oz, above your level of 4,200.',
    });
  });

  it('stays quiet when the level is not crossed', async () => {
    api().get('/v3/rates/latest').query(true).reply(200, latestReply({ XAU: 4100 }));
    at('2026-12-16T14:02:00Z');
    expect(await appTester(alert, bundle(input), true)).toEqual([]);
  });

  it('supports "below" alerts', async () => {
    api().get('/v3/rates/latest').query(true).reply(200, latestReply({ XAU: 4100 }));
    at('2026-12-16T14:02:00Z');
    const [item] = await appTester(alert, bundle({ ...input, condition: 'below' }), true);
    expect(item.message).toBe('XAU is 4,100 USD per T.oz, below your level of 4,200.');
  });

  it('only checks in the first 15 minutes of each interval', async () => {
    at('2026-12-16T14:20:00Z');
    expect(await appTester(alert, bundle(input), true)).toEqual([]);
  });

  it('calls the API once per interval however often Zapier polls', async () => {
    const scope = api().get('/v3/rates/latest').query(true).once().reply(200, latestReply({ XAU: 4210.55 }));
    at('2026-12-16T14:01:00Z');
    await appTester(alert, bundle(input), true);
    at('2026-12-16T14:09:00Z');
    const second = await appTester(alert, bundle(input));
    expect(scope.isDone()).toBe(true);
    expect(second[0].price).toBe(4210.55);
  });

  it('shows a sample in the editor even when the level is not crossed', async () => {
    api().get('/v3/rates/latest').query(true).reply(200, latestReply({ XAU: 4100 }));
    at('2026-12-16T14:40:00Z');
    const [item] = await appTester(alert, bundle(input, { isLoadingSample: true }), true);
    expect(item.crossed).toBe(false);
    expect(item.message).toBe('XAU is 4,100 USD per T.oz, not yet above your level of 4,200.');
  });

  it('rejects a level that is not a number', async () => {
    at('2026-12-16T14:02:00Z');
    const err = await appTester(alert, bundle({ ...input, level: 'abc' }), true).catch((e) => e);
    expect(errorText(err)).toBe('Price level must be a number, such as 2500 or 75.5.');
  });

  it('explains when the symbol returned no price', async () => {
    api()
      .get('/v3/rates/latest')
      .query(true)
      .reply(206, { success: true, timestamp: 1, rates: {}, unresolved: { XAUU: { message: 'Symbol not found', suggestions: ['XAU'] } } });
    at('2026-12-16T14:02:00Z');
    const err = await appTester(alert, bundle({ ...input, symbol: 'XAUU' }), true).catch((e) => e);
    expect(errorText(err)).toBe('No price was returned for XAUU. XAUU: Symbol not found. Did you mean: XAU?');
  });
});

describe('symbol dropdowns', () => {
  const symbolsReply = {
    success: true,
    symbols: [
      { symbol: 'XAU', name: 'Gold', status: 'active', updateInterval: 'PER_SECOND' },
      { symbol: 'CORN', name: 'Corn', status: 'active', updateInterval: 'PER_DAY' },
      { symbol: 'OLD', name: 'Old thing', status: 'inactive', updateInterval: 'PER_DAY' },
    ],
  };

  it('lists active symbols by name and caches the list', async () => {
    const scope = api().get('/v3/symbols').once().reply(200, symbolsReply);
    const result = await appTester(symbolChoices, bundle(), true);
    expect(result).toEqual({
      results: [
        { id: 'CORN', label: 'Corn (CORN)' },
        { id: 'XAU', label: 'Gold (XAU)' },
      ],
      paging_token: null,
    });
    const intraday = await appTester(intradaySymbolChoices, bundle()); // served from cache
    expect(intraday.results).toEqual([{ id: 'XAU', label: 'Gold (XAU)' }]);
    expect(scope.isDone()).toBe(true);
  });
});
