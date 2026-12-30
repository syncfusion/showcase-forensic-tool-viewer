// Draws the startup frame's icons and links in index.html from src/routes.ts (factory.mjs starter, workflow
// 2.22.0): the sidebar links, the logo and the header toggle, as the Lucide SVGs the shell renders, plus the
// route labels the frame's script reads. Runs before `dev` and `build` (package.json), so the frame always
// matches the sidebar; it rewrites only the marked parts of index.html.
import { readFileSync, writeFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as lucide from 'lucide-react';

const root = new URL('../', import.meta.url);
const routesText = readFileSync(new URL('src/routes.ts', root), 'utf8');
const pages = [...routesText.matchAll(/\{\s*id:\s*'([^']+)',\s*label:\s*'([^']+)',\s*path:\s*'([^']+)',\s*icon:\s*(\w+)[^}]*\}/g)]
  .map(([, id, label, path, icon]) => ({ id, label, path, icon }));
const logo = routesText.match(/logo:\s*(\w+)/)?.[1];
if (!pages.length || !logo) throw new Error('boot-frame: no PAGES or APP.logo in src/routes.ts');
const svg = name => {
  const icon = lucide[name];
  if (!icon) throw new Error('boot-frame: lucide-react has no icon ' + name);
  return renderToStaticMarkup(createElement(icon, { size: 20, 'aria-hidden': 'true' }));
};
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = readFileSync(new URL('index.html', root), 'utf8');
const links = pages.map(p => '<li data-route="' + p.id + '">' + svg(p.icon) + '<span>' + escape(p.label) + '</span></li>').join('');
const labels = '{ ' + pages.map(p => "'" + p.id + "': '" + p.label.replace(/'/g, "\\'") + "'").join(', ') + ' }';
const next = html
  .replace(/(<div class="boot-logo">)[\s\S]*?(<\/div>)/, '$1' + svg(logo) + '$2')
  .replace(/(<ul class="boot-links">)[\s\S]*?(<\/ul>)/, '$1' + links + '$2')
  .replace(/data-icon-expanded='[^']*'/, "data-icon-expanded='" + svg('PanelLeftClose') + "'")
  .replace(/data-icon-drawer='[^']*'/, "data-icon-drawer='" + svg('Menu') + "'")
  .replace(/var labels = [^\n]*?;(?=\s*\/\/ the sidebar's routes)/, 'var labels = ' + labels + ';');
if (next !== html) writeFileSync(new URL('index.html', root), next);
