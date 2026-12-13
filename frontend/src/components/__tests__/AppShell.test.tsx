import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { AuthProvider } from '@/auth/AuthContext';

describe('AppShell', () => {
  it('renders the three workspace nav links', () => {
    render(<MemoryRouter><AuthProvider><AppShell /></AuthProvider></MemoryRouter>);
    expect(screen.getByRole('link', { name: '定价研究' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '上帝视角' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '研究工作台' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '登录' })).toHaveAttribute('href', '/login');
  });
});
