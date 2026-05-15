import { LightningElement, track, wire } from 'lwc';
import getRoutedLeads from '@salesforce/apex/LeadRoutingController.getRoutedLeads';
import refreshLeads from '@salesforce/apex/LeadRoutingController.refreshLeads';

const COLUMNS = [
    { label: 'Name', fieldName: 'Name', type: 'text' },
    { label: 'Company', fieldName: 'Company', type: 'text' },
    { label: 'Region', fieldName: 'Routing_Region__c', type: 'text' },
    { label: 'Status', fieldName: 'Routing_Status__c', type: 'text' },
    { label: 'Phone', fieldName: 'Phone', type: 'phone' }
];

export default class LeadRoutingPanel extends LightningElement {
    columns = COLUMNS;

    @track leads;
    @track error;
    @track isLoading = false;

    @wire(getRoutedLeads)
    wiredLeads({ data, error }) {
        if (data) {
            this.leads = data;
            this.error = undefined;
        } else if (error) {
            this.error = error;
            this.leads = undefined;
        }
    }

    get hasLeads() {
        return Array.isArray(this.leads) && this.leads.length > 0;
    }

    get hasNoLeads() {
        return Array.isArray(this.leads) && this.leads.length === 0;
    }

    handleRefresh() {
        this.isLoading = true;
        refreshLeads()
            .then((data) => {
                this.leads = data;
                this.error = undefined;
            })
            .catch((error) => {
                this.error = error;
            })
            .finally(() => {
                this.isLoading = false;
            });
    }
}
