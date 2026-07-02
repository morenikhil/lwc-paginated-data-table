@isTest
private class PaginatedTableControllerTest {
    @TestSetup
    static void setup() {
        Account acct = new Account(Name = 'Acme Test Account');
        insert acct;

        List<Contact> contacts = new List<Contact>();
        // 25 contacts named Contact 00..24 so alphabetical sort order is predictable
        // (zero-padded so 'Contact 10' does not sort before 'Contact 2').
        for (Integer i = 0; i < 25; i++) {
            String suffix = i < 10 ? '0' + i : String.valueOf(i);
            contacts.add(
                new Contact(
                    FirstName = 'Contact',
                    LastName = suffix,
                    Email = 'contact' + suffix + '@example.com',
                    Title = 'Title ' + suffix,
                    AccountId = Math.mod(i, 2) == 0 ? acct.Id : null
                )
            );
        }
        insert contacts;
    }

    @isTest
    static void testDefaultsReturnFirstPageSortedByNameAscending() {
        Test.startTest();
        PaginatedTableController.TableResult result = PaginatedTableController.getContacts(1, 10, null, null);
        Test.stopTest();

        System.assertEquals(25, result.totalRecords, 'Total record count should reflect all contacts');
        System.assertEquals(10, result.records.size(), 'First page should contain a full page of rows');
        System.assert(
            result.records[0].name <= result.records[1].name,
            'Default sort should be ascending by Name'
        );
    }

    @isTest
    static void testCustomSortFieldAndDescendingDirection() {
        Test.startTest();
        PaginatedTableController.TableResult result = PaginatedTableController.getContacts(1, 5, 'email', 'desc');
        Test.stopTest();

        System.assertEquals(5, result.records.size());
        for (Integer i = 0; i < result.records.size() - 1; i++) {
            System.assert(
                result.records[i].email >= result.records[i + 1].email,
                'Rows should be sorted by email descending'
            );
        }
    }

    @isTest
    static void testInvalidSortFieldFallsBackToDefault() {
        Test.startTest();
        // A field name not present in the allow-list must never reach the SOQL
        // string — this also guards against SOQL injection via sortField.
        PaginatedTableController.TableResult result = PaginatedTableController.getContacts(
            1,
            10,
            'Name FROM Contact); DELETE Contact WHERE Id != null; --',
            'asc'
        );
        Test.stopTest();

        System.assertEquals(10, result.records.size(), 'Falls back to default sort field and still returns rows');
        System.assertEquals(25, result.totalRecords, 'No records should have been deleted by the malicious input');
    }

    @isTest
    static void testPageSizeIsClampedToValidRange() {
        Test.startTest();
        PaginatedTableController.TableResult zeroPageSize = PaginatedTableController.getContacts(1, 0, null, null);
        PaginatedTableController.TableResult negativePageSize = PaginatedTableController.getContacts(
            1,
            -5,
            null,
            null
        );
        PaginatedTableController.TableResult oversizedPageSize = PaginatedTableController.getContacts(
            1,
            500,
            null,
            null
        );
        Test.stopTest();

        System.assertEquals(10, zeroPageSize.records.size(), 'A zero page size should default to 10');
        System.assertEquals(10, negativePageSize.records.size(), 'A negative page size should default to 10');
        System.assertEquals(25, oversizedPageSize.records.size(), 'Page size should be capped, all 25 rows fit');
    }

    @isTest
    static void testPageNumberDefaultsToFirstPageWhenInvalid() {
        Test.startTest();
        PaginatedTableController.TableResult nullPage = PaginatedTableController.getContacts(null, 10, null, null);
        PaginatedTableController.TableResult zeroPage = PaginatedTableController.getContacts(0, 10, null, null);
        Test.stopTest();

        System.assertEquals(nullPage.records[0].name, zeroPage.records[0].name);
        System.assertEquals(10, nullPage.records.size());
    }

    @isTest
    static void testPaginationOffsetsToTheSecondPage() {
        Test.startTest();
        PaginatedTableController.TableResult page1 = PaginatedTableController.getContacts(1, 10, null, null);
        PaginatedTableController.TableResult page2 = PaginatedTableController.getContacts(2, 10, null, null);
        PaginatedTableController.TableResult page3 = PaginatedTableController.getContacts(3, 10, null, null);
        Test.stopTest();

        System.assertEquals(10, page1.records.size());
        System.assertEquals(10, page2.records.size());
        System.assertEquals(5, page3.records.size(), 'Final page holds the remaining 5 of 25 rows');
        System.assertNotEquals(
            page1.records[0].id,
            page2.records[0].id,
            'Each page should return a distinct slice of records'
        );
    }

    @isTest
    static void testFlattensAccountNameAndHandlesContactsWithoutAnAccount() {
        Test.startTest();
        PaginatedTableController.TableResult result = PaginatedTableController.getContacts(1, 25, 'name', 'asc');
        Test.stopTest();

        Boolean sawAccountName = false;
        Boolean sawNullAccountName = false;
        for (PaginatedTableController.ContactRow row : result.records) {
            if (row.accountName == 'Acme Test Account') {
                sawAccountName = true;
            }
            if (row.accountName == null) {
                sawNullAccountName = true;
            }
        }
        System.assert(sawAccountName, 'Contacts linked to the Account should expose a flattened accountName');
        System.assert(sawNullAccountName, 'Contacts without an Account should expose a null accountName, not an error');
    }
}
