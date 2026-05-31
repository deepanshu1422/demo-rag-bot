# Account FAQ

Common questions about managing your Acme Cloud account, security, and data.

## How do I reset my password?

If you signed up with email and password, go to the sign-in page and click **Forgot password**. Enter your account email and we'll send a reset link that is valid for 1 hour. Open the link, choose a new password (minimum 12 characters), and you'll be signed in. If you signed in with Google or SSO, you don't have an Acme Cloud password — reset it with your identity provider instead.

## How do I enable two-factor authentication?

Open **Settings → Security → Two-factor authentication** and click **Enable**. Scan the QR code with an authenticator app such as Authy or Google Authenticator, then enter the 6-digit code to confirm. Save the backup recovery codes somewhere safe — they are the only way back in if you lose your device. Workspace owners can require 2FA for all members from the same screen.

## Can I export my data?

Yes. You can export your data at any time under **Settings → Data → Export**. Choose between a JSON export (full structured data) or a CSV export (tabular summaries). Exports are generated asynchronously; you'll receive an email with a secure download link when the archive is ready, usually within a few minutes. Export links expire after 24 hours. There is no charge for data exports on any plan.

## How do I delete my account?

To permanently delete a workspace, the owner must go to **Settings → General → Delete workspace** and confirm by typing the workspace name. Deletion is irreversible and removes all projects, members, and data after a 7-day grace period. During the grace period you can cancel the deletion from the same screen. If you only want to remove yourself, ask an admin to remove your membership instead.

## What are the password requirements?

Passwords must be at least 12 characters and include a mix of letters and numbers. We check new passwords against a list of known-breached credentials and reject matches. We never store your password in plaintext; it is hashed with a modern algorithm. We recommend using a password manager and enabling two-factor authentication.

## Who can see the audit log?

Only Owners and Admins can view the audit log, available under **Settings → Security → Audit log**. It records sign-ins, permission changes, API key creation and revocation, and billing changes. All plans retain 90 days of audit history; Enterprise can extend retention via a custom policy.
