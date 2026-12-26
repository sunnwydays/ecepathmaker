import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Layout } from '../../utils/componentImports';
import { useLayoutContext } from '../layout/Layout';
import CourseForm from '../forms/CourseForm';

const stored = (key: string) => JSON.parse(localStorage.getItem(key)!);
const course = (code: string) => stored('courses')[code];

const onClose = jest.fn();

const Probe = () => {
    const { dependencies } = useLayoutContext();
    return <p data-testid="dependencies">{[...dependencies.keys()].join(' ')}</p>;
};

const renderForm = (code = '') =>
    render(
        <MemoryRouter><Layout>
            <CourseForm code={code} onClose={onClose} />
            <Probe />
        </Layout></MemoryRouter>
    );

const type = (testId: string, value: string) =>
    fireEvent.change(screen.getByTestId(testId), { target: { value } });
const click = (testId: string) => fireEvent.click(screen.getByTestId(testId));
const save = () => fireEvent.click(screen.getByText('Save course'));

// A plan with one course in 3F.1, as a returning user would have it
const withCourseOnGrid = (code: string, data: object) => {
    localStorage.setItem('courses', JSON.stringify({ [code]: data }));
    localStorage.setItem('coursesUsed', JSON.stringify({ [code]: '3F.1' }));
    localStorage.setItem('coursesOnGrid', JSON.stringify({ '3F.1': code }));
    localStorage.setItem('dependencies', JSON.stringify([[code, ['ECE999']]]));
    localStorage.setItem('coursesVersion', '999');
};

describe('CourseForm', () => {
    beforeEach(() => {
        localStorage.clear();
        onClose.mockClear();
    });

    it('adds a course with prerequisites, areas, term and type', () => {
        renderForm();
        expect(screen.getByRole('dialog', { name: 'Add a course' })).toBeInTheDocument();
        type('code-input', 'ece456');
        type('name-input', 'Test Course');
        type('preq-input', 'ece987');
        click('stream-1');
        click('only-f');
        click('cs');
        save();

        expect(course('ECE456')).toMatchObject({
            name: 'Test Course',
            preq: ['ECE987'],
            streams: [1],
            onlyF: true,
            onlyS: false,
            isCS: true,
        });
        expect(stored('coursesUsed').ECE456).toBe('');
        expect(screen.getByText('ECE456 saved')).toBeInTheDocument();
        expect(onClose).toHaveBeenCalled();
    });

    it('parses several prerequisites with "or"', () => {
        renderForm('ECE999');
        type('preq-input', 'ECE123|ECE234|ECE345, ECE321,ECE231');
        type('coreq-input', 'ECE111|ECE222');
        save();
        expect(course('ECE999').preq).toEqual([['ECE123', 'ECE234', 'ECE345'], 'ECE321', 'ECE231']);
        expect(course('ECE999').coreq).toEqual([['ECE111', 'ECE222']]);
    });

    it('links CS and HSS', () => {
        renderForm();
        click('hss');
        expect(screen.getByTestId('cs')).toBeChecked();
        click('cs');
        expect(screen.getByTestId('hss')).not.toBeChecked();
    });

    it('shows errors under the fields and clears them while typing', () => {
        renderForm();
        type('code-input', 'nope');
        type('name-input', 'a%%b');
        type('coreq-input', 'x');
        save();
        expect(screen.getByText('Must be 3 letters followed by 3 numbers')).toBeInTheDocument();
        expect(screen.getByText('Course name cannot contain "%%"')).toBeInTheDocument();
        expect(screen.getByText(/pipe \(or\)-separated/)).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();

        type('coreq-input', 'ECE244');
        expect(screen.queryByText(/pipe \(or\)-separated/)).not.toBeInTheDocument();
    });

    it('does not save over a course that is already there, but offers to edit it', () => {
        renderForm();
        type('code-input', 'ECE334');
        expect(screen.getByText('ECE334 is already in the list.')).toBeInTheDocument();
        type('name-input', 'Overwritten');
        save();
        expect(course('ECE334').name).toBe('Digital Electronics');
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.click(screen.getByText('Edit it'));
        expect(screen.getByRole('dialog', { name: 'Edit ECE334' })).toBeInTheDocument();
        expect(screen.getByTestId('name-input')).toHaveValue('Digital Electronics');
        expect(screen.queryByTestId('code-input')).not.toBeInTheDocument();
    });

    it('keeps what it does not show, and the slot, when a course is edited', () => {
        withCourseOnGrid('XYZ123', {
            name: 'Custom', streams: [1], kernel: true, isExtra: true,
            preq: [['ECE123', 'ECE234'], 'ECE321'],
        });
        renderForm('XYZ123');
        expect(screen.getByTestId('preq-input')).toHaveValue('ECE123|ECE234, ECE321');
        save();

        expect(course('XYZ123')).toMatchObject({
            kernel: true, isExtra: true, streams: [1], preq: [['ECE123', 'ECE234'], 'ECE321'],
        });
        expect(stored('coursesUsed').XYZ123).toBe('3F.1');
    });

    it('adds a Group B course under ele-2026', () => {
        localStorage.setItem('curriculum', 'ele-2026');
        renderForm('XYZ123');
        click('group-B');
        save();
        expect(course('XYZ123').group).toBe('B');
    });

    it('stores no group once "None" is picked', () => {
        localStorage.setItem('curriculum', 'ele-2026');
        renderForm('XYZ123');
        click('group-B');
        click('group-none');
        save();
        expect('group' in course('XYZ123')).toBe(false);
    });

    it('shows the calendar group read-only for an official code', () => {
        localStorage.setItem('curriculum', 'ele-2026');
        renderForm();
        type('code-input', 'ECE335');
        expect(screen.getByText('Group A (set by the calendar)')).toBeInTheDocument();
        expect(screen.queryByTestId('group-B')).not.toBeInTheDocument();
    });

    it('hides the colour picker until asked', () => {
        withCourseOnGrid('XYZ123', { name: 'Custom', color: 'aabbcc' });
        renderForm('XYZ123');
        expect(screen.getByText('Colour: #aabbcc')).toBeInTheDocument();
        expect(screen.queryByLabelText('Hex colour')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Change'));
        expect(screen.getByLabelText('Hex colour')).toHaveValue('aabbcc');
        fireEvent.click(screen.getByText("Use the automatic colour"));
        expect(screen.getByText('Colour: automatic')).toBeInTheDocument();
    });

    it('deletes a course everywhere and can undo', () => {
        withCourseOnGrid('XYZ123', { name: 'Custom' });
        renderForm('XYZ123');
        fireEvent.click(screen.getByText('Delete course'));

        expect(course('XYZ123')).toBeUndefined();
        expect('XYZ123' in stored('coursesUsed')).toBe(false);
        expect(stored('coursesOnGrid')['3F.1']).toBe('');
        expect(screen.getByTestId('dependencies')).not.toHaveTextContent('XYZ123');
        expect(screen.getByText('XYZ123 deleted')).toBeInTheDocument();
        expect(onClose).toHaveBeenCalled();

        fireEvent.click(screen.getByText('Undo'));
        expect(course('XYZ123').name).toBe('Custom');
        expect(stored('coursesUsed').XYZ123).toBe('3F.1');
        expect(stored('coursesOnGrid')['3F.1']).toBe('XYZ123');
        expect(screen.getByTestId('dependencies')).toHaveTextContent('XYZ123');
    });

    it('offers no delete for a new course, and Cancel saves nothing', () => {
        renderForm('XYZ123');
        expect(screen.queryByText('Delete course')).not.toBeInTheDocument();
        fireEvent.click(screen.getByText('Cancel'));
        expect(onClose).toHaveBeenCalled();
        expect(course('XYZ123')).toBeUndefined();
    });
});
