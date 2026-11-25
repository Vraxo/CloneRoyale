import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export interface AccountRecord {
  id: string;
  username: string;
  usernameKey: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: number;
}

export interface SessionRecord {
  tokenHash: string;
  accountId: string;
  createdAt: number;
  expiresAt: number;
}

export interface AccountDatabase {
  version: 1;
  accounts: AccountRecord[];
  sessions: SessionRecord[];
}

function emptyDatabase(): AccountDatabase {
  return { version: 1, accounts: [], sessions: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isAccountRecord(value: unknown): value is AccountRecord {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.id)
    && typeof value.username === "string"
    && /^[a-zA-Z0-9_]{3,20}$/.test(value.username)
    && value.usernameKey === value.username.toLowerCase()
    && typeof value.passwordSalt === "string"
    && /^[0-9a-f]{32}$/i.test(value.passwordSalt)
    && typeof value.passwordHash === "string"
    && /^[0-9a-f]{128}$/i.test(value.passwordHash)
    && isTimestamp(value.createdAt);
}

function isSessionRecord(value: unknown): value is SessionRecord {
  if (!isRecord(value)) return false;
  return typeof value.tokenHash === "string"
    && /^[0-9a-f]{64}$/i.test(value.tokenHash)
    && typeof value.accountId === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.accountId)
    && isTimestamp(value.createdAt)
    && isTimestamp(value.expiresAt)
    && value.expiresAt > value.createdAt;
}

function isDatabase(value: unknown): value is AccountDatabase {
  if (!isRecord(value) || value.version !== 1
    || !Array.isArray(value.accounts) || !Array.isArray(value.sessions)) return false;
  if (!value.accounts.every(isAccountRecord) || !value.sessions.every(isSessionRecord)) return false;
  const accounts = value.accounts as AccountRecord[];
  const sessions = value.sessions as SessionRecord[];
  const accountIds = new Set(accounts.map(account => account.id));
  const usernames = new Set(accounts.map(account => account.usernameKey));
  const sessionHashes = new Set(sessions.map(session => session.tokenHash));
  return accountIds.size === accounts.length
    && usernames.size === accounts.length
    && sessions.every(session => accountIds.has(session.accountId))
    && sessionHashes.size === sessions.length;
}

export function createAccountDatabase(filePath: string) {
  const path = resolve(filePath);
  let writeQueue: Promise<void> = Promise.resolve();

  async function load(): Promise<AccountDatabase> {
    try {
      const value: unknown = JSON.parse(await readFile(path, "utf8"));
      if (!isDatabase(value)) throw new Error("Account database has an unsupported or invalid format.");
      return value;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyDatabase();
      throw error;
    }
  }

  async function save(database: AccountDatabase): Promise<void> {
    await mkdir(dirname(path), { recursive: true });
    const temporary = path + "." + randomBytes(8).toString("hex") + ".tmp";
    await writeFile(temporary, JSON.stringify(database), { encoding: "utf8", flag: "wx", mode: 0o600 });
    await rename(temporary, path);
  }

  function update<T>(operation: (database: AccountDatabase) => Promise<T> | T): Promise<T> {
    const pending = writeQueue.then(async () => {
      const database = await load();
      const result = await operation(database);
      await save(database);
      return result;
    });
    writeQueue = pending.then(() => undefined, () => undefined);
    return pending;
  }

  return { load, update };
}
