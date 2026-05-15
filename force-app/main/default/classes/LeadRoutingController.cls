/**
 * Aura-enabled controller for the Lead Routing dashboard LWC.
 */
public with sharing class LeadRoutingController {
    /**
     * Returns routed leads for initial wire load (cacheable).
     * @return Up to 50 leads with Routing_Status__c = Routed.
     */
    @AuraEnabled(cacheable=true)
    public static List<Lead> getRoutedLeads() {
        return queryRoutedLeads();
    }

    /**
     * Returns routed leads after manual refresh (not cacheable).
     * @return Up to 50 leads with Routing_Status__c = Routed.
     */
    @AuraEnabled
    public static List<Lead> refreshLeads() {
        return queryRoutedLeads();
    }

    private static List<Lead> queryRoutedLeads() {
        return [
            SELECT Id, Name, Company, Routing_Region__c, Routing_Status__c, Phone
            FROM Lead
            WHERE Routing_Status__c = 'Routed'
            WITH SECURITY_ENFORCED
            ORDER BY CreatedDate DESC
            LIMIT 50
        ];
    }
}
