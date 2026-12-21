import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

let fontBufferCache = null;

export async function loadFontBuffer() {
  if (fontBufferCache) return fontBufferCache;
  const fontPath = path.join(rootDir, 'profile', 'fonts', 'JetBrainsMono-Regular.ttf');
  try {
    fontBufferCache = await fs.readFile(fontPath);
    return fontBufferCache;
  } catch {
    return null;
  }
}

export async function buildSubsetFontCss(text) {
  const buf = await loadFontBuffer();
  if (!buf) return '';
  const uniqueChars = Array.from(new Set(text + '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:-_/#@()[]->'))
    .join('');
  try {
    const subset = await subsetFont(buf, uniqueChars, { targetFormat: 'woff2' });
    const b64 = Buffer.from(subset).toString('base64');
    return `@font-face { font-family: 'JetBrains Mono'; src: url(data:font/woff2;base64,${b64}) format('woff2'); font-weight: 400 700; font-style: normal; }`;
  } catch {
    return '';
  }
}

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shortHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(7, '0').slice(0, 7);
}

const FALLBACK_ICONS = {
  sql: '<path d="M4 6c0-1.66 3.58-3 8-3s8 1.34 8 3-3.58 3-8 3-8-1.34-8-3zm0 4v4c0 1.66 3.58 3 8 3s8-1.34 8-3v-4c-1.72 1.15-4.7 1.8-8 1.8s-6.28-.65-8-1.8zm0 6v3c0 1.66 3.58 3 8 3s8-1.34 8-3v-3c-1.72 1.15-4.7 1.8-8 1.8s-6.28-.65-8-1.8z"/>',
  email: '<path d="M2 5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5zm2 0v.5l8 5.3 8-5.3V5H4zm16 2.8-7.4 4.9a1 1 0 0 1-1.2 0L4 7.8V19h16V7.8z"/>',
  portfolio: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 4v10h16V8H4zm2 2h5v4H6v-4zm7 0h5v2h-5v-2zm0 3h5v1h-5v-1z"/>'
};

export function getIconPath(slug) {
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1).toLowerCase();
  const icon = simpleIcons[key];
  if (icon && icon.path) {
    return `<path d="${icon.path}"/>`;
  }
  return FALLBACK_ICONS[slug.toLowerCase()] || FALLBACK_ICONS.portfolio;
}

export function getSampleData(username) {
  const weeks = [];
  const now = new Date('2026-12-21T00:00:00Z');
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 52 * 7);

  let total = 0;
  for (let w = 0; w < 52; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setUTCDate(start.getUTCDate() + w * 7 + d);
      const seed = (w * 7 + d) * 2654435761;
      const r = ((seed >>> 0) % 100) / 100;
      let count = 0;
      let level = 'NONE';
      if (w >= 18 && w <= 21) {
        count = 4 + ((w + d) % 5);
        level = 'THIRD_QUARTILE';
      } else if (r > 0.65) {
        count = 1 + ((w + d) % 8);
        level = count > 6 ? 'FOURTH_QUARTILE' : count > 3 ? 'THIRD_QUARTILE' : count > 1 ? 'SECOND_QUARTILE' : 'FIRST_QUARTILE';
      }
      total += count;
      contributionDays.push({
        date: dt.toISOString().slice(0, 10),
        contributionCount: count,
        contributionLevel: level
      });
    }
    weeks.push({ contributionDays });
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 428,
      prs: 34,
      issues: 19,
      stars: 27,
      repos: 18,
      followers: 15
    },
    languages: [
      { name: 'TypeScript', color: '#3178c6', size: 42000 },
      { name: 'JavaScript', color: '#f1e05a', size: 28000 },
      { name: 'HTML', color: '#e34c26', size: 15000 },
      { name: 'CSS', color: '#563d7c', size: 10000 },
      { name: 'Shell', color: '#89e051', size: 5000 }
    ],
    calendar: {
      totalContributions: total,
      weeks
    }
  };
}

export function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays || []);
  let longest = 0;
  let longestStart = '';
  let longestEnd = '';
  let cur = 0;
  let curStart = '';

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (cur === 0) curStart = d.date;
      cur++;
      if (cur > longest) {
        longest = cur;
        longestStart = curStart;
        longestEnd = d.date;
      }
    } else {
      cur = 0;
    }
  }

  let currentStreak = 0;
  let currentStart = '';
  let currentEnd = '';
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (d.contributionCount > 0) {
      if (currentStreak === 0) currentEnd = d.date;
      currentStart = d.date;
      currentStreak++;
    } else if (i < days.length - 1) {
      break;
    }
  }

  return {
    longest,
    longestStart,
    longestEnd,
    currentStreak,
    currentStart,
    currentEnd
  };
}
