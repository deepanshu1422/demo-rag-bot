# Onboarding Guide

Welcome to Acme Cloud. This guide walks a new admin through setting up a workspace, inviting teammates, and configuring API access during the first day.

## Creating your workspace

When you sign up, a workspace is created automatically using your company email domain. The first person to register on a domain becomes the workspace owner. The owner has full administrative rights, including billing, member management, and security settings. You can rename the workspace at any time under **Settings → General → Workspace name**.

## Inviting teammates

To invite a teammate, open **Settings → Members** and click **Invite member**. Enter the teammate's email address and choose a role: Owner, Admin, or Member. Owners and Admins can manage members and billing; Members can use the product but cannot change account-level settings. Invited users receive an email with a join link that expires after 7 days. If a link expires, simply re-send the invite from the same screen. There is no limit on the number of pending invitations.

## Roles and permissions

Acme Cloud has three roles. **Owner** is the single billing-responsible account and cannot be removed without transferring ownership first. **Admins** can do everything an Owner can except delete the workspace or transfer ownership. **Members** have read/write access to projects they are added to but cannot see billing or audit logs. You can change a member's role at any time from the Members table.

## Configuring API keys

Programmatic access uses API keys. To create one, go to **Settings → Developer → API keys** and click **Create key**. Give the key a descriptive name and an optional expiry. The key secret is shown exactly once at creation time — copy it immediately and store it in your secrets manager, because it cannot be retrieved again. Keys inherit the permissions of the workspace, scoped by the role you assign to the key. To revoke a key, click the trash icon next to it; revocation takes effect within 60 seconds.

## Connecting integrations

Under **Settings → Integrations** you can connect Slack, GitHub, and webhooks. Slack notifications require an admin to authorize the Acme Cloud Slack app. GitHub integration uses a fine-grained personal access token with repository read access. Webhooks are configured per project and POST a signed JSON payload to your endpoint on each event.

## Next steps

After onboarding, we recommend enabling two-factor authentication for all members and reviewing the audit log weekly. The audit log lives under **Settings → Security → Audit log** and retains 90 days of activity on all plans.
