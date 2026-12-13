import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// ---------------------------------------------------------------------------
// Mock API modules BEFORE importing the hook
// ---------------------------------------------------------------------------

const mockGetResearchTasks = vi.fn();
const mockGetResearchTaskStats = vi.fn();
const mockGetResearchTask = vi.fn();
const mockGetResearchTaskTimeline = vi.fn();
const mockUpdateResearchTask = vi.fn();
const mockAddResearchTaskComment = vi.fn();
const mockDeleteResearchTaskComment = vi.fn();
const mockBulkUpdateResearchTasks = vi.fn();
const mockReorderResearchBoard = vi.fn();

vi.mock('@/services/api/research', () => ({
  getResearchTasks: (...args: unknown[]) => mockGetResearchTasks(...args),
  getResearchTaskStats: (...args: unknown[]) => mockGetResearchTaskStats(...args),
  getResearchTask: (...args: unknown[]) => mockGetResearchTask(...args),
  getResearchTaskTimeline: (...args: unknown[]) => mockGetResearchTaskTimeline(...args),
  updateResearchTask: (...args: unknown[]) => mockUpdateResearchTask(...args),
  addResearchTaskComment: (...args: unknown[]) => mockAddResearchTaskComment(...args),
  deleteResearchTaskComment: (...args: unknown[]) => mockDeleteResearchTaskComment(...args),
  createResearchTask: vi.fn(),
  deleteResearchTask: vi.fn(),
  addResearchTaskSnapshot: vi.fn(),
  reorderResearchBoard: (...args: unknown[]) => mockReorderResearchBoard(...args),
  bulkUpdateResearchTasks: (...args: unknown[]) => mockBulkUpdateResearchTasks(...args),
}));

const mockGetMacroOverview = vi.fn();
const mockGetAltDataSnapshot = vi.fn();

vi.mock('@/services/api/altDataAndMacro', () => ({
  getMacroOverview: (...args: unknown[]) => mockGetMacroOverview(...args),
  getAltDataSnapshot: (...args: unknown[]) => mockGetAltDataSnapshot(...args),
  getAltDataStatus: vi.fn(),
  refreshAltData: vi.fn(),
  getAltDataHistory: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Import hook after mocks are wired
// ---------------------------------------------------------------------------

import useResearchWorkbenchData from '../useResearchWorkbenchData';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const makeTask = (overrides: Record<string, unknown> = {}) => ({
  id: 'task-1',
  title: 'Pricing Task',
  symbol: 'AAPL',
  type: 'pricing',
  source: 'godeye',
  status: 'new',
  board_order: 0,
  updated_at: '2026-06-05T08:00:00Z',
  created_at: '2026-06-05T07:00:00Z',
  snapshot: null,
  ...overrides,
});

const defaultTasksResponse = { data: [makeTask()] };
const defaultStatsResponse = { data: { total: 1 } };
const defaultMacroOverview = { macro_score: 0.5 };
const defaultAltSnapshot = { alt_score: 0.3 };

const defaultTaskDetail = {
  data: {
    id: 'task-1',
    title: 'Pricing Task',
    symbol: 'AAPL',
    type: 'pricing',
    source: 'godeye',
    status: 'new',
    notes: 'some notes',
  },
};

const defaultTimeline = { data: [{ id: 'tl-1', type: 'status_change', at: '2026-06-05T07:30:00Z' }] };

beforeEach(() => {
  // Reset all mocks
  mockGetResearchTasks.mockReset();
  mockGetResearchTaskStats.mockReset();
  mockGetResearchTask.mockReset();
  mockGetResearchTaskTimeline.mockReset();
  mockUpdateResearchTask.mockReset();
  mockAddResearchTaskComment.mockReset();
  mockDeleteResearchTaskComment.mockReset();
  mockBulkUpdateResearchTasks.mockReset();
  mockReorderResearchBoard.mockReset();
  mockGetMacroOverview.mockReset();
  mockGetAltDataSnapshot.mockReset();

  // Default resolved values
  mockGetResearchTasks.mockResolvedValue(defaultTasksResponse);
  mockGetResearchTaskStats.mockResolvedValue(defaultStatsResponse);
  mockGetResearchTask.mockResolvedValue(defaultTaskDetail);
  mockGetResearchTaskTimeline.mockResolvedValue(defaultTimeline);
  mockGetMacroOverview.mockResolvedValue(defaultMacroOverview);
  mockGetAltDataSnapshot.mockResolvedValue(defaultAltSnapshot);
});

describe('useResearchWorkbenchData', () => {
  it('starts in loading state', () => {
    const { result } = renderHook(() => useResearchWorkbenchData());
    expect(result.current.loading).toBe(true);
  });

  it('does not show the previous task or timeline while a newly selected task fails and retries', async () => {
    window.history.replaceState(null, '', '/workbench?task=task-1');
    const secondTask = makeTask({ id: 'task-2', title: 'Second task' });
    mockGetResearchTasks.mockResolvedValue({ data: [makeTask(), secondTask] });
    let failRequest!: (error: Error) => void;
    const pendingTask = new Promise((_resolve, reject) => { failRequest = reject; });
    mockGetResearchTask.mockImplementation((taskId: string) =>
      taskId === 'task-2' ? pendingTask : Promise.resolve(defaultTaskDetail),
    );
    const { result } = renderHook(() => useResearchWorkbenchData());
    await waitFor(() => expect(result.current.selectedTask?.id).toBe('task-1'));

    act(() => result.current.setSelectedTaskId('task-2'));
    expect(result.current.selectedTask).toBeNull();
    expect(result.current.timeline).toEqual([]);
    expect(result.current.detailLoading).toBe(true);

    await act(async () => failRequest(new Error('temporarily unavailable')));
    expect(result.current.selectedTaskId).toBe('task-2');
    expect(result.current.detailError).toBe('暂时无法加载任务详情，请重试。');

    mockGetResearchTask.mockResolvedValue({ data: secondTask });
    await act(() => result.current.loadTaskDetail('task-2'));
    expect(result.current.selectedTask?.id).toBe('task-2');
    expect(result.current.detailError).toBe('');
  });

  it('keeps the selected task when only its timeline is unavailable', async () => {
    window.history.replaceState(null, '', '/workbench?task=task-1');
    mockGetResearchTaskTimeline.mockRejectedValue({ response: { status: 404 } });
    const { result } = renderHook(() => useResearchWorkbenchData());
    await waitFor(() => expect(result.current.selectedTask?.id).toBe('task-1'));
    expect(result.current.timeline).toEqual([]);
    expect(result.current.detailError).toBe('暂时无法加载任务时间线，请重试。');
    expect(result.current.missingTaskNotice).toBeNull();
  });

  it('loading converges to false after board load', async () => {
    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(result.current.loading).toBe(false);
  });

  it('exposes tasks after successful load', async () => {
    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0].id).toBe('task-1');
  });

  it('exposes stats after successful load', async () => {
    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(result.current.stats).toEqual({ total: 1 });
  });

  it('exposes boardColumns grouped by status', async () => {
    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    const newCol = result.current.boardColumns.find((c) => c.status === 'new');
    expect(newCol).toBeDefined();
    expect(newCol?.tasks).toHaveLength(1);
  });

  it('selecting a task loads its detail and timeline', async () => {
    const { result } = renderHook(() => useResearchWorkbenchData());

    // Let initial load finish
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    // The hook auto-selects the first task — detail load should have fired
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(result.current.selectedTaskId).toBe('task-1');
    expect(mockGetResearchTask).toHaveBeenCalledWith('task-1');
    expect(mockGetResearchTaskTimeline).toHaveBeenCalledWith('task-1');
    expect(result.current.selectedTask).not.toBeNull();
    expect(result.current.timeline).toHaveLength(1);
  });

  it('setSelectedTaskId triggers detail load for the new task', async () => {
    const task2 = makeTask({ id: 'task-2', title: 'Task 2', status: 'in_progress' });
    mockGetResearchTasks.mockResolvedValue({ data: [makeTask(), task2] });
    mockGetResearchTask.mockResolvedValue(defaultTaskDetail);
    mockGetResearchTaskTimeline.mockResolvedValue(defaultTimeline);

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    // Select task-2 explicitly
    await act(async () => {
      result.current.setSelectedTaskId('task-2');
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(mockGetResearchTask).toHaveBeenCalledWith('task-2');
    expect(mockGetResearchTaskTimeline).toHaveBeenCalledWith('task-2');
  });

  it('setFilters updates the filters state', async () => {
    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    act(() => {
      result.current.setFilters((prev) => ({ ...prev, type: 'pricing' }));
    });

    expect(result.current.filters.type).toBe('pricing');
  });

  it('type filter narrows filteredTasks', async () => {
    const tasks = [
      makeTask({ id: 'task-1', type: 'pricing' }),
      makeTask({ id: 'task-2', type: 'cross_market' }),
    ];
    mockGetResearchTasks.mockResolvedValue({ data: tasks });

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    act(() => {
      result.current.setFilters((prev) => ({ ...prev, type: 'pricing' }));
    });

    expect(result.current.filteredTasks.every((t) => t.type === 'pricing')).toBe(true);
  });

  it('manual refresh re-calls API', async () => {
    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    const callsBefore = mockGetResearchTasks.mock.calls.length;

    await act(async () => {
      await result.current.loadWorkbench({ trigger: 'manual' });
    });

    expect(mockGetResearchTasks.mock.calls.length).toBeGreaterThan(callsBefore);
  });

  it('shows the updated board status in the open detail', async () => {
    mockUpdateResearchTask.mockResolvedValue({ data: { id: 'task-1', status: 'blocked' } });

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    await act(async () => {
      mockGetResearchTasks.mockResolvedValue({
        data: defaultTasksResponse.data.map((task) =>
          task.id === 'task-1' ? { ...task, status: 'blocked' } : task,
        ),
      });
      await result.current.updateTaskStatus('task-1', 'blocked');
    });

    expect(mockUpdateResearchTask).toHaveBeenCalledWith('task-1', { status: 'blocked' });
    expect(result.current.selectedTask?.status).toBe('blocked');
  });

  it('addComment calls addResearchTaskComment', async () => {
    mockAddResearchTaskComment.mockResolvedValue({ data: { id: 'c-1', text: 'hello' } });

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    await act(async () => {
      await result.current.addComment('task-1', 'hello');
    });

    // The generated API schema uses { author, body } — our hook maps the simple
    // `text` argument to the correct wire format.
    expect(mockAddResearchTaskComment).toHaveBeenCalledWith('task-1', {
      author: 'local',
      body: 'hello',
    });
  });

  it('deleteComment calls deleteResearchTaskComment', async () => {
    mockDeleteResearchTaskComment.mockResolvedValue({ data: {} });

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    await act(async () => {
      await result.current.deleteComment('task-1', 'c-1');
    });

    expect(mockDeleteResearchTaskComment).toHaveBeenCalledWith('task-1', 'c-1');
  });

  it('refreshSignals is an object with byTaskId and prioritized', async () => {
    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(result.current.refreshSignals).toHaveProperty('byTaskId');
    expect(result.current.refreshSignals).toHaveProperty('prioritized');
  });

  // -------------------------------------------------------------------------
  // Bulk actions: bulkUpdateStatus
  // -------------------------------------------------------------------------

  it('bulkUpdateStatus calls bulkUpdateResearchTasks with correct payload', async () => {
    mockBulkUpdateResearchTasks.mockResolvedValue({
      data: { updated: 2 },
      success: true,
    });

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    await act(async () => {
      await result.current.bulkUpdateStatus(['task-1', 'task-2'], 'complete');
    });

    expect(mockBulkUpdateResearchTasks).toHaveBeenCalledWith({
      task_ids: ['task-1', 'task-2'],
      status: 'complete',
      comment: '',
      author: 'local',
    });
  });

  it('bulkUpdateStatus triggers a board reload', async () => {
    mockBulkUpdateResearchTasks.mockResolvedValue({
      data: { updated: 1 },
      success: true,
    });

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    const callsBefore = mockGetResearchTasks.mock.calls.length;

    await act(async () => {
      await result.current.bulkUpdateStatus(['task-1'], 'in_progress');
    });

    expect(mockGetResearchTasks.mock.calls.length).toBeGreaterThan(callsBefore);
  });

  // -------------------------------------------------------------------------
  // Drag/drop reorder: reorderCard
  // -------------------------------------------------------------------------

  it('reorderCard calls reorderResearchBoard when moving to a different status', async () => {
    mockReorderResearchBoard.mockResolvedValue({ data: {}, success: true });
    mockGetResearchTasks.mockResolvedValue({
      data: [
        { id: 'task-1', status: 'new', board_order: 0, updated_at: '2026-06-05T08:00:00Z' },
        { id: 'task-2', status: 'in_progress', board_order: 0, updated_at: '2026-06-05T09:00:00Z' },
      ],
    });

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    await act(async () => {
      await result.current.reorderCard('task-1', 'in_progress');
    });

    expect(mockReorderResearchBoard).toHaveBeenCalledWith(
      expect.objectContaining({
        items: expect.arrayContaining([
          expect.objectContaining({ task_id: 'task-1', status: 'in_progress' }),
        ]),
      }),
    );
  });

  it('reorderCard does NOT call reorderResearchBoard when status is unchanged', async () => {
    mockReorderResearchBoard.mockResolvedValue({ data: {}, success: true });
    mockGetResearchTasks.mockResolvedValue({
      data: [
        { id: 'task-1', status: 'new', board_order: 0, updated_at: '2026-06-05T08:00:00Z' },
      ],
    });

    const { result } = renderHook(() => useResearchWorkbenchData());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    await act(async () => {
      await result.current.reorderCard('task-1', 'new');
    });

    expect(mockReorderResearchBoard).not.toHaveBeenCalled();
  });
});
