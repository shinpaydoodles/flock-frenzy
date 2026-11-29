const shapes: Record<string, string> = {
  grain:
    '<g transform="rotate(24 32 32)"><path fill="#ffdc80" d="M31 57V15m0 31Q8 45 10 26q18 0 21 20Zm1-10q21-2 19-20-17 0-19 20Zm0-11Q18 17 26 5q12 6 6 20Z"/></g>',
  egg: '<path fill="#fff1cf" d="M18 35C12 17 27 1 33 7c10 6 17 22 7 29-6 4-16 4-22-1Z"/><path fill="#a7c9b6" d="M9 31q13 11 32 3l15 15-4 5-17-14Q13 47 9 31Z"/>',
  cloud:
    '<path fill="#fff3d7" d="M4 31q0-8 9-8 3-15 17-10 7 1 9 10 16-1 14 11H6Z"/><path fill="#ffd469" d="m19 34 36-9-9 29-9-12-8 5-1-9Z"/><path d="m28 38 27-13-18 17" fill="none"/>',
  census:
    '<path fill="#d65e45" d="M7 54V25L31 8l25 17v29Z"/><path fill="#fff4cf" d="m3 26 28-22 29 21-4 5L31 13 7 31Z"/><path fill="#824a38" d="M19 54V30h24v24Z"/><path d="m20 31 22 22m0-22L20 53" stroke="#fee5a8"/>',
  gull: '<path fill="#ffe9b7" d="M5 23q17 1 24 10Q42 9 60 13L39 30q9 5 15 3-5 11-18 10L20 55l5-17Z"/><path fill="#fa9d39" d="m50 31 10 3-9 3Z"/>',
  photo:
    '<path fill="#f7b653" d="M5 19h10l6-8h17l6 8h13v34H5Z"/><circle fill="#82bdb1" cx="31" cy="36" r="13"/><circle fill="#34564e" cx="31" cy="36" r="7"/><path d="M46 25h5" />',
  toss: '<path fill="#fff2cd" d="M19 30Q12 17 23 8q7-6 13 6 5 9-3 16Z"/><path fill="#c8894c" d="m8 39 10 15h28l11-17-12 5-4-6-10 6-12-7Z"/>',
  canoe:
    '<path fill="#b87944" d="M5 46Q21 16 59 13 46 47 5 46Z"/><path fill="#f2c46e" d="m12 9 4-3 27 35 5-1 8 12-9 7-9-12 2-4Z"/>',
  relay:
    '<path fill="#fff1c8" d="M18 39Q11 22 29 7q8-3 16 15 7 18-9 21-12 4-18-4Z"/><path d="M6 49h38m-9-7 10 7-10 7" fill="none"/>',
  band: '<ellipse fill="#fff1bd" cx="32" cy="24" rx="23" ry="8"/><path fill="#f28765" d="M9 25q20 11 46 0v22q-20 12-46 0Z"/><path d="m13 30 7 17 8-14 7 17 9-17 5 11M8 9l30 11M53 6 25 18" fill="none"/>',
  camera:
    '<rect x="6" y="16" width="35" height="32" rx="6"/><path d="m42 25 15-9v32l-15-9Z"/>',
  keys: '<rect x="3" y="13" width="58" height="39" rx="6"/><path d="M12 24h3m7 0h3m7 0h3m7 0h3M13 32h3m7 0h3m7 0h3m7 0h4m-26 9h24"/>',
};
export function icon(id: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="#243e31" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">' +
    (shapes[id] ?? shapes.grain) +
    "</svg>"
  );
}
