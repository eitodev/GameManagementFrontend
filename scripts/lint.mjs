import ts from 'typescript'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? files(path) : /\.tsx?$/.test(entry.name) ? [path] : []
  })
}
let issues = 0
for (const path of files('src')) {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
  function visit(node) {
    const rule = node.kind === ts.SyntaxKind.DebuggerStatement ? '避免 debugger' :
      node.kind === ts.SyntaxKind.AnyKeyword ? '避免明確使用 any' :
      ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.expression.getText(source) === 'console' ? '移除 console 呼叫' : ''
    if (rule) {
      const position = source.getLineAndCharacterOfPosition(node.getStart(source))
      process.stderr.write(path + ':' + (position.line + 1) + ':' + (position.character + 1) + ' ' + rule + '\n')
      issues++
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
}
if (issues) process.exitCode = 1
else process.stdout.write('前端基本程式碼檢查通過。\n')
