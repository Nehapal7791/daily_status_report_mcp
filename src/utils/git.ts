import { safeRunCommand, isGitRepository } from './terminal.js';

export interface GitCommit {
  sha: string;
  timestamp: number;
  subject: string;
  isMerge: boolean;
}

export interface GitLogOptions {
  author?: string;
  since?: string;
  until?: string;
  maxCount?: number;
  noMerges?: boolean;
}

export async function gitLogSinceUntil(
  repoPath: string,
  options: GitLogOptions = {}
): Promise<GitCommit[]> {
  const isRepo = await isGitRepository(repoPath);
  if (!isRepo) {
    throw new Error(`Not a git repository: ${repoPath}`);
  }

  const args = ['log'];
  
  args.push('--pretty=format:%H|%ct|%s');
  
  if (options.since) {
    args.push(`--since=${options.since}`);
  }
  
  if (options.until) {
    args.push(`--until=${options.until}`);
  }
  
  if (options.author) {
    args.push(`--author=${options.author}`);
  }
  
  const maxCount = options.maxCount || 500;
  args.push(`--max-count=${maxCount}`);
  
  if (options.noMerges) {
    args.push('--no-merges');
  }
  
  const result = await safeRunCommand('git', args, { cwd: repoPath });
  
  if (result.exitCode !== 0) {
    throw new Error(`Git log failed: ${result.stderr}`);
  }
  return parseGitLogOutput(result.stdout);
}

export function parseGitLogOutput(output: string): GitCommit[] {
  if (!output.trim()) {
    return [];
  }
  return output
    .trim()
    .split('\n')
    .map(line => {
      const [sha, timestampStr, ...subjectParts] = line.split('|');
      const subject = subjectParts.join('|');
      const timestamp = parseInt(timestampStr, 10);
      const isMerge = subject.startsWith('Merge ');
      return {
        sha,
        timestamp,
        subject,
        isMerge
      };
    });
}

export async function gitStatus(repoPath: string): Promise<string> {
  const isRepo = await isGitRepository(repoPath);
  if (!isRepo) {
    throw new Error(`Not a git repository: ${repoPath}`);
  }
  const result = await safeRunCommand('git', ['status', '--short'], { cwd: repoPath });
  if (result.exitCode !== 0) {
    throw new Error(`Git status failed: ${result.stderr}`);
  }
  return result.stdout;
}

export async function getRepoName(repoPath: string): Promise<string> {
  try {
    const result = await safeRunCommand(
      'git', 
      ['rev-parse', '--show-toplevel'], 
      { cwd: repoPath }
    );
    
    if (result.exitCode === 0) {
      const parts = result.stdout.trim().split('/');
      return parts[parts.length - 1];
    }
  } catch (error) {
  }
  
  const parts = repoPath.split('/');
  return parts[parts.length - 1];
}
