@isTest
private class LeadRoutingSeedTest {
    @isTest
    static void testSeedDemoLeads() {
        Test.startTest();
        LeadRoutingSeed.seedDemoLeads();
        Test.stopTest();

        Integer routedCount = [
            SELECT COUNT()
            FROM Lead
            WHERE Routing_Status__c = 'Routed'
        ];
        System.assertEquals(6, routedCount, 'Expected six routed demo leads');
    }
}
