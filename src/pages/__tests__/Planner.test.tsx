import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Planner } from '../../utils/pageImports';
import { Layout } from '../../utils/componentImports';
import { MemoryRouter } from 'react-router-dom';

const renderPage = () =>
    render(
        <MemoryRouter initialEntries={['/plan']}>
            <Layout>
                <Planner/>
            </Layout>
        </MemoryRouter>
    );

const prompt = () =>
    (screen.getByTestId('planner-prompt') as HTMLTextAreaElement).value;

const loadPlan = (text: string) => {
    fireEvent.change(screen.getByTestId('plan-input'), { target: { value: text } });
    fireEvent.click(screen.getByTestId('load-plan'));
};

describe('Planner page', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('shows a prompt with the curriculum and a known course', () => {
        renderPage();
        expect(prompt()).toContain('Admitted before Fall 2026 (6 areas)');
        expect(prompt()).toContain('ECE302 | Probability and Applications');
    });

    it('updates the prompt when the form changes', () => {
        renderPage();
        expect(prompt()).not.toContain('Must take');
        fireEvent.click(screen.getByTestId('interest-5'));
        fireEvent.change(screen.getByTestId('must-take'), {
            target: { value: 'ECE345' },
        });
        expect(prompt()).toContain('- Interested in: Area 5 (Computer Hardware');
        expect(prompt()).toContain('- Must take: ECE345');
    });

    it('changes the groups and requirements with the curriculum', () => {
        renderPage();
        expect(screen.getByTestId('interest-6')).toBeInTheDocument();
        expect(screen.queryByTestId('interest-A')).not.toBeInTheDocument();
        fireEvent.click(screen.getByTestId('interest-5'));

        fireEvent.change(screen.getByTestId('curriculum-picker'), {
            target: { value: 'ele-2026' },
        });

        expect(screen.getByTestId('interest-A')).toBeInTheDocument();
        expect(screen.queryByTestId('interest-6')).not.toBeInTheDocument();
        expect(prompt()).toContain('Admitted Fall 2026+ · Electrical');
        expect(prompt()).toContain('Technical electives');
        expect(prompt()).not.toContain('Interested in');
    });

    it('copies the prompt', async () => {
        const writeText = jest.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText },
            configurable: true,
        });
        renderPage();
        fireEvent.click(screen.getByTestId('copy-prompt'));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith(prompt()));
        expect(await screen.findByText('Copied!')).toBeInTheDocument();
    });

    it('loads a pasted plan onto the grid', () => {
        renderPage();
        loadPlan('3F: ECE302, ECE345');
        expect(screen.getByText(/Loaded 2 courses/)).toBeInTheDocument();
        expect(screen.getByText('Check it in the Maker')).toHaveAttribute('href', '/');
        const grid = JSON.parse(localStorage.getItem('coursesOnGrid')!);
        expect(grid['3F.1']).toBe('ECE302');
        expect(grid['3F.2']).toBe('ECE345');
    });

    it('undoes a loaded plan', () => {
        renderPage();
        loadPlan('3F: ECE302');
        loadPlan('3F: ECE345, ECE311');
        fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
        const grid = JSON.parse(localStorage.getItem('coursesOnGrid')!);
        expect(grid['3F.1']).toBe('ECE302');
        expect(grid['3F.2']).toBe('');
        expect(screen.queryByText(/Loaded \d+ course/)).not.toBeInTheDocument();
    });

    it('loads a fifth year and includes it in locks, workload and prompts', () => {
        renderPage();
        expect(prompt()).not.toContain('5S: ...');
        loadPlan('4S: ECE302\n5F: ECE421, ECE496\n5S: ECE497');
        expect(screen.getByText(/Loaded 4 courses/)).toBeInTheDocument();
        expect(screen.getByTestId('toggle-year-five')).toHaveAttribute('aria-checked', 'true');
        fireEvent.click(screen.getByTestId('lock-5S'));
        fireEvent.click(screen.getByTestId('workload-lightFourth'));
        expect(prompt()).toContain('Keep these terms exactly as they are: 5S.');
        expect(prompt()).toContain('Keep 4F and 4S light');
        expect(prompt()).toContain('5F: ECE421, ECE496');
        expect(prompt()).toContain('5F: ...\n5S: ...');
        expect(prompt()).not.toContain('5 per term');
    });

    it('checks the requirements and copies the problems for the AI', async () => {
        const writeText = jest.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
        renderPage();
        loadPlan('3F: ECE302\n4S: ECE444');
        expect(screen.getByText(/ECE444 is F only, so it was not loaded into 4S/)).toBeInTheDocument();
        expect(screen.queryByTestId('plan-meets')).not.toBeInTheDocument();
        expect(screen.getByTestId('plan-unmet')).toHaveTextContent(/Economics/);
        fireEvent.click(screen.getByTestId('copy-fix'));
        await waitFor(() => expect(writeText).toHaveBeenCalled());
        const message = writeText.mock.calls[0][0];
        expect(message).toContain('- ECE444 is F only, so it was not loaded into 4S');
        expect(message).toContain('- Not met: Economics');
        expect(message).toContain('corrected plan');
    });

    it('says when a plan meets every checked requirement', () => {
        renderPage();
        loadPlan([
            '3F: ECE302, ECE311, ECE331, ECE345, TEP444',
            '3S: ECE342, ECE361, ECE412, ECE470, ECE472',
            '4F: ECE496, ECE410, ECE430, ECE421, TEP343',
            '4S: ECE497, ECE390, ECE344, TEP442, JRE300',
        ].join('\n'));
        expect(screen.getByTestId('plan-meets')).toBeInTheDocument();
        expect(screen.queryByTestId('copy-fix')).not.toBeInTheDocument();
    });

    it('does not call a plan with a term problem a pass', () => {
        renderPage();
        loadPlan([
            '3F: ECE302, ECE311, ECE342, ECE345, TEP444',
            '3S: ECE331, ECE361, ECE412, ECE470, ECE472',
            '4F: ECE496, ECE410, ECE430, ECE421, TEP343',
            '4S: ECE497, ECE390, ECE344, TEP442, JRE300',
        ].join('\n'));
        expect(screen.getByText(/ECE342 is S only, so it was not loaded into 3F/)).toBeInTheDocument();
        expect(screen.getByTestId('plan-unmet')).toHaveTextContent(/Course count/);
        const grid = JSON.parse(localStorage.getItem('coursesOnGrid')!);
        expect(Object.values(grid)).not.toContain('ECE342');
    });

    it('flags a plan with fewer than 20 courses', () => {
        renderPage();
        loadPlan([
            '3F: ECE302, ECE311, ECE331, ECE345, TEP444',
            '3S: ECE342, ECE361, ECE412, ECE470, ECE472',
            '4F: ECE496, ECE410, ECE430, ECE421, TEP343',
            '4S: ECE497, ECE390, TEP442, JRE300',
        ].join('\n'));
        expect(screen.getByTestId('plan-unmet')).toHaveTextContent(
            'Course count (19/20): the degree needs 20 courses; add 1 more'
        );
    });

    it('warns about an unknown code', () => {
        renderPage();
        loadPlan('3F: ECE302, ZZZ999');
        expect(screen.getByText(/Loaded 1 course\./)).toBeInTheDocument();
        expect(screen.getByText(/ZZZ999 is not in your course list/)).toBeInTheDocument();
    });

    it('shows an error and leaves the grid alone when there is no plan', () => {
        renderPage();
        const before = localStorage.getItem('coursesOnGrid');
        loadPlan('Take some electives and enjoy.');
        expect(screen.getByText(/No plan found/)).toBeInTheDocument();
        expect(localStorage.getItem('coursesOnGrid')).toBe(before);
    });

    it('disables loading while the plan box is empty', () => {
        renderPage();
        expect(screen.getByTestId('load-plan')).toBeDisabled();
    });

    it('has an AI Planner link to /plan in the navbar', () => {
        renderPage();
        expect(screen.getByRole('link', { name: 'AI Planner' })).toHaveAttribute(
            'href',
            '/plan'
        );
    });
});

describe('Planner share link', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('restores the short answers from the link', () => {
        render(
            <MemoryRouter initialEntries={['/plan?c=ele-2026&i=A&w=lightThird&m=ECE345&n=robotics']}>
                <Layout>
                    <Planner/>
                </Layout>
            </MemoryRouter>
        );
        expect(screen.getByTestId('interest-A')).toBeChecked();
        expect(screen.getByTestId('workload-lightThird')).toBeChecked();
        expect(screen.getByTestId('must-take')).toHaveValue('ECE345');
        expect(screen.getByTestId('interest-notes')).toHaveValue('robotics');
        expect(prompt()).toContain('Admitted Fall 2026+ · Electrical');
    });

    it('restores six terms and a lighter fourth year from a link', () => {
        render(
            <MemoryRouter initialEntries={['/plan?y=5&w=lightFourth']}>
                <Layout><Planner/></Layout>
            </MemoryRouter>
        );
        expect(screen.getByTestId('workload-lightFourth')).toBeChecked();
        expect(prompt()).toContain('all six terms listed');
    });

    it('ignores unknown values in the link', () => {
        render(
            <MemoryRouter initialEntries={['/plan?c=nope&i=zzz&w=bad&d=bad']}>
                <Layout>
                    <Planner/>
                </Layout>
            </MemoryRouter>
        );
        expect(screen.getByTestId('workload-even')).toBeChecked();
        expect(prompt()).toContain('Admitted before Fall 2026');
    });
});
