import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Layout } from '../../utils/componentImports';
import SavedPlans from '../forms/SavedPlans';

const planA = 'ECE331Analog Electronics%%3kf#b3e6b3$$ECE302Probability and Applications%%45m';
const planB = 'ECE344Operating Systems%%6k';

const stored = (key: string) => JSON.parse(localStorage.getItem(key)!);
const gridCodes = () => Object.values(stored('coursesOnGrid')).filter(Boolean);

const onClose = jest.fn();

const renderPlans = () =>
    render(
        <MemoryRouter><Layout>
            <SavedPlans open onClose={onClose} />
        </Layout></MemoryRouter>
    );

const input = () => screen.getByTestId('string-input');
const loadText = (str: string) => {
    fireEvent.change(input(), { target: { value: str } });
    fireEvent.click(screen.getByTestId('load-layout'));
};
const save = (slot: number, name?: string) => {
    if (name !== undefined) {
        fireEvent.change(screen.getByPlaceholderText('Plan name'), { target: { value: name } });
    }
    fireEvent.click(screen.getByTestId(`save-slot-${slot}`));
};
const undo = () => fireEvent.click(screen.getByText('Undo'));

describe('SavedPlans', () => {
    beforeEach(() => {
        localStorage.clear();
        onClose.mockClear();
        renderPlans();
    });

    it('loads a pasted plan, closes, and can undo', () => {
        expect(screen.getByTestId('load-layout')).toBeDisabled();
        loadText(planA);

        expect(gridCodes()).toEqual(['ECE331', 'ECE302']);
        expect(stored('coursesUsed').ECE331).toBe('3F.1');
        expect(input()).toHaveValue('');
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(screen.getByText('Plan loaded')).toBeInTheDocument();

        undo();
        expect(gridCodes()).toEqual([]);
        expect(stored('coursesUsed').ECE331).toBe('');
    });

    it('takes the courses of the old plan off when another is loaded', () => {
        loadText(planA);
        loadText(planB);
        expect(gridCodes()).toEqual(['ECE344']);
        expect(stored('coursesUsed').ECE331).toBe('');

        undo();
        expect(stored('coursesUsed').ECE331).toBe('3F.1');
        expect(stored('coursesUsed').ECE344).toBe('');
    });

    it('refuses a text that is not a plan and keeps it', () => {
        loadText('something@@');
        expect(screen.getByText('That is not a plan from Pathmaker')).toBeInTheDocument();
        expect(input()).toHaveValue('something@@');
        expect(gridCodes()).toEqual([]);
        expect(onClose).not.toHaveBeenCalled();
    });

    it('drops the extra flag of a course that is not on the loaded plan', () => {
        loadText('CST000Complementary%%cx');
        expect(stored('courses').CST000.isExtra).toBe(true);
        loadText(planB);
        expect('isExtra' in stored('courses').CST000).toBe(false);
    });

    it('saves into a slot with the default name, leaving blanks before it', () => {
        loadText(planA);
        expect(screen.queryByTestId('load-slot-2')).not.toBeInTheDocument();
        save(2, '      ');

        expect(screen.getByText('Plan 2')).toBeInTheDocument();
        expect(screen.getByText('2 courses')).toBeInTheDocument();
        expect(screen.getByText('Saved as “Plan 2”')).toBeInTheDocument();
        expect(screen.queryByText('Undo')).not.toBeInTheDocument();
        const layouts = stored('savedLayouts');
        expect(layouts).toHaveLength(2);
        expect(layouts[0]).toEqual({ name: '', str: '' });
        expect(screen.queryByTestId('load-slot-1')).not.toBeInTheDocument();
    });

    it('replaces a slot and can undo that', () => {
        loadText(planA);
        save(1, 'First');
        expect(screen.getByPlaceholderText('Plan name')).toHaveValue('');
        loadText(planB);
        expect(screen.getByTestId('save-slot-1')).toHaveTextContent('Replace');
        save(1, 'Second');
        expect(screen.getByText('Second')).toBeInTheDocument();
        expect(screen.queryByText('First')).not.toBeInTheDocument();

        undo();
        expect(screen.getByText('First')).toBeInTheDocument();
        expect(screen.queryByText('Second')).not.toBeInTheDocument();
    });

    it('keeps the existing name when replacing a slot with no name typed', () => {
        loadText(planA);
        save(1, 'First');
        loadText(planB);
        save(1);
        expect(screen.getByText('First')).toBeInTheDocument();
        expect(screen.getByText('Saved as “First”')).toBeInTheDocument();
        expect(stored('savedLayouts')[0].str).toContain('ECE344');
    });

    it('loads a saved slot', () => {
        loadText(planA);
        save(3, 'Mine');
        loadText(planB);
        fireEvent.click(screen.getByTestId('load-slot-3'));
        expect(gridCodes()).toEqual(['ECE331', 'ECE302']);
    });

    it('keeps names to 16 characters', () => {
        const name = screen.getByPlaceholderText('Plan name');
        fireEvent.change(name, { target: { value: 'a'.repeat(16) } });
        fireEvent.change(name, { target: { value: 'a'.repeat(17) } });
        expect(name).toHaveValue('a'.repeat(16));
    });

    it('copies the plan, and shows the text when the clipboard refuses', async () => {
        loadText(planB);
        const writeText = jest.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });
        fireEvent.click(screen.getByText('Copy my plan'));
        expect(await screen.findByText('Plan copied')).toBeInTheDocument();
        expect(writeText.mock.calls[0][0]).toContain('ECE344Operating Systems');

        writeText.mockRejectedValue(new Error('no'));
        fireEvent.click(screen.getByText('Copy my plan'));
        const text = await screen.findByLabelText('Your plan as text');
        await waitFor(() => expect(text).toHaveFocus());
        expect((text as HTMLTextAreaElement).value).toContain('ECE344Operating Systems');
    });
});
