/**
 * Seeds demo Lead records for the Lead Routing buildathon walkthrough.
 */
public with sharing class LeadRoutingSeed {
    /**
     * Deletes existing leads and inserts six region-tagged demo leads.
     */
    public static void seedDemoLeads() {
        if (!Schema.sObjectType.Lead.isAccessible() || !Schema.sObjectType.Lead.isDeletable() || !Schema.sObjectType.Lead.isCreateable()) {
            throw new System.NoAccessException();
        }

        List<Lead> existingLeads = [SELECT Id FROM Lead WITH SECURITY_ENFORCED LIMIT 200];
        if (!existingLeads.isEmpty()) {
            delete existingLeads;
        }

        List<Lead> demoLeads = new List<Lead>{
            new Lead(
                FirstName = 'Sarah',
                LastName = 'Johnson',
                Company = 'TechCorp NY',
                Status = 'Open - Not Contacted',
                LeadSource = 'Web',
                Routing_Region__c = 'USA_East'
            ),
            new Lead(
                FirstName = 'Marcus',
                LastName = 'Williams',
                Company = 'Midwest Solutions',
                Status = 'Open - Not Contacted',
                LeadSource = 'Web',
                Routing_Region__c = 'USA_Central'
            ),
            new Lead(
                FirstName = 'Elena',
                LastName = 'Rodriguez',
                Company = 'Pacific Ventures',
                Status = 'Open - Not Contacted',
                LeadSource = 'Web',
                Routing_Region__c = 'USA_West'
            ),
            new Lead(
                FirstName = 'James',
                LastName = 'Chen',
                Company = 'Global Partners',
                Status = 'Open - Not Contacted',
                LeadSource = 'Web',
                Routing_Region__c = 'International'
            ),
            new Lead(
                FirstName = 'Priya',
                LastName = 'Patel',
                Company = 'East Coast Media',
                Status = 'Open - Not Contacted',
                LeadSource = 'Web',
                Routing_Region__c = 'USA_East'
            ),
            new Lead(
                FirstName = 'David',
                LastName = 'Kim',
                Company = 'Central Tech Hub',
                Status = 'Open - Not Contacted',
                LeadSource = 'Web',
                Routing_Region__c = 'USA_Central'
            )
        };

        SObjectAccessDecision decision = Security.stripInaccessible(AccessType.CREATABLE, demoLeads);
        insert decision.getRecords();
    }
}
