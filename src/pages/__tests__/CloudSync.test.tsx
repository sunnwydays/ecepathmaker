import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { Maker } from '../../utils/pageImports';
import { Layout } from '../../utils/componentImports';
import { useLayoutContext } from '../../components/layout/Layout';
import { AuthProvider } from '../../contexts/AuthContext';
import { emptyGrid } from '../../utils/emptyGrid';
import { LayoutContextType } from '../../types/types';

type Data = Record<string, unknown>;
type User = { uid: string } | null;
const mockCloud: {
    user: Data | null; // null: the account has no document yet
    writes: number;
    reads: number;
    // Hold back reads or writes, to act while they are under way
    read: Promise<void> | null;
    write: Promise<void> | null;
} = { user: null, writes: 0, reads: 0, read: null, write: null };
const mockAuth: { currentUser: User; listeners: Set<(user: User) => void> } = {
    currentUser: null,
    listeners: new Set(),
};
const mockSetUser = (user: User) => {
    mockAuth.currentUser = user;
    mockAuth.listeners.forEach((listener) => listener(user));
};

jest.mock('../../firebase/firebase', () => ({
    // Read late: the imports above run before mockAuth exists
    auth: { get currentUser() { return mockAuth.currentUser; } },
    db: {},
}));
jest.mock('firebase/auth', () => ({
    onAuthStateChanged: (_auth: unknown, listener: (user: User) => void) => {
        mockAuth.listeners.add(listener);
        listener(mockAuth.currentUser);
        return () => mockAuth.listeners.delete(listener);
    },
}));
jest.mock('../../firebase/auth', () => ({
    signInGoogle: async () => mockSetUser({ uid: 'me' }),
    signOut: async () => {
        mockSetUser(null);
        return true;
    },
}));
// One user document. As in Firestore, merge keeps the old keys of a map,
// mergeFields replaces it, and undefined is rejected.
jest.mock('firebase/firestore', () => {
    const check = (value: unknown): void => {
        if (value === undefined) throw new Error('Unsupported field value: undefined');
        if (value && typeof value === 'object') Object.values(value).forEach(check);
    };
    return {
        doc: jest.fn(),
        deleteDoc: jest.fn(),
        setDoc: async (_ref: unknown, data: Data, options: { mergeFields?: string[] }) => {
            check(data);
            await mockCloud.write;
            const copy = JSON.parse(JSON.stringify(data));
            if (!options.mergeFields) throw new Error('only mergeFields writes here');
            mockCloud.user = { ...mockCloud.user, ...copy };
            mockCloud.writes++;
        },
        getDoc: async () => {
            mockCloud.reads++;
            await mockCloud.read;
            const saved = mockCloud.user && JSON.parse(JSON.stringify(mockCloud.user));
            return { exists: () => !!saved, data: () => saved };
        },
    };
});

let app: LayoutContextType;
const Probe = () => {
    app = useLayoutContext();
    return null;
};

type Storage = Record<string, string>;
const openDevice = ({ url = '/', storage = {}, user = null, strict = false }: {
    url?: string; storage?: Storage; user?: User; strict?: boolean;
} = {}) => {
    cleanup();
    localStorage.clear();
    Object.entries(storage).forEach(([key, value]) => localStorage.setItem(key, value));
    mockAuth.currentUser = user;
    const tree = (
        <AuthProvider>
            <MemoryRouter initialEntries={[url]}><Layout>
                <Maker />
                <Probe />
            </Layout></MemoryRouter>
        </AuthProvider>
    );
    render(strict ? <StrictMode>{tree}</StrictMode> : tree);
};
const me = { uid: 'me' };
/** What the browser holds, to open the same device again later */
const keepStorage = (): Storage => ({ ...localStorage });
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
const signIn = async () => {
    fireEvent.click(screen.getByLabelText('Sign in with Google'));
    await settle();
};
/** Back to the tab, some seconds later */
const comeBack = async (seconds = 90) => {
    const later = Date.now() + seconds * 1000;
    jest.spyOn(Date, 'now').mockReturnValue(later);
    fireEvent(document, new Event('visibilitychange'));
    await settle();
};
const hold = () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    return { held, release: async () => { release(); await settle(); } };
};

/** A device that was used without an account */
const deviceWith = (slots: Record<string, string>): Storage => ({
    coursesOnGrid: JSON.stringify({ ...emptyGrid, ...slots }),
});
const gridOf = (slots: Record<string, string>) => ({ ...emptyGrid, ...slots });
const place = (slot: string, code: string) =>
    act(() => app.setCoursesOnGrid((grid) => ({ ...grid, [slot]: code })));
const onGrid = () => Object.values(app.coursesOnGrid).filter(Boolean).sort();
const inCloud = () =>
    Object.values((mockCloud.user?.coursesOnGrid ?? {}) as Record<string, string>).filter(Boolean).sort();
const savedIn = () =>
    ((mockCloud.user?.savedLayouts ?? []) as { name: string; str: string }[]);
/** Another device saves a plan */
const changeElsewhere = (slots: Record<string, string>) => {
    mockCloud.user = { ...mockCloud.user, coursesOnGrid: gridOf(slots), updatedAt: Date.now() + 60_000 };
};

const view = () => within(screen.getByTestId('magellan-view'));
const tick = (code: string) =>
    fireEvent.click(view().getAllByLabelText(new RegExp(`^${code} entered in Magellan`))[0]);
const question = () => screen.queryByText('Which plan do you want to keep?')?.closest<HTMLElement>('[role=dialog]') ?? null;

beforeEach(() => {
    Object.assign(mockCloud, { user: null, writes: 0, reads: 0, read: null, write: null });
    mockAuth.listeners.clear();
    jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
});

describe('what a signed-in user finds on another device', () => {
    beforeEach(() => {
        mockCloud.user = {
            coursesOnGrid: { ...emptyGrid, '3F.1': 'ECE302', '3F.2': 'ECE344' },
        };
    });

    it('brings the study years and the ticked courses along', async () => {
        // Later than the default years, whatever the date
        const third = new Date().getFullYear() + 3;
        openDevice({ url: '/?view=magellan' });
        await signIn();
        fireEvent.change(view().getByTestId('third-year'), { target: { value: String(third) } });
        fireEvent.change(view().getByTestId('fourth-year'), { target: { value: String(third + 1) } });
        tick('ECE302');
        tick('ECE344');
        expect(screen.getByTestId('entered-progress')).toHaveTextContent('All entered');
        // Unticking has to reach the account too
        tick('ECE344');
        await settle();

        openDevice({ url: '/?view=magellan' });
        expect(screen.getByTestId('session-key')).not.toHaveTextContent(`4F${third + 1}9`);
        await signIn();
        expect(screen.getByTestId('session-key')).toHaveTextContent(`3F${third}9`);
        expect(screen.getByTestId('session-key')).toHaveTextContent(`4F${third + 1}9`);
        expect(screen.getByTestId('grid')).toHaveTextContent(`4F · ${third + 1}9`);
        expect(screen.getByTestId('entered-progress')).toHaveTextContent('1 of 2 entered');
    });

    it('does not sync default years that were only looked at', async () => {
        openDevice({ url: '/?view=magellan' });
        await signIn();
        fireEvent.click(screen.getByText('Planner grid'));
        fireEvent.click(screen.getByText('Enter in Magellan'));
        await settle();
        expect(localStorage.getItem('magellanYears')).not.toBeNull();
        expect(mockCloud.user).not.toHaveProperty('magellanYears');
    });
});

describe('a device that is already signed in', () => {
    it('loads the newer plan and does not overwrite it', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me });
        await settle();
        const laptop = keepStorage();
        changeElsewhere({ '3F.1': 'ECE344' });
        const writes = mockCloud.writes;

        openDevice({ storage: laptop, user: me });
        await settle();
        expect(onGrid()).toEqual(['ECE344']);
        expect(inCloud()).toEqual(['ECE344']);
        expect(mockCloud.writes).toBe(writes);
        expect(screen.getByText('Loaded the latest plan from your account')).toBeInTheDocument();
        // Only an older copy, so nothing is kept from it
        expect(app.savedLayouts).toEqual([]);
    });

    it('looks again when the tab is shown again', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me });
        await settle();
        changeElsewhere({ '3F.1': 'ECE344' });
        await comeBack();
        expect(onGrid()).toEqual(['ECE344']);
    });

    it('does not read the account each time, unless another tab saved', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me });
        await settle();
        expect(mockCloud.reads).toBe(1);
        await comeBack(5);
        expect(mockCloud.reads).toBe(1);
        changeElsewhere({ '3F.1': 'ECE344' });
        const record = JSON.parse(localStorage.getItem('accountSync')!);
        localStorage.setItem('accountSync', JSON.stringify({ ...record, seen: mockCloud.user!.updatedAt }));
        await comeBack(5);
        expect(onGrid()).toEqual(['ECE344']);
    });

    it('asks instead of writing over a change that another tab saved', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me });
        await settle();
        changeElsewhere({ '3F.1': 'ECE344' });
        const record = JSON.parse(localStorage.getItem('accountSync')!);
        localStorage.setItem('accountSync', JSON.stringify({ ...record, seen: mockCloud.user!.updatedAt }));
        place('3F.2', 'ECE311');
        await settle();
        expect(inCloud()).toEqual(['ECE344']);
        expect(question()).toBeInTheDocument();
    });

    it('works when React runs the effects twice', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me, strict: true });
        await settle();
        expect(mockCloud.writes).toBe(1);
        place('3F.2', 'ECE344');
        await settle();
        expect(inCloud()).toEqual(['ECE302', 'ECE344']);
    });
});

describe('a new account', () => {
    it('has the plan right after signing in', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }) });
        await signIn();
        expect(inCloud()).toEqual(['ECE302']);
        expect(mockCloud.user).toHaveProperty('courses.ECE302');
        expect(screen.getByText('Your plan is now saved in your account')).toBeInTheDocument();
    });
});

describe('a change the account does not have yet', () => {
    it('is uploaded at the next open when the write never finished', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me });
        await settle();
        mockCloud.write = hold().held;
        place('3F.2', 'ECE344');
        await settle();
        const laptop = keepStorage();
        mockCloud.write = null;
        expect(inCloud()).toEqual(['ECE302']);

        openDevice({ storage: laptop, user: me });
        await settle();
        expect(inCloud()).toEqual(['ECE302', 'ECE344']);
        expect(onGrid()).toEqual(['ECE302', 'ECE344']);
    });

    it('is uploaded at the next open when the write was rejected', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me });
        await settle();
        mockCloud.write = Promise.reject(new Error('no'));
        mockCloud.write.catch(() => {});
        place('3F.2', 'ECE344');
        await settle();
        expect(screen.getByText(/Could not save to your account/)).toBeInTheDocument();
        const laptop = keepStorage();
        mockCloud.write = null;

        openDevice({ storage: laptop, user: me });
        await settle();
        expect(inCloud()).toEqual(['ECE302', 'ECE344']);
    });

    it('is uploaded after it was made while signed out', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }) });
        await signIn();
        fireEvent.click(screen.getByLabelText('Sign out'));
        await settle();
        place('3F.2', 'ECE344');
        expect(inCloud()).toEqual(['ECE302']);
        await signIn();
        expect(inCloud()).toEqual(['ECE302', 'ECE344']);
        expect(question()).not.toBeInTheDocument();
    });

    it('is not lost when made while the account is being read', async () => {
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me });
        await settle();
        const read = hold();
        mockCloud.read = read.held;
        await comeBack();
        place('3F.2', 'ECE344');
        await read.release();
        expect(onGrid()).toEqual(['ECE302', 'ECE344']);
        expect(inCloud()).toEqual(['ECE302', 'ECE344']);
    });

    it('waits while the account cannot be read, and tries again once online', async () => {
        mockCloud.user = { coursesOnGrid: gridOf({ '3F.1': 'ECE344' }), updatedAt: 5 };
        mockCloud.read = Promise.reject(new Error('offline'));
        mockCloud.read.catch(() => {});
        openDevice({ storage: deviceWith({ '3F.1': 'ECE302' }), user: me });
        await settle();
        place('3F.2', 'ECE311');
        await settle();
        expect(screen.getByText(/Could not reach your account/)).toBeInTheDocument();
        expect(mockCloud.writes).toBe(0);
        mockCloud.read = null;
        fireEvent(window, new Event('online'));
        await settle();
        expect(question()).toHaveTextContent('Only here: ECE302, ECE311');
    });
});

describe('signing in with another plan on screen', () => {
    const laptop = deviceWith({ '3F.1': 'ECE302' });
    beforeEach(() => {
        mockCloud.user = { coursesOnGrid: gridOf({ '3F.1': 'ECE344' }), updatedAt: 5 };
    });

    it('asks, and writes nothing until there is an answer', async () => {
        openDevice({ storage: laptop });
        await signIn();
        expect(question()).toHaveTextContent('Only here: ECE302');
        expect(question()).toHaveTextContent('Only here: ECE344');
        await comeBack();
        expect(mockCloud.reads).toBe(1);
        expect(mockCloud.writes).toBe(0);
        expect(onGrid()).toEqual(['ECE302']);
    });

    it('keeps the plan of this device and saves the other', async () => {
        openDevice({ storage: laptop });
        await signIn();
        fireEvent.click(screen.getByText("Keep this device's plan"));
        await settle();
        expect(question()).not.toBeInTheDocument();
        expect(onGrid()).toEqual(['ECE302']);
        expect(inCloud()).toEqual(['ECE302']);
        expect(savedIn()).toEqual([{ name: 'My account', str: expect.stringContaining('ECE344') }]);
        expect(screen.getByText("Kept this device's plan. The other one is in Saved plans")).toBeInTheDocument();
    });

    it("uses the account's plan and saves this device's", async () => {
        openDevice({ storage: laptop });
        await signIn();
        fireEvent.click(screen.getByText("Use my account's plan"));
        await settle();
        expect(onGrid()).toEqual(['ECE344']);
        expect(inCloud()).toEqual(['ECE344']);
        expect(savedIn()).toEqual([{ name: 'This device', str: expect.stringContaining('ECE302') }]);
        expect(app.savedLayouts).toEqual(savedIn());
    });
});

describe('courses of the account', () => {
    const custom = { name: 'My course', preq: undefined, coreq: undefined, color: undefined };
    const addCustom = () => {
        act(() => app.setCourses((courses) => ({ ...courses, XYZ100: custom })));
    };
    const cloudCourses = () => mockCloud.user!.courses as Data;

    it('are saved with their version, so that other devices keep what was edited', async () => {
        openDevice({ user: me });
        await settle();
        mockCloud.user = { ...mockCloud.user, coursesVersion: 0 };
        addCustom();
        await settle();
        expect(mockCloud.user!.coursesVersion).toBe(app.coursesVersion);
    });

    it('are saved when a field is undefined', async () => {
        openDevice({ user: me });
        await settle();
        addCustom();
        await settle();
        expect(cloudCourses()).toHaveProperty('XYZ100.name', 'My course');
    });

    it('stay deleted', async () => {
        openDevice({ user: me });
        await settle();
        addCustom();
        await settle();
        act(() => app.setCourses((courses) =>
            Object.fromEntries(Object.entries(courses).filter(([code]) => code !== 'XYZ100'))));
        await settle();
        const laptop = keepStorage();
        expect(cloudCourses()).not.toHaveProperty('XYZ100');

        openDevice({ storage: laptop, user: me });
        await settle();
        await waitFor(() => expect(app.courses).not.toHaveProperty('XYZ100'));
    });
});
