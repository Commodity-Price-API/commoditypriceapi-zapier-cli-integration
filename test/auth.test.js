'use strict';

const { App, appTester, api, bundle, nock } = require('./helpers');

afterEach(() => nock.cleanAll());

describe('authentication', () => {
  it('tests the key against /v3/usage with the key in a header, not the URL', async () => {
    const scope = api()
      .get('/v3/usage')
      .query((q) => !('apiKey' in q))
      .reply(200, { plan: 'standard', quota: 40000, used: 120 });

    const result = await appTester(App.authentication.test, bundle());
    expect(result).toEqual({ plan: 'standard', quota: 40000, used: 120 });
    expect(scope.isDone()).toBe(true);
  });

  it('labels the connection with the plan name', () => {
    expect(App.authentication.connectionLabel({}, { inputData: { plan: 'standard' } })).toBe('Standard');
    expect(App.authentication.connectionLabel({}, { inputData: {} })).toBe('');
  });

  it('asks the user to reconnect when the key is rejected', async () => {
    api().get('/v3/usage').reply(401, { code: 401, error: 'UNAUTHORIZED', message: 'Invalid API key' });
    await expect(appTester(App.authentication.test, bundle())).rejects.toMatchObject({
      name: 'ExpiredAuthError',
      message: expect.stringContaining('did not accept your API key'),
    });
  });

  it('treats an unknown key (404 USER_NOT_FOUND) the same way', async () => {
    api().get('/v3/usage').reply(404, { code: 404, error: 'USER_NOT_FOUND', message: 'User not found' });
    await expect(appTester(App.authentication.test, bundle())).rejects.toMatchObject({ name: 'ExpiredAuthError' });
  });

  it('trims spaces around a pasted key', async () => {
    const scope = api().get('/v3/usage').reply(200, { plan: 'basic', quota: 8000, used: 1 });
    await appTester(App.authentication.test, { ...bundle(), authData: { api_key: '  test-key-123 \n' } });
    expect(scope.isDone()).toBe(true);
  });
});
