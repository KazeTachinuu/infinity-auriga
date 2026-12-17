import { describe, it, expect, vi } from 'vitest';

// Shapes mirror live Auriga (2026-12-17): the synthesis query ships a parameterized
// year filter ("2526") that hid the new academic year.
const synthesisLines = [
    [1, null, '2122_I_INF_FISE_S02', { fr: 'Semestre 2' }, null],          // past year: bare semester row
    [1, null, '2526_I_INF_FISA_S08', { fr: 'Semestre 8' }, null],
    [1, '12', '2526_I_INF_FISA_S08_CS_GR', { fr: 'Gérer' }, null],
    [1, null, '2627_I_INF_FISA_S08_CS', { fr: 'Majeure' }, null],         // stray row, no subjects
    [1, null, '2627_I_INF_FISA_S09_AG', { fr: 'Agir' }, null],
    [1, null, '2627_I_INF_FISA_S09_AG_RSE', { fr: 'RSE' }, null],
    [1, null, '2627_I_INF_FISA_S10', { fr: 'Semestre 10' }, null],        // future: bare semester row
    [1, null, '2223_I_INF_FISE_S04_MA_ALG', { fr: 'Algèbre' }, null],      // repeated year: S04 of 22/23 is
    [1, null, '2324_I_INF_FISE_S03_MA_ALG', { fr: 'Algèbre' }, null],      // older than S03 of 23/24
];

function stubAuriga(gradeLines = []) {
    const posted = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
        let body;
        if (url.endsWith('/menus')) {
            body = { menus: [{ objects: [
                { menuEntryCode: 'APP_040_010_MES_NOTES', menuEntryId: 1036, queryId: 945 },
                { menuEntryCode: 'APP_040_010_MES_NOTES_SYNT', menuEntryId: 1144, queryId: 1198 },
            ] }] };
        } else if (url.includes('/query/')) {
            body = { queryDefinition: { searchResultGlobal: { filters: { booleanOperator: 'and', conditions: [
                { field: 'code', operator: 'like', isParameterized: true, value: ['2526'] },
                { field: 'other', operator: 'in', isParameterized: null, value: ['X'] },
            ] } } } };
        } else {
            posted.push(JSON.parse(opts.body));
            body = { totalPages: 1, content: { lines: url.includes('/1036/') ? gradeLines : synthesisLines } };
        }
        return { ok: true, status: 200, text: async () => JSON.stringify(body) };
    }));
    return posted;
}

describe('getMarksFilters', () => {
    it('drops the parameterized year filter and lists only semesters with subjects', async () => {
        vi.resetModules();
        const posted = stubAuriga();
        const { setAccessToken } = await import('./api.js');
        const { getMarksFilters } = await import('./marks.js');
        setAccessToken('t');

        const [semester] = await getMarksFilters();

        expect(posted[0].searchResultGlobal.filters.conditions).toEqual([
            { field: 'other', operator: 'in', isParameterized: null, value: ['X'] },
        ]);
        expect(semester.values.map(v => v.value)).toEqual(['S09_2627', 'S08_2526', 'S03_2324', 'S04_2223']);
        vi.unstubAllGlobals();
    });
});

describe('getMarks', () => {
    async function load(gradeLines) {
        vi.resetModules();
        stubAuriga(gradeLines);
        const { setAccessToken } = await import('./api.js');
        const { getMarks } = await import('./marks.js');
        setAccessToken('t');
        return getMarks;
    }

    it('shows registered subjects without grades next to graded ones', async () => {
        const getMarks = await load([[1, '14', 100, '2627_I_INF_FISA_S09_AG_SPNE_EX', null]]);
        synthesisLines.push([1, null, '2627_I_INF_FISA_S09_AG_SPNE', { fr: 'Négocier' }, null]);
        try {
            const { marks } = await getMarks({ semester: 'S09_2627' });
            const subjects = marks.flatMap(m => m.subjects.map(s => [s.id, s.marks.map(k => k.value)]));
            expect(subjects).toEqual(expect.arrayContaining([['AG_SPNE', [14]], ['AG_RSE', [null]]]));
        } finally {
            synthesisLines.pop();
            vi.unstubAllGlobals();
        }
    });

    it('does not report a format change when most exams are not graded yet', async () => {
        const getMarks = await load([
            [1, '14', 100, '2627_I_INF_FISA_S09_AG_RSE_EX', null],
            [2, '', 100, '2627_I_INF_FISA_S09_AG_RSE_PRJ', null],
            [3, '', 100, '2627_I_INF_FISA_S09_AG_RSE_EXO', null],
        ]);
        try {
            await expect(getMarks({ semester: 'S09_2627' })).resolves.toBeTruthy();
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
