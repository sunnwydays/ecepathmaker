import mockCourses from '../../data/mockCourses';
import { COURSE_DATA_VERSION } from '../../data/courseUpdates';
import { Account, combine, decide, hasRoom, Plan, SyncRecord, toPlan } from '../accountSync';
import { emptyGrid, usedFromGrid } from '../emptyGrid';
import { serializeLayout } from '../serializeLayout';

const grid = (slots: Record<string, string> = {}) => ({ ...emptyGrid, ...slots });
const plan = (slots: Record<string, string> = {}, more: Partial<Plan> = {}): Plan => ({
    courses: mockCourses,
    coursesUsed: usedFromGrid(mockCourses, grid(slots)),
    coursesVersion: COURSE_DATA_VERSION,
    coursesOnGrid: grid(slots),
    dependencies: new Map(),
    savedLayouts: [],
    curriculumId: 'ece-pre2026',
    showSixth: false,
    magellanYears: {},
    magellanEntered: {},
    ...more,
});
const account = (slots: Record<string, string> = {}): Account => ({
    coursesOnGrid: grid(slots),
    updatedAt: 10,
});
const record = (seen: number, changedAt: number | null, uid = 'me'): SyncRecord =>
    ({ uid, seen, changedAt });

const mine = plan({ '3F.1': 'ECE302' });
const other = account({ '3F.1': 'ECE344' });

describe('decide', () => {
    it.each([
        ['there is no document', mine, null, null, 'upload'],
        ['nothing changed on either side', mine, other, record(10, null), 'same'],
        ['only this device changed', mine, other, record(10, 1), 'upload'],
        ['only the account changed', mine, other, record(9, null), 'download'],
        ["the account's grid is empty", mine, account(), record(9, 1), 'upload'],
        ['both grids are empty', plan(), account(), null, 'download'],
        ['my grid is empty', plan(), other, null, 'download'],
        ['the courses are in the same slots', mine, account({ '3F.1': 'ECE302' }), null, 'download'],
        ['both changed', mine, other, record(9, 1), 'ask'],
        ['the record is of someone else', mine, other, record(10, null, 'you'), 'ask'],
    ])('when %s', (_, local, remote, known, expected) => {
        expect(decide(local, remote, known, 'me')).toBe(expected);
    });
});

describe('toPlan', () => {
    it('takes what the account does not have from this device', () => {
        const next = toPlan(other, plan({}, { curriculumId: 'ele-2026' }));
        expect(next.curriculumId).toBe('ele-2026');
        expect(next.courses).toBe(mockCourses);
        expect(next.coursesUsed.ECE344).toBe('3F.1');
        expect(next.coursesUsed.ECE302).toBe('');
    });
});

describe('combine', () => {
    const theirs = plan({ '3F.1': 'ECE344' });
    const str = (p: Plan) => serializeLayout(p.coursesOnGrid, p.courses);
    const taken = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `L${i}`, str: `s${i}` }));

    it('puts the other plan and its saved ones in free slots', () => {
        const next = combine(mine, { ...theirs, savedLayouts: [{ name: 'Theirs', str: 'x' }] }, 'My account');
        expect(next.savedLayouts).toEqual([
            { name: 'My account', str: str(theirs) },
            { name: 'Theirs', str: 'x' },
        ]);
        expect(mine.savedLayouts).toEqual([]);
    });

    it('drops what does not fit', () => {
        const full = { ...mine, savedLayouts: taken(4) };
        expect(combine(full, theirs, 'My account')).toBe(full);
        expect(hasRoom(full, theirs)).toBe(false);
        expect(hasRoom(mine, theirs)).toBe(true);
    });

    it('does not save the same layout twice', () => {
        const keep = { ...mine, savedLayouts: [{ name: 'Mine', str: str(theirs) }] };
        expect(combine(keep, { ...theirs, savedLayouts: keep.savedLayouts }, 'My account')).toBe(keep);
    });

    it("brings the other side's custom courses", () => {
        const courses = { ...mockCourses, XYZ100: { name: 'Custom' } };
        const next = combine(mine, { ...theirs, courses });
        expect(next.courses.XYZ100).toEqual({ name: 'Custom' });
        expect(next.coursesUsed.XYZ100).toBe('');
    });

    it('returns the kept plan itself when there is nothing to add', () => {
        expect(combine(mine, theirs)).toBe(mine);
    });
});
