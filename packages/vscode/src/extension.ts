import * as vscode from 'vscode';
import { fetchMarkdown, TreelocCliError } from './cli';
import { TreelocTreeProvider } from './treeProvider';
import { TreelocConfig } from './types';

function readConfig(): TreelocConfig {
  const cfg = vscode.workspace.getConfiguration('treeloc');
  return {
    binaryPath: cfg.get<string>('binaryPath', 'treeloc'),
    threshold: cfg.get<number>('threshold', 500),
    largeThreshold: cfg.get<number>('largeThreshold', 1000),
    showTokens: cfg.get<boolean>('showTokens', false),
    noDefaults: cfg.get<boolean>('noDefaults', false),
  };
}

export function activate(context: vscode.ExtensionContext): void {
  const provider = new TreelocTreeProvider(readConfig());

  const treeView = vscode.window.createTreeView('treeloc.treeView', {
    treeDataProvider: provider,
    showCollapseAll: true,
  });

  const refreshCmd = vscode.commands.registerCommand('treeloc.refresh', async () => {
    provider.updateConfig(readConfig());
    await provider.refresh();
  });

  const copyMarkdownCmd = vscode.commands.registerCommand('treeloc.copyMarkdown', async () => {
    const workspaceFolder = provider.getWorkspaceFolder();
    if (!workspaceFolder) {
      void vscode.window.showWarningMessage('Open a workspace folder before copying a treeloc report.');
      return;
    }

    try {
      const markdown = await fetchMarkdown(workspaceFolder.uri.fsPath, readConfig());
      await vscode.env.clipboard.writeText(markdown);
      void vscode.window.showInformationMessage('Copied treeloc Markdown report to clipboard.');
    } catch (err) {
      if (err instanceof TreelocCliError && err.code === 'ENOENT') {
        const action = await vscode.window.showErrorMessage(
          'The treeloc CLI was not found on your PATH.',
          'Install Instructions'
        );
        if (action === 'Install Instructions') {
          await vscode.env.openExternal(vscode.Uri.parse('https://treeloc.s54a.in'));
        }
        return;
      }

      const message = err instanceof Error ? err.message : String(err);
      void vscode.window.showErrorMessage(`Failed to generate Markdown report: ${message}`);
    }
  });

  const openFileCmd = vscode.commands.registerCommand(
    'treeloc.openFile',
    async (uri?: vscode.Uri) => {
      if (!uri) {
        return;
      }
      await vscode.commands.executeCommand('vscode.open', uri);
    }
  );

  const configWatcher = vscode.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration('treeloc')) {
      provider.updateConfig(readConfig());
      void provider.refresh();
    }
  });

  const workspaceWatcher = vscode.workspace.onDidChangeWorkspaceFolders(() => {
    void provider.refresh();
  });

  context.subscriptions.push(
    treeView,
    provider,
    refreshCmd,
    copyMarkdownCmd,
    openFileCmd,
    configWatcher,
    workspaceWatcher
  );

  void provider.refresh();
}

export function deactivate(): void {
  // All resources are disposed via context.subscriptions.
}
