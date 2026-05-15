@isTest
private class LeadRoutingControllerTest {
    @isTest
    static void testGetRoutedLeads() {
        insertTestLeads();

        Test.startTest();
        List<Lead> routedLeads = LeadRoutingController.getRoutedLeads();
        Test.stopTest();

        System.assertEquals(1, routedLeads.size(), 'Expected one routed lead');
    }

    @isTest
    static void testRefreshLeads() {
        insertTestLeads();

        Test.startTest();
        List<Lead> routedLeads = LeadRoutingController.refreshLeads();
        Test.stopTest();

        System.assertEquals(1, routedLeads.size(), 'Expected one routed lead');
    }

    private static void insertTestLeads() {
        List<Lead> leads = new List<Lead>{
            new Lead(
                LastName = 'Routed Lead',
                Company = 'Routed Co',
                Routing_Status__c = 'Routed',
                Routing_Region__c = 'USA_East'
            ),
            new Lead(
                LastName = 'Unassigned Lead',
                Company = 'Unassigned Co',
                Routing_Status__c = 'Unassigned'
            )
        };
        insert leads;
    }
}
