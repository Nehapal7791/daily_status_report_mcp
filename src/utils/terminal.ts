import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';

const DEFAULT_TIMEOUT_MS = 8000; const DEFAULT_MAX_BYTES = 1024 * 1024; 
const ALLOWED_COMMANDS = {
  git: {
    allowed: ['log', 'show', 'status', 'rev-parse'],
    argPatterns: {
      log: [
        /^--since=\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(.\d+)?Z)?$/,
        /^--until=\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(.\d+)?Z)?$/,
        /^--author=.+$/,
        /^--pretty=format:.+$/,
        /^--max-count=\d+$/,
        /^--name-only$/,
        /^--oneline$/,
        /^--no-merges$/,
        /^--merges$/,
        /^--first-parent$/,
        /^-n\d+$/,
      ],
      show: [
        /^--name-only$/,
        /^--oneline$/,
        /^--pretty=format:.+$/,
        /^[0-9a-f]{7,40}$/,  // Git SHA
      ],
      status: [
        /^--short$/,
        /^--branch$/,
        /^--porcelain$/,
      ],
      'rev-parse': [
        /^--is-inside-work-tree$/,
        /^--show-toplevel$/,
        /^--git-dir$/,
      ],
    }
  }
};

export interface TerminalResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  truncated: boolean;
  timedOut: boolean;
}

export async function safeRunCommand(
  cmd: string,
  args: string[],
  options: {
    cwd?: string;
    timeoutMs?: number;
    maxBytes?: number;
  } = {}
): Promise<TerminalResult> {
  if (!ALLOWED_COMMANDS[cmd]) {
    throw new Error(`Command not allowed: ${cmd}`);
  }

  if (cmd === 'git' && args.length > 0) {
    const subcommand = args[0];
    if (!ALLOWED_COMMANDS.git.allowed.includes(subcommand)) {
      throw new Error(`Git subcommand not allowed: ${subcommand}`);
    }

    const patterns = ALLOWED_COMMANDS.git.argPatterns[subcommand] || [];
    for (let i = 1; i < args.length; i++) {
      const arg = args[i];
      const isValid = patterns.some(pattern => pattern.test(arg));
      if (!isValid) {
        throw new Error(`Argument not allowed for ${subcommand}: ${arg}`);
      }
    }
  }

  const cwd = options.cwd ? resolve(options.cwd) : process.cwd();
  if (!existsSync(cwd)) {
    throw new Error(`Directory does not exist: ${cwd}`);
  }

  const timeoutMs = options.timeoutMs || 
    parseInt(process.env.TERMINAL_TIMEOUT_MS || '', 10) || 
    DEFAULT_TIMEOUT_MS;
  
  const maxBytes = options.maxBytes || 
    parseInt(process.env.TERMINAL_MAX_BYTES || '', 10) || 
    DEFAULT_MAX_BYTES;

  return new Promise<TerminalResult>((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let truncated = false;
    let timedOut = false;
    let totalBytes = 0;

    const process = spawn(cmd, args, { cwd });
    
    const timeout = setTimeout(() => {
      timedOut = true;
      process.kill();
    }, timeoutMs);

    process.stdout.on('data', (data) => {
      const chunk = data.toString();
      totalBytes += chunk.length;
      
      if (totalBytes <= maxBytes) {
        stdout += chunk;
      } else {
        truncated = true;
        if (stdout.length < maxBytes) {
          stdout += chunk.slice(0, maxBytes - stdout.length);
        }
      }
    });

    process.stderr.on('data', (data) => {
      const chunk = data.toString();
      totalBytes += chunk.length;
      
      if (totalBytes <= maxBytes) {
        stderr += chunk;
      } else {
        truncated = true;
        if (stderr.length < maxBytes) {
          stderr += chunk.slice(0, maxBytes - stderr.length);
        }
      }
    });

    process.on('close', (exitCode) => {
      clearTimeout(timeout);
      
      if (timedOut) {
        stderr += '\nCommand timed out.';
      }
      
      if (truncated) {
        stderr += '\nOutput truncated due to size limit.';
      }
      
      resolve({
        stdout,
        stderr,
        exitCode: exitCode || 0,
        truncated,
        timedOut
      });
    });

    process.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

export async function isGitRepository(path: string): Promise<boolean> {
  try {
    const result = await safeRunCommand('git', ['rev-parse', '--is-inside-work-tree'], { cwd: path });
    return result.exitCode === 0 && result.stdout.trim() === 'true';
  } catch (error) {
    return false;
  }
}
