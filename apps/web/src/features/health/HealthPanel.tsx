import { useReadiness, type ReadinessState } from './useReadiness';

type ServiceStatus = 'checking' | 'up' | 'down' | 'unknown';

const LABELS: Record<ServiceStatus, string> = {
  checking: 'Checking',
  up: 'Up',
  down: 'Down',
  unknown: 'Unknown',
};

const DOTS: Record<ServiceStatus, string> = {
  checking: 'bg-stone-400',
  up: 'bg-emerald-600 dark:bg-emerald-400',
  down: 'bg-red-600 dark:bg-red-400',
  unknown: 'bg-stone-400',
};

interface View {
  heading: string;
  detail: string;
  services: [name: string, status: ServiceStatus][];
}

function toView(state: ReadinessState): View {
  switch (state.kind) {
    case 'loading':
      return {
        heading: 'Checking services',
        detail: 'This usually takes a moment.',
        services: [
          ['Server', 'checking'],
          ['Postgres', 'checking'],
          ['Redis', 'checking'],
        ],
      };
    case 'unreachable':
      return {
        heading: 'Server unavailable',
        detail: 'No answer from the server. Checking again every few seconds.',
        services: [
          ['Server', 'down'],
          ['Postgres', 'unknown'],
          ['Redis', 'unknown'],
        ],
      };
    case 'reported': {
      const { status, checks } = state.report;
      return {
        heading: status === 'ok' ? 'All services running' : 'Some services are unavailable',
        detail:
          status === 'ok'
            ? 'SyncBoard is ready.'
            : 'The server is running. Checking again every few seconds.',
        services: [
          ['Server', 'up'],
          ['Postgres', checks.postgres],
          ['Redis', checks.redis],
        ],
      };
    }
  }
}

export function HealthPanel() {
  const view = toView(useReadiness());

  return (
    <section
      aria-labelledby="health-heading"
      className="rounded-lg border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
    >
      <div role="status">
        <h2 id="health-heading" className="text-lg font-medium">
          {view.heading}
        </h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{view.detail}</p>
      </div>
      <ul className="mt-4 divide-y divide-stone-200 dark:divide-stone-800">
        {view.services.map(([name, status]) => (
          <li key={name} className="flex items-center justify-between py-3 last:pb-0">
            <span>{name}</span>
            <span className="flex items-center gap-2 text-sm">
              <span aria-hidden="true" className={`size-2 rounded-full ${DOTS[status]}`} />
              {LABELS[status]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
