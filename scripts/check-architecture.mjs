import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

const roots = [
  {
    path: "src/game",
    allowedImports: ["src/game", "src/cards"]
  },
  {
    path: "src/cards",
    allowedImports: ["src/cards", "src/game/types"]
  }
];

const forbiddenGlobals = new Set([
  "window",
  "document",
  "localStorage",
  "sessionStorage",
  "navigator",
  "WebSocket",
  "AudioContext",
  "webkitAudioContext",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "ResizeObserver",
  "fetch",
  "XMLHttpRequest",
  "Worker",
  "globalThis",
  "process",
  "Buffer",
  "setTimeout",
  "setInterval",
  "clearTimeout",
  "clearInterval"
]);

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await sourceFiles(file));
    } else if (entry.isFile() && /\.tsx?$/.test(entry.name)) {
      files.push(file);
    }
  }

  return files;
}

function projectPath(file) {
  return path.relative(process.cwd(), file).split(path.sep).join("/");
}

function isWithin(target, root) {
  return target === root || target.startsWith(root + "/");
}

function isAllowedImport(sourcePath, specifier, allowedRoots) {
  if (!specifier.startsWith(".")) return false;

  const target = path.posix.normalize(
    path.posix.join(path.posix.dirname(sourcePath), specifier)
  ).replace(/\.(?:[cm]?[jt]sx?)$/, "");

  return allowedRoots.some(root => isWithin(target, root));
}

function isDeclarationName(node) {
  const parent = node.parent;

  return (
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.name === node) ||
    (ts.isPropertyDeclaration(parent) && parent.name === node) ||
    (ts.isPropertySignature(parent) && parent.name === node) ||
    (ts.isMethodDeclaration(parent) && parent.name === node) ||
    (ts.isMethodSignature(parent) && parent.name === node) ||
    (ts.isVariableDeclaration(parent) && parent.name === node) ||
    (ts.isParameter(parent) && parent.name === node) ||
    (ts.isFunctionDeclaration(parent) && parent.name === node) ||
    (ts.isClassDeclaration(parent) && parent.name === node) ||
    (ts.isInterfaceDeclaration(parent) && parent.name === node) ||
    (ts.isTypeAliasDeclaration(parent) && parent.name === node) ||
    (ts.isEnumDeclaration(parent) && parent.name === node) ||
    (ts.isEnumMember(parent) && parent.name === node) ||
    (ts.isBindingElement(parent) && parent.name === node)
  );
}

function moduleSpecifier(node) {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isLiteralTypeNode(node) && ts.isStringLiteralLike(node.literal)) {
    return node.literal.text;
  }
  return null;
}

function checkFile(file, sourceText, allowedRoots, violations) {
  const sourcePath = projectPath(file);
  const source = ts.createSourceFile(
    file,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS
  );

  function report(node, message) {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    violations.push(`${sourcePath}:${line} ${message}`);
  }

  function visit(node) {
    let specifier = null;

    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      specifier = node.moduleSpecifier && moduleSpecifier(node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node)) {
      specifier = moduleSpecifier(node.argument);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0
    ) {
      specifier = moduleSpecifier(node.arguments[0]);
    }

    if (specifier !== null && !isAllowedImport(sourcePath, specifier, allowedRoots)) {
      report(node, `imports outside its allowed domain roots: "${specifier}"`);
    }

    if (
      ts.isIdentifier(node) &&
      forbiddenGlobals.has(node.text) &&
      !isDeclarationName(node)
    ) {
      report(node, `references forbidden host global "${node.text}"`);
    }

    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "require"
    ) {
      report(node, "uses require(); core modules must use explicit domain imports");
    }

    ts.forEachChild(node, visit);
  }

  visit(source);
}

async function main() {
  const violations = [];
  let checkedFiles = 0;

  for (const root of roots) {
    for (const file of await sourceFiles(root.path)) {
      checkedFiles++;
      checkFile(file, await readFile(file, "utf8"), root.allowedImports, violations);
    }
  }

  if (violations.length > 0) {
    console.error("Architecture boundary check failed:");
    for (const violation of violations) console.error(" - " + violation);
    process.exitCode = 1;
    return;
  }

  console.log(`Architecture boundaries passed (${checkedFiles} TypeScript files checked).`);
}

await main();
