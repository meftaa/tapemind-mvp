// Static path data only. All interactive labels belong to their parent control.
const paths = {
  rise:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M7 12l3 3 7-7',
  fall:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9l6 6m0-6-6 6',
  parallel:'M3 6h4c5 0 5 12 10 12h4m-3-3 3 3-3 3M3 18h4c5 0 5-12 10-12h4m-3-3 3 3-3 3',
  play:'M6 4v16l13-8z',pause:'M8 5v14M16 5v14',
  upload:'M4 16v4h16v-4M12 15V3m-5 5 5-5 5 5',
  downfile:'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5',
  review:'M3 4h18v14H9l-6 4zM7 12l3-3 3 3 4-5',

  account:'M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  cloud:'M6 19a5 5 0 1 1 0-10a7 7 0 0 1 13 2a4 4 0 0 1-1 8H6M9 14l2 2 4-4',
  next:'M9 5l7 7-7 7',
  back:'M15 5l-7 7 7 7',
  templates:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  apps:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7',
  projects:'M2 6V4h7l2 3h11v13H2zM2 10h20',
  passport:'M5 2h14v20H5zM8 10l3 3 5-6M9 17h6',
  developers:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 3l-4 18',
  home: 'M3 3h7v10H3zM14 3h7v6h-7zM3 17h7v4H3zM14 13h7v8h-7z',
  studio: 'M2 8h5M2 16h5M7 5h5a7 7 0 0 1 0 14H7zM19 12h3',
  copilot:
    'M11 3Q11 12 2 12Q11 12 11 21Q11 12 20 12Q11 12 11 3ZM19 2v5M16.5 4.5h5',
  builder: 'M3 3h6v5H3zM15 16h6v5h-6zM15 3h6v5h-6zM9 5.5h6M6 8v8q0 2.5 3 2.5h6',
  radar:
    'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l8-8M13 12a1 1 0 1 1-2 0a1 1 0 1 1 2 0',
  explore:
    'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M16 8l-2.5 5.5L8 16l2.5-5.5z',
  community: 'M3 4h14v11H8l-5 4zM21 9v12l-4-3h-5M7 9h6',
  activity: 'M2 12h5l3-8 4 16 3-8h5',
  overview:
    'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
  demo: 'M4 2v6m0 4v10M12 2v11m0 4v5M20 2v4m0 4v12M2 8h4v4H2zM10 13h4v4h-4zM18 6h4v4h-4z',
  gate3: 'M12 2l8 3v6q0 7-8 11Q4 18 4 11V5zM8 11l3 3 5-5',
  gate4: 'M4 4h16v16H4zM10 8l6 4-6 4z',
  gate5: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  workflow: 'M3 3h5v5H3zM16 3h5v5h-5zM9 16h6v5H9zM5.5 8v4h13V8M12 12v4',
  roles:
    'M13 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M2 20a7 6 0 0 1 14 0M17 4q6 4 0 8m1 3q4 1 4 5',
  arena: 'M3 21h18M5 17v-6h4v6M10 17V4h4v13M15 17V8h4v9',
  qualify: 'M5 3h14v17H5zM9 9l2 2 4-4M9 15h6',
  verify:
    'M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0M16 16l5 5M7 10l2.5 2.5L14 8',
  watch: 'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  candidate: 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  ready: 'M4 22V3q4-3 8 0t8 0v11q-4 3-8 0t-8 0',
  limits: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 11v5M12 7v.5',
  wallet:
    'M20 8V6H5a2 2 0 0 1 0-4h12v4M3 4v14q0 2 2 2h15v-4M21 10h-5a3 3 0 0 0 0 6h5zM16 13h.2',
  settings:
    'M10 2h4l1 3 3-1 2 3-2 3 3 1v3l-3 1 2 3-3 2-3-1-1 3h-3l-1-3-3 1-2-3 2-3-3-1v-3l3-1-2-3 3-2 2 1zM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  search: 'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15l6 6',
  panel: 'M3 4h18v16H3zM9 4v16',
  moon: 'M20 15A9 9 0 0 1 9 3a9.4 9.4 0 1 0 11 12Z',
  sun: 'M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  more: 'M4 12h1m6.5 0h1m6.5 0h1',
  refresh: 'M20 10a8 8 0 1 0-1 6M20 4v6h-6',
  close: 'M5 5l14 14M19 5L5 19',
  save: 'M5 3h14v18l-7-5-7 5z',
  download: 'M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5',
};
export function icon(name) {
  const key = name.replace(/^tab-/, '');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({
    viewBox: '0 0 24 24',
    width: 20,
    height: 20,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': key === 'more' ? 3 : 1.75,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
    class: 'tm-icon',
  }))
    svg.setAttribute(k, v);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[key]);
  svg.append(path);
  return svg;
}
