import { execFile } from 'node:child_process';
import { TreelocConfig, TreelocReport } from './types';

export type TreelocErrorCode = 'ENOENT' | 'EXEC_FAILED' | 'INVALID_JSON';

export class TreelocCliError extends Error {
  readonly code: TreelocErrorCode;

  constructor(code: TreelocErrorCode, message: string, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'TreelocCliError';
    this.code = code;
  }
}

const MAX_BUFFER_BYTES = 20 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

export function buildArgs(format: 'json' | 'md', config: TreelocConfig): string[] {
  const args = [
    '--format',
    format,
    '--threshold',
    String(config.threshold),
    '--large',
    String(config.largeThreshold),
  ];

  if (format === 'md') {
    args.push('--dir-totals');
  }

  if (config.showTokens) {
    args.push('--tokens');
  }

  if (config.noDefaults) {
    args.push('--no-defaults');
  }

  return args;
}

function runTreeloc(cwd: string, format: 'json' | 'md', config: TreelocConfig): Promise<string> {
  const binary = config.binaryPath.trim() || 'treeloc';
  const args = buildArgs(format, config);

  return new Promise<string>((resolve, reject) => {
    execFile(
      binary,
      args,
      {
        cwd,
        encoding: 'utf8',
        maxBuffer: MAX_BUFFER_BYTES,
        timeout: TIMEOUT_MS,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (error) {
          const errnoCode = (error as NodeJS.ErrnoException).code;
          if (errnoCode === 'ENOENT') {
            reject(
              new TreelocCliError(
                'ENOENT',
                `Could not find "${binary}". Install treeloc from https://treeloc.s54a.in or set treeloc.binaryPath.`,
                error
              )
            );
            return;
          }

          const detail = stderr.trim() || error.message;
          reject(new TreelocCliError('EXEC_FAILED', `treeloc failed: ${detail}`, error));
          return;
        }

        resolve(stdout);
      }
    );
  });
}

function isTreelocReport(value: unknown): value is TreelocReport {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.root === 'string' &&
    typeof candidate.total_files === 'number' &&
    typeof candidate.total_lines === 'number' &&
    Array.isArray(candidate.files) &&
    Array.isArray(candidate.languages)
  );
}

export async function fetchReport(cwd: string, config: TreelocConfig): Promise<TreelocReport> {
  const output = await runTreeloc(cwd, 'json', config);

  let parsed: unknown;
  try {
    parsed = JSON.parse(output);
  } catch (err) {
    throw new TreelocCliError('INVALID_JSON', 'treeloc returned invalid JSON output.', err);
  }

  if (!isTreelocReport(parsed)) {
    throw new TreelocCliError(
      'INVALID_JSON',
      'treeloc JSON output did not match the expected report schema.'
    );
  }

  return parsed;
}

export async function fetchMarkdown(cwd: string, config: TreelocConfig): Promise<string> {
  return runTreeloc(cwd, 'md', config);
}
