import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const cardsDir = path.join(__dirname, 'cards');

const PORT = 4173;

function renderSection(mode) {
  const bg = mode === 'dark' ? '#0d1117' : '#ffffff';
  const fg = mode === 'dark' ? '#e6edf3' : '#1f2328';
  const border = mode === 'dark' ? '#30363d' : '#d0d7de';
  const suffix = mode;

  return `
    <section style="background:${bg};color:${fg};border:1px solid ${border};border-radius:12px;padding:24px;margin-bottom:32px;">
      <h2 style="margin:0 0 16px;font-family:system-ui,sans-serif;font-size:16px;text-transform:uppercase;letter-spacing:0.06em;">${mode} mode (GitHub README width: 896px)</h2>
      <div style="max-width:896px;margin:0 auto;display:flex;flex-direction:column;gap:12px;">
        <img src="/cards/header-${suffix}.svg" style="width:100%;" alt="Header">
        <img src="/cards/about-${suffix}.svg" style="width:100%;" alt="About">
        <img src="/cards/stack-${suffix}.svg" style="width:100%;" alt="Stack">
        <div style="display:flex;justify-content:space-between;gap:2%;">
          <img src="/cards/stats-${suffix}.svg" style="width:49%;" alt="Stats">
          <img src="/cards/languages-${suffix}.svg" style="width:49%;" alt="Languages">
        </div>
        <img src="/cards/streak-${suffix}.svg" style="width:100%;" alt="Streak">
        <img src="/cards/projects-heading-${suffix}.svg" style="width:100%;" alt="Projects">
        <div style="display:flex;justify-content:space-between;gap:2%;">
          <img src="/cards/project-1-${suffix}.svg" style="width:49%;" alt="Project 1">
          <img src="/cards/project-2-${suffix}.svg" style="width:49%;" alt="Project 2">
        </div>
        <div style="display:flex;justify-content:space-between;gap:2%;">
          <img src="/cards/project-3-${suffix}.svg" style="width:49%;" alt="Project 3">
          <img src="/cards/project-4-${suffix}.svg" style="width:49%;" alt="Project 4">
        </div>
        <div style="display:flex;justify-content:space-between;gap:2%;">
          <img src="/cards/link-1-${suffix}.svg" style="width:23%;" alt="Link 1">
          <img src="/cards/link-2-${suffix}.svg" style="width:23%;" alt="Link 2">
          <img src="/cards/link-3-${suffix}.svg" style="width:23%;" alt="Link 3">
          <img src="/cards/link-4-${suffix}.svg" style="width:23%;" alt="Link 4">
        </div>
        <img src="/cards/footer-${suffix}.svg" style="width:100%;" alt="Footer">
      </div>
    </section>
  `;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>GitHub Profile Cards Preview</title>
  <style>body{margin:0;padding:24px;background:#161b22;font-family:system-ui,sans-serif;}</style>
</head>
<body>
  <div style="max-width:960px;margin:0 auto;">
    ${renderSection('light')}
    ${renderSection('dark')}
  </div>
</body>
</html>`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
    const file = path.basename(urlPath);
    try {
      const svg = await fs.readFile(path.join(cardsDir, file), 'utf8');
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      res.end(svg);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
