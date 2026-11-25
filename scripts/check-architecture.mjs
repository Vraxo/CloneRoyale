import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

const roots = [
  { path: "src/game", allowed: ["src/game", "src/cards"] },
  { path: "src/cards", allowed: ["src/cards", "src/game/types"] }
];

const forbiddenGlobals = new Set([
  "window", "document", "localStorage", "sessionStorage", "navigator",
  "location", "WebSocket", "AudioContext", "webkitAudioContext",
  "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver",
  "fetch", "XMLHttpRequest", "Worker", "globalThis", "process", "Buffer",
  "performance", "crypto", "indexedDB", "setTimeout", "setInterval",
  "clearTimeout", "clearInterval"
]);

async function getSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await getSourceFiles(file));
    else if (entry.isFile() && /\.tsx?$/.test(entry.name)) files.push(file);
  }

  return files;
}

function relativePath(file) {
  return path.relative(process.cwd(), file).split(path.sep).join("/");
}

function isWithin(pathname, root) {
  return pathname === root || pathname.startsWith(root + "/");
}

function isAllowedImport(sourcePath, specifier, allowedRoots) {
  if (!specifier.startsWith(".")) return false;

  const target = path.posix.normalize(
    path.posix.join(path.posix.dirname(sourcePath), specifier)
  ).replace(/\.(?:[cm]?[jt]sx?)$/, "");

  return allowedRoots.some(root => isWithin(target, root));
}

function getModuleSpecifier(node) {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isLiteralTypeNode(node) && ts.isStringLiteralLike(node.literal)) {
    return node.literal.text;
  }
  return null;
}

function checkFile(file, sourceText, allowedRoots, violations) {
  const sourcePath = relativePath(file);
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
      specifier = node.moduleSpecifier && getModuleSpecifier(node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node)) {
      specifier = getModuleSpecifier(node.argument);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      specifier = node.arguments[0] && getModuleSpecifier(node.arguments[0]);
    }

    if (specifier !== null && !isAllowedImport(sourcePath, specifier, allowedRoots)) {
      report(node, `imports outside its allowed domain roots: "${specifier}"`);
    }

    if (
      ts.isIdentifier(node) &&
      forbiddenGlobals.has(node.text) &&
      !("name" in node.parent && node.parent.name === node)
    ) {
      report(node, `references forbidden host global "${node.text}"`);
    }

    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "require") {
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
    for (const file of await getSourceFiles(root.path)) {
      const source = await readFile(file, "utf8");
      checkFile(file, source, root.allowed, violations);
      checkedFiles++;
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
