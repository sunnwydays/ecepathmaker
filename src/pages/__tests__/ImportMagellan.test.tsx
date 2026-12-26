import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Maker } from '../../utils/pageImports';
import { Layout } from '../../utils/componentImports';
import { emptyGrid } from '../../utils/emptyGrid';
import { magellanProfile } from '../../test-utils/magellanProfile';

const renderMaker = () =>
    render(
        <MemoryRouter><Layout>
            <Maker />
        </Layout></MemoryRouter>
    );
const importText = (text: string) => {
    fireEvent.click(screen.getByText('Import from Magellan'));
    fireEvent.change(screen.getByPlaceholderText('Paste your Magellan profile'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
};
const grid = () => screen.getByTestId('grid');

beforeEach(() => localStorage.clear());

describe('importing from Magellan', () => {
    it('fills the grid and ticks the courses off in the Magellan view', () => {
        renderMaker();
        importText(magellanProfile);
        expect(screen.getByText('Imported 20 courses from Magellan.')).toBeInTheDocument();
        expect(within(grid()).getByText('ECE552')).toBeInTheDocument();
        expect(grid()).toHaveTextContent('3F · 20269');
        expect(grid()).toHaveTextContent('4S · 20281');
        fireEvent.click(screen.getByText('Enter in Magellan'));
        expect(screen.getByTestId('entered-progress')).toHaveTextContent('All entered');
    });

    it('puts everything back on undo', () => {
        localStorage.setItem('coursesOnGrid', JSON.stringify({ ...emptyGrid, '4F.2': 'ECE302' }));
        localStorage.setItem('coursesUsed', JSON.stringify({ ECE302: '4F.2' }));
        localStorage.setItem('magellanYears', JSON.stringify({ third: 2025, fourth: 2027 }));
        renderMaker();
        importText(magellanProfile);
        fireEvent.click(screen.getByText('Undo import'));
        expect(within(grid()).queryByText('ECE552')).not.toBeInTheDocument();
        expect(JSON.parse(localStorage.getItem('coursesOnGrid')!)['4F.2']).toBe('ECE302');
        expect(grid()).toHaveTextContent('3F · 20259');
    });

    it('does not keep personal details', () => {
        renderMaker();
        importText(magellanProfile);
        expect(JSON.stringify({ ...localStorage })).not.toMatch(/Jane|1000000000/);
    });

    it.each([
        ['second', '20259\tECE244H1 F\nProgramming Fundamentals', 'Fall 2026'],
        ['first', '20269\tECE110H1 F\nElectrical Fundamentals', 'Fall 2028'],
    ])('sets the years for a %s-year student, without touching the grid', (_, course, starts) => {
        localStorage.setItem('coursesOnGrid', JSON.stringify({ ...emptyGrid, '4F.2': 'ECE302' }));
        renderMaker();
        importText(`Course List\n${course}\nGraduation Requirements`);
        expect(screen.getByText(new RegExp(`3rd year is set to start in ${starts}`))).toBeInTheDocument();
        expect(grid()).toHaveTextContent(`3F · ${starts.slice(-4)}9`);
        expect(within(grid()).getByText('ECE302')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Start planning' }));
        expect(screen.queryByTestId('import-magellan')).not.toBeInTheDocument();
    });

    it('says when there is nothing to import, and leaves the grid alone', () => {
        renderMaker();
        importText('hello');
        expect(screen.getByText(/No courses found/)).toBeInTheDocument();
    });
});
