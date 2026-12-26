/** node scripts/build-single.mjs [dir page out]. Folds dist-single/ into one HTML file that plays anywhere, offline. */
import { readFile, readdir, writeFile } from 'node:fs/promises';
const [dir = 'dist-single', page = 'index.html', out = 'denny-and-neander.html'] = process.argv.slice(2); let html = await readFile(`${dir}/${page}`, 'utf8');
const files = await readdir(`${dir}/assets`); const js = await readFile(`${dir}/assets/${files.find((f) => f.endsWith('.js'))}`, 'utf8'), sheet = files.find((f) => f.endsWith('.css')), css = sheet ? await readFile(`${dir}/assets/${sheet}`, 'utf8') : '';
html = html.replace(/<script[^>]*src=[^>]*><\/script>\s*/g, '').replace(/<link[^>]*(stylesheet|icon|manifest)[^>]*>\s*/g, '');
html = html.replace('</head>', () => `<style>${css}</style></head>`).replace('</body>', () => `<script type="module">${js.replaceAll('</script', '<\\/script')}</script></body>`);
await writeFile(`${dir}/${out}`, html); console.log(`${dir}/${out}`, (html.length / 1e6).toFixed(2), 'MB');
