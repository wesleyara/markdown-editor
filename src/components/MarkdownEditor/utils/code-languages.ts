/** Linguagens oferecidas no bloco de código. O `value` é o que vai para o markdown e precisa ser
 * entendido pelo highlight.js (preview) e pelo CodeMirror (edição). */
export interface CodeLanguage {
  value: string
  label: string
  /** Outros nomes aceitos na busca e reconhecidos em documentos existentes. */
  aliases?: string
}

export const CODE_LANGUAGES: CodeLanguage[] = [
  { value: 'bash', label: 'Bash', aliases: 'sh zsh shell terminal' },
  { value: 'c', label: 'C', aliases: 'h' },
  { value: 'csharp', label: 'C#', aliases: 'cs c# dotnet' },
  { value: 'cpp', label: 'C++', aliases: 'c++ cc hpp' },
  { value: 'css', label: 'CSS' },
  { value: 'dart', label: 'Dart', aliases: 'flutter' },
  { value: 'diff', label: 'Diff', aliases: 'patch' },
  { value: 'dockerfile', label: 'Dockerfile', aliases: 'docker' },
  { value: 'elixir', label: 'Elixir', aliases: 'ex exs' },
  { value: 'go', label: 'Go', aliases: 'golang' },
  { value: 'graphql', label: 'GraphQL', aliases: 'gql' },
  { value: 'html', label: 'HTML', aliases: 'xhtml' },
  { value: 'http', label: 'HTTP', aliases: 'https' },
  { value: 'ini', label: 'INI', aliases: 'env conf properties' },
  { value: 'java', label: 'Java', aliases: 'jsp' },
  { value: 'javascript', label: 'JavaScript', aliases: 'js mjs cjs node' },
  { value: 'json', label: 'JSON', aliases: 'jsonc json5' },
  { value: 'jsx', label: 'JSX', aliases: 'react' },
  { value: 'kotlin', label: 'Kotlin', aliases: 'kt kts' },
  { value: 'latex', label: 'LaTeX', aliases: 'tex' },
  { value: 'less', label: 'Less' },
  { value: 'lua', label: 'Lua' },
  { value: 'makefile', label: 'Makefile', aliases: 'make mk' },
  { value: 'markdown', label: 'Markdown', aliases: 'md' },
  { value: 'mermaid', label: 'Mermaid', aliases: 'diagrama diagram fluxograma flowchart' },
  { value: 'nginx', label: 'Nginx' },
  { value: 'objectivec', label: 'Objective-C', aliases: 'objc mm' },
  { value: 'perl', label: 'Perl', aliases: 'pl' },
  { value: 'php', label: 'PHP' },
  { value: 'powershell', label: 'PowerShell', aliases: 'ps ps1 pwsh' },
  { value: 'python', label: 'Python', aliases: 'py' },
  { value: 'r', label: 'R' },
  { value: 'ruby', label: 'Ruby', aliases: 'rb rails' },
  { value: 'rust', label: 'Rust', aliases: 'rs' },
  { value: 'scala', label: 'Scala' },
  { value: 'scss', label: 'SCSS', aliases: 'sass' },
  { value: 'sql', label: 'SQL', aliases: 'mysql postgres sqlite' },
  { value: 'swift', label: 'Swift' },
  { value: 'toml', label: 'TOML' },
  { value: 'tsx', label: 'TSX', aliases: 'react' },
  { value: 'typescript', label: 'TypeScript', aliases: 'ts mts cts' },
  { value: 'vue', label: 'Vue' },
  { value: 'xml', label: 'XML', aliases: 'svg xsd' },
  { value: 'yaml', label: 'YAML', aliases: 'yml' }
]

const PLAIN = new Set(['', 'plain', 'plaintext', 'text', 'txt'])
export const isPlainText = (value: string) => PLAIN.has(value.toLowerCase())

/** `ts` → TypeScript. Primeiro o nome exato; os apelidos podem se repetir (`react`). */
export function findCodeLanguage(value: string) {
  const name = value.toLowerCase()
  return CODE_LANGUAGES.find(l => l.value === name) ?? CODE_LANGUAGES.find(l => l.aliases?.split(' ').includes(name))
}
