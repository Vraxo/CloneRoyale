import { randomBytes } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";

/**
 * Writes a file by creating a uniquely named temporary sibling and renaming it
 * into place, so readers never observe a partially written file.
 */
export async function writeFileAtomic(
  path: string,
  content: string,
  options: { mode?: number } = {}
): Promise<void> {
  const temporary = path + "." + randomBytes(8).toString("hex") + ".tmp";
  await writeFile(temporary, content, { encoding: "utf8", flag: "wx", mode: options.mode });
  await rename(temporary, path);
}
