import pg from "pg";

/** Throws unless the URL points at this computer. Guards everything that creates, drops or auto-migrates. */
export function assertLocal(connectionString: string): URL {
  const url = new URL(connectionString);
  // A `host` parameter would override the hostname checked here.
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.searchParams.has("host")) {
    throw new Error(`Refusing to continue: ${url.hostname} is not a local database.`);
  }
  return url;
}

export function databaseName(url: URL): string {
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!/^[a-z][a-z0-9_]*$/.test(name)) {
    throw new Error(`Use lower-case letters, digits and underscores in the database name: "${name}"`);
  }
  return name;
}

/** Runs one statement on the server's `postgres` database. */
export async function onServer(url: URL, statement: string, values: string[] = []) {
  const maintenance = new URL(url);
  maintenance.pathname = "/postgres";
  const client = new pg.Client({ connectionString: maintenance.href });
  await client.connect();
  try {
    return await client.query(statement, values);
  } finally {
    await client.end();
  }
}
