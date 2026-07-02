/**
 * Server-side data provider for the c-paginated-data-table demo.
 *
 * Demonstrates the backend half of the reusable component's contract:
 * page-scoped, sorted, security-enforced SOQL that returns a flat row shape
 * ready for lightning-datatable (relationship fields are pre-flattened).
 */
public with sharing class PaginatedTableController {
    private static final Integer DEFAULT_PAGE_SIZE = 10;
    private static final Integer MAX_PAGE_SIZE = 200;
    private static final String DEFAULT_SORT_FIELD = 'name';

    // Allow-list mapping UI (datatable) fieldName -> real SOQL field path.
    // Never interpolate caller-supplied field/direction strings directly into
    // dynamic SOQL — always resolve them through a map like this to prevent
    // SOQL injection.
    private static final Map<String, String> SORTABLE_FIELD_MAP = new Map<String, String>{
        'name' => 'Name',
        'title' => 'Title',
        'email' => 'Email',
        'phone' => 'Phone',
        'accountName' => 'Account.Name',
        'createdDate' => 'CreatedDate'
    };

    public class TableResult {
        @AuraEnabled
        public List<ContactRow> records;
        @AuraEnabled
        public Integer totalRecords;

        public TableResult(List<ContactRow> records, Integer totalRecords) {
            this.records = records;
            this.totalRecords = totalRecords;
        }
    }

    public class ContactRow {
        @AuraEnabled
        public Id id;
        @AuraEnabled
        public String name;
        @AuraEnabled
        public String title;
        @AuraEnabled
        public String email;
        @AuraEnabled
        public String phone;
        @AuraEnabled
        public String accountName;
        @AuraEnabled
        public Datetime createdDate;

        public ContactRow(Contact record) {
            this.id = record.Id;
            this.name = record.Name;
            this.title = record.Title;
            this.email = record.Email;
            this.phone = record.Phone;
            this.accountName = record.Account != null ? record.Account.Name : null;
            this.createdDate = record.CreatedDate;
        }
    }

    /**
     * Returns one page of Contacts, sorted and counted server-side.
     *
     * @param pageNumber    1-based page index
     * @param pageSize      rows per page (clamped to 1..200)
     * @param sortField     datatable fieldName to sort by (validated against an allow-list)
     * @param sortDirection 'asc' or 'desc'
     */
    @AuraEnabled(cacheable=true)
    public static TableResult getContacts(
        Integer pageNumber,
        Integer pageSize,
        String sortField,
        String sortDirection
    ) {
        try {
            Integer safePageSize = resolvePageSize(pageSize);
            Integer safePageNumber = pageNumber == null || pageNumber < 1 ? 1 : pageNumber;
            Integer safeOffset = (safePageNumber - 1) * safePageSize;

            String soqlField = SORTABLE_FIELD_MAP.containsKey(sortField)
                ? SORTABLE_FIELD_MAP.get(sortField)
                : SORTABLE_FIELD_MAP.get(DEFAULT_SORT_FIELD);
            String soqlDirection = 'desc'.equalsIgnoreCase(sortDirection) ? 'DESC' : 'ASC';

            String query =
                'SELECT Id, Name, Title, Email, Phone, Account.Name, CreatedDate ' +
                'FROM Contact ' +
                'WITH SECURITY_ENFORCED ' +
                'ORDER BY ' + soqlField + ' ' + soqlDirection + ' NULLS LAST ' +
                'LIMIT :safePageSize OFFSET :safeOffset';

            List<Contact> contacts = Database.query(query);

            List<ContactRow> rows = new List<ContactRow>();
            for (Contact record : contacts) {
                rows.add(new ContactRow(record));
            }

            Integer totalRecords = [SELECT COUNT() FROM Contact WITH SECURITY_ENFORCED];

            return new TableResult(rows, totalRecords);
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load contacts: ' + e.getMessage());
        }
    }

    private static Integer resolvePageSize(Integer pageSize) {
        if (pageSize == null || pageSize <= 0) {
            return DEFAULT_PAGE_SIZE;
        }
        return Math.min(pageSize, MAX_PAGE_SIZE);
    }
}
