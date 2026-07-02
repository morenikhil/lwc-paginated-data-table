import { createElement } from 'lwc';
import PaginatedDataTable from 'c/paginatedDataTable';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const COLUMNS = [
    { label: 'Name', fieldName: 'name', type: 'text', sortable: true },
    { label: 'Email', fieldName: 'email', type: 'email', sortable: true }
];

const ROWS = [
    { id: '001', name: 'Alice', email: 'alice@example.com' },
    { id: '002', name: 'Bob', email: 'bob@example.com' }
];

function createTable(overrides = {}) {
    const el = createElement('c-paginated-data-table', { is: PaginatedDataTable });
    Object.assign(
        el,
        {
            columns: COLUMNS,
            data: ROWS,
            keyField: 'id',
            totalRecords: 2,
            pageSize: 10,
            currentPage: 1
        },
        overrides
    );
    document.body.appendChild(el);
    return el;
}

afterEach(() => {
    while (document.body.firstChild) {
        document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
});

// ─── Rendering ──────────────────────────────────────────────────────────────────

describe('c-paginated-data-table rendering', () => {
    it('renders lightning-datatable with the supplied data and columns', () => {
        const el = createTable();
        return Promise.resolve().then(() => {
            const table = el.shadowRoot.querySelector('lightning-datatable');
            expect(table).not.toBeNull();
            expect(table.data).toEqual(ROWS);
            expect(table.columns).toEqual(COLUMNS);
            expect(table.keyField).toBe('id');
        });
    });

    it('shows the empty state and hides the grid when there are no rows', () => {
        const el = createTable({ data: [], totalRecords: 0 });
        return Promise.resolve().then(() => {
            const empty = el.shadowRoot.querySelector('.slds-illustration');
            expect(empty).not.toBeNull();
            expect(empty.textContent).toContain('No records to display.');
            expect(el.shadowRoot.querySelector('lightning-datatable')).toBeNull();
        });
    });

    it('honors a custom empty state message', () => {
        const el = createTable({ data: [], totalRecords: 0, emptyStateMessage: 'Nothing here yet.' });
        return Promise.resolve().then(() => {
            const empty = el.shadowRoot.querySelector('.slds-illustration');
            expect(empty.textContent).toContain('Nothing here yet.');
        });
    });

    it('keeps rendering the grid (not the empty state) while a load is in flight', () => {
        const el = createTable({ data: [], totalRecords: 0, isLoading: true });
        return Promise.resolve().then(() => {
            expect(el.shadowRoot.querySelector('.slds-illustration')).toBeNull();
            expect(el.shadowRoot.querySelector('lightning-datatable')).not.toBeNull();
        });
    });

    it('renders a spinner while isLoading is true', () => {
        const el = createTable({ isLoading: true });
        return Promise.resolve().then(() => {
            expect(el.shadowRoot.querySelector('lightning-spinner')).not.toBeNull();
        });
    });

    it('does not render a spinner when isLoading is false', () => {
        const el = createTable({ isLoading: false });
        return Promise.resolve().then(() => {
            expect(el.shadowRoot.querySelector('lightning-spinner')).toBeNull();
        });
    });

    it('renders an error banner when errorMessage is set', () => {
        const el = createTable({ errorMessage: 'Server unavailable' });
        return Promise.resolve().then(() => {
            const alert = el.shadowRoot.querySelector('[role="alert"]');
            expect(alert).not.toBeNull();
            expect(alert.textContent).toContain('Server unavailable');
        });
    });
});

// ─── Pagination math / footer ───────────────────────────────────────────────────

describe('c-paginated-data-table pagination footer', () => {
    it('computes the visible record range', () => {
        const el = createTable({ currentPage: 2, pageSize: 10, totalRecords: 25 });
        return Promise.resolve().then(() => {
            const rangeEl = el.shadowRoot.querySelector('.paginated-table-footer .slds-col');
            expect(rangeEl.textContent).toBe('11–20 of 25');
        });
    });

    it('caps the visible range at totalRecords on the last (partial) page', () => {
        const el = createTable({ currentPage: 3, pageSize: 10, totalRecords: 25 });
        return Promise.resolve().then(() => {
            const rangeEl = el.shadowRoot.querySelector('.paginated-table-footer .slds-col');
            expect(rangeEl.textContent).toBe('21–25 of 25');
        });
    });

    it('shows "No records" when totalRecords is zero', () => {
        const el = createTable({ data: [], totalRecords: 0 });
        return Promise.resolve().then(() => {
            const rangeEl = el.shadowRoot.querySelector('.paginated-table-footer .slds-col');
            expect(rangeEl.textContent).toBe('No records');
        });
    });

    it('computes total pages via ceiling division and shows page status text', () => {
        const el = createTable({ currentPage: 1, pageSize: 10, totalRecords: 25 });
        return Promise.resolve().then(() => {
            const status = el.shadowRoot.querySelector('.paginated-table-page-status');
            expect(status.textContent).toBe('Page 1 of 3');
        });
    });

    it('disables First/Previous on the first page and Next/Last on the last page', () => {
        const el = createTable({ currentPage: 1, pageSize: 10, totalRecords: 25 });
        return Promise.resolve().then(() => {
            const [first, prev, next, last] = el.shadowRoot.querySelectorAll('lightning-button-icon');
            expect(first.disabled).toBe(true);
            expect(prev.disabled).toBe(true);
            expect(next.disabled).toBe(false);
            expect(last.disabled).toBe(false);
        });
    });

    it('disables Next/Last on the last page', () => {
        const el = createTable({ currentPage: 3, pageSize: 10, totalRecords: 25 });
        return Promise.resolve().then(() => {
            const [first, prev, next, last] = el.shadowRoot.querySelectorAll('lightning-button-icon');
            expect(first.disabled).toBe(false);
            expect(prev.disabled).toBe(false);
            expect(next.disabled).toBe(true);
            expect(last.disabled).toBe(true);
        });
    });
});

// ─── Events ─────────────────────────────────────────────────────────────────────

describe('c-paginated-data-table events', () => {
    it('re-emits the datatable sort event as a public "sort" event', () => {
        const el = createTable();
        const handler = jest.fn();
        el.addEventListener('sort', handler);

        return Promise.resolve().then(() => {
            const table = el.shadowRoot.querySelector('lightning-datatable');
            table.dispatchEvent(
                new CustomEvent('sort', { detail: { fieldName: 'name', sortDirection: 'desc' } })
            );
            expect(handler).toHaveBeenCalledTimes(1);
            expect(handler.mock.calls[0][0].detail).toEqual({ fieldName: 'name', sortDirection: 'desc' });
        });
    });

    it('re-emits row selection changes', () => {
        const el = createTable();
        const handler = jest.fn();
        el.addEventListener('rowselection', handler);

        return Promise.resolve().then(() => {
            const table = el.shadowRoot.querySelector('lightning-datatable');
            table.dispatchEvent(new CustomEvent('rowselection', { detail: { selectedRows: [ROWS[0]] } }));
            expect(handler.mock.calls[0][0].detail).toEqual({ selectedRows: [ROWS[0]] });
        });
    });

    it('re-emits row actions', () => {
        const el = createTable();
        const handler = jest.fn();
        el.addEventListener('rowaction', handler);

        return Promise.resolve().then(() => {
            const table = el.shadowRoot.querySelector('lightning-datatable');
            table.dispatchEvent(
                new CustomEvent('rowaction', { detail: { action: { name: 'delete' }, row: ROWS[0] } })
            );
            expect(handler.mock.calls[0][0].detail).toEqual({ action: { name: 'delete' }, row: ROWS[0] });
        });
    });

    it('fires pagechange (reset to page 1) when the page size changes', () => {
        const el = createTable({ currentPage: 2 });
        const handler = jest.fn();
        el.addEventListener('pagechange', handler);

        return Promise.resolve().then(() => {
            const combobox = el.shadowRoot.querySelector('lightning-combobox');
            combobox.dispatchEvent(new CustomEvent('change', { detail: { value: '25' } }));
            expect(handler.mock.calls[0][0].detail).toEqual({ pageNumber: 1, pageSize: 25 });
        });
    });

    it('fires pagechange with the next page number when Next is clicked', () => {
        const el = createTable({ currentPage: 1, pageSize: 10, totalRecords: 25 });
        const handler = jest.fn();
        el.addEventListener('pagechange', handler);

        return Promise.resolve().then(() => {
            const [, , next] = el.shadowRoot.querySelectorAll('lightning-button-icon');
            next.click();
            expect(handler.mock.calls[0][0].detail).toEqual({ pageNumber: 2, pageSize: 10 });
        });
    });

    it('fires pagechange with the last page number when Last is clicked', () => {
        const el = createTable({ currentPage: 1, pageSize: 10, totalRecords: 25 });
        const handler = jest.fn();
        el.addEventListener('pagechange', handler);

        return Promise.resolve().then(() => {
            const [, , , last] = el.shadowRoot.querySelectorAll('lightning-button-icon');
            last.click();
            expect(handler.mock.calls[0][0].detail).toEqual({ pageNumber: 3, pageSize: 10 });
        });
    });

    it('does not fire pagechange when clicking Previous on the first page', () => {
        const el = createTable({ currentPage: 1, pageSize: 10, totalRecords: 25 });
        const handler = jest.fn();
        el.addEventListener('pagechange', handler);

        return Promise.resolve().then(() => {
            const [, prev] = el.shadowRoot.querySelectorAll('lightning-button-icon');
            prev.click();
            expect(handler).not.toHaveBeenCalled();
        });
    });

    it('does not fire pagechange when clicking Next on the last page', () => {
        const el = createTable({ currentPage: 3, pageSize: 10, totalRecords: 25 });
        const handler = jest.fn();
        el.addEventListener('pagechange', handler);

        return Promise.resolve().then(() => {
            const [, , next] = el.shadowRoot.querySelectorAll('lightning-button-icon');
            next.click();
            expect(handler).not.toHaveBeenCalled();
        });
    });
});

// ─── Public API ─────────────────────────────────────────────────────────────────

describe('c-paginated-data-table public API', () => {
    it('getSelectedRows() delegates to the underlying lightning-datatable', () => {
        const el = createTable();
        return Promise.resolve().then(() => {
            const table = el.shadowRoot.querySelector('lightning-datatable');
            table.getSelectedRows = jest.fn().mockReturnValue([ROWS[1]]);
            expect(el.getSelectedRows()).toEqual([ROWS[1]]);
        });
    });

    it('getSelectedRows() returns an empty array when the grid is not rendered', () => {
        const el = createTable({ data: [], totalRecords: 0 });
        return Promise.resolve().then(() => {
            expect(el.getSelectedRows()).toEqual([]);
        });
    });
});
