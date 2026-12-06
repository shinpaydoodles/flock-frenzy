import Peer, { type MediaConnection } from "peerjs";
import "./phone.css";

const options = {
  secure: true,
  host: "0.peerjs.com",
  port: 443,
  config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
};
const lost = "Phone disconnected. Choose a new QR code to reconnect.";
const failed =
  "Couldn’t pair. Check internet and Wi-Fi, then request a new code.";

function watch(call: MediaConnection, close: () => void) {
  call.on("close", close);
  call.on("error", close);
  const pc = call.peerConnection;
  pc.addEventListener("connectionstatechange", () => {
    if (["failed", "closed", "disconnected"].includes(pc.connectionState))
      close();
  });
}

export async function receive(
  signal: AbortSignal,
  status: (s: string) => void,
  fail: (s: string) => void,
) {
  const qr = await import("qrcode");
  if (signal.aborted) return;
  const id = crypto.randomUUID(),
    key = crypto.randomUUID();
  const peer = new Peer(id, options);
  let busy = false;
  const timeout = setTimeout(
    () => fail("Pairing expired. Request a new code."),
    120000,
  );
  signal.addEventListener(
    "abort",
    () => {
      clearTimeout(timeout);
      peer.destroy();
    },
    { once: true },
  );
  return new Promise<MediaStream | undefined>((resolve) => {
    signal.addEventListener("abort", () => resolve(undefined), { once: true });
    peer.on("error", () => {
      if (!signal.aborted && !busy) fail(failed);
    });
    peer.on("open", async () => {
      if (signal.aborted || busy) return;
      const url = new URL(location.pathname, location.origin);
      url.hash = "phone=" + id + "." + key;
      try {
        const image = await qr.toDataURL(url.href, { width: 480, margin: 4 });
        if (signal.aborted || busy) return;
        const code = document.querySelector<HTMLImageElement>("#pair-code");
        if (code) code.src = image;
        status(
          "Scan with your phone camera, then tap Start camera. Code expires in 2 minutes.",
        );
      } catch {
        if (!signal.aborted) fail(failed);
      }
    });
    peer.on("call", (call) => {
      if (signal.aborted || busy || call.metadata?.key !== key) {
        call.close();
        return;
      }
      busy = true;
      status("Connecting phone…");
      call.on("stream", (stream) => {
        if (signal.aborted || !stream.getVideoTracks().length) return;
        clearTimeout(timeout);
        document.getElementById("pairing")?.remove();
        document.querySelector("canvas.stage")?.removeAttribute("hidden");
        resolve(stream);
      });
      call.answer();
      watch(call, () => {
        if (!signal.aborted) fail(lost);
      });
    });
  });
}

export function sender() {
  document.title = "Flock Frenzy · Phone camera";
  const [id, key] = location.hash.slice(7).split(".");
  document.body.innerHTML = `<main class="phone-view">
    <img src="./assets/bird.svg" width="76" alt="">
    <h1>Phone camera</h1>
    <p>Place your phone sideways near the TV, facing the players. Keep this page open and the screen unlocked.</p>
    <video muted autoplay playsinline hidden></video>
    <p role="status">Only share with a laptop you trust. Video goes directly to the game. Microphone off.</p>
    <label>Camera <select><option value="environment">Rear</option><option value="user">Front</option></select></label>
    <button class="primary">Start camera</button></main>`;
  const button = document.querySelector("button")!,
    lens = document.querySelector("select")!,
    video = document.querySelector("video")!,
    message = document.querySelector<HTMLElement>("[role=status]")!;
  let current: AbortController | undefined;
  if (!id || !key || !navigator.mediaDevices?.getUserMedia) {
    message.textContent =
      "Open a fresh QR code in Safari or Chrome over HTTPS.";
    button.disabled = true;
    return;
  }
  button.onclick = async () => {
    if (current) {
      current.abort();
      return;
    }
    const session = new AbortController();
    current = session;
    const end = (text: string) => {
      if (!session.signal.aborted) session.abort(text);
    };
    let stream: MediaStream | undefined,
      peer: Peer | undefined,
      lock: WakeLockSentinel | undefined;
    const timeout = setTimeout(() => end(failed), 35000);
    session.signal.addEventListener("abort", () => {
      clearTimeout(timeout);
      peer?.destroy();
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      video.hidden = true;
      void lock?.release();
      current = undefined;
      lens.disabled = false;
      button.textContent = "Start camera";
      message.textContent =
        typeof session.signal.reason === "string"
          ? session.signal.reason
          : "Camera stopped. Scan a new code on the laptop to pair again.";
    });
    lens.disabled = true;
    button.textContent = "Stop camera";
    message.textContent = "Allow camera access to start pairing…";
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: lens.value },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
      });
      if (session.signal.aborted) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.getVideoTracks()[0].onended = () =>
        end("Camera stopped. Check permissions and try again.");
      video.hidden = false;
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      if (session.signal.aborted) return;
      message.textContent = "Connecting to the laptop…";
      peer = new Peer(crypto.randomUUID(), options);
      peer.on("error", () => end(failed));
      peer.on("open", () => {
        if (!peer || !stream || session.signal.aborted) return;
        const call = peer.call(id, stream, { metadata: { key } });
        watch(call, () =>
          end("Laptop disconnected. Scan a new code to reconnect."),
        );
        call.peerConnection.addEventListener("connectionstatechange", () => {
          if (
            call.peerConnection.connectionState === "connected" &&
            !session.signal.aborted
          ) {
            clearTimeout(timeout);
            message.textContent = "Live · Video only. Continue on the TV.";
            navigator.wakeLock
              ?.request("screen")
              .then((l) => {
                if (session.signal.aborted) void l.release();
                else lock = l;
              })
              .catch(() => {});
          }
        });
      });
    } catch {
      end(
        "Camera unavailable. Allow camera access, close other camera apps and try again.",
      );
    }
  };
  window.addEventListener("pagehide", () => current?.abort());
}
