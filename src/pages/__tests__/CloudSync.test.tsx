import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Maker } from '../../utils/pageImports';
import { Layout } from '../../utils/componentImports';
import { emptyGrid } from '../../utils/emptyGrid';

type Data = Record<string, unknown>;
const mockCloud: { user: Data } = { user: {} };
const mockAuth: { currentUser: { uid: string } | null } = { currentUser: null };

jest.mock('../../firebase/firebase', () => ({
    // Read late: the imports above run before mockAuth exists
    auth: { get currentUser() { return mockAuth.currentUser; } },
    db: {},
}));
jest.mock('../../firebase/auth', () => ({
    signInGoogle: async () => {
        mockAuth.currentUser = { uid: 'me' };
        return { user: mockAuth.currentUser };
    },
    signOut: jest.fn(),
}));
// One user document. As in Firestore, merge keeps the old keys of a map and
// mergeFields replaces it.
jest.mock('firebase/firestore', () => {
    const merge = (old: unknown, next: unknown): unknown =>
        old && next && typeof old === 'object' && typeof next === 'object' && !Array.isArray(next)
            ? Object.fromEntries([...new Set([...Object.keys(old), ...Object.keys(next)])].map((key) => [
                key,
                key in next ? merge((old as Data)[key], (next as Data)[key]) : (old as Data)[key],
            ]))
            : next;
    return {
        doc: jest.fn(),
        deleteDoc: jest.fn(),
        setDoc: async (_ref: unknown, data: Data, options: { mergeFields?: string[] }) => {
            const copy = JSON.parse(JSON.stringify(data));
            mockCloud.user = (options.mergeFields
                ? { ...mockCloud.user, ...copy }
                : merge(mockCloud.user, copy)) as Data;
        },
        getDoc: async () => {
            const saved = JSON.parse(JSON.stringify(mockCloud.user));
            return { exists: () => true, data: () => saved };
        },
    };
});

const openDevice = (url = '/') => {
    cleanup();
    localStorage.clear();
    mockAuth.currentUser = null;
    render(
        <MemoryRouter initialEntries={[url]}><Layout>
            <Maker />
        </Layout></MemoryRouter>
    );
};
const signIn = async () => {
    fireEvent.click(screen.getByLabelText('Sign in with Google'));
    await waitFor(() => expect(within(screen.getByTestId('grid')).getByText('ECE302')).toBeInTheDocument());
};
const view = () => within(screen.getByTestId('magellan-view'));
const tick = (code: string) =>
    fireEvent.click(view().getAllByRole('button', { name: new RegExp(`^${code} entered in Magellan`) })[0]);

describe('what a signed-in user finds on another device', () => {
    beforeEach(() => {
        mockCloud.user = {
            coursesOnGrid: { ...emptyGrid, '3F.1': 'ECE302', '3F.2': 'ECE344' },
        };
    });

    it('brings the study years and the ticked courses along', async () => {
        // Later than the default years, whatever the date
        const third = new Date().getFullYear() + 3;
        openDevice('/?view=magellan');
        await signIn();
        fireEvent.change(view().getByTestId('third-year'), { target: { value: String(third) } });
        fireEvent.change(view().getByTestId('fourth-year'), { target: { value: String(third + 1) } });
        tick('ECE302');
        tick('ECE344');
        expect(screen.getByTestId('entered-progress')).toHaveTextContent('All entered');
        // Unticking has to reach the account too
        tick('ECE344');

        openDevice('/?view=magellan');
        expect(screen.getByTestId('session-key')).not.toHaveTextContent(`4F${third + 1}9`);
        await signIn();
        expect(screen.getByTestId('session-key')).toHaveTextContent(`3F${third}9`);
        expect(screen.getByTestId('session-key')).toHaveTextContent(`4F${third + 1}9`);
        expect(screen.getByTestId('grid')).toHaveTextContent(`4F · ${third + 1}9`);
        expect(screen.getByTestId('entered-progress')).toHaveTextContent('1 of 2 entered');
    });

    it('does not sync default years that were only looked at', async () => {
        openDevice('/?view=magellan');
        await signIn();
        fireEvent.click(screen.getByText('Planner grid'));
        fireEvent.click(screen.getByText('Enter in Magellan'));
        expect(localStorage.getItem('magellanYears')).not.toBeNull();
        expect(mockCloud.user).not.toHaveProperty('magellanYears');
    });
});
