# Mirage privacy policy

Applies to Mirage 2.0 for Firefox Desktop.

Mirage has no account system, analytics, advertising, telemetry or external service. It does not send browsing data or passwords to the developer or another provider. Opening a website after unlocking makes the usual browser request to that website.

## Local data

Firefox profile storage holds selected domain names, screen and gesture choices, timers and a salted password verifier if you choose a password. The verifier uses PBKDF2 with SHA-256, 600,000 iterations and a random 16-byte salt. Passwords are handled locally and are not stored by Mirage in plain text. Avoid saving them through browser autofill on shared devices.

Mirage handles top-level URLs for permitted domains to decide which screen to display. It temporarily keeps original destination URLs, which may include sensitive query strings, and tab grants in memory. Closing a tab clears its entry. Cover URLs can contain the rule hostname. No chat content is read. Timestamps and request IDs are generated locally.

## Permissions

- Storage saves rules and the optional verifier locally.
- Web request and blocking permissions redirect eligible top-level requests before navigation.
- Optional host permissions cover the sites you choose and their subdomains.
- Idle watches the computer's active or idle state to lock tabs. Mirage does not read keystrokes or capture the screen.

Remove a rule and save to delete it. Firefox may retain permissions for overlapping domains or after a cancelled or unsuccessful save. Review site permissions in Firefox's Add-ons Manager. Remove the password from settings after changing all rules to gesture only. Uninstall Mirage to remove its extension data. Browser history, downloads and website sessions are managed separately by Firefox.

Report privacy concerns through the project's GitHub issues without including private URLs, credentials, messages or screenshots of personal data.
