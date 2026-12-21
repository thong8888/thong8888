import sharp from 'sharp';
import {
  buildSubsetFontCss,
  computeStreaks,
  esc,
  getIconPath,
  shortHash
} from './svg-utils.mjs';

const FONT_5X7 = {
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  'Ô': ['00100', '01010', '01110', '10001', '10001', '10001', '01110']
};

function baseSvg(width, height, theme, fontCss, extraCss, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .card-bg { fill: ${theme.card}; stroke: ${theme.border}; stroke-width: 2; }
    .txt { fill: ${theme.text}; }
    .sec { fill: ${theme.secondary}; }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16"/>
  ${body}
</svg>`;
}

export async function renderHeader(config, theme, mode, avatarPath) {
  const W = 1280;
  const H = 420;
  const gridSize = 40;
  const cell = 8;
  const gap = 1;
  const step = cell + gap;
  const originX = 36;
  const originY = 30;

  let pixels;
  try {
    const { data } = await sharp(avatarPath)
      .resize(gridSize, gridSize, { fit: 'cover', position: 'attention' })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    pixels = data;
  } catch {
    pixels = new Uint8Array(gridSize * gridSize).fill(128);
  }

  // 7 shades of teal (blue-green) for portrait
  const lightShades = ['#E4F7F2', '#B7E8DC', '#7AD4C1', '#38B8A2', '#0D9488', '#086E66', '#044742'];
  const darkShades = ['#0C2420', '#10423B', '#11665C', '#0E8F82', '#14B8A6', '#4DD9C7', '#99F6E4'];
  const shades = mode === 'dark' ? darkShades : lightShades;

  let avatarRects = '';
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const lum = pixels[y * gridSize + x];
      // Treat very bright/plain background as empty square
      const isBg = lum > 232;
      let fill = theme.squares[0];
      if (!isBg) {
        const idx = Math.min(6, Math.max(0, Math.floor(((232 - lum) / 232) * 7)));
        const shadeIdx = mode === 'dark' ? 6 - idx : idx;
        fill = shades[shadeIdx];
      }
      const delay = ((x + y) * 0.018).toFixed(2);
      avatarRects += `<rect class="sq" x="${originX + x * step}" y="${originY + y * step}" width="${cell}" height="${cell}" rx="2" fill="${fill}" style="animation-delay:${delay}s"/>`;
    }
  }

  // Right side: 5x7 pixel font name on contribution grid
  const nameUpper = (config.name || 'Thông').toUpperCase();
  const cols = 38;
  const rows = 11;
  const nCell = 16;
  const nGap = 4;
  const nStep = nCell + nGap;
  const nOriginX = 436;
  const nOriginY = 66;

  const activeCells = new Set();
  let cursorX = 2;
  const startY = 2;
  for (const ch of nameUpper) {
    const glyph = FONT_5X7[ch] || FONT_5X7[ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '')] || FONT_5X7.O;
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] === '1') {
          activeCells.add(`${cursorX + gx},${startY + gy}`);
        }
      }
    }
    cursorX += 6;
  }

  let nameRects = '';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const key = `${x},${y}`;
      const isName = activeCells.has(key);
      const seed = ((x * 31 + y * 17) % 5);
      const bgFill = theme.squares[seed === 0 ? 0 : 1];
      const fill = isName ? theme.squares[3] : bgFill;
      const delay = (x * 0.04).toFixed(2);
      const cls = isName ? 'sq name-sq' : 'sq';
      nameRects += `<rect class="${cls}" x="${nOriginX + x * nStep}" y="${nOriginY + y * nStep}" width="${nCell}" height="${nCell}" rx="3" fill="${fill}" style="animation-delay:${delay}s"/>`;
    }
  }

  const textContent = `${config.displayUsername} ${config.name} ${config.role} ${config.location}`;
  const fontCss = await buildSubsetFontCss(textContent);

  const extraCss = `
    .sq {
      animation: popCycle 12s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    .name-sq {
      animation: nameCycle 12s ease-in-out infinite;
    }
    @keyframes popCycle {
      0%, 4% { opacity: 0.15; transform: scale(0.6); }
      14%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.15; transform: scale(0.6); }
    }
    @keyframes nameCycle {
      0%, 6% { opacity: 0.2; fill: ${theme.squares[1]}; }
      18%, 84% { opacity: 1; fill: ${theme.squares[3]}; }
      94%, 100% { opacity: 0.2; fill: ${theme.squares[1]}; }
    }
    .sweep {
      animation: sweepAnim 12s ease-in-out infinite;
    }
    @keyframes sweepAnim {
      0%, 20% { transform: translateX(-200px); opacity: 0; }
      35% { opacity: 0.35; }
      50%, 100% { transform: translateX(900px); opacity: 0; }
    }
  `;

  const body = `
    ${avatarRects}
    ${nameRects}
    <rect class="sweep" x="436" y="60" width="90" height="230" fill="${theme.card}" opacity="0"/>
    <text class="sec" x="436" y="330" font-size="22" font-weight="700">@${esc(config.displayUsername)} · ${esc(config.role)}</text>
    <text class="sec" x="436" y="366" font-size="18">${esc(config.location)}</text>
  `;

  return baseSvg(W, H, theme, fontCss, extraCss, body);
}

export async function renderAbout(config, theme) {
  const W = 1280;
  const H = 200;
  const commits = config.about || [];
  const textContent = `git log --graph --oneline (HEAD -> main) ` + commits.map((c) => `${c.message} ${c.date}`).join(' ');
  const fontCss = await buildSubsetFontCss(textContent);

  const extraCss = `
    .commit-row { animation: fadeSlide 11s ease-in-out infinite; }
    .branch-line { stroke-dasharray: 120; animation: drawLine 11s ease-in-out infinite; }
    @keyframes fadeSlide {
      0%, 5% { opacity: 0; transform: translateY(-6px); }
      18%, 85% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(-6px); }
    }
    @keyframes drawLine {
      0%, 5% { stroke-dashoffset: 120; }
      25%, 85% { stroke-dashoffset: 0; }
      95%, 100% { stroke-dashoffset: 120; }
    }
  `;

  let rows = '';
  commits.forEach((c, idx) => {
    const y = 92 + idx * 46;
    const hash = shortHash(`${c.message}:${c.date}`);
    const isHead = idx === 0;
    const delay = (idx * 0.35).toFixed(2);
    rows += `
      <g class="commit-row" style="animation-delay:${delay}s">
        <rect x="42" y="${y - 11}" width="14" height="14" rx="3" fill="${isHead ? theme.squares[3] : theme.squares[2]}"/>
        <text x="74" y="${y}" font-size="16" fill="${theme.squares[3]}" font-weight="700">${hash}</text>
        ${isHead ? `<text x="160" y="${y}" font-size="15" fill="${theme.squares[4]}" font-weight="700">(HEAD -&gt; main)</text>` : ''}
        <text class="txt" x="${isHead ? 310 : 160}" y="${y}" font-size="16" font-weight="700">${esc(c.message)}</text>
        <text class="sec" x="1236" y="${y}" font-size="14" text-anchor="end">${esc(c.date)}</text>
      </g>
    `;
  });

  const body = `
    <text class="sec" x="36" y="42" font-size="14" font-weight="700">$ git log --graph --oneline</text>
    <line class="branch-line" x1="49" y1="88" x2="49" y2="${92 + Math.max(0, commits.length - 1) * 46}" stroke="${theme.squares[2]}" stroke-width="3"/>
    ${rows}
  `;

  return baseSvg(W, H, theme, fontCss, extraCss, body);
}

export async function renderStack(config, theme) {
  const W = 1280;
  const H = 220;
  const stack = config.stack || [];
  const textContent = `TECH STACK ` + stack.map((s) => s.name).join(' ');
  const fontCss = await buildSubsetFontCss(textContent);

  const extraCss = `
    .tile {
      animation: flipIn 12s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes flipIn {
      0%, 5% { opacity: 0; transform: scaleY(0.2); }
      18%, 85% { opacity: 1; transform: scaleY(1); }
      95%, 100% { opacity: 0; transform: scaleY(0.2); }
    }
  `;

  const tileW = 136;
  const tileH = 124;
  const gap = 16;
  const startX = 40;
  const startY = 66;

  let tiles = '';
  stack.slice(0, 8).forEach((item, idx) => {
    const x = startX + idx * (tileW + gap);
    const delay = (idx * 0.14).toFixed(2);
    const iconSvg = getIconPath(item.icon || item.name);
    tiles += `
      <g class="tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${startY}" width="${tileW}" height="${tileH}" rx="12" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.5"/>
        <g transform="translate(${x + 48}, ${startY + 24}) scale(1.65)" fill="${theme.squares[3]}">
          ${iconSvg}
        </g>
        <text class="txt" x="${x + tileW / 2}" y="${startY + 102}" font-size="13" font-weight="700" text-anchor="middle">${esc(item.name)}</text>
      </g>
    `;
  });

  const body = `
    <text class="sec" x="40" y="40" font-size="14" font-weight="700">TECH STACK</text>
    ${tiles}
  `;

  return baseSvg(W, H, theme, fontCss, extraCss, body);
}

export async function renderStats(data, theme) {
  const W = 630;
  const H = 320;
  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos }
  ];

  const textContent = `GITHUB STATS Sample data ` + metrics.map((m) => `${m.label} ${m.value}`).join(' ');
  const fontCss = await buildSubsetFontCss(textContent);

  const extraCss = `
    .blk {
      animation: dropIn 12s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes dropIn {
      0%, 5% { opacity: 0; transform: translateY(-16px); }
      18%, 85% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(-16px); }
    }
  `;

  const maxLog = Math.log10(Math.max(...metrics.map((m) => m.value), 1) + 1);
  const maxBlocks = 9;
  const colW = 104;
  const startX = 55;
  const baseY = 264;
  const blkW = 48;
  const blkH = 16;
  const blkGap = 4;

  let towers = '';
  metrics.forEach((m, cIdx) => {
    const x = startX + cIdx * colW;
    const ratio = maxLog > 0 ? Math.log10(m.value + 1) / maxLog : 0.2;
    const count = Math.max(1, Math.round(ratio * maxBlocks));
    for (let b = 0; b < count; b++) {
      const y = baseY - (b + 1) * (blkH + blkGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const delay = (cIdx * 0.15 + b * 0.05).toFixed(2);
      towers += `<rect class="blk" x="${x}" y="${y}" width="${blkW}" height="${blkH}" rx="3" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`;
    }
    const topY = baseY - count * (blkH + blkGap) - 10;
    towers += `
      <text class="txt" x="${x + blkW / 2}" y="${topY}" font-size="14" font-weight="700" text-anchor="middle">${m.value}</text>
      <text class="sec" x="${x + blkW / 2}" y="292" font-size="13" text-anchor="middle">${esc(m.label)}</text>
    `;
  });

  const body = `
    <text class="sec" x="32" y="38" font-size="14" font-weight="700">GITHUB STATS</text>
    ${data.isSample ? `<text class="sec" x="598" y="38" font-size="11" text-anchor="end">Sample data</text>` : ''}
    ${towers}
  `;

  return baseSvg(W, H, theme, fontCss, extraCss, body);
}

export async function renderLanguages(data, theme) {
  const W = 630;
  const H = 320;
  const langs = (data.languages || []).slice(0, 5);
  const totalSize = langs.reduce((s, l) => s + l.size, 0) || 1;
  const percentages = langs.map((l) => Math.max(1, Math.round((l.size / totalSize) * 100)));
  // Normalize to 100
  const diff = 100 - percentages.reduce((a, b) => a + b, 0);
  if (percentages.length > 0) percentages[0] += diff;

  const textContent = `LANGUAGES Sample data ` + langs.map((l, i) => `${l.name} ${percentages[i]}%`).join(' ');
  const fontCss = await buildSubsetFontCss(textContent);

  const extraCss = `
    .lsq {
      animation: popSq 12s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes popSq {
      0%, 5% { opacity: 0.1; transform: scale(0.5); }
      18%, 85% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0.1; transform: scale(0.5); }
    }
  `;

  const cellColors = [];
  langs.forEach((l, idx) => {
    const color = theme.squares[Math.min(4, 4 - idx)] || l.color;
    for (let k = 0; k < percentages[idx]; k++) {
      cellColors.push(color);
    }
  });
  while (cellColors.length < 100) cellColors.push(theme.squares[0]);

  let grid = '';
  const gX = 36;
  const gY = 66;
  const cSize = 18;
  const cGap = 4;
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const delay = (i * 0.015).toFixed(2);
    grid += `<rect class="lsq" x="${gX + c * (cSize + cGap)}" y="${gY + r * (cSize + cGap)}" width="${cSize}" height="${cSize}" rx="3" fill="${cellColors[i]}" style="animation-delay:${delay}s"/>`;
  }

  let legend = '';
  langs.forEach((l, idx) => {
    const ly = 90 + idx * 40;
    const color = theme.squares[Math.min(4, 4 - idx)] || l.color;
    legend += `
      <rect x="296" y="${ly - 12}" width="14" height="14" rx="3" fill="${color}"/>
      <text class="txt" x="320" y="${ly}" font-size="14" font-weight="700">${esc(l.name)}</text>
      <text class="sec" x="594" y="${ly}" font-size="14" text-anchor="end">${percentages[idx]}%</text>
    `;
  });

  const body = `
    <text class="sec" x="36" y="38" font-size="14" font-weight="700">LANGUAGES</text>
    ${data.isSample ? `<text class="sec" x="594" y="38" font-size="11" text-anchor="end">Sample data</text>` : ''}
    ${grid}
    ${legend}
  `;

  return baseSvg(W, H, theme, fontCss, extraCss, body);
}

export async function renderStreak(data, theme) {
  const W = 1280;
  const H = 240;
  const weeks = data.calendar?.weeks || [];
  const streaks = computeStreaks(weeks);
  const total = data.calendar?.totalContributions || 0;

  const textContent = `CONTRIBUTION STREAK Total Current Longest days Sample data ${total} ${streaks.currentStreak} ${streaks.longest} ${streaks.longestStart} ${streaks.longestEnd}`;
  const fontCss = await buildSubsetFontCss(textContent);

  const extraCss = `
    .day-sq { animation: dayPop 13s ease-in-out infinite; }
    .streak-sq { animation: streakGlow 13s ease-in-out infinite; }
    @keyframes dayPop {
      0%, 4% { opacity: 0.2; }
      14%, 86% { opacity: 1; }
      95%, 100% { opacity: 0.2; }
    }
    @keyframes streakGlow {
      0%, 15% { fill: ${theme.squares[2]}; }
      30%, 86% { fill: ${theme.squares[4]}; }
      95%, 100% { fill: ${theme.squares[2]}; }
    }
  `;

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  let graph = '';
  const startX = 36;
  const startY = 72;
  const size = 13;
  const gap = 3;

  weeks.slice(-52).forEach((w, wx) => {
    (w.contributionDays || []).forEach((d, dx) => {
      const lvl = levelMap[d.contributionLevel] ?? 0;
      const inLongest = streaks.longestStart && d.date >= streaks.longestStart && d.date <= streaks.longestEnd;
      const cls = inLongest ? 'day-sq streak-sq' : 'day-sq';
      const delay = (wx * 0.025 + dx * 0.01).toFixed(2);
      graph += `<rect class="${cls}" x="${startX + wx * (size + gap)}" y="${startY + dx * (size + gap)}" width="${size}" height="${size}" rx="2" fill="${theme.squares[lvl]}" style="animation-delay:${delay}s"/>`;
    });
  });

  const body = `
    <text class="sec" x="36" y="40" font-size="14" font-weight="700">CONTRIBUTION STREAK</text>
    ${data.isSample ? `<text class="sec" x="1244" y="40" font-size="11" text-anchor="end">Sample data</text>` : ''}
    ${graph}
    <g transform="translate(900, 72)">
      <text class="sec" x="0" y="16" font-size="12">TOTAL CONTRIBUTIONS</text>
      <text class="txt" x="0" y="42" font-size="24" font-weight="700">${total}</text>

      <text class="sec" x="0" y="80" font-size="12">CURRENT STREAK</text>
      <text class="txt" x="0" y="106" font-size="22" font-weight="700">${streaks.currentStreak} days</text>

      <text class="sec" x="180" y="80" font-size="12">LONGEST STREAK</text>
      <text class="txt" x="180" y="106" font-size="22" font-weight="700">${streaks.longest} days</text>
      <text class="sec" x="180" y="128" font-size="11">${esc(streaks.longestStart)} -> ${esc(streaks.longestEnd)}</text>
    </g>
  `;

  return baseSvg(W, H, theme, fontCss, extraCss, body);
}

export async function renderProjectsHeading(theme) {
  const W = 1280;
  const H = 72;
  const fontCss = await buildSubsetFontCss('FEATURED PROJECTS');
  const body = `
    <rect x="36" y="26" width="20" height="20" rx="4" fill="${theme.squares[3]}"/>
    <text class="txt" x="70" y="42" font-size="18" font-weight="700">FEATURED PROJECTS</text>
  `;
  return baseSvg(W, H, theme, fontCss, '', body);
}

export async function renderProjectCard(project, theme) {
  const W = 630;
  const H = 190;
  const tags = (project.tags || []).slice(0, 3);
  const textContent = `${project.repo} ${project.description} ${project.language} ${tags.join(' ')}`;
  const fontCss = await buildSubsetFontCss(textContent);

  const extraCss = `
    .tag-sq { animation: tagPop 12s ease-in-out infinite; }
    @keyframes tagPop {
      0%, 5% { opacity: 0.3; }
      18%, 85% { opacity: 1; }
      95%, 100% { opacity: 0.3; }
    }
  `;

  let tagsSvg = '';
  let tx = 36;
  tags.forEach((t, idx) => {
    const tw = Math.max(64, t.length * 9 + 22);
    tagsSvg += `
      <rect class="tag-sq" x="${tx}" y="132" width="${tw}" height="28" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" style="animation-delay:${(idx * 0.15).toFixed(2)}s"/>
      <text class="sec" x="${tx + tw / 2}" y="151" font-size="12" font-weight="700" text-anchor="middle">${esc(t)}</text>
    `;
    tx += tw + 10;
  });

  const body = `
    <rect x="36" y="30" width="16" height="16" rx="3" fill="${theme.squares[3]}"/>
    <text class="txt" x="64" y="44" font-size="18" font-weight="700">${esc(project.repo)}</text>
    <text class="sec" x="36" y="84" font-size="14">${esc(project.description.slice(0, 62))}</text>
    <circle cx="594" cy="146" r="6" fill="${esc(project.languageColor || theme.squares[3])}"/>
    <text class="sec" x="580" y="150" font-size="13" text-anchor="end">${esc(project.language)}</text>
    ${tagsSvg}
  `;

  return baseSvg(W, H, theme, fontCss, extraCss, body);
}

export async function renderLinkCard(link, theme) {
  const W = 300;
  const H = 96;
  const textContent = `${link.label} ${link.sublabel}`;
  const fontCss = await buildSubsetFontCss(textContent);
  const iconSvg = getIconPath(link.icon || link.label);

  const body = `
    <rect x="20" y="22" width="52" height="52" rx="10" fill="${theme.squares[0]}"/>
    <g transform="translate(34, 36) scale(1)" fill="${theme.squares[3]}">
      ${iconSvg}
    </g>
    <text class="txt" x="88" y="44" font-size="16" font-weight="700">${esc(link.label)}</text>
    <text class="sec" x="88" y="66" font-size="12">${esc(link.sublabel)}</text>
  `;

  return baseSvg(W, H, theme, fontCss, '', body);
}

export async function renderFooter(theme) {
  const W = 1280;
  const H = 110;
  const fontCss = await buildSubsetFontCss('$ git push origin main Everything up-to-date');

  const extraCss = `
    .bar-sq { animation: barFill 10s ease-in-out infinite; }
    .done-txt { animation: doneShow 10s ease-in-out infinite; }
    @keyframes barFill {
      0%, 8% { opacity: 0.15; }
      28%, 85% { opacity: 1; }
      95%, 100% { opacity: 0.15; }
    }
    @keyframes doneShow {
      0%, 28% { opacity: 0; }
      38%, 85% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
  `;

  let bar = '';
  for (let i = 0; i < 24; i++) {
    const delay = (i * 0.06).toFixed(2);
    const shade = theme.squares[1 + (i % 4)];
    bar += `<rect class="bar-sq" x="${340 + i * 20}" y="46" width="14" height="14" rx="3" fill="${shade}" style="animation-delay:${delay}s"/>`;
  }

  const body = `
    <text class="txt" x="36" y="58" font-size="16" font-weight="700">$ git push origin main</text>
    ${bar}
    <text class="done-txt" x="1244" y="58" font-size="15" font-weight="700" fill="${theme.squares[3]}" text-anchor="end">Everything up-to-date</text>
  `;

  return baseSvg(W, H, theme, fontCss, extraCss, body);
}
