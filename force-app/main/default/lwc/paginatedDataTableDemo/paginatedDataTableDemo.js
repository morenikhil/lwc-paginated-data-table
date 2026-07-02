import { LightningElement } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getContacts from '@salesforce/apex/PaginatedTableController.getContacts';

const COLUMNS = [
    { label: 'Name', fieldName: 'name', type: 'text', sortable: true },
    { label: 'Title', fieldName: 'title', type: 'text', sortable: true },
    { label: 'Email', fieldName: 'email', type: 'email', sortable: true },
    { label: 'Phone', fieldName: 'phone', type: 'phone', sortable: true },
    { label: 'Account', fieldName: 'accountName', type: 'text', sortable: true },
    { label: 'Created Date', fieldName: 'createdDate', type: 'date', sortable: true }
];

/**
 * Reference implementation: wires the reusable c-paginated-data-table to an
 * Apex server-side data source. All data-fetch orchestration (loading state,
 * error handling, re-querying on sort/page changes) lives here — the table
 * itself stays a dumb, fully reusable presentational component.
 */
export default class PaginatedDataTableDemo extends LightningElement {
    columns = COLUMNS;
    data = [];
    totalRecords = 0;
    currentPage = 1;
    pageSize = 10;
    sortedBy = 'name';
    sortedDirection = 'asc';
    isLoading = false;
    errorMessage = '';
    selectedRows = [];

    connectedCallback() {
        this.loadPage();
    }

    async loadPage() {
        this.isLoading = true;
        this.errorMessage = '';
        try {
            const result = await getContacts({
                pageNumber: this.currentPage,
                pageSize: this.pageSize,
                sortField: this.sortedBy,
                sortDirection: this.sortedDirection
            });
            this.data = result.records;
            this.totalRecords = result.totalRecords;
        } catch (error) {
            this.errorMessage = this.reduceError(error);
            this.data = [];
            this.totalRecords = 0;
        } finally {
            this.isLoading = false;
        }
    }

    handleSort(event) {
        const { fieldName, sortDirection } = event.detail;
        this.sortedBy = fieldName;
        this.sortedDirection = sortDirection;
        this.currentPage = 1;
        this.loadPage();
    }

    handlePageChange(event) {
        const { pageNumber, pageSize } = event.detail;
        this.currentPage = pageNumber;
        this.pageSize = pageSize;
        this.loadPage();
    }

    handleRowSelection(event) {
        this.selectedRows = event.detail.selectedRows;
    }

    handleRowAction(event) {
        const { action, row } = event.detail;
        this.dispatchEvent(
            new ShowToastEvent({
                title: `Action: ${action.name}`,
                message: `Row: ${row.name}`,
                variant: 'info'
            })
        );
    }

    reduceError(error) {
        if (Array.isArray(error?.body)) {
            return error.body.map((e) => e.message).join(', ');
        } else if (typeof error?.body?.message === 'string') {
            return error.body.message;
        }
        return error?.message ?? 'An unknown error occurred while loading records.';
    }
}
