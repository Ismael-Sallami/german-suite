// Micrófono: permiso, nivel en tiempo real, grabación y aviso si sale cortada. Mismo método que English C1 Suite.
let stream = null, ctx = null;

/** Pide el micrófono, o lo vuelve a pedir si se quedó colgado (Bluetooth, cambio de dispositivo, otra app). */
export async function micReady() {
  const tr = stream?.getAudioTracks()[0];
  if (tr && tr.readyState === "live" && !tr.muted && tr.enabled) return true;
  closeMic();
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } }); return true; } catch { return false; }
}
export function closeMic() { stream?.getTracks().forEach((t) => t.stop()); stream = null; }

/** Nivel de 0 a 1 mientras el micrófono está abierto. Devuelve la función que lo para. */
export function micLevel(cb) {
  if (!stream) return () => {};
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume();
    const an = ctx.createAnalyser(); an.fftSize = 512; const src = ctx.createMediaStreamSource(stream); src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const timer = setInterval(() => { an.getByteTimeDomainData(buf); let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128)); cb(Math.min(1, peak / 64)); }, 60);
    return () => { clearInterval(timer); src.disconnect(); };
  } catch { return () => {}; }
}

/** Empieza a grabar. stop() devuelve { blob, cut }: cut avisa de que el micrófono dejó de enviar audio. */
export function startRecording() {
  if (!stream || !window.MediaRecorder) return null;
  const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
  let rec; try { rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); } catch { return null; }
  const chunks = [], t0 = performance.now(), ended = new Promise((r) => (rec.onstop = r));
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();
  return { async stop() {
    if (rec.state !== "inactive") rec.stop();
    await ended;
    const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" }), secs = (performance.now() - t0) / 1000;
    const cut = !blob.size || (secs > 8 && blob.size / secs < 1500);
    if (cut) closeMic(); // la próxima grabación vuelve a pedir el micrófono
    return { blob: blob.size ? blob : null, cut };
  } };
}
