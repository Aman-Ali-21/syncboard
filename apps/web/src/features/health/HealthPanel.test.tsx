import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HealthPanel } from './HealthPanel';
import { POLL_INTERVAL_MS } from './useReadiness';

const fetchMock = vi.fn<typeof fetch>();

const report = (postgres: 'up' | 'down', redis: 'up' | 'down') => {
  const ok = postgres === 'up' && redis === 'up';
  return Response.json(
    { status: ok ? 'ok' : 'unavailable', checks: { postgres, redis } },
    { status: ok ? 200 : 503 },
  );
};

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const heading = () => screen.getByRole('heading').textContent;
const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('HealthPanel', () => {
  it('shows a loading state until the first answer', () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    render(<HealthPanel />);
    expect(heading()).toBe('Checking services');
  });

  it('shows every service as up', async () => {
    fetchMock.mockResolvedValue(report('up', 'up'));
    render(<HealthPanel />);
    await advance(0);
    expect(heading()).toBe('All services running');
    expect(rows()).toEqual(['ServerUp', 'PostgresUp', 'RedisUp']);
  });

  it('names the service that is down', async () => {
    fetchMock.mockResolvedValue(report('up', 'down'));
    render(<HealthPanel />);
    await advance(0);
    expect(heading()).toBe('Some services are unavailable');
    expect(rows()).toEqual(['ServerUp', 'PostgresUp', 'RedisDown']);
  });

  it.each([
    ['the request fails', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a proxy returns an error page', () => Promise.resolve(new Response('', { status: 500 }))],
  ])('shows the server as unavailable when %s', async (_name, respond) => {
    fetchMock.mockImplementation(respond);
    render(<HealthPanel />);
    await advance(0);
    expect(heading()).toBe('Server unavailable');
    expect(rows()).toEqual(['ServerDown', 'PostgresUnknown', 'RedisUnknown']);
  });

  it('recovers without a reload', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockResolvedValueOnce(report('up', 'up'));
    render(<HealthPanel />);
    await advance(0);
    expect(heading()).toBe('Server unavailable');
    await advance(POLL_INTERVAL_MS);
    expect(heading()).toBe('All services running');
  });

  it('stops checking after it is removed', async () => {
    fetchMock.mockResolvedValue(report('up', 'up'));
    const { unmount } = render(<HealthPanel />);
    await advance(0);
    unmount();
    await advance(POLL_INTERVAL_MS * 3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
