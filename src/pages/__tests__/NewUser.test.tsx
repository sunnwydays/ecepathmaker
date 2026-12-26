import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Maker } from '../../utils/pageImports';
import { Layout } from '../../utils/componentImports';
import { emptyGrid } from '../../utils/emptyGrid';
import { getRow } from '../../test-utils/getRow';

const renderMaker = (url = '/') =>
    render(
        <MemoryRouter initialEntries={[url]}><Layout>
            <Maker />
        </Layout></MemoryRouter>
    );
const startWith = (slots: Record<string, string>) => {
    localStorage.setItem('coursesOnGrid', JSON.stringify({ ...emptyGrid, ...slots }));
    localStorage.setItem('coursesUsed', JSON.stringify(
        Object.fromEntries(Object.entries(slots).map(([slot, code]) => [code, slot]))
    ));
};
const grid = () => screen.getByTestId('grid');
const bucket = () => screen.getByTestId('bucket');
const search = (text: string) =>
    fireEvent.change(screen.getByTestId('filter-search'), { target: { value: text } });
const loadString = (str: string) => {
    fireEvent.change(screen.getByTestId('string-input'), { target: { value: str } });
    fireEvent.click(screen.getByTestId('load-layout'));
};

beforeEach(() => localStorage.clear());

describe('first visit', () => {
    const setup = () => screen.queryByTestId('setup');
    const howItWorks = () => screen.queryByTestId('how-it-works');

    it('goes from an example plan that graduates to how it works, once', () => {
        renderMaker();
        fireEvent.click(screen.getByTestId('load-example'));
        expect(screen.getByText(/You graduate/)).toBeInTheDocument();
        expect(setup()).not.toBeInTheDocument();
        expect(howItWorks()).toHaveTextContent('This plan is only an example');
        fireEvent.click(screen.getByText('Got it'));
        fireEvent.click(screen.getByTestId('clear-grid'));
        cleanup();
        renderMaker();
        expect(setup()).not.toBeInTheDocument();
        expect(howItWorks()).not.toBeInTheDocument();
    });

    it('goes from the import to how it works', () => {
        renderMaker();
        fireEvent.click(screen.getByText('📋 Paste from Magellan'));
        expect(setup()).not.toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Close import'));
        expect(howItWorks()).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Hide how it works'));
        // From then on the import closes to the grid
        fireEvent.click(screen.getByText('Import from Magellan'));
        fireEvent.click(screen.getByLabelText('Close import'));
        expect(howItWorks()).not.toBeInTheDocument();
    });

    it('stays closed once skipped, and how it works can be opened', () => {
        renderMaker();
        fireEvent.click(screen.getByLabelText('Skip setup'));
        cleanup();
        renderMaker();
        expect(setup()).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('How it works'));
        expect(howItWorks()).toBeInTheDocument();
        fireEvent.click(screen.getByText('How it works'));
        expect(howItWorks()).not.toBeInTheDocument();
    });

    it('does not set up someone who has a plan, or whose plan arrives', () => {
        startWith({ '3F.1': 'ECE302' });
        renderMaker();
        expect(setup()).not.toBeInTheDocument();
        cleanup();
        localStorage.clear();
        renderMaker();
        // One course at a time it stays, so that the grid does not jump
        fireEvent.click(within(bucket()).getByText('ECE302'));
        fireEvent.click(screen.getByTestId('card-add'));
        expect(setup()).toBeInTheDocument();
        loadString('ECE302Probability%%$$ECE311Control%%$$ECE344Operating Systems%%');
        expect(setup()).not.toBeInTheDocument();
    });

    it('imports from the Magellan view on the grid', () => {
        renderMaker('/?view=magellan');
        fireEvent.click(screen.getByText('Import from Magellan'));
        expect(screen.queryByTestId('magellan-view')).not.toBeInTheDocument();
        expect(screen.getByTestId('import-magellan')).toBeInTheDocument();
    });
});

describe('an empty slot', () => {
    const slot = (name: string) => within(grid()).getByText(name);

    it('shows what fits there, and adding goes on along the term', () => {
        renderMaker();
        fireEvent.click(slot('3S.2'));
        expect(slot('3S.2')).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('👇 These fit 3rd year winter')).toBeInTheDocument();
        expect(within(bucket()).getByText('ECE342')).toBeInTheDocument();
        // Fall only, and one that needs another course first
        expect(within(bucket()).queryByText('ECE331')).not.toBeInTheDocument();
        expect(within(bucket()).queryByText('ECE466')).not.toBeInTheDocument();

        fireEvent.click(within(bucket()).getByText('ECE342'));
        expect(screen.getByTestId('card-add')).toHaveTextContent('+ Add to 3S.2');
        fireEvent.click(screen.getByTestId('card-add'));
        expect(JSON.parse(localStorage.getItem('coursesUsed')!).ECE342).toBe('3S.2');
        expect(slot('3S.1')).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(slot('3S.1'));
        expect(screen.queryByText(/These fit/)).not.toBeInTheDocument();
        expect(within(bucket()).getByText('ECE331')).toBeInTheDocument();
    });

    it('says why when what was searched for does not fit', () => {
        renderMaker();
        fireEvent.click(slot('3S.1'));
        search('ECE331');
        expect(within(bucket()).getByText('🔒 None of these fit 3rd year winter')).toBeInTheDocument();
        expect(within(bucket()).getByText('🔒 is fall only')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Show all'));
        expect(slot('3S.1')).toHaveAttribute('aria-pressed', 'false');
        expect(within(bucket()).getByText('ECE302')).toBeInTheDocument();
    });
});

describe('the course list', () => {
    const cards = () =>
        within(bucket()).getAllByRole('button', { hidden: true }).map((card) => card.dataset.draggableId);

    it('puts what cannot be taken yet last, with the reason', () => {
        renderMaker();
        const waiting = () => within(bucket()).getByText(/^🔒 Not yet/).nextElementSibling as HTMLElement;
        expect(within(waiting()).getByText('ECE421').closest('article')).toHaveTextContent('🔒 needs ECE302 first');
        expect(within(waiting()).queryByText('ECE302')).not.toBeInTheDocument();
        // Kernels come first in their area
        expect(cards().slice(0, 2)).toEqual(['ECE318', 'ECE335']);

        fireEvent.click(within(bucket()).getByText('ECE302'));
        fireEvent.click(screen.getByTestId('card-add'));
        expect(within(waiting()).queryByText('ECE421')).not.toBeInTheDocument();
        expect(within(bucket()).getByText('ECE421')).toBeInTheDocument();
    });
});

describe('requirement chips', () => {
    const chip = (name: RegExp) =>
        within(screen.getByLabelText('Requirements')).getByText(name) as HTMLElement;

    it('find courses for a requirement and follow the plan', () => {
        renderMaker();
        loadString('ECE344Operating Systems%%6k$$ECE302Probability%%4');
        fireEvent.click(chip(/^Breadth 1\/4/));
        expect(chip(/^Breadth/)).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText(/^Showing courses for Breadth/)).toBeInTheDocument();
        expect(within(bucket()).queryByText('ECE345')).not.toBeInTheDocument();

        // Area 5 has its kernel now, so its other kernels are no use any more
        expect(within(bucket()).getByText('ECE342')).toBeInTheDocument();
        fireEvent.click(within(bucket()).getByText('ECE361'));
        fireEvent.click(screen.getByTestId('card-add'));
        expect(chip(/^Breadth 2\/4/)).toHaveAttribute('aria-pressed', 'true');
        expect(within(bucket()).queryByText('ECE342')).not.toBeInTheDocument();

        fireEvent.click(chip(/^Breadth/));
        expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
        expect(within(bucket()).getByText('ECE342')).toBeInTheDocument();
    });

    it('count what is met and what has to be fixed', () => {
        renderMaker();
        expect(screen.getByTestId('requirement-progress')).toHaveTextContent(/^0 of \d+ met/);
        loadString('ECE419Distributed Systems%%6spECE344|ECE353@@');
        expect(screen.getByTestId('requirement-progress')).toHaveTextContent('⚠️ 1 to fix');
    });
});

describe('Year 5', () => {
    it('saves the extra rows and keeps them visible while they contain courses', () => {
        renderMaker();
        const toggle = () => screen.getByTestId('toggle-year-five');
        expect(within(grid()).queryByText('5F.1')).not.toBeInTheDocument();
        fireEvent.click(toggle());
        cleanup();
        renderMaker();
        expect(within(grid()).getByText('5S.5')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('load-example'));
        expect(screen.getByText(/You graduate/)).toBeInTheDocument();
        expect(JSON.parse(localStorage.getItem('coursesOnGrid')!)['5F.1']).toBe('ECE496');
        fireEvent.click(toggle());
        expect(screen.getByText('Move the courses out of Year 5 first')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('clear-grid'));
        expect(within(grid()).getByText('5F.1')).toBeInTheDocument();
        fireEvent.click(toggle());
        expect(within(grid()).queryByText('5F.1')).not.toBeInTheDocument();
    });

    it('only quick-adds past 4S when enabled and protects a filled sixth slot in 5S', () => {
        renderMaker();
        loadString('@@@@@@ECE302Probability%%');
        const add = () => {
            search('ECE421');
            fireEvent.submit(screen.getByTestId('filter-search').closest('form')!);
        };
        add();
        expect(within(grid()).queryByText('ECE421')).not.toBeInTheDocument();
        fireEvent.click(screen.getByTestId('toggle-year-five'));
        add();
        expect(screen.getByText('Added ECE421 to 5F!')).toBeInTheDocument();
        loadString('@@@@@@@@@@@@$$$$$$$$$$AAA111One%%');
        expect(screen.getByTestId('toggle-sixth')).toHaveAttribute('aria-disabled', 'true');
        expect(within(grid()).getByText('AAA111')).toBeInTheDocument();
        loadString('@@@@@@@@AAA111One%%');
        expect(screen.getByTestId('toggle-year-five')).toHaveAttribute('aria-checked', 'false');
        expect(JSON.parse(localStorage.getItem('coursesUsed')!).AAA111).toBe('XX.1');
    });
});

describe('adding and removing without dragging', () => {
    it('adds a course from its card and takes it off again', () => {
        renderMaker();
        fireEvent.click(within(bucket()).getByText('ECE342'));
        fireEvent.click(screen.getByTestId('card-add'));
        expect(screen.getByText('Added ECE342 to 3S!')).toBeInTheDocument();

        fireEvent.click(within(grid()).getByText('ECE342'));
        fireEvent.click(screen.getByTestId('card-remove'));
        expect(within(grid()).queryByText('ECE342')).not.toBeInTheDocument();
        expect(within(bucket()).getByText('ECE342')).toBeInTheDocument();
    });

    it('names the missing prerequisite when a course cannot be added', () => {
        renderMaker();
        search('ECE466');
        fireEvent.click(within(bucket()).getByText('ECE466'));
        fireEvent.click(screen.getByTestId('card-add'));
        expect(screen.getByText('ECE466 needs ECE361 first')).toBeInTheDocument();
    });

    it('does not take off a course that another one needs', () => {
        renderMaker();
        loadString('ECE344Operating Systems%%6k@@@@@@ECE419Distributed Systems%%6spECE344|ECE353');
        fireEvent.click(within(grid()).getByText('ECE344'));
        fireEvent.click(screen.getByTestId('card-remove'));
        expect(screen.getByText('ECE419 needs ECE344, so remove it first')).toBeInTheDocument();
        expect(within(grid()).getByText('ECE344')).toBeInTheDocument();
    });
});

describe('requirement help', () => {
    it('Find shows only the courses that meet the requirement', () => {
        renderMaker();
        fireEvent.click(screen.getByLabelText('Find courses for HSS'));
        expect(within(bucket()).getByText('HPS120')).toBeInTheDocument();
        expect(within(bucket()).queryByText('ECE302')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Show all'));
        expect(within(bucket()).getByText('ECE302')).toBeInTheDocument();
    });

    it('Find for breadth skips the areas that already have a kernel', () => {
        renderMaker();
        loadString('ECE344Operating Systems%%6k');
        expect(getRow(/Breadth: ❌ \(1\/4\)/)).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Find courses for Breadth'));
        expect(within(bucket()).getByText('ECE361')).toBeInTheDocument();
        expect(within(bucket()).queryByText('ECE345')).not.toBeInTheDocument();
        expect(within(bucket()).queryByText('ECE552')).not.toBeInTheDocument();
    });

    it('flags a course on the grid whose prerequisite is missing', () => {
        renderMaker();
        loadString('ECE419Distributed Systems%%6spECE344|ECE353@@');
        expect(within(grid()).getByTestId('problem-badge')).toBeInTheDocument();
        expect(within(screen.getByTestId('grid-problems')).getByText(/fall|winter|needs/)).toBeInTheDocument();
    });
});

describe('ticking courses off in the Magellan view', () => {
    beforeEach(() => {
        startWith({ '3F.1': 'ECE302' });
        localStorage.setItem('magellanYears', JSON.stringify({ third: 2027, fourth: 2028 }));
    });

    it('remembers what was entered, and forgets it when the course moves', () => {
        renderMaker('/?view=magellan');
        expect(screen.getByTestId('entered-progress')).toHaveTextContent('0 of 1 entered');
        // ECE302 has a row per term in three areas; ticking one ticks them all
        const rows = () => screen.getAllByLabelText(/^ECE302 entered in Magellan/);
        expect(rows()).toHaveLength(6);
        fireEvent.click(rows()[0]);
        rows().forEach((row) => expect(row).toHaveAttribute('aria-pressed', 'true'));

        cleanup();
        renderMaker('/?view=magellan');
        expect(screen.getByTestId('entered-progress')).toHaveTextContent('All entered');
        expect(screen.getByText(/Magellan matches your plan/)).toBeInTheDocument();

        cleanup();
        startWith({ '4F.1': 'ECE302' });
        renderMaker('/?view=magellan');
        expect(screen.getByTestId('entered-progress')).toHaveTextContent('0 of 1 entered');
        expect(rows()[0].closest('li')).toHaveTextContent('was 20279');
    });

    it('lists what to fix before entering the plan', () => {
        renderMaker('/?view=magellan');
        expect(screen.getByTestId('magellan-warnings')).toHaveTextContent(/Requirements not met yet: CS, HSS/);
    });
});
