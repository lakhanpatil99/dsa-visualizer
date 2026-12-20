import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Interactive Labs — AlgoMania Logo Rendering & Navbar Flex Integrity', () => {
  it('Logo.js enforces shrink-0, 3:1 aspect ratio, and never overrides Tailwind width with inline width: auto', () => {
    const logoSrc = read('src/components/Logo.js');

    assert.equal(
      fs.existsSync(path.join(ROOT, 'public/brand/algomania-logo.png')),
      true,
      'Official logo asset public/brand/algomania-logo.png must exist'
    );
    assert.match(logoSrc, /src="\/brand\/algomania-logo\.png"/);
    assert.match(logoSrc, /aspect-\[3\/1\]/);
    assert.match(logoSrc, /w-\[145px\] sm:w-\[195px\]/);
    assert.match(logoSrc, /inline-flex items-center justify-center shrink-0/);
    assert.match(logoSrc, /inline-flex items-center shrink-0/);
    assert.equal(
      /width:\s*'auto'/.test(logoSrc),
      false,
      'Logo.js must not set inline width: auto which overrides w-[145px] sm:w-[195px] and allows flexbox to collapse the logo'
    );
  });

  it('Navbar.js renders Logo with responsive More menu so links never crush the logo across desktop viewports', () => {
    const navbarSrc = read('src/components/Navbar.js');

    assert.match(navbarSrc, /<Logo\s+variant="header"\s+href="\/"\s+surfaceOnDark\s*\/>/);
    assert.match(navbarSrc, /max-w-screen-2xl/);
    assert.match(navbarSrc, /hidden lg:flex items-center space-x-0\.5 xl:space-x-1 min-w-0/);
    assert.match(navbarSrc, /relative 2xl:hidden/);
    assert.match(navbarSrc, /<span>More<\/span>/);

    // Every interactive lab & catalog route remains accessible from Navbar
    for (const route of [
      '/algorithms',
      '/labs/kafka',
      '/labs/message-broker',
      '/sorting',
      '/graphs',
      '/graphs/route-lab',
      '/trees',
      '/data-structures',
      '/data-structures/searching',
      '/dynamic-programming',
      '/strings',
      '/backtracking',
      '/compare',
      '/internships',
      '/competitions',
      '/certificates',
      '/certificates/verify',
      '/system-design-notes',
      '/dashboard',
      '/app',
    ]) {
      assert.equal(navbarSrc.includes(route), true, `Navbar.js must preserve ${route}`);
    }
  });

  it('all interactive lab & catalog pages (excluding System Design Lab) render Navbar consistently', () => {
    const labPages = [
      'pages/algorithms.js',
      'pages/labs/kafka.js',
      'pages/labs/message-broker.js',
      'pages/sorting.js',
      'pages/compare.js',
      'pages/app.js',
      'pages/graphs.js',
      'pages/graphs/route-lab.js',
      'pages/trees.js',
      'pages/dynamic-programming.js',
      'pages/strings.js',
      'pages/backtracking.js',
      'pages/data-structures.js',
      'pages/data-structures/searching.js',
      'pages/data-structures/linked-list.js',
      'pages/data-structures/stack.js',
      'pages/data-structures/queue.js',
      'pages/data-structures/heap.js',
      'pages/data-structures/hash-table.js',
    ];

    for (const rel of labPages) {
      const src = read(rel);
      assert.match(src, /import Navbar from ['"].*Navbar['"]/, `${rel} must import Navbar`);
      assert.match(src, /<Navbar\s*\/>/, `${rel} must render <Navbar />`);
    }

    // Confirm System Design Lab remains separate and untouched by Navbar
    const sdPageSrc = read('pages/labs/system-design.js');
    assert.equal(sdPageSrc.includes('<Navbar'), false);
  });
});
