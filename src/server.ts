import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { GithubClient } from "./tools/github.js";
import { safeRunCommand } from "./utils/terminal.js";
import { gitLogSinceUntil, getRepoName } from "./utils/git.js";
import { isGitRepository } from "./utils/terminal.js";

const server = new McpServer({
  name: "dsr",
  version: "1.0.0",
});


server.tool(
  "daily_status_report_github",
  "Generate a daily GitHub status report for a user across repositories",
  {
    author: z.string().describe("GitHub username to report on, e.g., 'octocat'"),
    repos: z
      .array(z.string())
      .min(1)
      .describe("List of repositories in 'owner/repo' format to include in the report"),
    since: z
      .string()
      .datetime()
      .optional()
      .describe("ISO datetime string for start of range. Defaults to 24h ago."),
    until: z
      .string()
      .datetime()
      .optional()
      .describe("ISO datetime string for end of range. Defaults to now."),
  },
  async ({ author, repos, since, until }) => {
    if (!process.env.GITHUB_TOKEN) {
      return {
        content: [
          {
            type: "text",
            text:
              "GITHUB_TOKEN is not set. Please set a GitHub Personal Access Token in the environment to use this tool.",
          },
        ],
      };
    }

    const now = new Date();
    const defaultSince = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const defaultUntil = now.toISOString();
    const useSince = since || defaultSince;
    const useUntil = until || defaultUntil;

    const repoObjs = repos
      .map((r) => r.trim())
      .filter(Boolean)
      .map((r) => {
        const [owner, repo] = r.split("/");
        if (!owner || !repo) {
          throw new Error(`Invalid repo format: ${r}. Expected 'owner/repo'.`);
        }
        return { owner, repo };
      });

    const gh = new GithubClient();
    const result = await gh.summarizeActivity({
      repos: repoObjs,
      author,
      since: useSince,
      until: useUntil,
    });

    return {
      content: [
        {
          type: "text",
          text: result.text,
        },
      ],
    };
  }
);

// Safe terminal command execution tool
server.tool(
  "run_terminal",
  "Run a safe, read-only terminal command (git only)",
  {
    cmd: z.literal("git").describe("Command to run (only git is allowed)"),
    args: z
      .array(z.string())
      .describe("Command arguments (only safe, read-only operations allowed)"),
    cwd: z
      .string()
      .describe("Working directory for the command")
      .optional(),
  },
  async ({ cmd, args, cwd }) => {
    try {
      const result = await safeRunCommand(cmd, args, { cwd });
      
      let statusText = "";
      if (result.truncated) {
        statusText += "\n[Output was truncated due to size limits]";
      }
      if (result.timedOut) {
        statusText += "\n[Command timed out]";
      }
      
      return {
        content: [
          {
            type: "text",
            text: `${result.stdout}${statusText}${result.stderr ? `\n\nErrors:\n${result.stderr}` : ""}`
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error: ${error.message}`
          },
        ],
      };
    }
  }
);

// Daily Status Report tool for local git repositories
server.tool(
  "daily_status_report_git_local",
  "Generate a daily status report from local git repositories",
  {
    author: z.string().describe("Git author name or email to filter commits by"),
    repoPaths: z
      .array(z.string())
      .min(1)
      .describe("List of absolute paths to local git repositories"),
    since: z
      .string()
      .datetime()
      .optional()
      .describe("ISO datetime string for start of range. Defaults to 24h ago."),
    until: z
      .string()
      .datetime()
      .optional()
      .describe("ISO datetime string for end of range. Defaults to now."),
  },
  async ({ author, repoPaths, since, until }) => {
    try {
      // Set default time range if not provided (last 24 hours)
      const now = new Date();
      const defaultSince = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      const defaultUntil = now.toISOString();
      const useSince = since || defaultSince;
      const useUntil = until || defaultUntil;
      
      // Process each repository
      const summary = [];
      let totalCommits = 0;
      let totalMerges = 0;
      
      for (const repoPath of repoPaths) {
        // Validate repo path
        const isRepo = await isGitRepository(repoPath);
        if (!isRepo) {
          summary.push(`Path is not a git repository: ${repoPath}`);
          continue;
        }
        
        // Get repo name
        const repoName = await getRepoName(repoPath);
        
        // Get commits
        const commits = await gitLogSinceUntil(repoPath, {
          author,
          since: useSince,
          until: useUntil,
          maxCount: 500,
        });
        
        // Count merges
        const merges = commits.filter(c => c.isMerge);
        
        totalCommits += commits.length;
        totalMerges += merges.length;
        
        // Format repo summary
        const repoSummary = [
          `Repo ${repoName} (${repoPath}):\n`,
          `- Commits: ${commits.length}`,
        ];
        
        // Add commit details (limited to 5)
        if (commits.length > 0) {
          repoSummary.push(commits
            .slice(0, 5)
            .map(c => `  - ${c.sha.slice(0, 7)} ${c.subject}`)
            .join('\n'));
        }
        
        // Add merge details
        repoSummary.push(`\n- Merges: ${merges.length}`);
        if (merges.length > 0) {
          repoSummary.push(merges
            .slice(0, 5)
            .map(c => `  - ${c.sha.slice(0, 7)} ${c.subject}`)
            .join('\n'));
        }
        
        summary.push(repoSummary.join('\n'));
      }
      
      // Format the overall report
      const header = `Git Daily Status Report for ${author} (${formatDateRange(useSince, useUntil)})`;
      const totals = `Totals: commits=${totalCommits}, merges=${totalMerges}`;
      const report = [header, totals, "", ...summary].join('\n\n');
      
      return {
        content: [
          {
            type: "text",
            text: report
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error generating report: ${error.message}`
          },
        ],
      };
    }
  }
);

function formatDateRange(since?: string, until?: string): string {
  if (!since && !until) return "all time";
  const from = since ? new Date(since).toISOString() : "(start)";
  const to = until ? new Date(until).toISOString() : "(now)";
  return `${from} -> ${to}`;
}

export { server };