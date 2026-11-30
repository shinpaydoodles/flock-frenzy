export async function cameraFixture(p, n, failHand = true) {
  await p.addInitScript(
    ({ n, failHand }) => {
      // A synthetic video source keeps the camera alive for the full timed round
      // independently of the host browser's fake-device timeout.
      navigator.mediaDevices.getUserMedia = async () => {
        const source = document.createElement("canvas");
        source.width = 960;
        source.height = 540;
        const paint = source.getContext("2d");
        let frame = 0;
        const stream = source.captureStream(24);
        const timer = setInterval(() => {
          paint.fillStyle = frame++ % 2 ? "#95b59a" : "#99b69c";
          paint.fillRect(0, 0, source.width, source.height);
        }, 42);
        const track = stream.getVideoTracks()[0],
          stop = track.stop.bind(track);
        track.stop = () => {
          clearInterval(timer);
          stop();
        };
        return stream;
      };
      window.sim = {
        dy: Array(n).fill(0),
        dx: Array(n).fill(0),
        wing: Array(n).fill(false),
        owner: -1,
        point: false,
        lost: -1,
        liveHands: 0,
        clicks: 0,
        nextClicks: 0,
        target: "begin",
      };
      document.addEventListener("click", (e) => {
        if (e.target.closest("[data-act=next]")) sim.nextClicks++;
        if (e.target.closest("[data-act=begin]")) sim.clicks++;
      });
      function aimed() {
        const rect = document
          .querySelector("[data-act=" + sim.target + "]")
          ?.getBoundingClientRect();
        const sx = rect ? (rect.left + rect.width / 2) / innerWidth : 0.48,
          sy = rect ? (rect.top + rect.height / 2) / innerHeight : 0.5;
        return { x: 1 - (0.18 + 0.64 * sx), y: 0.31 - 0.2 + 0.53 * sy };
      }
      const Native = Worker;
      window.Worker = class {
        constructor(url, opts) {
          this.hand = String(url).includes("hand.worker");
          if (!this.hand && !String(url).includes("pose.worker"))
            return new Native(url, opts);
          if (this.hand) {
            if (!failHand && n === 4) {
              const w = new Native(url, opts);
              w.addEventListener("message", (e) => {
                if (e.data.kind === "ready") sim.loadedHand = true;
              });
              return w;
            }
            sim.liveHands++;
          }
        }
        terminate() {
          if (this.hand) sim.liveHands--;
        }
        postMessage(msg) {
          let data;
          if (msg.kind === "init" && !this.hand) sim.requestedCount = msg.count;
          if (msg.kind === "init")
            data = { kind: this.hand && failHand ? "failed" : "ready" };
          else {
            msg.bitmap.close();
            const a = aimed();
            if (this.hand) {
              let hands = [];
              if (sim.point) {
                const pts = Array.from({ length: 21 }, () => ({
                  x: a.x,
                  y: a.y + 0.08,
                }));
                for (const tip of [8, 12]) {
                  pts[tip - 2].y = a.y + 0.045;
                  pts[tip].y = a.y;
                }
                for (const tip of [16, 20]) {
                  pts[tip - 2].y = a.y + 0.04;
                  pts[tip].y = a.y + 0.065;
                }
                hands = [pts];
              }
              data = { kind: "hands", t: msg.t, hands };
            } else {
              let poses = [];
              for (let i = 0; i < n; i++) {
                if (sim.lost === i) continue;
                const x = 1 - (i + 0.5) / n - sim.dx[i];
                const body = Array.from({ length: 33 }, () => ({
                  x,
                  y: 0.5,
                  visibility: 0,
                }));
                body[0] = { x, y: 0.31 + sim.dy[i], visibility: 1 };
                for (const j of [11, 12])
                  body[j] = {
                    x: x + (j === 11 ? 0.03 : -0.03),
                    y: 0.51,
                    visibility: 1,
                  };
                if (sim.wing[i])
                  body[15] = { x: body[11].x, y: 0.39, visibility: 1 };
                if (sim.point && sim.owner === i)
                  body[15] = {
                    x: 1 - (i + 1 - a.x) / n,
                    y: a.y + 0.08,
                    visibility: 1,
                  };
                if (sim.pose !== undefined) {
                  const spread = sim.pose === 3;
                  for (const wrist of [15, 16]) {
                    const shoulder = body[wrist - 4];
                    const raised =
                      sim.pose === 0 || sim.pose === (wrist === 15 ? 1 : 2);
                    body[wrist] = {
                      x:
                        shoulder.x +
                        (spread ? (wrist === 15 ? 0.08 : -0.08) : 0),
                      y: spread ? 0.51 : raised ? 0.38 : 0.66,
                      visibility: 1,
                    };
                  }
                }
                poses.push(body);
              }
              data = { kind: "frame", t: msg.t, poses: poses.reverse() };
            }
          }
          queueMicrotask(() => this.onmessage?.({ data }));
        }
      };
    },
    { n, failHand },
  );
}
