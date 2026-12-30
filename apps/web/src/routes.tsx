import { Link, Outlet, type RouteObject } from 'react-router';
import { Page } from './components/Page';
import { AuthPage } from './features/auth/AuthPage';
import { RequireUser } from './features/auth/RequireUser';
import { SessionProvider } from './features/auth/SessionProvider';
import { BoardPage } from './features/boards/BoardPage';
import { BoardsPage } from './features/boards/BoardsPage';
import { InvitePage } from './features/boards/InvitePage';
import { HealthPanel } from './features/health/HealthPanel';

export const routes: RouteObject[] = [
  {
    path: '/status',
    element: (
      <Page title="Service status">
        <HealthPanel />
      </Page>
    ),
  },
  {
    element: (
      <SessionProvider>
        <Outlet />
      </SessionProvider>
    ),
    children: [
      { path: '/sign-in', element: <AuthPage key="sign-in" mode="sign-in" /> },
      { path: '/sign-up', element: <AuthPage key="sign-up" mode="sign-up" /> },
      {
        element: <RequireUser />,
        children: [
          { path: '/', element: <BoardsPage /> },
          { path: '/b/:boardId', element: <BoardPage /> },
          { path: '/invite', element: <InvitePage /> },
        ],
      },
    ],
  },
  {
    path: '*',
    element: (
      <Page title="Page not found">
        <Link to="/" className="font-medium underline underline-offset-4">
          Your boards
        </Link>
      </Page>
    ),
  },
];
