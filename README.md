# Paginated Data Table — Salesforce LWC Reusable Component

An SLDS `lightning-datatable` wrapper for Salesforce Lightning Experience that adds **server-side sorting**, **pagination controls**, and **row selection events** — without owning any data-fetching logic itself. It is a fully **controlled component**: you pass it the current page of data and it tells you, via events, what the user wants next (sort by X, go to page N, select these rows). Your own LWC decides how to fetch that from Apex, REST, or anywhere else.


<img width="4500" height="3500" alt="Salesforce-Paginated-Data-Table" src="https://github.com/user-attachments/assets/826dfc16-af77-40ac-91d9-79231a559024" />

---

## Component Architecture

```
c-paginated-data-table-demo        ← Reference orchestrator: owns state, calls Apex
└── c-paginated-data-table         ← Reusable, presentational, backend-agnostic
    ├── lightning-datatable        ← Renders columns/rows, native sort UI
    └── pagination footer          ← First/Prev/Next/Last + page-size control
        (PaginatedTableController) ← Apex: sorted, paginated, security-enforced SOQL
```

| Component | Purpose | `isExposed` |
|-----------|---------|-------------|
| `c-paginated-data-table` | The reusable table + pagination UI. Takes data/columns as props, fires events. Has no knowledge of Apex. | `false` (composed inside other LWCs — its `columns`/`data` props are arrays, which Lightning App Builder cannot configure) |
| `c-paginated-data-table-demo` | Reference implementation wiring the table to `PaginatedTableController` for a `Contact` list | `true` |
| `PaginatedTableController` | Apex controller: sorted, offset-paginated, `WITH SECURITY_ENFORCED` SOQL | n/a |

**Why split it this way?** The same pattern `lightning-datatable` itself uses: the grid never fetches its own data — it fires `onsort`/`onrowselection` and the parent decides what to do. `c-paginated-data-table` extends that pattern to pagination, so it can sit in front of Apex, an external REST API, a wired `@wire` provider, or static data, unchanged.

---

## Features

| Feature | Detail |
|---------|--------|
| **Server-side sorting** | Clicking a sortable column header fires a `sort` event `{ fieldName, sortDirection }`; the component does not sort locally |
| **Pagination controls** | First / Previous / Next / Last buttons, a page-size `lightning-combobox`, and a "showing X–Y of Z" range label |
| **Row selection events** | `rowselection` passthrough with the same `{ selectedRows }` shape as `lightning-datatable` |
| **Row actions** | `rowaction` passthrough so per-row menus (Edit/Delete/etc.) keep working unchanged |
| **Loading / error / empty states** | `is-loading` spinner overlay, `error-message` alert banner, configurable `empty-state-message` |
| **Imperative API** | `getSelectedRows()` — delegates to the underlying grid, for parent code that needs selection on demand (not just via events) |
| **Zero backend coupling** | Works with Apex, REST, GraphQL, or static arrays — the table only ever sees the current page |

---

## Quick Start

### 1. Deploy to Org

```bash
sf org login web --alias my-org
sf project deploy start --source-dir force-app --target-org my-org
```

This deploys both LWCs and the Apex controller/test class. Run the Apex tests before deploying to production:

```bash
sf apex run test --class-names PaginatedTableControllerTest --result-format human --target-org my-org
```

### 2. Drop the Demo on a Page

Add **Paginated Data Table Demo** to any App Page, Record Page, Home Page, or Tab via Lightning App Builder — it's fully self-contained and queries `Contact` records out of the box.

### 3. Reuse the Table in Your Own LWC

```html
<!-- myOpportunityList.html -->
<c-paginated-data-table
    columns={columns}
    data={data}
    key-field="id"
    total-records={totalRecords}
    page-size={pageSize}
    current-page={currentPage}
    sorted-by={sortedBy}
    sorted-direction={sortedDirection}
    is-loading={isLoading}
    error-message={errorMessage}
    selected-rows={selectedRows}
    onsort={handleSort}
    onpagechange={handlePageChange}
    onrowselection={handleRowSelection}>
</c-paginated-data-table>
```

```javascript
// myOpportunityList.js
import { LightningElement } from 'lwc';
import getOpportunities from '@salesforce/apex/MyOpportunityController.getOpportunities';

export default class MyOpportunityList extends LightningElement {
    columns = [
        { label: 'Name', fieldName: 'name', type: 'text', sortable: true },
        { label: 'Amount', fieldName: 'amount', type: 'currency', sortable: true }
    ];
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
        try {
            const result = await getOpportunities({
                pageNumber: this.currentPage,
                pageSize: this.pageSize,
                sortField: this.sortedBy,
                sortDirection: this.sortedDirection
            });
            this.data = result.records;
            this.totalRecords = result.totalRecords;
            this.errorMessage = '';
        } catch (error) {
            this.errorMessage = error?.body?.message ?? 'Failed to load records.';
        } finally {
            this.isLoading = false;
        }
    }

    handleSort(event) {
        this.sortedBy = event.detail.fieldName;
        this.sortedDirection = event.detail.sortDirection;
        this.currentPage = 1;
        this.loadPage();
    }

    handlePageChange(event) {
        this.currentPage = event.detail.pageNumber;
        this.pageSize = event.detail.pageSize;
        this.loadPage();
    }

    handleRowSelection(event) {
        this.selectedRows = event.detail.selectedRows;
    }
}
```

This is exactly the pattern used by `paginatedDataTableDemo` — copy it as a starting point for any other object.

---

## `c-paginated-data-table` Reference

### `@api` Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `columns` | `Array` | `[]` | Standard `lightning-datatable` column definitions |
| `data` | `Array` | `[]` | **Current page only** — not the full record set |
| `keyField` | `String` | `'Id'` | Unique row identifier field |
| `totalRecords` | `Number` | `0` | Total row count across all pages (drives pagination math) |
| `pageSize` | `Number` | `10` | Rows per page |
| `currentPage` | `Number` | `1` | 1-based current page number |
| `pageSizeOptions` | `Array` | `[10, 25, 50, 100]` | Options shown in the page-size combobox |
| `sortedBy` | `String` | `undefined` | `fieldName` the grid is currently sorted by |
| `sortedDirection` | `String` | `'asc'` | `'asc'` \| `'desc'` |
| `isLoading` | `Boolean` | `false` | Shows a spinner overlay |
| `selectedRows` | `Array` | `[]` | Row key values to pre-check |
| `hideCheckboxColumn` | `Boolean` | `false` | Hide the selection checkbox column |
| `maxRowSelection` | `Number` | `undefined` | Passed straight through to `lightning-datatable` |
| `errorMessage` | `String` | `''` | Shows an SLDS error banner when non-empty |
| `emptyStateMessage` | `String` | `'No records to display.'` | Message shown when `data` is empty and not loading |

### `@api` Methods

| Method | Signature | Description |
|--------|-----------|-------------|
| `getSelectedRows` | `getSelectedRows(): object[]` | Imperative passthrough to the underlying `lightning-datatable.getSelectedRows()` |

### Events Fired

| Event | `detail` shape | Bubbles | Fired when |
|-------|-----------------|---------|------------|
| `sort` | `{ fieldName, sortDirection }` | Yes | A sortable column header is clicked |
| `pagechange` | `{ pageNumber, pageSize }` | Yes | First/Prev/Next/Last is clicked, or the page-size combobox changes (page resets to `1`) |
| `rowselection` | `{ selectedRows }` | Yes | A row checkbox (or select-all) changes |
| `rowaction` | `{ action, row }` | Yes | A row-level action menu item is invoked |

> The component never mutates `currentPage`/`pageSize`/`sortedBy` internally — it only *asks* for a change via events. The parent is the single source of truth, exactly like `lightning-datatable` itself.

---

## `PaginatedTableController` (Apex) Reference

```apex
@AuraEnabled(cacheable=true)
public static TableResult getContacts(Integer pageNumber, Integer pageSize, String sortField, String sortDirection)
```

| Parameter | Notes |
|-----------|-------|
| `pageNumber` | 1-based; `null` or `< 1` defaults to `1` |
| `pageSize` | Clamped to `1..200`; `null`/`≤0` defaults to `10` |
| `sortField` | Datatable `fieldName` (e.g. `'accountName'`); resolved through an **allow-list map** to the real SOQL path (e.g. `Account.Name`). Unrecognized values silently fall back to `Name` — this is what prevents SOQL injection via the sort parameter |
| `sortDirection` | Any value other than `'desc'` (case-insensitive) is treated as ascending |

Returns `TableResult { records: List<ContactRow>, totalRecords: Integer }`. `ContactRow` flattens `Account.Name` to `accountName` so `lightning-datatable` (which cannot address dotted relationship fields) can bind to it directly.

Adapting this to another object: copy the class, change the `SELECT`/`FROM`, update `SORTABLE_FIELD_MAP` to your fields, and adjust the row wrapper class.

---

## Security & Best Practices Applied

- **`with sharing`** on the Apex class — respects the running user's sharing rules.
- **`WITH SECURITY_ENFORCED`** on every SOQL query — enforces object and field-level security automatically; throws if the user lacks access.
- **Allow-listed sortable fields** — `sortField`/`sortDirection` are never concatenated into SOQL directly; only pre-approved field paths are used, closing off SOQL injection via the sort UI.
- **Bind variables for `LIMIT`/`OFFSET`** — no string concatenation of numeric input into the query.
- **Server-side page-size cap** (200) — protects against a caller requesting an unbounded result set.
- **`AuraHandledException`** with a sanitized message — avoids leaking stack traces/internal details to the client.
- **`@AuraEnabled(cacheable=true)`** — enables Lightning Data Service client-side caching per unique parameter combination.
- **Controlled-component design** on the LWC side — no direct DOM mutation of props, no hidden internal fetches, easy to unit test in isolation.

---

## Running Tests

### Jest (LWC)

```bash
npm install
npm run test:unit
npm run test:unit:coverage
```

Covers: rendering (grid/empty/error/loading states), pagination math (range text, total pages, first/last-page button disabling), all four event contracts, and the `getSelectedRows()` public API.

### Apex

```bash
sf apex run test --class-names PaginatedTableControllerTest --result-format human --code-coverage --target-org my-org
```

Covers: default sort, custom sort field + descending direction, a malicious `sortField` input (asserts it's neutralized by the allow-list and no data is affected), page-size clamping (zero/negative/oversized), invalid page numbers, multi-page offset correctness, and relationship-field flattening (including contacts with no `Account`).

> **Note:** This environment does not have Node.js/npm installed, so the Jest suite above was written and reviewed but **not executed here**. Run `npm install && npm run test:unit` locally or in CI before relying on it. The Apex tests likewise need to be run in a scratch org / sandbox with the Apex Test Execution API — they were not run against a live org from this session.

---

## File Structure

```
force-app/main/default/
├── lwc/
│   ├── paginatedDataTable/
│   │   ├── paginatedDataTable.html          ← Grid + pagination footer markup
│   │   ├── paginatedDataTable.js            ← Controlled-component logic, event contract
│   │   ├── paginatedDataTable.css           ← Footer/spinner layout
│   │   ├── paginatedDataTable.js-meta.xml   ← isExposed=false (composition-only)
│   │   └── __tests__/
│   │       └── paginatedDataTable.test.js   ← Jest unit tests
│   └── paginatedDataTableDemo/
│       ├── paginatedDataTableDemo.html      ← Reference wiring
│       ├── paginatedDataTableDemo.js        ← Apex orchestration, loading/error state
│       ├── paginatedDataTableDemo.css
│       └── paginatedDataTableDemo.js-meta.xml
└── classes/
    ├── PaginatedTableController.cls          ← Sorted/paginated/security-enforced SOQL
    ├── PaginatedTableController.cls-meta.xml
    ├── PaginatedTableControllerTest.cls       ← Apex test class
    └── PaginatedTableControllerTest.cls-meta.xml
```

---

## Browser / Platform Support

| Platform | Support |
|----------|---------|
| Salesforce Lightning Experience | ✅ Full |
| Salesforce Mobile App | ✅ Full |
| Experience Cloud (LWR) | ✅ Full (table); Apex controller unaffected |
| Salesforce Flow Screens | ⚠️ `c-paginated-data-table` is not Flow-exposed by default since its inputs are complex arrays — expose a wrapper Screen Component if needed |

---

## Extending

- **Different object/data source**: copy `PaginatedTableController`, or swap the demo's Apex import for a REST call / another `@AuraEnabled` method — `c-paginated-data-table` doesn't change.
- **Search/filter**: add a search term param to your Apex method and an input in your orchestrator component; the table itself needs no changes since it only renders whatever `data`/`totalRecords` it's given.
- **Column-level formatting**: use standard `lightning-datatable` column types (`currency`, `date`, `email`, `phone`, custom types) — they pass straight through.

