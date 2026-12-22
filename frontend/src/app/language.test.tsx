import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../api/query';
import { WorkspaceContext } from './context';
import { Shell } from './Shell';
import { applyLanguage } from './language';
import { translateString } from './i18n/domTranslator';
import { WorkspaceSession } from '../features/auth/session';

function SamplePage() {
  return (
    <div>
      <h1>Khách hàng cần giữ chân</h1>
      <p>15 khách theo bộ lọc</p>
      <button type="button">Rủi ro Cao (12)</button>
      <select aria-label="Bộ lọc" defaultValue="all">
        <option value="all">Tất cả</option>
        <option value="high">Cao</option>
      </select>
      <input aria-label="Tìm kiếm" placeholder="Tìm khách hàng…" defaultValue="KH-001" />
    </div>
  );
}

function renderShell() {
  const query = createQueryClient();
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify({ models: [], contract_version: '1.0.0' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  const session = new WorkspaceSession('/backend', () => query.clear(), fetcher);
  return render(
    <QueryClientProvider client={query}>
      <WorkspaceContext.Provider value={session}>
        <MemoryRouter initialEntries={['/churn']}>
          <Routes>
            <Route element={<Shell />}>
              <Route path="/churn" element={<SamplePage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </WorkspaceContext.Provider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  applyLanguage('vi', false);
  window.localStorage.removeItem('mkeai-lang');
});

describe('language toggle and UI-only i18n', () => {
  it('defaults to Vietnamese and switches the UI to English and back without altering form values', async () => {
    renderShell();
    expect(document.documentElement.lang || 'vi').toBe('vi');
    expect(screen.getByRole('heading', { name: 'Khách hàng cần giữ chân' })).toBeInTheDocument();

    const themeBtn = screen.getByRole('button', { name: /giao diện/i });
    const langBtn = screen.getByRole('button', { name: 'Chuyển sang tiếng Anh' });
    expect(langBtn.previousElementSibling).toBe(themeBtn);
    expect(langBtn).toHaveTextContent('VI');

    // Switch to English
    fireEvent.click(langBtn);
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('MK eAI · Customer Analytics');
    expect(window.localStorage.getItem('mkeai-lang')).toBe('en');
    expect(langBtn).toHaveTextContent('EN');

    await waitFor(() => {
      expect(screen.getByText('15 filtered customers')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'High Risk (12)' })).toBeInTheDocument();
    });

    // Input value and option value stay untouched (API/business logic invariant)
    const input = screen.getByDisplayValue('KH-001') as HTMLInputElement;
    expect(input.value).toBe('KH-001');
    const select = screen.getByDisplayValue(translateString('Tất cả')) as HTMLSelectElement;
    expect(select.value).toBe('all');

    // English search works in the topbar module search
    const searchBox = screen.getByPlaceholderText('Search features…');
    fireEvent.change(searchBox, { target: { value: 'overview' } });
    await waitFor(() => {
      expect(screen.queryByText('No matching features found')).not.toBeInTheDocument();
    });

    // Switch back to Vietnamese — exact restoration
    fireEvent.click(langBtn);
    expect(document.documentElement.lang).toBe('vi');
    expect(document.title).toBe('MK eAI · Phân tích khách hàng');
    expect(langBtn).toHaveTextContent('VI');
    expect(screen.getByRole('heading', { name: 'Khách hàng cần giữ chân' })).toBeInTheDocument();
    expect(screen.getByText('15 khách theo bộ lọc')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rủi ro Cao (12)' })).toBeInTheDocument();
  });
});
