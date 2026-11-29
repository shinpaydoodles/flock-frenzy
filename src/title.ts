import pasture from "../public/assets/pasture.svg?raw";
import chicken from "../public/assets/bird.svg?raw";
const svg = new DOMParser()
  .parseFromString(chicken, "image/svg+xml")
  .querySelector("g")!;
const parts = [...svg.children].map((v) => v.outerHTML);
const chick =
  '<g class="feet">' +
  parts.slice(0, 2).join("") +
  '</g><g class="chick-body">' +
  parts.slice(2, 6).join("") +
  '<g class="bill">' +
  parts.slice(6, 8).join("") +
  "</g>" +
  parts.slice(8).join("") +
  "</g>";
const landscape = new DOMParser().parseFromString(
  pasture,
  "image/svg+xml",
).documentElement;
landscape.setAttribute("preserveAspectRatio", "xMidYMax slice");
landscape
  .querySelector('g[transform^="translate(136"] > g')
  ?.classList.add("hen-bob");
landscape
  .querySelector('g[transform^="translate(451"] > g')
  ?.classList.add("chick-step");
landscape
  .querySelector('g[transform^="translate(321"] > path')
  ?.classList.add("drifting-cloud");
export const hero = landscape.outerHTML;
export const opening = `<section class="opening"><div class="opening-land">${hero}</div><h1 aria-label="Flock Frenzy"><span>FLOCK</span><i>FRENZY</i></h1><div class="feathers" aria-hidden="true"><b>❧</b><b>❧</b><b>❧</b></div><svg class="chick-strip" aria-hidden="true" viewBox="0 0 460 164"><g class="runner"><g class="chick-shift">${chick}</g></g>${[0, 1, 2].map((i) => `<ellipse class="intro-grain g${i}" cx="${234 + 22 * i}" cy="139" rx="7" ry="3.3" fill="#fff3ca" stroke="#314934" stroke-width="2"/>`).join("")}</svg><div id="title-actions" aria-live="polite"></div></section>`;
