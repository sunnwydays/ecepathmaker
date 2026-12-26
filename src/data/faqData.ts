export type FAQItem = {
    question: string;
    answer: string;
    /** Optional checklist shown under the answer */
    bullets?: string[];
    /** Optional closing line shown after the bullets */
    footnote?: string;
};

type FAQ = FAQItem[];

export type FAQSectionIcon = 'start' | 'maker' | 'account' | 'check' | 'help' | 'office';

export type FAQSection = {
    id: string;
    title: string;
    blurb: string;
    icon: FAQSectionIcon;
    items: FAQ;
};

export const courseFaqData: FAQ = [
    {
        question: "If I take a gap year after second year to do an internship, should I put my courses on Magellan as next year or the year after?",
        answer: "Put your courses in Magellan as if you were going to take a usual PEY after third year. In case your internship falls through, you can still to shift your courses for preregistration before January 30 of your work year."
    },
    {
        question: "Can I change my courses on Magellan after January 30?",
        answer: "Only your courses for the following year (both fall and winter) are preregistered, the rest is for planning purposes. You can change your other courses later."
    },
    {
        question: "What does it mean when a course can only count towards 2 things?",
        answer: "A course can only count towards 1 minor and your area requirement, or 2 minors. For example, if you want ECE345 to count to both AI and Robotics, it will not be considered as your Area 6 kernel."
    },
    {
        question: "Do courses marked as EXT count towards minor requirements?",
        answer: "Yes, that is the only thing they count towards (they still show up on your transcript, but don't count for GPA)."
    },
    {
        question: "For MIE509, what does 'or an Introductory Machine Learning, or equivalent' in the prerequisites mean?",
        answer: "Any introductory ML or AI course is an appropriate prereq, such as APS360 or ECE421."
    },
]

const gettingStarted: FAQ = [
    {
        question: "What is ECE Pathmaker?",
        answer: "ECE Pathmaker is a UI-based drag-and-drop course planner for UofT electrical and computer engineering students. As an unofficial companion tool to UofT ECE's Magellan, it simplifies the planning process before finalizing your pre-registration."
    },
    {
        question: "Why did you make this?",
        answer: "The current course planning tool for UofT ECE students is Magellan, which is useful but makes it difficult to visualize and organize your courses, is slow to evaluate graduation conditions, and has errors. ECE Pathmaker improves upon these with a modern UI. However, you will still have to use Magellan to 'lock in' your courses for pre-registration."
    },
    {
        question: "Who is this for?",
        answer: "ECE Pathmaker is tailored for UofT Electrical and Computer Engineering students. Courses' prerequisites assume that you have taken the typical first- and second-year courses (still works if you transferred from TrackOne)."
    },
    {
        question: "Which curriculum should I pick?",
        answer: "If you were admitted before Fall 2026, use the six-area option. If you were admitted in Fall 2026 or later, pick Electrical or Computer, matching the program you are registered in. The choice changes the area filter, the card colours and the graduation check. Custom courses can be given a group in the course form."
    },
    {
        question: "Does this tool work on mobile?",
        answer: "Yes! The site is responsive and works on mobile devices. I suggest zooming out by pinching to see the whole width of the grid. To prevent unwanted movement, I designed it so that you must hold a tile momentarily before dragging."
    },
];

const usingTheMaker: FAQ = [
    {
        question: "How do I use this?",
        answer: "On the Maker page, click an empty slot to see what fits there, or drag courses in from the list (you can also click a course and press 'Add to grid' to put it in the earliest term that works). The chips above the course list and the requirements below the grid update as you go — click any chip or 'Find' to filter courses that fill it. Click 'Edit' above the grid to change your curriculum, study years, Year 5, or the 6th column. Your plan saves itself in this browser; sign in with Google to sync across devices, or open 'Saved plans' to keep up to 4 copies or copy/paste your plan as text."
    },
    {
        question: "How do I get my plan into Magellan?",
        answer: "Switch to 'Enter in Magellan' above the grid and put it beside the real Magellan. It follows the order of the Edit Profile page and shows which session to pick for each course. Click a green session once you have entered it to tick it off. Choose 'Only mine' to hide everything you are not taking, or 'Left to do' to focus on what is not ticked yet. If your plan changes later, moved courses show 'was ...' and removed courses appear under 'Take off in Magellan'."
    },
    {
        question: "What do 3F, 3S, 4F, 4S, area and kernel mean?",
        answer: "3F is third year fall, 3S third year winter, and 4F and 4S are the same for fourth year. An area is one of the fields Magellan sorts courses into, such as Software. A kernel is a core course of an area, marked (k): you need four from different areas for breadth if you were admitted before Fall 2026."
    },
    {
        question: "Can I plan a fifth year or take courses during PEY?",
        answer: "Click 'Edit' above the grid (or use the AI Planner) and turn on Year 5. Spread the same 20 courses over six terms, including 5F (fall) and 5S (winter). If you take courses during PEY after third year, put them in 4F or 4S and set no gap under 'Edit' in 'Enter in Magellan'. For a PEY year without courses, leave Year 5 off and set the gap under 'Edit'. Check your course load and capstone timing with your advisor."
    },
    {
        question: "What are the XX slots for?",
        answer: "The top row is for courses you take before third year. XX courses count as early prerequisites, and they have their own prerequisites waived. They still count toward the 20 courses of the degree (see extra courses below)."
    },
    {
        question: "How do I plan an overloaded term (6 courses)?",
        answer: "Click 'Edit' above the grid and switch on the 6th column toggle, then drag a course into the sixth slot of the term. Six courses (3.00 credits) is the calendar's maximum, and students in second year or higher need approval from their advisor to take more than the normal five. The column stays visible while it holds a course."
    },
    {
        question: "Where do I put a summer course?",
        answer: "There is no summer row. Put it in the sixth slot of the term before or after the summer."
    },
    {
        question: "How do I mark a course as extra (EXT)?",
        answer: "Click a course on the grid, then click EXT next to the pencil. An extra course does not count toward any degree requirement, but it still works as a prerequisite and still counts toward minors and certificates. The graduation check needs exactly 20 courses on the grid that count for the degree; the app does not choose which ones are extra, so decide with your advisor and mark them. The flag is cleared when the course leaves the grid."
    },
    {
        question: "Can I add courses using the keyboard? / How can I quickly add courses copying another format (e.g. Magellan)?",
        answer: "From Magellan: click 'Import from Magellan' beside the view toggle and paste the Course List from your View Profile page (or the whole page). It replaces the courses on your grid, and you can undo it. By keyboard: click an empty slot (or leave none picked), type a course code or filter into the search box above the courses, and press Enter! When only one unused course matches, pressing Enter adds it."
    },
    {
        question: "How do I update a course (e.g. change the colour)?",
        answer: "Click a course card, then click the pencil icon in the top right to edit its details, change its colour, or delete it. To add a brand-new course, click 'Custom course' next to the search box."
    },
    {
        question: "What do the colours mean when I drag a course?",
        answer: "Terms where the course fits light up green, and terms where it does not fade out. Hovering over a term that does not fit shows the reason right under the card (not offered that term, or a prerequisite is missing or too late), and dragging a course off the grid removes it. A course already on the grid gets a ⚠️ when it no longer fits, for example after you move its prerequisite. An icon in the top right corner of each card appears if it is fall-only (leaf) or winter-only (snowflake). Click a card to see its prerequisites."
    },
    {
        question: "What does it mean by 'not a real course'?",
        answer: "Capstone courses are full year courses, but the grid implements half term slots, so the capstone courses are split into two half-term courses. The 'not a real course' text is a reminder that the course is the second half of the capstone course."
    },
];

const savingAndAccounts: FAQ = [
    {
        question: "What does signing in do?",
        answer: "When you sign in with Google, your plan, saved plans, custom courses, study years, Magellan ticks, and light/dark theme sync across your devices. If this device and your account have different plans, Pathmaker asks which one to keep and puts the other one in 'Saved plans' so you don't lose it."
    },
];

const requirements: FAQ = [
    {
        question: "Does this check for minors or certificates?",
        answer: "No, minor/certificate check is not yet implemented, although I am considering adding it in the future."
    },
    {
        question: "Why does a plan that used to pass now fail (admitted before 2026)?",
        answer: "Each course now counts once among breadth, depth, science/math and technical electives, as Magellan does. A course in several areas counts for only one of them, and the check now also needs 3 technical electives. 'Depth areas' lists every area that can be depth in some valid arrangement."
    },
    {
        question: "Anything else that I should know when course planning?",
        answer: "While ECE Pathmaker checks most major requirements, some things are not checked. Make sure you also have:",
        bullets: [
            "Natural sciences",
            "Free elective & technical elective (easy)",
            "PEY / 600h technical XP (not part of course planning but required for graduation)",
            "CEAB credits (likely fulfilled if you fulfilled the other requirements)",
            "No exclusion violation (if you take certain courses, you may not take another similar one)",
            "Within the 1.5 credit ArtSci -300/-400 limit",
        ],
        footnote: "You will see possible issues after entering your courses into Magellan. Lastly, remember that this tool is unofficial and although I have done plenty of testing, it may contain errors."
    },
];

const troubleshooting: FAQ = [
    {
        question: "What should I do if my prerequisites aren't working or some info isn't consistent?",
        answer: "To regenerate the dependencies of your courses on the grid, save your current plan to one of the four slots in 'Saved plans', then immediately load it again. New and corrected courses now arrive automatically, so you shouldn't need to reset for updates. If the info is still inconsistent because of your own edits, the 'Reset all changes' button in the footer undoes them (make sure to have a backup screenshot of your plan)."
    },
    {
        question: "How do I report a bug or suggest a feature?",
        answer: "Create an issue on the GitHub repo or fill out the Google Form, both linked in the footer."
    },
];

export const siteFaqSections: FAQSection[] = [
    {
        id: 'getting-started',
        title: 'Getting started',
        blurb: 'What Pathmaker is and whether it fits you.',
        icon: 'start',
        items: gettingStarted,
    },
    {
        id: 'using-the-maker',
        title: 'Using the Maker',
        blurb: 'Dragging, editing and reading the grid.',
        icon: 'maker',
        items: usingTheMaker,
    },
    {
        id: 'saving',
        title: 'Saving & accounts',
        blurb: 'Keeping your plan across devices.',
        icon: 'account',
        items: savingAndAccounts,
    },
    {
        id: 'requirements',
        title: 'Requirements & checks',
        blurb: 'What the graduation check covers, and what it doesn\'t.',
        icon: 'check',
        items: requirements,
    },
    {
        id: 'troubleshooting',
        title: 'Troubleshooting & feedback',
        blurb: 'When something looks off.',
        icon: 'help',
        items: troubleshooting,
    },
];

export const courseFaqSection: FAQSection = {
    id: 'course-selection',
    title: 'Course selection',
    blurb: 'I asked the ECE undergrad office in the SF basement (SFB540) these questions. Here are their answers.',
    icon: 'office',
    items: courseFaqData,
};

export const faqSections: FAQSection[] = [...siteFaqSections, courseFaqSection];

export const siteFaqData: FAQ = siteFaqSections.flatMap((section) => section.items);
