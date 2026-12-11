/*!
 * Letterloom — phone pad
 * Copyright (c) 2026 Letterloom contributors · GPL-3.0-or-later
 */
(function () {
  "use strict";

  const CANVAS = {
    width: 560, height: 640, baseline: 470, capTop: 140,
    xHeight: 300, descender: 560, left: 30, right: 530, top: 28, bottom: 600,
  };
  const CAP_PX = CANVAS.baseline - CANVAS.capTop;
  const GUIDES = [
    { y: 70, color: "#d2472c" },
    { y: 140, color: "#746e60" },
    { y: 300, color: "#a97a20" },
    { y: 470, color: "#1b1a15" },
    { y: 560, color: "#31528e" },
  ];

  const canvas = document.getElementById("padCanvas");
  const ctx = canvas.getContext("2d");
  const statusBox = document.getElementById("status");
  const statusText = document.getElementById("statusText");
  const charBig = document.getElementById("charBig");
  const stageHint = document.getElementById("stageHint");

  let pad = null;
  let connected = false;
  let padId = "";
  let connectionSeq = 0;
  let reconnectAttempts = 0;
  let connectTimer = null;
  let reconnectTimer = null;
  let heartbeat = null;
  let lastMessage = 0;
  let state = { label: "A", vi: 0, strokes: [], ghost: [], brush: 50, ghostOn: true };
  let live = null;
  let pendingStrokes = [];
  let outPoints = [];
  let outTimer = null;
  let drawing = false;
  let canvasScale = 2;

  function setStatus(text, mode) {
    statusText.textContent = text;
    statusBox.classList.toggle("on", mode === "on");
    statusBox.classList.toggle("err", mode === "err");
  }

  function showReconnect(text) {
    const box = document.getElementById("reconnect");
    document.getElementById("reconnectText").textContent = text;
    box.hidden = false;
  }

  function hideReconnect() {
    document.getElementById("reconnect").hidden = true;
  }

  function sizeCanvas() {
    const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
    canvasScale = dpr;
    canvas.width = Math.round(CANVAS.width * dpr);
    canvas.height = Math.round(CANVAS.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint();
  }

  function strokePath(points) {
    if (!points.length) return null;
    const path = new Path2D();
    if (points.length === 1) {
      path.arc(points[0][0], points[0][1], 0.5, 0, Math.PI * 2);
      return path;
    }
    path.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i][0] + points[i + 1][0]) / 2;
      const my = (points[i][1] + points[i + 1][1]) / 2;
      path.quadraticCurveTo(points[i][0], points[i][1], mx, my);
    }
    const last = points[points.length - 1];
    path.lineTo(last[0], last[1]);
    return path;
  }

  function paintStrokes(strokes, brush, color, alpha) {
    if (!strokes || !strokes.length) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.lineWidth = brush;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of strokes) {
      if (!s || !s.length) continue;
      const p = strokePath(s);
      if (!p) continue;
      if (s.length === 1) { ctx.beginPath(); ctx.arc(s[0][0], s[0][1], brush / 2, 0, Math.PI * 2); ctx.fill(); }
      else ctx.stroke(p);
    }
    ctx.restore();
  }

  function paint() {
    ctx.save();
    ctx.fillStyle = "#fffdf7";
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    // grid
    ctx.strokeStyle = "rgba(27,26,21,.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 80; x < CANVAS.right; x += 20) { ctx.moveTo(x + 0.5, CANVAS.top); ctx.lineTo(x + 0.5, CANVAS.bottom); }
    for (let y = 70; y < CANVAS.bottom; y += 20) { ctx.moveTo(CANVAS.left, y + 0.5); ctx.lineTo(CANVAS.right, y + 0.5); }
    ctx.stroke();

    ctx.strokeStyle = "rgba(27,26,21,.6)";
    ctx.strokeRect(CANVAS.left + 0.5, CANVAS.top + 0.5, CANVAS.right - CANVAS.left, CANVAS.bottom - CANVAS.top);

    for (const g of GUIDES) {
      ctx.save();
      ctx.strokeStyle = g.color;
      ctx.globalAlpha = g.y === CANVAS.baseline ? 0.85 : 0.36;
      ctx.lineWidth = g.y === CANVAS.baseline ? 1.4 : 1;
      ctx.setLineDash(g.y === CANVAS.baseline ? [] : [6, 5]);
      ctx.beginPath();
      ctx.moveTo(CANVAS.left, g.y + 0.5);
      ctx.lineTo(CANVAS.right, g.y + 0.5);
      ctx.stroke();
      ctx.restore();
    }

    const brush = state.brush || (0.15 * CAP_PX);
    if (state.ghostOn !== false) paintStrokes(state.ghost, brush * 0.6, "#746e60", 0.2);
    paintStrokes(state.strokes, brush, "#1b1a15", 1);
    paintStrokes(pendingStrokes, brush, "#1b1a15", 1);
    if (live) paintStrokes([live], brush, "#1b1a15", 0.95);
    ctx.restore();
  }

  function pos(evt) {
    const r = canvas.getBoundingClientRect();
    let x = ((evt.clientX - r.left) / r.width) * CANVAS.width;
    let y = ((evt.clientY - r.top) / r.height) * CANVAS.height;
    x = Math.max(CANVAS.left, Math.min(CANVAS.right, x));
    y = Math.max(CANVAS.top, Math.min(CANVAS.bottom, y));
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  }

  function sendBatch() {
    if (outPoints.length && pad) {
      pad.send({ t: "m", ps: outPoints });
      outPoints = [];
    }
  }

  canvas.addEventListener("pointerdown", (evt) => {
    if (evt.pointerType === "mouse" && evt.button !== 0) return;
    evt.preventDefault();
    try { canvas.setPointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
    drawing = true;
    live = [pos(evt)];
    stageHint.classList.add("hide");
    if (pad) pad.send({ t: "s", x: live[0][0], y: live[0][1] });
    paint();
  });

  canvas.addEventListener("pointermove", (evt) => {
    if (!drawing || !live) return;
    evt.preventDefault();
    const p = pos(evt);
    const last = live[live.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1) return;
    live.push(p);
    outPoints.push(p);
    if (!outTimer) outTimer = setInterval(() => { sendBatch(); }, 50);
    paint();
  });

  function finish(evt) {
    if (!drawing) return;
    drawing = false;
    if (evt && evt.pointerId != null) {
      try { canvas.releasePointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
    }
    sendBatch();
    if (outTimer) { clearInterval(outTimer); outTimer = null; }
    if (live) {
      if (live.length === 1) live.push([live[0][0] + 0.1, live[0][1]]);
      pendingStrokes.push(live);
      if (pad) pad.send({ t: "e" });
      live = null;
    }
    paint();
  }

  canvas.addEventListener("pointerup", finish);
  canvas.addEventListener("pointercancel", finish);

  function updateHeader() {
    charBig.textContent = state.label || "A";
    document.querySelectorAll("[data-v]").forEach((b) => {
      b.setAttribute("aria-pressed", String(+b.getAttribute("data-v") === state.vi));
    });
  }

  document.querySelectorAll("[data-v]").forEach((b) => {
    b.addEventListener("click", () => {
      const i = +b.getAttribute("data-v");
      state.vi = i;
      pendingStrokes = [];
      updateHeader();
      if (pad) pad.send({ t: "var", i });
      paint();
    });
  });

  document.getElementById("prev").addEventListener("click", () => { pendingStrokes = []; if (pad) pad.send({ t: "prev" }); });
  document.getElementById("next").addEventListener("click", () => { pendingStrokes = []; if (pad) pad.send({ t: "next" }); });
  document.getElementById("undo").addEventListener("click", () => { pendingStrokes = []; if (pad) pad.send({ t: "undo" }); });
  document.getElementById("clear").addEventListener("click", () => { pendingStrokes = []; if (pad) pad.send({ t: "clear" }); });

  function applyState(s) {
    if (!s || typeof s !== "object") return;
    state = {
      label: typeof s.label === "string" ? s.label : state.label,
      vi: Number.isInteger(s.vi) ? Math.max(0, Math.min(2, s.vi)) : state.vi,
      strokes: Array.isArray(s.strokes) ? s.strokes : [],
      ghost: Array.isArray(s.ghost) ? s.ghost : [],
      brush: isFinite(s.brush) ? +s.brush : state.brush,
      ghostOn: s.ghostOn !== false,
    };
    pendingStrokes = [];
    updateHeader();
    paint();
  }

  function setConnected(on) {
    connected = !!on;
    if (on) {
      setStatus("Connected", "on");
      hideReconnect();
      stageHint.classList.add("hide");
      document.getElementById("reload").hidden = true;
    }
  }

  function startHeartbeat() {
    stopHeartbeat();
    lastMessage = Date.now();
    heartbeat = setInterval(() => {
      if (!pad || !pad.isOpen()) {
        connected = false;
        stopHeartbeat();
        scheduleReconnect();
        return;
      }
      try { pad.send({ t: "ping" }); } catch (e) { /* ignore */ }
      if (Date.now() - lastMessage > 11000) {
        connected = false;
        stopHeartbeat();
        try { pad.stop(); } catch (e) { /* ignore */ }
        scheduleReconnect();
      }
    }, 2500);
  }

  function stopHeartbeat() {
    if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
  }

  function failPermanently(message) {
    stopHeartbeat();
    if (pad) { try { pad.stop(); } catch (e) { /* ignore */ } pad = null; }
    connected = false;
    setStatus("Disconnected", "err");
    showReconnect(message);
    document.getElementById("reload").hidden = false;
  }

  function scheduleReconnect() {
    if (reconnectTimer || !padId) return;
    reconnectAttempts++;
    if (reconnectAttempts > 6) {
      failPermanently("The desktop tab could not be reached. Open the pairing panel again, then rescan the code.");
      return;
    }
    setStatus("Reconnecting…", null);
    const delay = Math.min(6000, 900 * reconnectAttempts);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect(true);
    }, delay);
  }

  function connect(isRetry) {
    const raw = location.hash.replace(/^#/, "") || location.search.replace(/^\?/, "");
    const params = new URLSearchParams(raw);
    const id = params.get("p");
    if (!id) {
      setStatus("Missing pairing code", "err");
      showReconnect("This page needs the pairing link from the Letterloom desktop tab.");
      return;
    }
    padId = id;
    connectionSeq++;
    const seq = connectionSeq;
    clearTimeout(connectTimer);
    if (pad) {
      try { pad.stop(); } catch (e) { /* ignore */ }
      pad = null;
    }
    stopHeartbeat();
    connected = false;
    setStatus(isRetry ? "Reconnecting…" : "Connecting…", null);
    hideReconnect();
    document.getElementById("reload").hidden = true;

    try {
      pad = window.LetterloomPair.connectPad(id, {
        onOpen() {
          if (seq !== connectionSeq) return;
          clearTimeout(connectTimer);
          reconnectAttempts = 0;
          lastMessage = Date.now();
          setConnected(true);
          try { pad.send({ t: "hello" }); } catch (e) { /* ignore */ }
          startHeartbeat();
          setTimeout(() => { if (!state.strokes.length) stageHint.classList.remove("hide"); }, 30);
        },
        onData(data) {
          if (seq !== connectionSeq) return;
          lastMessage = Date.now();
          if (!connected) setConnected(true);
          if (data && data.t === "state") applyState(data);
        },
        onClose() {
          if (seq !== connectionSeq) return;
          if (connected) {
            connected = false;
            stopHeartbeat();
            scheduleReconnect();
          }
        },
        onError(err) {
          if (seq !== connectionSeq || connected) return;
          const type = err && err.type;
          if (type === "peer-unavailable") {
            failPermanently("The desktop tab could not be found. Check the code, or generate a new one.");
          } else {
            scheduleReconnect();
          }
        },
      });
    } catch (e) {
      if (seq === connectionSeq) scheduleReconnect();
    }

    clearTimeout(connectTimer);
    connectTimer = setTimeout(() => {
      if (seq !== connectionSeq) return;
      if (!connected) {
        if (pad) { try { pad.stop(); } catch (e) { /* ignore */ } pad = null; }
        scheduleReconnect();
      }
    }, isRetry ? 8000 : 14000);
  }

  document.getElementById("reconnectBtn").addEventListener("click", () => location.reload());
  document.getElementById("reload").addEventListener("click", (evt) => { evt.preventDefault(); location.reload(); });
  window.addEventListener("resize", sizeCanvas);
  window.addEventListener("hashchange", () => {
    clearTimeout(connectTimer);
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    stopHeartbeat();
    if (pad) { try { pad.stop(); } catch (e) { /* ignore */ } pad = null; }
    reconnectAttempts = 0;
    connect();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !connected) {
      if (!reconnectTimer) scheduleReconnect();
    }
  });

  sizeCanvas();
  updateHeader();
  connect();
})();
