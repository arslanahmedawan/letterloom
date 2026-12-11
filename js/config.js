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

  // STUN/TURN servers used by the phone bridge. Replace these with your own
  // TURN service if you want a private, guaranteed relay on restrictive networks.
  window.LETTERLOOM_ICE_SERVERS = window.LETTERLOOM_ICE_SERVERS || [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    {
      urls: "turn:openrelay.metered.ca:80",
      username: "openrelayproject",
      credential: "openrelayproject",
    },
    {
      urls: "turn:openrelay.metered.ca:443",
      username: "openrelayproject",
      credential: "openrelayproject",
    },
    {
      urls: "turn:openrelay.metered.ca:443?transport=tcp",
      username: "openrelayproject",
      credential: "openrelayproject",
    },
  ];

  // Repository link shown in the footer. Change it to your fork or deployment.
  window.LETTERLOOM_REPO_URL = window.LETTERLOOM_REPO_URL || "https://github.com/arslanahmedawan/letterloom";
})();
