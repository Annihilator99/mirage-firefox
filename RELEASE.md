# Release checklist

Use a clean checkout of mirage-firefox. No build tools are required to run the source. Node 22+, Firefox, geckodriver and Python with Selenium are needed for all tests. The store tools use Mozilla web-ext 8.

1. Run `node --test tests/core.test.cjs` and `npx --yes web-ext@8 lint --source-dir extension`.
2. Run `python tests/firefox.py` with Selenium installed. The test uses a disposable profile, a local HTTP server and a test-only host permission. It does not validate the optional permission prompt.
3. Load the real extension temporarily in another clean Firefox profile. Check that new installs cover nothing. Add example.com, deny permission and check that saving fails. Save again with permission. Test each preview and an ordinary top-level navigation. Try an incorrect password, then the correct one. Check reload, back, a second tab, a removed site, and idle and fixed expiry. Confirm manual locking also works. Verify the signed build after a Firefox restart before recommending it.
4. Run `npx --yes web-ext@8 build --source-dir extension --overwrite-dest`. Only extension files belong in the upload. Keep tokens, profiles, screenshots, test fixtures and source archives outside it.

## GitHub

After authenticating with GitHub CLI, run `gh repo create mirage-firefox --public --source . --remote origin --push` from a committed checkout without an origin. For an extracted archive, initialise Git on main and commit the files first. Confirm the account with `gh auth status`.

## Mozilla signing

Sign in to the [Mozilla Developer Hub](https://addons.mozilla.org/developers/). For a private test choose self-distribution. For public distribution choose listing on addons.mozilla.org, supply the privacy policy, screenshots and reviewer instructions, and complete review. Public listing and signing are separate from uploading the GitHub repository.

Alternatively, inject WEB_EXT_API_KEY and WEB_EXT_API_SECRET into the local process from a secure store. Never put them in this repository or chat. Use one channel for each release version.

- Signed test build: `npx --yes web-ext@8 sign --source-dir extension --channel unlisted`
- First public listing: `npx --yes web-ext@8 sign --source-dir extension --channel listed --amo-metadata store/amo.json`

A public submission may require additional details in Developer Hub. Increment the manifest version for each subsequent upload. Approval and signature are issued by Mozilla. No automated CI job publishes or signs code.
