/*!
 * Letterloom — phone bridge
 * A tiny PeerJS wrapper for the "phone as a tablet" feature.
 * Copyright (c) 2026 Letterloom contributors · GPL-3.0-or-later
 */
(function () {
  "use strict";

  function randomId() {
    const bytes = new Uint8Array(9);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return "ll" + Array.prototype.map.call(bytes, (b) => (b < 16 ? "0" : "") + b.toString(16)).join("");
  }

  function peerOptions() {
    const opts = { debug: 0 };
    const server = window.LETTERLOOM_PAIR_SERVER;
    if (server) {
      try {
        const u = new URL(server, location.href);
        opts.host = u.hostname;
        opts.port = u.port || (u.protocol === "https:" ? 443 : 80);
        opts.path = u.pathname || "/";
        opts.secure = u.protocol === "https:";
      } catch (e) { /* fall back to the public broker */ }
    }
    if (Array.isArray(window.LETTERLOOM_ICE_SERVERS) && window.LETTERLOOM_ICE_SERVERS.length) {
      opts.config = { iceServers: window.LETTERLOOM_ICE_SERVERS };
    }
    return opts;
  }

  function startDesktop(opts) {
    opts = opts || {};
    const fail = (err) => { if (opts.onError) opts.onError(err); };
    if (typeof window.Peer === "undefined") {
      fail(new Error("PeerJS is not available"));
      return { stop() {}, send() {}, isOpen() { return false; }, id: "" };
    }

    let peer = null;
    let conn = null;
    let destroyed = false;

    try {
      peer = new window.Peer(randomId(), peerOptions());
    } catch (e) {
      fail(e);
      return { stop() {}, send() {}, isOpen() { return false; }, id: "" };
    }

    peer.on("open", (id) => {
      if (destroyed) return;
      if (opts.onId) opts.onId(id);
    });

    peer.on("connection", (incoming) => {
      if (destroyed) return;
      if (conn && conn !== incoming) {
        try { conn.close(); } catch (e) { /* ignore */ }
      }
      conn = incoming;
      incoming.on("open", () => {
        if (!destroyed && opts.onOpen) opts.onOpen();
      });
      incoming.on("data", (data) => {
        if (!destroyed && opts.onData) opts.onData(data);
      });
      incoming.on("close", () => {
        if (destroyed) return;
        if (conn === incoming) {
          conn = null;
          if (opts.onClose) opts.onClose();
        }
      });
      incoming.on("error", (err) => {
        if (!destroyed && opts.onError) opts.onError(err);
      });
    });

    peer.on("disconnected", () => {
      if (!destroyed) {
        try { peer.reconnect(); } catch (e) { /* ignore */ }
      }
    });
    peer.on("error", (err) => {
      if (!destroyed) fail(err);
    });

    return {
      get id() { return peer && peer.id; },
      isOpen() { return !!(conn && conn.open); },
      send(data) {
        if (conn && conn.open) {
          try { conn.send(data); } catch (e) { /* ignore */ }
        }
      },
      stop() {
        destroyed = true;
        if (conn) { try { conn.close(); } catch (e) { /* ignore */ } }
        conn = null;
        if (peer) { try { peer.destroy(); } catch (e) { /* ignore */ } }
        peer = null;
      },
    };
  }

  function connectPad(padId, opts) {
    opts = opts || {};
    const fail = (err) => { if (opts.onError) opts.onError(err); };
    if (typeof window.Peer === "undefined") {
      fail(new Error("PeerJS is not available"));
      return { send() {}, stop() {}, isOpen() { return false; } };
    }

    let peer = null;
    let conn = null;
    let destroyed = false;

    try {
      peer = new window.Peer(peerOptions());
    } catch (e) {
      fail(e);
      return { send() {}, stop() {}, isOpen() { return false; } };
    }

    const connect = () => {
      if (destroyed) return;
      try {
        conn = peer.connect(padId, { reliable: true });
      } catch (e) {
        fail(e);
        return;
      }
      conn.on("open", () => { if (!destroyed && opts.onOpen) opts.onOpen(); });
      conn.on("data", (data) => { if (!destroyed && opts.onData) opts.onData(data); });
      conn.on("close", () => { if (!destroyed && opts.onClose) opts.onClose(); });
      conn.on("error", (err) => { if (!destroyed && opts.onError) opts.onError(err); });
    };

    peer.on("open", () => {
      if (destroyed) return;
      connect();
    });
    peer.on("error", (err) => {
      if (!destroyed) fail(err);
    });
    peer.on("disconnected", () => {
      if (!destroyed) {
        try { peer.reconnect(); } catch (e) { /* ignore */ }
      }
    });

    return {
      isOpen() { return !!(conn && conn.open); },
      send(data) {
        if (conn && conn.open) {
          try { conn.send(data); } catch (e) { /* ignore */ }
        }
      },
      stop() {
        destroyed = true;
        if (conn) { try { conn.close(); } catch (e) { /* ignore */ } }
        conn = null;
        if (peer) { try { peer.destroy(); } catch (e) { /* ignore */ } }
        peer = null;
      },
    };
  }

  window.LetterloomPair = {
    start: startDesktop,
    connectPad,
    randomId,
  };
})();
