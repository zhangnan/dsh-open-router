import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const css = fs.readFileSync('panel.css', 'utf8')
const src = execFileSync(
  'esbuild',
  ['--loader=jsx', '--jsx=transform', '--format=cjs'],
  {
    encoding: 'utf8',
    input:
      fs.readFileSync('panel.jsx', 'utf8') +
      '\n' +
      fs.readFileSync('trends.jsx', 'utf8'),
  },
)
fs.writeFileSync(
  'client.js',
  `window.__ModuleLoader__.load({id:"dsh-open-router",factory:require=>{const module={exports:{}};
${src}
const pluginEntry=module.exports.default;const apply=pluginEntry.apply;pluginEntry.apply=ctx=>{ctx.effect(()=>{const style=document.createElement('style');style.textContent=${JSON.stringify(css)};document.head.append(style);return ()=>style.remove()});apply(ctx)};return pluginEntry}})`,
)
