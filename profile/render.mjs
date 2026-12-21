import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSampleData } from './lib/svg-utils.mjs';
import {
  renderAbout,
  renderFooter,
  renderHeader,
  renderLanguages,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeading,
  renderStack,
  renderStats,
  renderStreak
} from './lib/cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const cardsDir = path.join(__dirname, 'cards');

function pictureTag(name, width, alt) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">
  <img alt="${alt}" src="profile/cards/${name}-light.svg" width="${width}">
</picture>`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));
  const avatarPath = path.join(rootDir, config.avatar || 'hinh/avatar.jpg');

  let data;
  try {
    const raw = await fs.readFile(path.join(__dirname, 'data', 'github.json'), 'utf8');
    data = JSON.parse(raw);
    data.isSample = false;
  } catch {
    data = getSampleData(config.username);
  }

  await fs.mkdir(cardsDir, { recursive: true });

  const jobs = [
    { name: 'header', fn: (t, m) => renderHeader(config, t, m, avatarPath) },
    { name: 'about', fn: (t) => renderAbout(config, t) },
    { name: 'stack', fn: (t) => renderStack(config, t) },
    { name: 'stats', fn: (t) => renderStats(data, t) },
    { name: 'languages', fn: (t) => renderLanguages(data, t) },
    { name: 'streak', fn: (t) => renderStreak(data, t) },
    { name: 'projects-heading', fn: (t) => renderProjectsHeading(t) },
    { name: 'footer', fn: (t) => renderFooter(t) }
  ];

  (config.projects || []).slice(0, 4).forEach((proj, idx) => {
    jobs.push({ name: `project-${idx + 1}`, fn: (t) => renderProjectCard(proj, t) });
  });

  (config.links || []).slice(0, 4).forEach((link, idx) => {
    jobs.push({ name: `link-${idx + 1}`, fn: (t) => renderLinkCard(link, t) });
  });

  for (const job of jobs) {
    const lightSvg = await job.fn(config.theme.light, 'light');
    const darkSvg = await job.fn(config.theme.dark, 'dark');
    await fs.writeFile(path.join(cardsDir, `${job.name}-light.svg`), lightSvg, 'utf8');
    await fs.writeFile(path.join(cardsDir, `${job.name}-dark.svg`), darkSvg, 'utf8');
  }

  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const readme = `<div align="center">

${pictureTag('header', '100%', `${config.displayUsername} - ${config.role} in ${config.location}`)}

${pictureTag('about', '100%', 'About me git log')}

${pictureTag('stack', '100%', 'Tech stack')}

<p>
${pictureTag('stats', '49%', 'GitHub stats')}
${pictureTag('languages', '49%', 'Top languages')}
</p>

${pictureTag('streak', '100%', 'Contribution streak')}

${pictureTag('projects-heading', '100%', 'Featured projects')}

<p>
${projects.slice(0, 2).map((p, i) => `<a href="${p.url}">${pictureTag(`project-${i + 1}`, '49%', p.repo)}</a>`).join('\n')}
</p>
<p>
${projects.slice(2, 4).map((p, i) => `<a href="${p.url}">${pictureTag(`project-${i + 3}`, '49%', p.repo)}</a>`).join('\n')}
</p>

<p>
${links.map((l, i) => `<a href="${l.url}">${pictureTag(`link-${i + 1}`, '23%', `${l.label}: ${l.sublabel}`)}</a>`).join('\n')}
</p>

${pictureTag('footer', '100%', 'git push origin main - Everything up-to-date')}

</div>
`;

  await fs.writeFile(path.join(rootDir, 'README.md'), readme, 'utf8');
  console.log(`Rendered ${jobs.length * 2} SVG cards to profile/cards/ and updated README.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
