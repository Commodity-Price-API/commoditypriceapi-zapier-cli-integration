'use strict';

const { App, appTester, api, bundle, errorText, nock } = require('./helpers');

const search = (key) => App.searches[key].operation.perform;

afterEach(() => nock.cleanAll());

describe('Find Latest Prices', () => {
  it('normalises symbols and currency and flattens the response', async () => {
    api()
      .get('/v3/rates/latest')
      .query({ symbols: 'XAU,XAG,WTIOIL-SPOT', quote: 'EUR' })
      .reply(200, {
        success: true,
        timestamp: 1765893603,
        rates: { XAU: 3600.12, XAG: 45.5, 'WTIOIL-SPOT': 60.1 },
        metadata: {
          XAU: { unit: 'T.oz', quote: 'EUR' },
          XAG: { unit: 'T.oz', quote: 'EUR' },
          'WTIOIL-SPOT': { unit: 'Bbl', quote: 'EUR' },
        },
      });

    const [result] = await appTester(
      search('find_latest_prices'),
      bundle({ symbols: ['xau', 'XAG, wtioil-spot', 'XAU'], quote: ' eur ' }),
    );

    expect(result.updated_at).toBe('2025-12-16T14:00:03.000Z');
    expect(result.rates).toEqual({ XAU: 3600.12, XAG: 45.5, 'WTIOIL-SPOT': 60.1 });
    expect(result.units['WTIOIL-SPOT']).toBe('Bbl');
    expect(result.currencies.XAU).toBe('EUR');
    expect(result.prices).toHaveLength(3);
    expect(result.summary).toBe(
      'XAU: 3,600.12 EUR per T.oz\nXAG: 45.5 EUR per T.oz\nWTIOIL-SPOT: 60.1 EUR per Bbl',
    );
    expect(result.notes).toBe('');
  });

  it('omits a blank currency and explains unresolved symbols on a 206', async () => {
    api()
      .get('/v3/rates/latest')
      .query((q) => q.symbols === 'XAU,GOLDD' && !('quote' in q))
      .reply(206, {
        success: true,
        timestamp: 1765893603,
        rates: { XAU: 4210.55 },
        metadata: { XAU: { unit: 'T.oz', quote: 'USD' } },
        unresolved: { GOLDD: { message: 'Symbol not found', suggestions: ['XAU', 'XAG'] } },
      });

    const [result] = await appTester(search('find_latest_prices'), bundle({ symbols: 'XAU,GOLDD', quote: '' }));
    expect(result.notes).toBe('GOLDD: Symbol not found. Did you mean: XAU, XAG?');
  });

  it('turns API errors into readable messages', async () => {
    api().get('/v3/rates/latest').query(true).reply(402, {
      code: 402,
      error: 'PAYMENT_REQUIRED',
      message: 'Too many symbols for your plan (max 5).',
    });
    const err = await appTester(search('find_latest_prices'), bundle({ symbols: 'A,B,C,D,E,F' })).catch((e) => e);
    expect(errorText(err)).toContain('Too many symbols for your plan (max 5).');
    expect(errorText(err)).toContain('commoditypriceapi.com/pricing');

    api().get('/v3/rates/latest').query(true).reply(403, { code: 403, error: 'LIMIT_REACHED', message: 'Monthly limit reached.' });
    const err403 = await appTester(search('find_latest_prices'), bundle({ symbols: 'XAU' })).catch((e) => e);
    expect(errorText(err403)).toContain('Monthly limit reached.');

    api().get('/v3/rates/latest').query(true).reply(404, {
      code: 404,
      error: 'SYMBOL_NOT_FOUND',
      message: 'None of the requested symbols were found.',
      unresolved: { GLD: { message: 'Symbol not found', suggestions: [{ symbol: 'XAU', name: 'Gold' }] } },
    });
    const err404 = await appTester(search('find_latest_prices'), bundle({ symbols: 'GLD' })).catch((e) => e);
    expect(errorText(err404)).toBe('None of the requested symbols were found. GLD: Symbol not found. Did you mean: XAU?');
  });

  it('asks Zapier to retry later on 429', async () => {
    api().get('/v3/rates/latest').query(true).reply(429, { code: 429, error: 'TOO_MANY_REQUESTS', message: 'Try again in a minute.' });
    await expect(appTester(search('find_latest_prices'), bundle({ symbols: 'XAU' }))).rejects.toMatchObject({
      name: 'ThrottledError',
    });
  });

  it('rejects an empty commodity list without calling the API', async () => {
    const err = await appTester(search('find_latest_prices'), bundle({ symbols: [' ', ''] })).catch((e) => e);
    expect(errorText(err)).toBe('Choose at least one commodity.');
  });
});

describe('Find Live Price With Bid and Ask', () => {
  it('calls the per-symbol endpoint and returns bid, ask and gram price', async () => {
    api()
      .get('/v3/rates/latest/XAU')
      .query({ include: 'gram' })
      .reply(200, {
        success: true,
        timestamp: 1765893603,
        rates: { XAU: { rate: 4210.55, bid: 4210.31, ask: 4210.79, gram: 135.37 } },
        metadata: { XAU: { unit: 'T.oz', quote: 'USD' } },
      });

    const [result] = await appTester(search('find_live_price'), bundle({ symbol: 'xau', include: 'gram' }));
    expect(result).toMatchObject({
      symbol: 'XAU',
      price: 4210.55,
      bid: 4210.31,
      ask: 4210.79,
      price_per_gram: 135.37,
      currency: 'USD',
      unit: 'T.oz',
    });
  });

  it('renames carat keys to 24k, 22k and so on', async () => {
    api()
      .get('/v3/rates/latest/XAU')
      .query({ include: 'carat' })
      .reply(200, {
        success: true,
        timestamp: 1765893603,
        rates: { XAU: { rate: 4210.55, bid: 4210.31, ask: 4210.79, carats: { '24k_per_gram': 135.37, '22k_per_gram': 124.09 } } },
        metadata: { XAU: { unit: 'T.oz', quote: 'USD' } },
      });
    const [result] = await appTester(search('find_live_price'), bundle({ symbol: 'XAU', include: 'carat' }));
    expect(result.price_per_gram_by_carat).toEqual({ '24k': 135.37, '22k': 124.09 });
  });
});

describe('Find Historical Prices', () => {
  it('sends a plain YYYY-MM-DD date even when Zapier passes a full timestamp', async () => {
    api()
      .get('/v3/rates/historical')
      .query({ symbols: 'XAU,XAG', date: '2026-12-01' })
      .reply(200, {
        success: true,
        date: '2026-12-01',
        rates: {
          XAU: { date: '2026-12-01', open: 1, high: 2, low: 0.5, close: 1.5 },
          XAG: { date: '2026-11-30', open: 3, high: 4, low: 2.5, close: 3.5 },
        },
      });

    const [result] = await appTester(
      search('find_historical_prices'),
      bundle({ symbols: ['XAU', 'XAG'], date: '2026-12-01T00:00:00-05:00' }),
    );
    expect(result.rates.XAG).toEqual({ date: '2026-11-30', open: 3, high: 4, low: 2.5, close: 3.5 });
    expect(result.prices[0]).toEqual({ symbol: 'XAU', date: '2026-12-01', open: 1, high: 2, low: 0.5, close: 1.5 });
  });

  it('returns nothing (not an error) when there is no data for the date', async () => {
    api().get('/v3/rates/historical').query(true).reply(404, { code: 404, error: 'DATA_NOT_FOUND', message: 'No data' });
    const result = await appTester(search('find_historical_prices'), bundle({ symbols: 'XAU', date: '1980-01-01' }));
    expect(result).toEqual([]);
  });
});

describe('Find Price History', () => {
  it('returns rows sorted by date with first and last closes', async () => {
    api()
      .get('/v3/rates/time-series')
      .query({ symbols: 'XAU', startDate: '2026-12-01', endDate: '2026-12-03' })
      .reply(200, {
        success: true,
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        rates: {
          '2026-12-03': { XAU: { open: 3, high: 3, low: 3, close: 30 } },
          '2026-12-01': { XAU: { open: 1, high: 1, low: 1, close: 10 } },
          '2026-12-02': { XAU: { open: 2, high: 2, low: 2, close: 20 } },
        },
      });

    const [result] = await appTester(
      search('find_price_history'),
      bundle({ symbols: 'XAU', start_date: '2026-12-01', end_date: '2026-12-03' }),
    );
    expect(result.prices.map((p) => p.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(result.first_close).toEqual({ XAU: 10 });
    expect(result.last_close).toEqual({ XAU: 30 });
    expect(result.row_count).toBe(3);
  });
});

describe('Find Price Change', () => {
  it('maps start, end and percent change per symbol', async () => {
    api()
      .get('/v3/rates/fluctuation')
      .query({ symbols: 'XAU', startDate: '2026-11-16', endDate: '2026-12-16' })
      .reply(200, {
        success: true,
        startDate: '2026-11-16',
        endDate: '2026-12-16',
        rates: { XAU: { startRate: 4105.3, endRate: 4210.55, change: 105.25, changePercent: 2.56 } },
      });

    const [result] = await appTester(
      search('find_price_change'),
      bundle({ symbols: 'XAU', start_date: '2026-11-16', end_date: '2026-12-16' }),
    );
    expect(result.rates.XAU).toEqual({ start_price: 4105.3, end_price: 4210.55, change: 105.25, change_percent: 2.56 });
    expect(result.changes[0].symbol).toBe('XAU');
  });
});

describe('Find Intraday Prices', () => {
  it('sends one symbol as `symbols` and returns the points in order', async () => {
    api()
      .get('/v3/rates/intraday')
      .query({ symbols: 'XAU', interval: '1h', date: '2026-12-16', startTime: '14:00' })
      .reply(200, {
        success: true,
        symbol: 'XAU',
        date: '2026-12-16',
        interval: '1h',
        startTime: '14:00',
        count: 2,
        nextStartTime: null,
        rates: { '2026-12-16T14:00:00Z': 4200.1, '2026-12-16T15:00:00Z': 4205.2 },
        metadata: { XAU: { unit: 'T.oz', quote: 'USD' } },
      });

    const [result] = await appTester(
      search('find_intraday_prices'),
      bundle({ symbol: 'XAU', interval: '1h', date: '2026-12-16', start_time: '14:00' }),
    );
    expect(result).toMatchObject({ symbol: 'XAU', count: 2, first_price: 4200.1, last_price: 4205.2, currency: 'USD' });
    expect(result.next_start_time).toBeNull();
    expect(result.prices).toEqual([
      { time: '2026-12-16T14:00:00Z', price: 4200.1 },
      { time: '2026-12-16T15:00:00Z', price: 4205.2 },
    ]);
  });
});
