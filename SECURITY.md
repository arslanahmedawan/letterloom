# Security policy

## Supported versions

Letterloom is a static, client-side application. The current `main` branch and the latest deployment receive fixes.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Use GitHub’s private vulnerability reporting:

1. Go to the repository’s **Security** tab.
2. Choose **Report a vulnerability**.
3. Describe the issue, the browser and the steps to reproduce.

If private reporting is not available, contact the maintainer through the GitHub profile listed in the repository owner field. Please include enough detail to reproduce and, if possible, a minimal proof of concept.

You can expect an initial acknowledgement within a few days. Please give the maintainer a reasonable window to release a fix before public disclosure.

## Scope

Useful reports include:

- cross-site scripting through project import, font metadata or phone-pad messages;
- exfiltration of drawings or project data;
- malicious pairing links or PeerJS message handling;
- service-worker cache poisoning;
- denial of service through crafted project files (for example a JSON that freezes the tab).

Out of scope:

- self-XSS requiring the user to paste code into the console;
- missing security headers on a third-party host the project does not control;
- issues in the public PeerJS broker or in the browser itself;
- the fact that the exported font files contain the metadata the user typed in.

## Privacy notes

Letterloom has no server component, no analytics and no accounts. Drawings, settings and projects are stored in the browser’s local storage and exported locally. The optional phone bridge opens a WebRTC data connection through the configured PeerJS broker; stroke data travels directly between the paired devices (or through an encrypted TURN relay when a direct route is unavailable) and is not stored by Letterloom.

Clearing site data removes the local project. Users who want a permanent copy should use **Save project** and keep the JSON file.
