/*!
 * Letterloom — local configuration
 * Copyright (c) 2026 Letterloom contributors · GPL-3.0-or-later
 *
 * Everything is optional. Leave the defaults for the public PeerJS broker.
 */
(function () {
  "use strict";

  // PeerJS broker used for the phone-as-tablet bridge. Leave empty to use the
  // public service. Self-host for privacy: window.LETTERLOOM_PAIR_SERVER = "https://pair.example.com";
  window.LETTERLOOM_PAIR_SERVER = window.LETTERLOOM_PAIR_SERVER || "";

  // Absolute base URL for pad.html when the app is opened from file://.
  // Example: "https://yourname.github.io/letterloom"
  window.LETTERLOOM_PAD_BASE = window.LETTERLOOM_PAD_BASE || "";

  // Repository link shown in the footer. Change it to your fork or deployment.
  window.LETTERLOOM_REPO_URL = window.LETTERLOOM_REPO_URL || "https://github.com/arslanahmedawan/letterloom";
})();
