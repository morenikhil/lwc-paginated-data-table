import { LightningElement, api } from 'lwc';

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 10;

/**
 * Presentational SLDS data table wrapper.
 *
 * This component owns no data-fetching logic — it is a fully controlled
 * component (mirrors the pattern used by lightning-datatable itself).
 * The consumer supplies `data` / `columns` / `totalRecords` for the current
 * page and reacts to `sort`, `pagechange`, `rowselection` and `rowaction`
 * events to re-query the backend (Apex, REST, etc.) and pass new props back
 * down. This keeps the component reusable across any data source.
 */
export default class PaginatedDataTable extends LightningElement {
    @api columns = [];
    @api data = [];
    @api keyField = 'Id';
    @api totalRecords = 0;
    @api pageSize = DEFAULT_PAGE_SIZE;
    @api currentPage = 1;
    @api pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS;
    @api sortedBy;
    @api sortedDirection = 'asc';
    @api isLoading = false;
    @api selectedRows = [];
    @api hideCheckboxColumn = false;
    @api maxRowSelection;
    @api errorMessage = '';
    @api emptyStateMessage = 'No records to display.';

    /** Imperative passthrough — returns the rows currently checked in the grid */
    @api
    getSelectedRows() {
        return this.template.querySelector('lightning-datatable')?.getSelectedRows() ?? [];
    }

    get totalPages() {
        const size = Number(this.pageSize) || 1;
        return Math.max(1, Math.ceil((Number(this.totalRecords) || 0) / size));
    }

    get isFirstPage() {
        return Number(this.currentPage) <= 1;
    }

    get isLastPage() {
        return Number(this.currentPage) >= this.totalPages;
    }

    get isEmpty() {
        return !this.isLoading && (!this.data || this.data.length === 0);
    }

    get rangeText() {
        const total = Number(this.totalRecords) || 0;
        if (total === 0) {
            return 'No records';
        }
        const size = Number(this.pageSize) || 1;
        const page = Number(this.currentPage) || 1;
        const start = (page - 1) * size + 1;
        const end = Math.min(page * size, total);
        return `${start}–${end} of ${total}`;
    }

    get pageStatusText() {
        return `Page ${this.currentPage} of ${this.totalPages}`;
    }

    get pageSizeStringValue() {
        return String(this.pageSize);
    }

    get pageSizeSelectOptions() {
        return (this.pageSizeOptions || DEFAULT_PAGE_SIZE_OPTIONS).map((size) => ({
            label: `${size} per page`,
            value: String(size)
        }));
    }

    // ─── lightning-datatable passthrough handlers ──────────────────────────

    handleSort(event) {
        const { fieldName, sortDirection } = event.detail;
        this._notify('sort', { fieldName, sortDirection });
    }

    handleRowSelection(event) {
        this._notify('rowselection', { selectedRows: event.detail.selectedRows });
    }

    handleRowAction(event) {
        const { row, action } = event.detail;
        this._notify('rowaction', { row, action });
    }

    // ─── Pagination controls ────────────────────────────────────────────────

    handlePageSizeChange(event) {
        const newSize = Number(event.detail.value);
        this._notify('pagechange', { pageNumber: 1, pageSize: newSize });
    }

    handleFirst() {
        if (!this.isFirstPage) {
            this._notify('pagechange', { pageNumber: 1, pageSize: Number(this.pageSize) });
        }
    }

    handlePrevious() {
        if (!this.isFirstPage) {
            this._notify('pagechange', {
                pageNumber: Number(this.currentPage) - 1,
                pageSize: Number(this.pageSize)
            });
        }
    }

    handleNext() {
        if (!this.isLastPage) {
            this._notify('pagechange', {
                pageNumber: Number(this.currentPage) + 1,
                pageSize: Number(this.pageSize)
            });
        }
    }

    handleLast() {
        if (!this.isLastPage) {
            this._notify('pagechange', { pageNumber: this.totalPages, pageSize: Number(this.pageSize) });
        }
    }

    // ─── Private helpers ────────────────────────────────────────────────────

    _notify(name, detail) {
        this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    }
}
