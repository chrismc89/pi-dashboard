# Azure Region Migration Runbook

## Overview

This runbook documents the migration of the PI Health Dashboard from **Azure UK South** (`uksouth`) to **Azure US East** (`eastus`). The migration is a direct cutover — there are no active clients, so no maintenance window or parallel running period is needed.

All infrastructure is provisioned via the existing Bicep template. The migration workflow handles resource creation, database export/import, container image build, and health verification. DNS cutover and CI/CD variable updates are performed manually after verification.

| Item | Source | Target |
|------|--------|--------|
| Resource Group | `rg-pi-dashboard-uat` | `rg-pi-dashboard-prod-centralus` |
| Region | `uksouth` | `centralus` |
| Custom Domain | `runwaypoint.app` | `runwaypoint.app` (no change) |

---

## Pre-Migration Checklist

Before triggering the migration workflow, verify the following:

- [ ] Source environment (`rg-pi-dashboard-uat`) is healthy and serving traffic
- [ ] GitHub repository secrets are configured:
  - `AZURE_CREDENTIALS` — Service principal with Contributor access to the subscription
  - `DB_ADMIN_PASSWORD` — PostgreSQL admin password
  - `UPLOAD_API_KEY` — Backend upload endpoint auth key
- [ ] GitHub repository variables are set:
  - `ENTRA_CLIENT_ID` — Entra ID application (client) ID
  - `ENTRA_TENANT_ID` — Azure AD tenant ID
  - `ENTRA_CLIENT_ID2` — Entra ID app object ID (for redirect URI updates)
- [ ] Service principal has permissions to create resource groups in the target subscription
- [ ] Service principal has permissions to update Entra ID app registrations
- [ ] DNS access is available for `runwaypoint.app` CNAME updates
- [ ] Bicep template (`infra/azure/main.bicep`) has no uncommitted local changes

---

## Run the Migration Workflow

1. Navigate to **Actions** → **Migrate to Azure US East** in the GitHub repository
2. Click **Run workflow** and provide the following inputs:

   | Input | Value |
   |-------|-------|
   | `source_resource_group` | `rg-pi-dashboard-uat` |
   | `target_resource_group` | `rg-pi-dashboard-prod-centralus` |
   | `target_location` | `centralus` |

3. Click **Run workflow** to start the migration
4. Monitor the workflow run. It will:
   - Create the target resource group in `eastus`
   - Validate and deploy the Bicep template
   - Export/import the PostgreSQL database with row count verification
   - Build and push container images to the target ACR
   - Update container apps with new images
   - Configure Entra ID redirect URIs
   - Run health checks and CORS verification
5. On completion, review the **Migration Status Summary** in the workflow step summary
6. Verify the target application manually at the frontend FQDN shown in the summary

---

## Post-Migration: Update Repository Variables

After the migration workflow succeeds and you have verified the target environment is healthy, update the GitHub repository variables so that future deployments target the new region.

### Step 1: Update `AZURE_RESOURCE_GROUP`

1. Go to **Settings** → **Secrets and variables** → **Actions** → **Variables** tab
2. Find `AZURE_RESOURCE_GROUP`
3. Change the value from:
   ```
   rg-pi-dashboard-uat
   ```
   to:
   ```
   rg-pi-dashboard-prod-centralus
   ```
4. Click **Update variable**

### Step 2: Update `AZURE_LOCATION`

1. Find `AZURE_LOCATION` in the same Variables tab
2. Change the value from:
   ```
   uksouth
   ```
   to:
   ```
   centralus
   ```
3. Click **Update variable**

### Verification

After updating both variables, trigger a test run of the standard `deploy-azure.yml` workflow to confirm it targets the new region successfully.

---

## Entra ID Redirect URIs

The migration workflow automatically updates the Entra ID app registration with new redirect URIs. After migration, the following redirect URIs are configured:

| Redirect URI | Purpose |
|-------------|---------|
| `https://<target-frontend-fqdn>/.auth/login/aad/callback` | Direct access via Container Apps FQDN |
| `https://runwaypoint.app/.auth/login/aad/callback` | Access via custom domain |

### Manual Verification

To verify the configuration:

```bash
az ad app show --id <entra-client-id> --query "web.redirectUris"
```

Both URIs should be present in the output. If authentication fails post-migration, verify:
- The redirect URIs are correct in the Azure Portal → App registrations → Authentication
- The client ID and tenant ID match the values in the target Container App auth configuration

---

## DNS CNAME Cutover

The DNS cutover is a manual step, performed only after verifying the target environment is healthy.

### Prerequisites

- Migration workflow completed successfully (all health checks passed)
- Target application manually verified at the Container Apps FQDN
- Entra ID authentication tested via the target frontend FQDN

### Procedure

1. Identify the target frontend FQDN from the migration workflow summary output
   - Format: `pi-dashboard-prod-frontend.<eastus-hash>.azurecontainerapps.io`

2. Log in to your DNS provider for `runwaypoint.app`

3. Update the CNAME record:

   | Record | Type | Current Value | New Value |
   |--------|------|---------------|-----------|
   | `runwaypoint.app` | CNAME | `pi-dashboard-uat-frontend.<uksouth-domain>` | `<target-frontend-fqdn>` |

4. Verify DNS propagation:
   ```bash
   nslookup runwaypoint.app
   # OR
   dig runwaypoint.app CNAME
   ```

5. Verify the application is accessible:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" https://runwaypoint.app
   ```

6. Test end-to-end:
   - Log in via Entra ID at `https://runwaypoint.app`
   - Navigate the dashboard
   - Trigger an API call to confirm backend connectivity
   - Verify no CORS errors in browser console

### Important Notes

- DNS propagation may take up to 24 hours depending on TTL settings, though most resolvers update within minutes
- The source region remains intact for 48 hours after DNS cutover (rollback window)
- Do NOT update repository variables until DNS cutover is confirmed working

---

## Rollback Procedure

If critical issues are discovered after DNS cutover, follow this rollback procedure. Full rollback should be achievable within **15 minutes**.

### Step 1: Revert DNS CNAME (Immediate)

1. Log in to DNS provider for `runwaypoint.app`
2. Change the CNAME record back to the source frontend FQDN:

   | Record | Type | Rollback Value |
   |--------|------|----------------|
   | `runwaypoint.app` | CNAME | `pi-dashboard-uat-frontend.<uksouth-domain>` |

3. Verify resolution is reverting:
   ```bash
   nslookup runwaypoint.app
   ```

### Step 2: Revert Repository Variables (Within 15 Minutes)

1. Go to **Settings** → **Secrets and variables** → **Actions** → **Variables** tab
2. Revert `AZURE_RESOURCE_GROUP` to:
   ```
   rg-pi-dashboard-uat
   ```
3. Revert `AZURE_LOCATION` to:
   ```
   uksouth
   ```

### Step 3: Verify Source Region

1. Confirm source region is serving traffic:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" https://runwaypoint.app
   ```
2. Test Entra ID authentication at `https://runwaypoint.app`
3. Verify API endpoints respond correctly

### Rollback Timeline

| Action | Target Time |
|--------|-------------|
| Revert DNS CNAME | 0–5 minutes |
| Revert repository variables | 5–10 minutes |
| Verify source region serving | 10–15 minutes |

### Retention Window

- The source region (`rg-pi-dashboard-uat`) is retained for **48 hours** after DNS cutover
- After 48 hours without rollback, the source region is eligible for decommissioning
- If a rollback is needed after 48 hours, a fresh deployment to UK South would be required

---

## Decommissioning

After **48 hours** have passed since the DNS cutover and no rollback has been initiated, decommission the source region to eliminate ongoing costs.

### Prerequisites

- At least 48 hours have passed since DNS cutover
- No issues reported on the target region
- Target region is confirmed serving all traffic without errors
- Repository variables already point to the target region

### Procedure

1. Run a final health check on the target:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" https://runwaypoint.app
   ```

2. Execute the decommission script:
   ```bash
   ./scripts/decommission-source.sh --resource-group rg-pi-dashboard-uat
   ```

   Or run directly via Azure CLI:
   ```bash
   az group delete --name rg-pi-dashboard-uat --yes --no-wait
   ```

3. Verify the deletion was initiated:
   ```bash
   az group show --name rg-pi-dashboard-uat --query "properties.provisioningState" -o tsv
   # Should show "Deleting" or return a not-found error
   ```

4. Confirm the target region remains healthy after source deletion:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" https://runwaypoint.app
   ```

### Post-Decommission Cleanup

- Remove any source-region-specific Entra ID redirect URIs that are no longer needed
- Update any documentation or wiki references to the old resource group
- Archive this migration runbook or mark it as completed
