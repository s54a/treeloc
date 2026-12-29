import * as path from 'node:path';
import * as vscode from 'vscode';
import { fetchReport, TreelocCliError } from './cli';
import { FileSizeStatus, TreelocConfig, TreelocFileEntry, TreelocReport } from './types';

interface SummaryNode {
  kind: 'summary';
  report: TreelocReport;
}

interface FolderNode {
  kind: 'folder';
  name: string;
  relativePath: string;
  lines: number;
  tokens: number;
  hasTokens: boolean;
  fileCount: number;
  folders: Map<string, FolderNode>;
  files: FileNode[];
}

interface FileNode {
  kind: 'file';
  name: string;
  uri: vscode.Uri;
  entry: TreelocFileEntry;
}

interface ErrorNode {
  kind: 'error';
  message: string;
}

export type TreelocTreeItem = SummaryNode | FolderNode | FileNode | ErrorNode;

const SIZE_LABELS: Record<FileSizeStatus, string> = {
  ok: 'ok',
  warn: 'getting long',
  large: 'consider splitting',
};

function formatLines(lines: number): string {
  return lines.toLocaleString('en-US');
}

function formatTokens(tokens: number): string {
  if (tokens < 1000) {
    return `~${tokens}`;
  }
  const value = tokens / 1000;
  return `~${value >= 10 ? Math.round(value) : value.toFixed(1)}k`;
}

function buildFolderTree(rootUri: vscode.Uri, files: TreelocFileEntry[]): FolderNode {
  const root: FolderNode = {
    kind: 'folder',
    name: '',
    relativePath: '',
    lines: 0,
    tokens: 0,
    hasTokens: false,
    fileCount: 0,
    folders: new Map(),
    files: [],
  };

  for (const entry of files) {
    const segments = entry.path.split(/[\\/]+/).filter(Boolean);
    if (segments.length === 0) {
      continue;
    }

    const fileName = segments[segments.length - 1];
    const dirSegments = segments.slice(0, -1);
    const hasEntryTokens = typeof entry.tokens === 'number';
    const entryTokens = entry.tokens ?? 0;

    let current = root;
    current.lines += entry.lines;
    current.fileCount += 1;
    if (hasEntryTokens) {
      current.tokens += entryTokens;
      current.hasTokens = true;
    }

    let currentRel = '';
    for (const seg of dirSegments) {
      currentRel = currentRel ? `${currentRel}/${seg}` : seg;
      let child = current.folders.get(seg);
      if (!child) {
        child = {
          kind: 'folder',
          name: seg,
          relativePath: currentRel,
          lines: 0,
          tokens: 0,
          hasTokens: false,
          fileCount: 0,
          folders: new Map(),
          files: [],
        };
        current.folders.set(seg, child);
      }

      child.lines += entry.lines;
      child.fileCount += 1;
      if (hasEntryTokens) {
        child.tokens += entryTokens;
        child.hasTokens = true;
      }

      current = child;
    }

    current.files.push({
      kind: 'file',
      name: fileName,
      uri: vscode.Uri.file(path.join(rootUri.fsPath, ...segments)),
      entry,
    });
  }

  return root;
}

export class TreelocTreeProvider implements vscode.TreeDataProvider<TreelocTreeItem> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<TreelocTreeItem | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private config: TreelocConfig;
  private report: TreelocReport | undefined;
  private rootFolder: FolderNode | undefined;
  private errorMessage: string | undefined;
  private refreshVersion = 0;

  constructor(config: TreelocConfig) {
    this.config = config;
  }

  updateConfig(config: TreelocConfig): void {
    this.config = config;
  }

  getWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
    return vscode.workspace.workspaceFolders?.[0];
  }

  async refresh(): Promise<void> {
    const version = ++this.refreshVersion;
    const workspaceFolder = this.getWorkspaceFolder();

    if (!workspaceFolder) {
      this.report = undefined;
      this.rootFolder = undefined;
      this.errorMessage = undefined;
      await Promise.all([
        vscode.commands.executeCommand('setContext', 'treeloc.noWorkspace', true),
        vscode.commands.executeCommand('setContext', 'treeloc.cliMissing', false),
      ]);
      this._onDidChangeTreeData.fire();
      return;
    }

    await vscode.commands.executeCommand('setContext', 'treeloc.noWorkspace', false);

    try {
      const report = await fetchReport(workspaceFolder.uri.fsPath, this.config);
      if (version !== this.refreshVersion) {
        return;
      }

      this.report = report;
      this.rootFolder = buildFolderTree(workspaceFolder.uri, report.files);
      this.errorMessage = undefined;
      await vscode.commands.executeCommand('setContext', 'treeloc.cliMissing', false);
    } catch (err) {
      if (version !== this.refreshVersion) {
        return;
      }

      this.report = undefined;
      this.rootFolder = undefined;

      if (err instanceof TreelocCliError && err.code === 'ENOENT') {
        this.errorMessage = undefined;
        await vscode.commands.executeCommand('setContext', 'treeloc.cliMissing', true);
      } else {
        this.errorMessage = err instanceof Error ? err.message : String(err);
        await vscode.commands.executeCommand('setContext', 'treeloc.cliMissing', false);
      }
    }

    this._onDidChangeTreeData.fire();
  }

  getChildren(element?: TreelocTreeItem): TreelocTreeItem[] {
    if (!element) {
      if (this.errorMessage) {
        return [{ kind: 'error', message: this.errorMessage }];
      }

      if (!this.report || !this.rootFolder) {
        return [];
      }

      const items: TreelocTreeItem[] = [{ kind: 'summary', report: this.report }];
      items.push(...this.sortedChildren(this.rootFolder));
      return items;
    }

    if (element.kind === 'folder') {
      return this.sortedChildren(element);
    }

    return [];
  }

  getTreeItem(element: TreelocTreeItem): vscode.TreeItem {
    switch (element.kind) {
      case 'summary':
        return this.createSummaryItem(element.report);
      case 'folder':
        return this.createFolderItem(element);
      case 'file':
        return this.createFileItem(element);
      case 'error':
        return this.createErrorItem(element.message);
    }
  }

  dispose(): void {
    this._onDidChangeTreeData.dispose();
  }

  private sortedChildren(folder: FolderNode): TreelocTreeItem[] {
    const folders = Array.from(folder.folders.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    const files = [...folder.files].sort((a, b) => a.name.localeCompare(b.name));
    return [...folders, ...files];
  }

  private createSummaryItem(report: TreelocReport): vscode.TreeItem {
    const parts = [
      `${formatLines(report.total_files)} files`,
      `${formatLines(report.total_lines)} lines`,
    ];

    if (this.config.showTokens && typeof report.total_tokens === 'number') {
      parts.push(`${formatTokens(report.total_tokens)} tokens`);
    }

    const item = new vscode.TreeItem(parts.join(' · '), vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon('graph');
    item.contextValue = 'treelocSummary';

    const topLangs = report.languages
      .slice(0, 3)
      .map((lang) => `${lang.language} ${lang.percent.toFixed(1)}%`)
      .join(' · ');
    if (topLangs) {
      item.description = topLangs;
    }

    const tooltip = new vscode.MarkdownString();
    tooltip.appendMarkdown(`**${report.root}**\n\n`);
    tooltip.appendMarkdown(`- Files: **${formatLines(report.total_files)}**\n`);
    tooltip.appendMarkdown(`- Lines: **${formatLines(report.total_lines)}**\n`);
    if (typeof report.total_tokens === 'number') {
      tooltip.appendMarkdown(`- Tokens: **~${formatLines(report.total_tokens)}**\n`);
    }
    tooltip.appendMarkdown(
      `- Thresholds: warn **${formatLines(report.warn_threshold)}** / large **${formatLines(report.large_threshold)}**\n`
    );
    if (report.binary_files_skipped > 0) {
      tooltip.appendMarkdown(`- Binary files skipped: **${report.binary_files_skipped}**\n`);
    }
    if (report.languages.length > 0) {
      tooltip.appendMarkdown('\n**Languages**\n\n');
      for (const lang of report.languages.slice(0, 8)) {
        tooltip.appendMarkdown(
          `- ${lang.language}: ${formatLines(lang.lines)} lines (${lang.percent.toFixed(1)}%, ${lang.files} ${lang.files === 1 ? 'file' : 'files'})\n`
        );
      }
    }
    item.tooltip = tooltip;

    return item;
  }

  private createFolderItem(folder: FolderNode): vscode.TreeItem {
    const item = new vscode.TreeItem(folder.name, vscode.TreeItemCollapsibleState.Collapsed);
    item.iconPath = vscode.ThemeIcon.Folder;
    item.contextValue = 'treelocFolder';

    const descParts = [formatLines(folder.lines)];
    if (this.config.showTokens && folder.hasTokens) {
      descParts.push(formatTokens(folder.tokens));
    }
    item.description = descParts.join(' · ');

    const tooltip = new vscode.MarkdownString();
    tooltip.appendMarkdown(`**${folder.relativePath}/**\n\n`);
    tooltip.appendMarkdown(`- Lines: **${formatLines(folder.lines)}**\n`);
    tooltip.appendMarkdown(`- Files: **${formatLines(folder.fileCount)}**\n`);
    if (this.config.showTokens && folder.hasTokens) {
      tooltip.appendMarkdown(`- Tokens: **~${formatLines(folder.tokens)}**\n`);
    }
    item.tooltip = tooltip;

    return item;
  }

  private createFileItem(file: FileNode): vscode.TreeItem {
    const { entry } = file;
    const item = new vscode.TreeItem(file.name, vscode.TreeItemCollapsibleState.None);
    item.contextValue = 'treelocFile';
    item.resourceUri = file.uri;
    item.command = {
      command: 'treeloc.openFile',
      title: 'Open File',
      arguments: [file.uri],
    };

    const descParts = [formatLines(entry.lines)];
    if (this.config.showTokens && typeof entry.tokens === 'number') {
      descParts.push(formatTokens(entry.tokens));
    }
    item.description = descParts.join(' · ');

    if (entry.size === 'large') {
      item.iconPath = new vscode.ThemeIcon(
        'circle-filled',
        new vscode.ThemeColor('errorForeground')
      );
    } else if (entry.size === 'warn') {
      item.iconPath = new vscode.ThemeIcon(
        'warning',
        new vscode.ThemeColor('editorWarning.foreground')
      );
    } else {
      item.iconPath = vscode.ThemeIcon.File;
    }

    const tooltip = new vscode.MarkdownString();
    tooltip.appendMarkdown(`**${entry.path}**\n\n`);
    tooltip.appendMarkdown(`- Language: **${entry.language}**\n`);
    tooltip.appendMarkdown(`- Lines: **${formatLines(entry.lines)}**\n`);
    if (typeof entry.tokens === 'number') {
      tooltip.appendMarkdown(`- Tokens: **~${formatLines(entry.tokens)}**\n`);
    }
    tooltip.appendMarkdown(`- Status: **${SIZE_LABELS[entry.size]}**`);
    item.tooltip = tooltip;

    return item;
  }

  private createErrorItem(message: string): vscode.TreeItem {
    const item = new vscode.TreeItem(message, vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('errorForeground'));
    item.tooltip = `${message}\n\nClick to retry.`;
    item.command = {
      command: 'treeloc.refresh',
      title: 'Retry',
    };
    return item;
  }
}
