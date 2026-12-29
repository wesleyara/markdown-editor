// Distribui o editor desta POC (a fonte) para os projetos listados em sync.config.json.
//
//   npm run sync                      mostra o estado de todos os projetos, sem gravar nada
//   npm run sync -- localmd           o mesmo, só de um projeto
//   npm run sync -- localmd --apply   copia
//   npm run sync -- --check           como o primeiro, mas sai com erro se algo divergir (CI)
//
// Cada projeto guarda um `.sync.json` com o hash de cada arquivo copiado. Com ele dá para separar o
// que mudou aqui do que foi editado lá: edições locais nunca são sobrescritas sem `--force`.
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const MANIFEST = '.sync.json'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const { positionals, values: flags } = parseArgs({
  allowPositionals: true,
  options: {
    apply: { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
    config: { type: 'string', default: join(root, 'scripts/sync.config.json') },
    force: { type: 'boolean', default: false }
  }
})

const config = JSON.parse(readFileSync(flags.config, 'utf8'))
const source = resolve(root, config.source)
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16)

function list(dir, prefix = '') {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = prefix + entry.name
    if (config.exclude.includes(path) || path === MANIFEST) return []
    return entry.isDirectory() ? list(join(dir, entry.name), `${path}/`) : [path]
  }).sort()
}

/** Pacotes importados pelo editor que o projeto ainda não declara, com a versão usada aqui. */
function missingPackages(projectRoot) {
  const read = dir => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const ours = read(root).dependencies
  const theirs = read(projectRoot)
  const declared = { ...theirs.dependencies, ...theirs.devDependencies }
  const used = new Set()
  for (const file of list(source).filter(f => /\.(?:ts|vue|css)$/.test(f))) {
    const code = readFileSync(join(source, file), 'utf8')
    for (const [, id] of code.matchAll(/^(?:@?import|export)\b[^'"]*['"]([^.'"][^'"]*)['"]/gm)) {
      used.add(id.split('/').slice(0, id.startsWith('@') ? 2 : 1).join('/'))
    }
    for (const [, id] of code.matchAll(/\bimport\('([^.'][^']*)'\)/g)) used.add(id)
  }
  return [...used].filter(name => name !== 'vue' && ours[name] && !declared[name]).sort().map(name => `${name}@${ours[name]}`)
}

function compare(target) {
  const manifest = existsSync(join(target, MANIFEST)) ? JSON.parse(readFileSync(join(target, MANIFEST), 'utf8')).files : null
  const ours = list(source)
  const theirs = new Set(list(target))
  const result = { conflicts: [], extra: [], first: !manifest && theirs.size > 0, remove: [], same: [], write: [] }

  for (const file of ours) {
    const from = hash(join(source, file))
    const known = manifest?.[file]
    if (!theirs.has(file)) {
      // Apagado lá de propósito também é uma edição local.
      ;(known ? result.conflicts : result.write).push(file)
      continue
    }
    const to = hash(join(target, file))
    const editedThere = known ? to !== known.target : to !== from
    const changedHere = known ? from !== known.source : to !== from
    if (editedThere) result.conflicts.push(file)
    else (changedHere ? result.write : result.same).push(file)
  }
  for (const file of theirs) {
    if (ours.includes(file)) continue
    const known = manifest?.[file]
    if (!known) result.extra.push(file)
    else (hash(join(target, file)) === known.target ? result.remove : result.conflicts).push(file)
  }
  return result
}

function apply(name, options, target, diff) {
  const projectRoot = resolve(root, options.root)
  if (diff.conflicts.length && !flags.force) {
    console.log('  Nada foi copiado: há edições feitas no projeto. Traga-as para a POC ou use --force.')
    return false
  }
  const dirty = execSync(`git status --porcelain -- "${options.path}"`, { cwd: projectRoot, encoding: 'utf8' }).trim()
  // Com o manifesto e sem edições locais, o que está sem commit é a própria sincronização anterior.
  if (dirty && (diff.first || flags.force)) {
    console.log('  Nada foi copiado: a pasta do editor tem mudanças sem commit no projeto.')
    return false
  }

  const ours = new Set(list(source))
  const forced = flags.force ? diff.conflicts : []
  const write = [...diff.write, ...forced.filter(f => ours.has(f))]
  for (const file of write) {
    mkdirSync(dirname(join(target, file)), { recursive: true })
    writeFileSync(join(target, file), readFileSync(join(source, file)))
  }
  for (const file of [...diff.remove, ...forced.filter(f => !ours.has(f))]) rmSync(join(target, file))

  // O lint de cada projeto pode ter outro estilo; o hash guardado é o do arquivo já formatado.
  const code = write.filter(f => /\.(?:ts|vue)$/.test(f))
  if (options.format && code.length) {
    try {
      execSync(`${options.format} ${code.map(f => `"${join(options.path, f)}"`).join(' ')}`, { cwd: projectRoot, stdio: 'pipe' })
    } catch (error) {
      console.log(`  O lint do projeto apontou problemas:\n${String(error.stdout).trim()}`)
    }
  }

  const files = Object.fromEntries([...ours].map(f => [f, { source: hash(join(source, f)), target: hash(join(target, f)) }]))
  writeFileSync(join(target, MANIFEST), `${JSON.stringify({ files }, null, 2)}\n`)
  console.log(`  ${name} atualizado: ${write.length} arquivos copiados.`)
  return true
}

const names = positionals.length ? positionals : Object.keys(config.targets)
let failed = false

for (const name of names) {
  const options = config.targets[name]
  if (!options) {
    console.error(`Projeto desconhecido: ${name}. Opções: ${Object.keys(config.targets).join(', ')}`)
    process.exit(2)
  }
  const projectRoot = resolve(root, options.root)
  const target = join(projectRoot, options.path)
  console.log(`\n${name}  ${target}`)
  if (!existsSync(projectRoot)) {
    console.log('  projeto não encontrado')
    failed = true
    continue
  }

  const diff = compare(target)
  const show = (label, files) => {
    if (!files.length) return
    console.log(`  ${label}: ${files.length}`)
    for (const file of files) console.log(`    ${file}`)
  }
  if (diff.first) console.log('  Primeira sincronização: arquivos diferentes aparecem como editados no projeto.')
  show('a copiar', diff.write)
  show('a remover', diff.remove)
  show('editados no projeto', diff.conflicts)
  show('só existem no projeto (mantidos)', diff.extra)
  if (!diff.write.length && !diff.remove.length && !diff.conflicts.length) console.log('  em dia')

  const missing = missingPackages(projectRoot)
  if (missing.length) console.log(`  dependências a instalar:\n    ${options.install} ${missing.join(' ')}`)

  if (flags.apply) failed = !apply(name, options, target, diff) || failed
  else if (diff.write.length || diff.remove.length || diff.conflicts.length || missing.length) failed ||= flags.check
}

process.exit(failed ? 1 : 0)
