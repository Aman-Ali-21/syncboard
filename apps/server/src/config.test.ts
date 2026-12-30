import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

const valid = {
  DATABASE_URL: 'postgres://u:p@localhost/db',
  REDIS_URL: 'redis://localhost',
  APP_ORIGIN: 'http://localhost:5173',
};

describe('loadConfig', () => {
  it('fills in defaults and converts the port to a number', () => {
    expect(loadConfig({ ...valid, PORT: '4000' })).toMatchObject({
      HOST: '127.0.0.1',
      PORT: 4000,
      LOG_LEVEL: 'info',
    });
  });

  it('names every missing setting', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL, REDIS_URL, APP_ORIGIN/);
  });

  it('refuses an app origin with a path', () => {
    const load = () => loadConfig({ ...valid, APP_ORIGIN: 'https://example.com/app' });
    expect(load).toThrow(/APP_ORIGIN/);
  });

  it('does not reveal the value of an invalid setting', () => {
    const load = () => loadConfig({ ...valid, DATABASE_URL: 'mysql://u:hunter2@localhost/db' });
    expect(load).toThrow(/DATABASE_URL/);
    expect(load).not.toThrow(/hunter2/);
  });
});
