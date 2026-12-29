// Stands in for Tauri inside headless Chrome, so the Windows interface runs as
// it does in its window: isDesktop is true, and Rust's commands answer with a
// small invented library. Injected before the page's own scripts.
(() => {
  const ARTISTS = ["Kite Season", "The Halogens", "Moss & Copper", "Night Ferry", "Glass Orchard", "Low Tide Club"];
  const TITLES = ["Midnight Drive", "Amber Light", "Iron Lullaby", "Distant Engine", "Paper Weather", "Six Hours North",
    "Lantern", "Winter Arcade", "Paper Boats", "Dust and Wire", "Blue Hour", "Slow Signal", "Cold Open", "Tinder",
    "Halcyon", "The Quiet Part", "Second Sun", "Harbour Lights", "Velvet Static", "Northbound", "Glasshouse", "Ember"];
  const now = Date.now();
  const songs = TITLES.map((title, i) => {
    const artist = ARTISTS[i % ARTISTS.length];
    const uri = `C:\\Users\\Test\\Music\\${artist} - ${title}.mp3`;
    return { id: uri, title, artist, album: "Test", duration: 150000 + i * 7000, uri, path: uri, dateAdded: now - i * 3600_000, size: 4_000_000 + i };
  });
  // Silence as long as the song says it is, so it "plays" without a sound.
  const silence = ms => {
    const rate = 8000, n = rate * Math.round(ms / 1000), buf = new ArrayBuffer(44 + n), v = new DataView(buf);
    const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true);
    v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
    new Uint8Array(buf, 44).fill(128);
    return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  };
  let cb = 1, ev = 1;
  const callbacks = new Map();
  const log = (window.__tauriCalls = []);
  const answers = {
    scan: () => window.__scanMs ? new Promise(ok => setTimeout(() => ok(songs), window.__scanMs)) : window.__songs ?? songs,
    album_art: () => "",
    lyrics: () => "",
    host_name: () => "TEST-PC",
    sleeve_auto: a => (window.__small = a.on ?? window.__small ?? true),
    sleeve_show: a => { (window.__shows ??= []).push(a); return true; },
    sleeve_now: a => { window.__now = JSON.parse(a.now); return null; },
    google_available: () => true,
    sync_device_id: () => ({ id: "testpc01", fresh: false }),
    sync_free_space: () => 100e9,
    sync_path_states: a => (a.paths || []).map(() => "here"),
    sync_fingerprints: () => [],
    trash_files: a => a.paths || [],
    google_token: () => { throw "NEEDS_SIGN_IN: not signed in"; },
    "plugin:event|listen": a => { const id = ev++; ((window.__heard ??= {})[a.event] ??= []).push([id, a.handler]); return id; },
    "plugin:event|unlisten": a => { const l = window.__heard?.[a.event]; if (l) window.__heard[a.event] = l.filter(x => x[0] !== a.eventId); return null; },
    "plugin:window|is_maximized": () => false,
    "plugin:dialog|open": () => null,
  };
  // What Rust says: window.__say("sleeve", "wanted")
  window.__say = (event, payload) => (window.__heard?.[event] ?? []).forEach(([, h]) => callbacks.get(h)?.({ event, id: 0, payload }));
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
    transformCallback: (f, once) => { const id = cb++; callbacks.set(id, f); return id; },
    unregisterCallback: id => callbacks.delete(id),
    convertFileSrc: path => silence(songs.find(x => x.path === path)?.duration ?? 60000),
    invoke: async (cmd, args) => {
      log.push(cmd);
      const a = answers[cmd];
      if (!a) return null;
      return a(args || {});
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
})();
