import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const post = vi.fn();
vi.mock('@/services/api/core', () => ({
  default: { post: (...a: unknown[]) => post(...a) },
  withTimeoutProfile: (_p: string, c: object = {}) => c,
}));

const setSession = vi.fn();
vi.mock('@/auth/AuthContext', () => ({
  useAuth: () => ({ setSession }),
}));

const navigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-router-dom')>(),
  useNavigate: () => navigate,
}));

import LoginPage from '@/routes/auth/LoginPage';

describe('LoginPage', () => {
  beforeEach(() => {
    post.mockReset();
    setSession.mockReset();
    navigate.mockReset();
  });

  it('posts the backend-expected `subject` field (not `username`)', async () => {
    // Regression: backend LoginRequest requires `subject`; sending `username`
    // 422s on every attempt so login could never succeed.
    post.mockResolvedValue({ data: { access_token: 'a', refresh_token: 'r' } });
    render(<MemoryRouter><LoginPage /></MemoryRouter>);

    fireEvent.change(screen.getByPlaceholderText('用户名'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByPlaceholderText('密码'), { target: { value: 'pw' } });
    fireEvent.click(screen.getByRole('button', { name: '登录' }));

    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, body] = post.mock.calls[0];
    expect(url).toBe('/infrastructure/auth/login');
    expect(body).toEqual({ subject: 'alice', password: 'pw' });
    expect(body).not.toHaveProperty('username');

    await waitFor(() => expect(setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' }));
    expect(navigate).toHaveBeenCalledWith('/pricing', { replace: true });
  });

  it('renders the normalized string error message on failure (no crash)', async () => {
    post.mockRejectedValue({ userMessage: 'body.subject: Field required' });
    render(<MemoryRouter><LoginPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: '登录' }));
    await waitFor(() => expect(screen.getByText('body.subject: Field required')).toBeTruthy());
  });

  it('returns to the original workbench view as a guest or after login', async () => {
    const from = { pathname: '/workbench', search: '?taskId=task-1', hash: '' };
    post.mockResolvedValue({ data: { access_token: 'a' } });
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from } }]}>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: '以访客继续' })).toHaveAttribute('href', '/workbench?taskId=task-1');
    fireEvent.click(screen.getByRole('button', { name: '登录' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(from, { replace: true }));
  });
});
