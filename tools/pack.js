// Assemble a single-file copy from the same sources as the hosted app.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const destination = path.resolve(process.argv[2] || 'dist');
fs.mkdirSync(destination, {recursive: true});

const app = read('index.html')
  .replace('href="mark.svg"', 'href="data:image/svg+xml,' + encodeURIComponent(read('mark.svg')) + '"')
  .replace('src="mark.svg"', 'src="data:image/svg+xml,' + encodeURIComponent(read('mark.svg')) + '"')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>')
  .replace(/<script defer src="src\/[a-z]+\.js"><\/script>\s*/g, '')
  .replace('</body>', () => ['engine', 'patterns', 'app'].map(file =>
    '<script>\n' + read('src/' + file + '.js') + '</script>\n').join('') + '</body>');
if (app.includes('src="src/') || app.includes('href="style.css"')) {
  throw new Error('Unexpected external scripts or styles in offline build');
}
fs.writeFileSync(path.join(destination, 'Beatpress.html'), app);

require('../src/engine.js');
require('../src/patterns.js');
const { wave, preset } = globalThis.Beatpress;
fs.writeFileSync(path.join(destination, 'Midnight-Drive.wav'), Buffer.from(wave(preset(0), 80)));
console.log('Wrote Beatpress.html and Midnight-Drive.wav to ' + destination);
