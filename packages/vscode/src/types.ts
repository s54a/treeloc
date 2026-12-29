export type FileSizeStatus = 'ok' | 'warn' | 'large';

export interface TreelocFileEntry {
  path: string;
  lines: number;
  language: string;
  size: FileSizeStatus;
  tokens?: number;
}

export interface TreelocLanguageSummary {
  language: string;
  files: number;
  lines: number;
  percent: number;
}

export interface TreelocReport {
  root: string;
  total_files: number;
  total_lines: number;
  total_tokens?: number;
  binary_files_skipped: number;
  warn_threshold: number;
  large_threshold: number;
  files: TreelocFileEntry[];
  languages: TreelocLanguageSummary[];
}

export interface TreelocConfig {
  binaryPath: string;
  threshold: number;
  largeThreshold: number;
  showTokens: boolean;
  noDefaults: boolean;
}
