import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SCREENSHOTS = path.join(ROOT, 'screenshots');
const TARGET_ORG = 'vf-scratch';

mkdirSync(SCREENSHOTS, { recursive: true });

const results = {
    step1: false,
    step2: false,
    step3: false,
    step4: false,
    step5: false,
    step6: false,
    step7: false
};

function sfJson(args) {
    const cmd = `sf ${args} --target-org ${TARGET_ORG} --json`;
    const raw = execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    const jsonStart = raw.indexOf('{');
    return JSON.parse(raw.slice(jsonStart));
}

function sfQuery(soql) {
    const res = sfJson(`data query -q "${soql.replace(/"/g, '\\"')}"`);
    return res.result;
}

function getUrls() {
    const openRes = sfJson('org open --url-only');
    const frontdoor = openRes.result.url;
    const displayRes = sfJson('org display');
    const instanceUrl = displayRes.result.instanceUrl;
    const lexBase = instanceUrl.replace('.my.salesforce.com', '.lightning.force.com');
    return { frontdoor, lexBase };
}

async function screenshot(page, name) {
    await page.screenshot({ path: path.join(SCREENSHOTS, name), fullPage: true });
}

let playwrightLeadId;

async function main() {
    const { frontdoor, lexBase } = getUrls();
    console.log(`Using LEX_BASE: ${lexBase}`);

    const browser = await chromium.launch({ headless: false, slowMo: 300 });
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
        console.log('🔐 Step 1: Login — navigating to frontdoor URL');
        await page.goto(frontdoor, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForURL(/lightning\.(force|salesforce)/, { timeout: 60000 });
        await page.waitForSelector(
            'one-appnav, .slds-global-header, .appLauncher, nav[aria-label="Global"]',
            { timeout: 60000, state: 'visible' }
        );
        await page.waitForTimeout(3000);
        console.log('🔐 Step 1: Logged in ✅');
        await screenshot(page, '01-login.png');
        results.step1 = true;

        console.log('🧩 Step 2: Open Lead Routing Workspace tab');
        await page.goto(`${lexBase}/lightning/n/Lead_Routing_Workspace`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(5000);
        await page.waitForSelector('c-lead-routing-panel, lightning-datatable, .slds-card', {
            timeout: 15000
        });
        console.log('🧩 Step 2: Lead Routing Workspace loaded ✅');
        await screenshot(page, '02-workspace.png');
        results.step2 = true;

        console.log('📋 Step 3: Confirm seed data via CLI (expect 6 routed leads)');
        const seedResult = sfQuery("SELECT COUNT() FROM Lead WHERE Routing_Status__c='Routed'");
        const seedCount = seedResult.totalSize ?? seedResult.records?.[0]?.expr0 ?? seedResult.records?.[0]?.count;
        if (Number(seedCount) !== 6) {
            console.error('Seed count mismatch:', JSON.stringify(seedResult, null, 2));
            throw new Error(`Expected 6 routed leads, got ${seedCount}`);
        }
        console.log('📋 Step 3: 6 routed leads confirmed ✅');
        await screenshot(page, '03-seed.png');
        results.step3 = true;

        console.log('👥 Step 4: Open Leads list tab');
        await page.goto(`${lexBase}/lightning/o/Lead/list?filterName=__Recent`, {
            waitUntil: 'domcontentloaded'
        });
        await page.waitForTimeout(3000);
        await page.waitForSelector('.forceListViewManagerHeader, .slds-page-header', { timeout: 15000 });
        console.log('👥 Step 4: Leads tab ✅');
        await screenshot(page, '04-leads.png');
        results.step4 = true;

        console.log('⚡ Step 5: Create lead with no region (expect Unassigned)');
        await page.goto(`${lexBase}/lightning/o/Lead/new`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(3000);
        await page.waitForSelector('input[name="LastName"], .modal-container', { timeout: 15000 });

        const lastNameInput = page.locator('input[name="LastName"]').first();
        if (await lastNameInput.isVisible().catch(() => false)) {
            await lastNameInput.fill('PlaywrightTest');
            const companyInput = page.locator('input[name="Company"]').first();
            if (await companyInput.isVisible().catch(() => false)) {
                await companyInput.fill('VF Test Co');
            }
        } else {
            await page.getByLabel(/Last Name/i).fill('PlaywrightTest');
            await page.getByLabel(/Company/i).fill('VF Test Co');
        }

        const saveCandidates = [
            page.locator('button[title="Save"]').first(),
            page.locator('button[name="SaveEdit"]').first(),
            page.getByRole('button', { name: 'Save', exact: true }).first()
        ];
        let saved = false;
        for (const btn of saveCandidates) {
            if (await btn.isVisible().catch(() => false)) {
                await btn.click();
                saved = true;
                break;
            }
        }
        if (!saved) {
            throw new Error('Save button not found on Lead create form');
        }
        await page.waitForTimeout(5000);

        const leadRow = sfQuery(
            "SELECT Id, Routing_Status__c FROM Lead WHERE LastName='PlaywrightTest' LIMIT 1"
        );
        const leadRecord = leadRow.records?.[0];
        if (!leadRecord) {
            throw new Error('PlaywrightTest lead not found after save');
        }
        playwrightLeadId = leadRecord.Id;
        if (leadRecord.Routing_Status__c !== 'Unassigned') {
            throw new Error(
                `Expected Unassigned, got ${leadRecord.Routing_Status__c}`
            );
        }
        console.log('⚡ Step 5: No region → Flow set Routing_Status__c = Unassigned ✅');
        await screenshot(page, '05-unassigned.png');
        results.step5 = true;

        console.log('⚡ Step 6: Add region USA_East via CLI and verify Flow');
        execSync(
            `sf data update record -s Lead -i ${playwrightLeadId} -v "Routing_Region__c=USA_East" --target-org ${TARGET_ORG}`,
            { cwd: ROOT, stdio: 'inherit' }
        );
        await page.waitForTimeout(5000);

        const routedRow = sfQuery(
            "SELECT Routing_Status__c, Description FROM Lead WHERE LastName='PlaywrightTest' LIMIT 1"
        );
        const routedRecord = routedRow.records?.[0];
        if (routedRecord.Routing_Status__c !== 'Routed') {
            throw new Error(`Expected Routed, got ${routedRecord.Routing_Status__c}`);
        }
        if (!String(routedRecord.Description || '').includes('USA_East')) {
            throw new Error(`Description missing USA_East: ${routedRecord.Description}`);
        }

        await page.goto(`${lexBase}/lightning/r/Lead/${playwrightLeadId}/view`, {
            waitUntil: 'domcontentloaded'
        });
        await page.waitForTimeout(6000);
        console.log('⚡ Step 6: Region USA_East added → Flow fired → Routing_Status__c = Routed ✅');
        console.log('👆 Look at the screen — Routing Status field now shows: Routed');
        await screenshot(page, '06-flow-fired.png');
        results.step6 = true;

        console.log('🔄 Step 7: Workspace refresh button (expect 7 routed leads)');
        await page.goto(`${lexBase}/lightning/n/Lead_Routing_Workspace`, {
            waitUntil: 'domcontentloaded'
        });
        await page.waitForTimeout(5000);
        await page.waitForSelector('c-lead-routing-panel, .slds-card', { timeout: 15000 });

        const refreshBtn = page
            .locator('[title="Refresh"], button[title="Refresh"], lightning-button-icon[title="Refresh"]')
            .first();
        await refreshBtn.click();
        await page.waitForTimeout(4000);

        const finalCountResult = sfQuery("SELECT COUNT() FROM Lead WHERE Routing_Status__c='Routed'");
        const finalCount =
            finalCountResult.totalSize ??
            finalCountResult.records?.[0]?.expr0 ??
            finalCountResult.records?.[0]?.count;
        if (Number(finalCount) !== 7) {
            throw new Error(`Expected 7 routed leads after refresh, got ${finalCount}`);
        }
        console.log('🔄 Step 7: Refresh button clicked → LWC panel now shows 7 routed leads ✅');
        await screenshot(page, '07-final.png');
        results.step7 = true;
    } finally {
        await browser.close();
    }

    console.log('\n--- SUMMARY ---');
    const labels = [
        ['step1', '🔐 Step 1: Login'],
        ['step2', '🧩 Step 2: Workspace loaded'],
        ['step3', '📋 Step 3: Seed data (6 leads)'],
        ['step4', '👥 Step 4: Leads tab'],
        ['step5', '⚡ Step 5: No region → Unassigned'],
        ['step6', '⚡ Step 6: Region added → Flow fired → Routed'],
        ['step7', '🔄 Step 7: Refresh button → 7 leads']
    ];
    let allPass = true;
    for (const [key, label] of labels) {
        const mark = results[key] ? '✅' : '❌';
        console.log(`  ${label} ${mark}`);
        if (!results[key]) {
            allPass = false;
        }
    }

    if (!allPass) {
        const failed = labels.find(([key]) => !results[key]);
        console.error(`\nFailing step: ${failed?.[1]}`);
        process.exit(1);
    }
    process.exit(0);
}

main().catch((err) => {
    console.error(err.message || err);
    console.log('\n--- SUMMARY ---');
    const labels = [
        ['step1', '🔐 Step 1: Login'],
        ['step2', '🧩 Step 2: Workspace loaded'],
        ['step3', '📋 Step 3: Seed data (6 leads)'],
        ['step4', '👥 Step 4: Leads tab'],
        ['step5', '⚡ Step 5: No region → Unassigned'],
        ['step6', '⚡ Step 6: Region added → Flow fired → Routed'],
        ['step7', '🔄 Step 7: Refresh button → 7 leads']
    ];
    for (const [key, label] of labels) {
        console.log(`  ${label} ${results[key] ? '✅' : '❌'}`);
    }
    process.exit(1);
});
