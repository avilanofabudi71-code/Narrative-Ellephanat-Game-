import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const distAssets = path.join(distDir, 'assets');
const outFile = path.join(rootDir, 'public', 'elephants-adventure-3d.html');

// Find compiled Tailwind CSS in dist/assets
let cssContent = '';
if (fs.existsSync(distAssets)) {
  const cssFile = fs.readdirSync(distAssets).find((f) => f.endsWith('.css'));
  if (cssFile) {
    cssContent = fs.readFileSync(path.join(distAssets, cssFile), 'utf8');
  }
}

// Bundle src/main.tsx into a single classic IIFE script (works even on file:// offline!)
const ignoreCssPlugin = {
  name: 'ignore-css',
  setup(buildCtx) {
    buildCtx.onResolve({ filter: /\.css$/ }, (args) => ({
      path: args.path,
      namespace: 'ignore-css',
    }));
    buildCtx.onLoad({ filter: /.*/, namespace: 'ignore-css' }, () => ({
      contents: '',
      loader: 'js',
    }));
  },
};

const result = await build({
  entryPoints: [path.join(rootDir, 'src', 'main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
  target: ['es2020'],
  plugins: [ignoreCssPlugin],
  define: {
    'process.env.NODE_ENV': '"production"',
  },
});

const jsBundle = result.outputFiles[0].text;
const safeJs = jsBundle.replace(/<\/script>/gi, '<\\/script>');
const safeCss = cssContent.replace(/<\/style>/gi, '<\\/style>');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>The Elephant's Adventure — 3D English Learning Game (Standalone)</title>
    <meta name="description" content="A 3D English educational adventure game for Grade VIII students based on English for Nusantara Chapters 1 and 2." />
    <style>${safeCss}</style>
  </head>
  <body class="bg-[#F6F8F5] text-[#17231C] antialiased selection:bg-emerald-200 selection:text-emerald-950 overflow-hidden">
    <div id="root"></div>
    <script>${safeJs}</script>
  </body>
</html>
`;

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html, 'utf8');
console.log(`Generated standalone offline HTML: ${outFile} (${(html.length / 1024).toFixed(1)} KB)`);
