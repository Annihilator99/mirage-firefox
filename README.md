# Mirage

Per-site privacy screens for Firefox Desktop 140 and later.

Mirage covers selected websites with a **simulated HTTP error page**. Use a gesture on the UTC timestamp to reveal one tab. A site can also require your local Mirage password. The displayed status, checks and request IDs are illustrative. No network diagnosis is performed.

![The Mirage settings page with three sample rules](store/settings.png)

## Try it

1. Open `about:debugging#/runtime/this-firefox` and choose **Load Temporary Add-on**. Select `extension/manifest.json` or the packaged extension ZIP. Temporary installs expire on restart.
2. Open Mirage from the toolbar and choose **Settings**. Add a domain or choose a suggestion. No new rules are enabled until you save.
3. Choose the screen, gesture, password mode and maximum time for each site. **Test this screen** opens a preview where gestures never unlock a real session.
4. Set a unique Mirage password if any rule requires it. A password also protects settings changes. Choose **Save and lock** and grant access to the requested domains. Saving covers open matching tabs and can interrupt unsaved work.
5. On a covered tab use the configured gesture on **UTC**. Choose **Lock all sites** from the toolbar before lending your computer to someone else.

| Screen | Gesture choices | Maximum access |
|---|---|---|
| [502 Bad gateway](store/502.png), [503 Service unavailable](store/503.png), [504 Gateway timeout](store/504.png) | Three clicks in 1.4 s, five in 2.2 s, Shift + double click in 0.9 s, or Alt + click | 5, 15, 30 or 60 minutes, or until the tab closes |

Rules cover a domain and its subdomains. The most specific rule wins. The computer idle interval applies across sites. Activity elsewhere on the computer counts. Operating systems may reserve Alt + click. Use a different gesture if the preview fails.

## Limits

This is a screen for casual privacy on a shared computer. A person with access to your Firefox profile can disable it. Settings and gestures are visible to anyone who opens the settings page. Browser history, notifications, restored sessions and the extension URL can reveal activity. Existing logins are not encrypted or revoked. Use separate OS accounts for stronger isolation. Firefox restricted sites and pages without host permission cannot be covered reliably.

The extension ID is retained from the earlier Quiet Tabs and TabParda prototypes to support upgrades. Check permissions after updating and save again if prompted. Temporary installations can lose their settings. Reopen any stale cover pages from a fresh tab.

## Development

The files under `extension/` run directly. No production dependencies, bundler or remote resources. The Firefox MV2 background page stays loaded to manage temporary per-tab grants. It uses events and per-grant timers without continuous polling.

Run `node --test tests/core.test.cjs` with Node 22 or later. See [release checks](RELEASE.md), [privacy policy](PRIVACY.md) and [MIT license](LICENSE).
