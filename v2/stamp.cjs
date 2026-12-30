const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const pages = ['v2/index.html', 'v2/ff/index.html', 'v2/ws/index.html',
  'v2/cal/index.html', 'v2/migrate.html', 'v2/uriba/index.html', 'v2/yosoku/index.html', 'v2/shomo/index.html'];

function stamp(html, page, readPart = file => fs.readFileSync(path.join(root, file))) {
  const scriptsAndComments = /(<!--[\s\S]*?-->)|(<script\b)([^>]*)(>[\s\S]*?<\/script\s*>)/gi;
  return html.replace(scriptsAndComments, (script, comment, opening, attributes, body) => {
    if (comment) return script;
    const stamped = attributes.replace(/(\s+src\s*=\s*)(["'])([^"']+)\2/i, (attr, prefix, quote, src) => {
      if (/^(?:[\w+.-]+:|\/\/|#)/.test(src)) return attr;
      const url = new URL(src, 'https://local.invalid/' + page);
      const file = decodeURIComponent(url.pathname.slice(1));
      if (!file.startsWith('v2/') && file !== 'autoupdate.js') return attr;

      const hash = createHash('sha1').update(readPart(file).toString('utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
      const pathname = src.split(/[?#]/, 1)[0];
      url.searchParams.set('v', hash);
      return prefix + quote + pathname + url.search + url.hash + quote;
    });
    return opening + stamped + body;
  });
}

function main(args) {
  const [mode, page] = args;
  if (mode === '--stdin' && args.length === 2 && pages.includes(page)) {
    process.stdout.write(stamp(fs.readFileSync(0, 'utf8'), page));
    return;
  }
  if (args.length && !(args.length === 1 && mode === '--check')) {
    throw new Error('使い方: node v2/stamp.cjs [--check]');
  }
  const changes = pages.map(page => {
    const file = path.join(root, page);
    const html = fs.readFileSync(file, 'utf8');
    return { page, file, html, stamped: stamp(html, page) };
  }).filter(({ html, stamped }) => html !== stamped);

  for (const { page, file, stamped } of changes) {
    if (mode === '--check') {
      console.error('部品の 印が 古いか 無い: ' + page);
      process.exitCode = 1;
    } else {
      fs.writeFileSync(file, stamped);
    }
  }
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { stamp };
