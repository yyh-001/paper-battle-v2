// 静态资源内嵌到单个 HTML，双击即可在 file:// 运行，无需安装运行时。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(resolve(root, file), 'utf8')
const media = { '.webp':'image/webp', '.svg':'image/svg+xml', '.mp3':'audio/mpeg', '.ttf':'font/ttf' }
const url = file => 'data:' + media[extname(file)] + ';base64,' + readFileSync(resolve(root,file)).toString('base64')

const assets = {}
for (const entry of readdirSync(resolve(root,'assets'), { recursive:true })) {
  const file = 'assets/' + entry.replaceAll('\\','/')
  if (!media[extname(file)] || /\/(vo_|ui\/|hero\d|bust)/.test(file)) continue
  assets[file] = url(file)
}

// 通过内联的原生模块保留每个文件的词法作用域。以依赖顺序注册，避免 file:// 跨源加载。
const modules = ['data','engine','guide','expedition','vfx','audio','net','drag','scenes','main']
const registry = {}
function register(name) {
  if (registry[name]) return
  const exports = []
  const js = read('src/' + name + '.js')
    .replace(/^import (\{[^}]*\}) from '\.\/(\w+)\.js'\s*$/gm, (_, symbols, dep) => {
      register(dep)
      return 'const ' + symbols + ' = modules.' + dep + '\n'
    })
    .replace(/^export \{([^}]+)\}/gm, (_, symbols) => {
      exports.push(symbols.trim())
      return ''
    })
    .replace(/^export (function|class|const) (\w+)/gm, (_, kind, symbol) => {
      exports.push(symbol)
      return kind + ' ' + symbol
    })
  if (/^(import|export) /m.test(js)) throw Error('未支持的模块语法 ' + name)
  registry[name] = 'modules.' + name + ' = (() => {\n' + js + '\nreturn {' + exports.join(',') + '}\n})()\n'
}
modules.forEach(register)
const script = 'globalThis.paperAssets=' + JSON.stringify(assets) + '\nconst modules = {}\n' + Object.values(registry).join('\n')
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => {
    const css = read(file).replace(/\.\.\/(assets\/ui\/[\w.]+)/g, (_, path) => url(path))
    return '<style>' + css + '</style>'
  })
  .replace('assets/ui/brand.webp', () => url('assets/ui/brand.webp'))
  .replace('<script type="module" src="src/main.js"></script>', () =>
    '<script type="module">' + script.replaceAll('</script>', '<\\/script>') + '</script>')
const target = resolve(process.argv[2] || '../PaperBattle-2.8.html')
writeFileSync(target, html)
console.log(target, (Buffer.byteLength(html)/1048576).toFixed(1) + ' MiB')
