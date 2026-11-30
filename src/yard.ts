import bird from "../public/assets/bird.svg?raw";
import { colors } from "./core.ts";

const sprite = new DOMParser().parseFromString(bird, "image/svg+xml");
const marks = [
  "M47 91q9 4 17-2",
  "M49 91l5 4 7-5",
  "M46 93h1m6-3h1m6-3h1",
  "M46 94l9-7m0 8 9-8",
  "M49 90q4 8 14 1",
  "M47 94l5-6 5 4 6-6",
];
function chicken(i: number) {
  const el = document.createElement("div");
  el.className = "yard-bird";
  el.dataset.seatBird = String(i);
  el.style.setProperty("--plume", colors[i]);
  el.style.setProperty("--delay", -i * 1.73 + "s");
  const image = sprite.documentElement.cloneNode(true) as SVGSVGElement;
  const parts = Array.from(image.querySelector("g")!.children);
  parts[12].setAttribute("fill", colors[i]);
  parts[2].setAttribute("fill", colors[i]);
  parts[4].setAttribute(
    "transform",
    "rotate(" + [-8, 9, -15, 4, 12, -4][i] + " 98 33)",
  );
  const wrap = (nodes: Element[], cls: string) => {
    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.setAttribute("class", cls);
    nodes[0].before(group);
    group.append(...nodes);
    return group;
  };
  const wing = wrap([parts[12]], "yard-wing");
  const mark = document.createElementNS("http://www.w3.org/2000/svg", "path");
  mark.setAttribute("d", marks[i]);
  mark.setAttribute("fill", "none");
  mark.setAttribute("stroke", "#5f503a");
  mark.setAttribute("stroke-width", "3");
  mark.setAttribute("stroke-linecap", "round");
  wing.append(mark);
  const details = [
    '<path d="M85 71q12 12 32 5l-9 9-20-5-7 12-4-14z" />',
    '<path d="M92 38q-19-9-14-21 9 1 18 11-1-19 9-23 6 13-1 29z" />',
    '<g fill="#765f43" stroke="none"><circle cx="91" cy="70" r="3"/><circle cx="98" cy="76" r="2"/><circle cx="87" cy="79" r="2"/><circle cx="100" cy="65" r="2.5"/></g>',
    '<path d="M27 76Q4 50 9 35q19 4 28 31Q27 38 36 32q14 12 9 43z"/>',
    '<path d="M82 44q-8-9 3-16-4-9 8-11 8-10 16-1 14-4 14 9 9 2 6 12-14-7-24 0-15-4-23 7z"/>',
    '<path d="M88 71q15 14 39 2l-8 11-13-1-6 8-6-7-9 3z"/>',
  ];
  const detail = document.createElementNS("http://www.w3.org/2000/svg", "g");
  detail.setAttribute("fill", colors[i]);
  detail.setAttribute("stroke", "#314a35");
  detail.setAttribute("stroke-width", "2.8");
  detail.setAttribute("stroke-linejoin", "round");
  detail.innerHTML = details[i];
  if (i === 3) parts[2].before(detail);
  else parts[8].before(detail);
  wrap(parts.slice(9, 11), "yard-eye");
  wrap(parts.slice(0, 2), "yard-feet");
  image.setAttribute("aria-hidden", "true");
  const label = document.createElement("b");
  label.textContent = "P" + (i + 1);
  el.append(image, label);
  return el;
}
function motion(el: HTMLElement, frames: Keyframe[], ms: number) {
  el.getAnimations().forEach((anim) => anim.cancel());
  return el.animate(frames, { duration: ms, easing: "ease-out" });
}
export function mountYard(
  app: HTMLElement,
  sign: string,
  count: number,
  reduced: boolean,
) {
  let yard = app.querySelector<HTMLElement>(".chicken-yard");
  if (!yard) {
    app.innerHTML =
      '<div class="chicken-yard"><div class="yard-view" aria-hidden="true"><img class="yard-coop" src="./assets/yard-coop.svg" alt=""><div class="perch"><div class="timber"></div><div class="flock"></div></div></div><div class="sign-holder"></div></div>';
    yard = app.querySelector<HTMLElement>(".chicken-yard")!;
  }
  yard.querySelector(".sign-holder")!.innerHTML = sign;
  const flock = yard.querySelector<HTMLElement>(".flock")!;
  for (let i = 0; i < 6; i++) {
    let el = flock.querySelector<HTMLElement>('[data-seat-bird="' + i + '"]');
    if (i < count) {
      const arriving = !el || el.classList.contains("leaving");
      if (!el) {
        el = chicken(i);
        flock.append(el);
      }
      el.classList.remove("leaving");
      el.style.left =
        50 + (i - (count - 1) / 2) * Math.min(22, 87 / count) + "%";
      el.style.width = Math.min(32, 96 / count) + "%";
      if (arriving)
        motion(
          el,
          reduced
            ? [{ opacity: 0.6 }, { opacity: 1 }]
            : [
                { transform: "translate(-90%,55%) rotate(-9deg)", opacity: 0 },
                {
                  transform: "translate(-52%,50%) rotate(4deg)",
                  opacity: 1,
                  offset: 0.3,
                },
                {
                  transform: "translate(-18%,-26%) rotate(-6deg)",
                  offset: 0.7,
                },
                { transform: "none" },
              ],
          reduced ? 100 : 450,
        );
    } else if (el && (reduced || !el.classList.contains("leaving"))) {
      if (reduced) {
        el.remove();
        continue;
      }
      const departing = el;
      departing.classList.add("leaving");
      motion(
        departing,
        [
          { transform: "none" },
          { transform: "translate(15%,-15%)", offset: 0.32 },
          { transform: "translate(62%,75%) rotate(12deg)", opacity: 0 },
        ],
        320,
      ).onfinish = () => {
        if (departing.classList.contains("leaving")) departing.remove();
      };
    }
  }
}
export function departYard(app: HTMLElement, reduced: boolean) {
  const view = app.querySelector<HTMLElement>(".yard-view");
  if (!view || reduced) return;
  const bounds = view.getBoundingClientRect();
  const copy = view.cloneNode(true) as HTMLElement;
  copy.classList.add("yard-departure");
  Object.assign(copy.style, {
    left: bounds.left + "px",
    top: bounds.top + "px",
    width: bounds.width + "px",
    height: bounds.height + "px",
  });
  document.body.append(copy);
  copy.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], {
    duration: 500,
  }).onfinish = () => copy.remove();
  const coop = copy.querySelector(".yard-coop")!.getBoundingClientRect();
  copy.querySelectorAll<HTMLElement>(".yard-bird").forEach((el) => {
    const perch = el.getBoundingClientRect();
    const x = coop.left + coop.width * 0.34 - (perch.left + perch.width * 0.5);
    const y = coop.top + coop.height * 0.8 - perch.bottom;
    motion(
      el,
      [
        { transform: "none" },
        { transform: "translate(5%,-18%)", offset: 0.18 },
        { transform: "translate(20%,25%)", offset: 0.38 },
        {
          transform: "translate(" + x + "px," + y + "px) scale(.16)",
          opacity: 0.3,
        },
      ],
      490,
    );
  });
}
