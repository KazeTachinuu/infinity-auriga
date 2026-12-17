import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getUpdates } from './updates.js';

const tree = (marks) => [{ name: 'Agir', subjects: [{ id: 'AG_RSE', name: 'RSE', marks }] }];

describe('getUpdates with not-yet-graded (null) marks', () => {
    beforeEach(() => {
        const store = new Map();
        vi.stubGlobal('localStorage', { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) });
    });

    it('reports a published grade as added, not the placeholder as removed', () => {
        const f = { semester: 'S09_2627' };
        getUpdates(f, tree([{ id: 0, name: 'RSE', value: null }]));
        const updates = getUpdates(f, tree([{ id: 0, name: 'RSE - Examen', value: 15 }]));
        expect(updates.map(u => [u.type, u.name])).toEqual([['add', 'RSE - Examen']]);
    });

    it('reports a placeholder that gets its mark as added', () => {
        const f = { semester: 'S09_2627' };
        getUpdates(f, tree([{ id: 0, name: 'RSE', value: null }]));
        const updates = getUpdates(f, tree([{ id: 0, name: 'RSE', value: 12 }]));
        expect(updates.map(u => [u.type, u.value])).toEqual([['add', 12]]);
    });
});
