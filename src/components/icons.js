const paths = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/><path d="M8 21h8"/>',
  camp: '<path d="M3 20 12 4l9 16H3Z"/><path d="M12 4v16M8 13h8"/>',
  focus: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M12 2v2m10 8h-2"/>',
  stats: '<path d="M4 19V9m6 10V5m6 14v-7m6 7H2"/>',
  settings: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.7Z" transform="translate(-1 -1)"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  edit: '<path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4 4 16.5Z"/><path d="m14.5 6 3.5 3.5"/>',
  trash: '<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  drop: '<path d="M12 3c-2.8 4-6.5 7.2-6.5 11a6.5 6.5 0 0 0 13 0c0-3.8-3.7-7-6.5-11Z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Zm0 13A2.5 2.5 0 0 1 6.5 16H20"/><path d="M8 7h8m-8 3h6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2m10-10h-2M4 12H2m17.1-7.1-1.4 1.4M6.3 17.7l-1.4 1.4m14.2 0-1.4-1.4M6.3 6.3 4.9 4.9"/>',
  sprout: '<path d="M12 21v-9m0 4c0-5-3-8-8-8 0 5 3 8 8 8Zm0-4c0-5 3-8 8-8 0 5-3 8-8 8Z"/><path d="M6 21h12"/>',
  berry: '<path d="M12 7c-4 0-7 3-7 7s3 7 7 7 7-3 7-7-3-7-7-7Z"/><path d="M12 7c0-3 2-4 4-4m-4 4c-1-2-3-3-5-2m5 2 3-2"/><circle cx="9" cy="12" r=".7"/><circle cx="14" cy="11" r=".7"/><circle cx="12" cy="16" r=".7"/>',
  lamp: '<path d="M8 15 6 9a6 6 0 0 1 12 0l-2 6H8Zm2 0v3a2 2 0 0 0 4 0v-3m-5 6h6"/><path d="M12 1v2M3.5 5l1.7 1M20.5 5l-1.7 1"/>',
  stone: '<path d="M4 16c0-2 2-3 4-3s4 1 4 3-2 3-4 3-4-1-4-3Zm8-7c0-2 2-3 4-3s4 1 4 3-2 3-4 3-4-1-4-3Z"/><path d="M5 16h6m2-7h6"/>',
  flower: '<path d="M12 12c-3-3-6-5-6-1s3 4 6 1Zm0 0c3-3 6-5 6-1s-3 4-6 1Zm0 0c-3 3-5 6-1 6s4-3 1-6Zm0 0c3 3 5 6 1 6s-4-3-1-6Z"/><circle cx="12" cy="12" r="2"/><path d="M12 18v4"/>',
  bird: '<path d="M4 12c2-5 8-7 13-4l4-2-1 5c0 5-4 8-9 8-4 0-7-3-7-7Z"/><circle cx="15" cy="10" r=".7"/><path d="m4 13-2 2 3 1m5 4v2m6-4v4"/>',
  pond: '<path d="M3 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0m-18 4c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M9 8a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9c-.4-1-1.4-1.5-3-1.5-1.7 0-2.7.7-2.7 1.8 0 3 6.3 1.2 6.3 4.4 0 1.2-1.1 2-3 2-1.5 0-2.7-.5-3.2-1.6M12 6v12"/>',
  spark: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Zm7 12 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>',
  export: '<path d="M12 3v12m0-12 4 4m-4-4L8 7M5 13v7h14v-7"/>',
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"/>',
  pause: '<path d="M8 5h3v14H8zm5 0h3v14h-3z"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>',
  reset: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
};

export function icon(name, size = 20, extraClass = '') {
  const content = paths[name] || paths.spark;
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${content}</svg>`;
}

export function mascotSVG(level = 1, className = 'mascot-art') {
  const stage = level >= 6 ? 'bloom' : level >= 3 ? 'leaf' : 'sprout';
  const crown = stage === 'bloom'
    ? '<path d="M39 29c-8-10-7-16-2-17 5 0 7 7 6 14m-1 1c2-9 7-13 11-10 3 4-1 9-8 13" fill="#e7b77f" stroke="#56805c" stroke-width="2" stroke-linejoin="round"/><circle cx="39" cy="12" r="2" fill="#fff3d8"/><circle cx="53" cy="16" r="2" fill="#fff3d8"/>'
    : stage === 'leaf'
      ? '<path d="M40 27c-7-9-5-16 0-17 5 1 7 7 5 14m-2 2c2-8 7-11 10-8 3 4-1 8-8 11" fill="#83a875" stroke="#56805c" stroke-width="2" stroke-linejoin="round"/>'
      : '<path d="M41 27c-5-7-3-12 1-13 4 1 5 5 4 10" fill="#a1b98c" stroke="#56805c" stroke-width="2" stroke-linejoin="round"/>';
  return `<svg class="${className}" viewBox="0 0 112 112" role="img" aria-label="Moss, your little forest companion"><ellipse cx="56" cy="99" rx="34" ry="7" fill="#dce5cf"/><path d="M27 54 24 37c-1-7 6-10 10-5l9 9h28l9-9c4-5 11-2 10 5l-3 18c4 8 4 19-1 27-6 10-17 13-30 13S32 91 27 81c-4-8-4-19 0-27Z" fill="#7c9b70" stroke="#4f7356" stroke-width="3" stroke-linejoin="round"/>${crown}<path d="M40 66c0-2 2-4 4-4s4 2 4 4m12 0c0-2 2-4 4-4s4 2 4 4" fill="none" stroke="#35503c" stroke-width="3" stroke-linecap="round"/><path d="M51 75c3 3 7 3 10 0" fill="none" stroke="#35503c" stroke-width="2.5" stroke-linecap="round"/><circle cx="38" cy="73" r="4" fill="#d99883" opacity=".72"/><circle cx="74" cy="73" r="4" fill="#d99883" opacity=".72"/><path d="M28 78c-9 1-10 9-6 13 5 4 11 1 14-4m48-9c9 1 10 9 6 13-5 4-11 1-14-4" fill="#7c9b70" stroke="#4f7356" stroke-width="3" stroke-linecap="round"/><path d="M45 89v5m22-5v5" stroke="#4f7356" stroke-width="3" stroke-linecap="round"/></svg>`;
}
