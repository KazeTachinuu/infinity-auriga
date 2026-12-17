import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./auriga/auth.js', () => ({ getName: async () => 'Test' }));
vi.mock('./auriga/marks.js', () => ({
    getMarks: vi.fn(),
    getMarksFilters: async () => [{ id: 'semester', values: [{ value: 'S09_2627' }, { value: 'S08_2526' }] }],
}));

const { loadSession } = await import('./session.js');

describe('loadSession semester choice', () => {
    beforeEach(() => {
        const store = new Map();
        vi.stubGlobal('localStorage', {
            getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k),
        });
    });

    it('opens a newly appeared semester once, then respects the saved choice', async () => {
        localStorage.setItem('auriga_filters', JSON.stringify({ semester: 'S08_2526' }));
        expect((await loadSession()).filtersValues).toEqual({ semester: 'S09_2627' });
        expect((await loadSession()).filtersValues).toEqual({ semester: 'S08_2526' });
    });

    it('ignores a saved semester that no longer exists', async () => {
        localStorage.setItem('auriga_newest_semester', 'S09_2627');
        localStorage.setItem('auriga_filters', JSON.stringify({ semester: 'S01_1920' }));
        expect((await loadSession()).filtersValues).toEqual({ semester: 'S09_2627' });
    });
});
