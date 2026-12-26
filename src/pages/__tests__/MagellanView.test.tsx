import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Maker } from '../../utils/pageImports';
import { Layout } from '../../utils/componentImports';
import { emptyGrid } from '../../utils/emptyGrid';

const renderMaker = (url = '/') =>
    render(
        <MemoryRouter initialEntries={[url]}><Layout>
            <Maker />
        </Layout></MemoryRouter>
    );

const section = (name: RegExp) => screen.getByLabelText(name, { selector: 'section' });
// The hidden grid has the same pickers
const yearPicker = (id: string) => within(screen.getByTestId('magellan-view')).getByTestId(id);
const sessionKey = () => screen.getByTestId('session-key').textContent;

describe('Magellan view', () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem('coursesOnGrid', JSON.stringify({
            ...emptyGrid, '3F.1': 'ECE302', '4F.1': 'CSC413',
        }));
        localStorage.setItem('magellanYears', JSON.stringify({ third: 2026, fourth: 2027 }));
    });

    it('is off by default, and the toggle switches both ways', () => {
        renderMaker();
        expect(screen.queryByTestId('magellan-view')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Enter in Magellan'));
        expect(screen.getByTestId('magellan-view')).toBeInTheDocument();
        expect(screen.getByTestId('grid').closest('.hidden')).not.toBeNull();
        fireEvent.click(screen.getByText('Planner grid'));
        expect(screen.queryByTestId('magellan-view')).not.toBeInTheDocument();
        expect(screen.getByTestId('grid').closest('.hidden')).toBeNull();
    });

    it('shows the session of a course in every row it has', () => {
        renderMaker('/?view=magellan');
        for (const area of [/^Area 4/, /^Area 5/, /^Area 7/]) {
            expect(within(section(area)).getAllByText('20269')).toHaveLength(2);
        }
        expect(within(section(/^Area 1/)).queryByText('20269')).not.toBeInTheDocument();
        expect(within(section(/^Free/)).getByText('20279')).toBeInTheDocument();
    });

    it('keeps the gap when third year moves, and remembers the years', () => {
        renderMaker('/?view=magellan');
        fireEvent.change(yearPicker('fourth-year'), { target: { value: '2028' } });
        expect(sessionKey()).toContain('20289');
        fireEvent.change(yearPicker('third-year'), { target: { value: '2027' } });
        expect(sessionKey()).toContain('20279');
        expect(sessionKey()).toContain('20299');
        cleanup();
        renderMaker('/?view=magellan');
        expect(sessionKey()).toContain('20299');
    });

    it('shares the years picked above the grid', () => {
        renderMaker();
        const grid = screen.getByTestId('grid');
        expect(grid).toHaveTextContent('4F · 20279');
        fireEvent.change(screen.getByTestId('third-year'), { target: { value: '2027' } });
        fireEvent.change(screen.getByTestId('fourth-year'), { target: { value: '2029' } });
        expect(grid).toHaveTextContent('3F · 20279');
        expect(grid).toHaveTextContent('4S · 20301');
        fireEvent.click(screen.getByText('Enter in Magellan'));
        expect(sessionKey()).toContain('4S20301');
    });

    it('uses consecutive years for courses on PEY and remembers a later gap independently', () => {
        localStorage.setItem('magellanYears', JSON.stringify({ third: 2026, fourth: 2028 }));
        localStorage.setItem('coursesOnGrid', JSON.stringify({
            ...emptyGrid, '5F.1': 'ECE496', '5S.1': 'ECE497', '5S.2': 'ECE472',
        }));
        renderMaker('/?view=magellan');
        expect(sessionKey()).toContain('4F20279');
        expect(section(/^Capstone/)).toHaveTextContent('20289');
        expect(section(/^Engineering Economics/)).toHaveTextContent('20291');
        fireEvent.change(yearPicker('fifth-year'), { target: { value: '2029' } });
        fireEvent.change(yearPicker('fourth-year'), { target: { value: '2028' } });
        cleanup();
        renderMaker('/?view=magellan');
        expect(sessionKey()).toContain('5F20309');
        expect(sessionKey()).toContain('5S20311');
    });

    it('can show only the planned courses, and remembers it', () => {
        renderMaker('/?view=magellan');
        fireEvent.click(screen.getByText('Only mine'));
        expect(within(section(/^Area 4/)).getAllByRole('listitem')).toHaveLength(1);
        expect(section(/^Area 4/)).toHaveTextContent('20269Fall 2026ECE302H1F: Probability and Applications');
        expect(within(section(/^Free/)).getAllByRole('listitem')).toHaveLength(1);
        for (const empty of [/^Area 1/, /^Engineering Economics/, /^Capstone/, /^Humanities/]) {
            expect(screen.queryByLabelText(empty, { selector: 'section' })).not.toBeInTheDocument();
        }
        cleanup();
        renderMaker('/?view=magellan');
        expect(screen.queryByLabelText(/^Area 1/, { selector: 'section' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('All courses'));
        expect(section(/^Area 1/)).toBeInTheDocument();
    });

    it('says so when there is nothing to enter', () => {
        localStorage.setItem('coursesOnGrid', JSON.stringify({ ...emptyGrid, 'XX.1': 'HPS120' }));
        localStorage.setItem('magellanShow', 'mine');
        renderMaker('/?view=magellan');
        expect(screen.getByText(/Nothing to enter yet/)).toBeInTheDocument();
    });

    it('copies the code the way Magellan writes it', async () => {
        const writeText = jest.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });
        renderMaker('/?view=magellan');
        fireEvent.click(screen.getByLabelText('Copy CSC413H1'));
        expect(writeText).toHaveBeenCalledWith('CSC413H1');
        expect(await screen.findByLabelText('Copied CSC413H1')).toBeInTheDocument();
    });

    it('says so for the 2026 curricula', () => {
        renderMaker('/?view=magellan');
        const view = screen.getByTestId('magellan-view');
        const picker = within(view).getByTestId('curriculum-picker') as HTMLSelectElement;
        fireEvent.change(picker, { target: { value: picker.options[1].value } });
        expect(screen.getByText(/only covers students admitted before Fall 2026/)).toBeInTheDocument();
    });
});
