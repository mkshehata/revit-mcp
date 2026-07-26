/**
 * Connection settings for reaching the Revit plugin's socket server.
 *
 * By default the MCP server talks to a Revit instance running on the same
 * machine (localhost:8080). Set the REVIT_HOST / REVIT_PORT environment
 * variables to point the server at a Revit instance running on another
 * machine — i.e. to remote-control Revit. The plugin already listens on all
 * network interfaces (TcpListener with IPAddress.Any), so enabling remote
 * control only requires telling the server where to connect.
 */

export const DEFAULT_REVIT_HOST = "localhost";
export const DEFAULT_REVIT_PORT = 8080;

export interface RevitConnectionConfig {
  host: string;
  port: number;
}

/**
 * Resolve the Revit connection target from the environment.
 *
 * @param env Environment to read from (defaults to process.env; injectable for tests).
 * @throws Error if REVIT_PORT is set but is not an integer in the range 1–65535.
 */
export function getRevitConnectionConfig(
  env: NodeJS.ProcessEnv = process.env
): RevitConnectionConfig {
  const host = env.REVIT_HOST?.trim() || DEFAULT_REVIT_HOST;
  const port = parseRevitPort(env.REVIT_PORT);

  return { host, port };
}

function parseRevitPort(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === "") {
    return DEFAULT_REVIT_PORT;
  }

  const port = Number(raw.trim());
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `Invalid REVIT_PORT "${raw}": expected an integer between 1 and 65535.`
    );
  }

  return port;
}
