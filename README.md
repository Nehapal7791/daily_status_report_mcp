# Daily Status Report MCP Server

This is an MCP Server in TypeScript implementing tools for generating daily status reports from GitHub and local git repositories. It includes the following features: 

- **GitHub API Reports**: Generate daily status reports using the GitHub API for commits, PRs, and issues.
- **Local Git Reports**: Generate daily status reports from local git repositories using safe terminal commands.
- **Safe Terminal Command Execution**: Run whitelisted, read-only git commands safely.
- **Connect to Agent Builder**: Connect the MCP server to the Agent Builder for testing and debugging.
- **Debug SSE/STDIO in MCP Inspector**: Debug the MCP Server using the MCP Inspector.

## Get started with the Daily Status Report MCP Server

> **Prerequisites**
>
> To run the MCP Server in your local dev machine, you will need: [Node.js](https://nodejs.org/)

1. Open VS Code Debug panel. Select `Debug in Agent Builder` or press `F5` to start debugging the MCP server.
2. Use AI Toolkit Agent Builder to test the server. Server will be auto-connected to the Agent Builder.
3. Click `Run` to test the server with the prompt.

**Congratulations**! You have successfully run the Daily Status Report MCP Server in your local dev machine via Agent Builder as the MCP Client.
![DebugMCP](https://raw.githubusercontent.com/microsoft/windows-ai-studio-templates/refs/heads/dev/mcpServers/mcp_debug.gif)

## What's included in the template
| Folder / File| Contents                                     |
| ------------ | -------------------------------------------- |
| `.vscode`    | VSCode files for debugging                   |
| `.aitk`      | Configurations for AI Toolkit                |
| `src`        | The source code for the daily status report MCP server   |

## How to debug the Daily Status Report MCP Server

> Notes:
> - [MCP Inspector](https://github.com/modelcontextprotocol/inspector) is a visual developer tool for testing and debugging MCP servers.
> - All debugging modes support breakpoints, so you can add breakpoints to the tool implementation code.

| Debug Mode | Description | Steps to debug |
| ---------- | ----------- | --------------- |
| Agent Builder | Debug the MCP server in the Agent Builder via AI Toolkit. | 1. Open VS Code Debug panel. Select `Debug in Agent Builder` and press `F5` to start debugging the MCP server.<br>2. Use AI Toolkit Agent Builder to test the server. Server will be auto-connected to the Agent Builder.<br>3. Click `Run` to test the server with the prompt. |
| MCP Inspector for SSE | Debug the MCP server using the MCP Inspector. | 1. Open VS Code Debug panel. Select `Debug SSE in Inspector (Edge)` or `Debug SSE in Inspector (Chrome)`. Press F5 to start debugging.<br>2. When MCP Inspector launches in the browser, click the `Connect` button to connect this MCP server.<br>3. Then you can `List Tools`, select a tool, input parameters, and `Run Tool` to debug your server code.<br> |
| MCP Inspector for STDIO | Debug the MCP server using the MCP Inspector. | 1. Open VS Code Debug panel. Select `Debug STDIO in Inspector`. Press F5 to start debugging.<br>2. When MCP Inspector launches in your default browser, click the `Connect` button to connect this MCP server.<br>3. Then you can `List Tools`, select a tool, input parameters, and `Run Tool` to debug your server code.<br>4. Of course, you can add breakpoint to the tool implementation code. |

## Default Ports and customizations

| Debug Mode | Ports | Definitions | Customizations | Note |
| ---------- | ----- | ------------ | -------------- |-------------- |
| Agent Builder | 3001 | [tasks.json](.vscode/tasks.json) | Edit [launch.json](.vscode/launch.json), [tasks.json](.vscode/tasks.json), [index.ts](src/index.ts), [mcp.json](.aitk/mcp.json) to change ports and parameters. | N/A |
| MCP Inspector for SSE | 3001 (Server); 5173 and 3000 (Inspector) | [tasks.json](.vscode/tasks.json) | Edit [launch.json](.vscode/launch.json), [tasks.json](.vscode/tasks.json), [index.ts](src/index.ts), [mcp.json](.aitk/mcp.json) to change above ports.| N/A |
| MCP Inspector for STDIO | N/A | [launch.json](.vscode/launch.json) | N/A |   When launching debugging, it launches MCP Inspector with MCP settings pre-configured (default to `npm --silent run dev:stdio`). After clicking `Connect`, Inspector launches MCP server on STDIO, which is also auto-attached for debugging via VSCode. | 

## Available MCP Tools

### GitHub API Tools

#### `daily_status_report_github`
Generates a daily status report using the GitHub API.

**Parameters:**
- `author` (string): GitHub username to filter by
- `repos` (string[]): List of GitHub repositories in format 'owner/repo'
- `since` (string, optional): Start date in YYYY-MM-DD format (defaults to yesterday)
- `until` (string, optional): End date in YYYY-MM-DD format (defaults to today)

**Example:**
```json
{
  "author": "username",
  "repos": ["owner/repo1", "owner/repo2"],
  "since": "2023-10-01",
  "until": "2023-10-02"
}
```

### Local Git Tools

#### `daily_status_report_git_local`
Generates a daily status report from local git repositories using safe terminal commands.

**Parameters:**
- `author` (string): Git author name or email to filter by
- `repoPaths` (string[]): List of absolute paths to local git repositories
- `since` (string, optional): Start date in YYYY-MM-DD format (defaults to yesterday)
- `until` (string, optional): End date in YYYY-MM-DD format (defaults to today)

**Example:**
```json
{
  "author": "Your Name",
  "repoPaths": ["/absolute/path/to/repo1", "/absolute/path/to/repo2"],
  "since": "2023-10-01",
  "until": "2023-10-02"
}
```

#### `run_terminal`
Runs safe, whitelisted git commands in a specified repository.

**Parameters:**
- `command` (string): Git command to run (only read-only commands allowed)
- `args` (string[]): Command arguments
- `cwd` (string): Working directory (must be a valid git repository)

**Example:**
```json
{
  "command": "git",
  "args": ["log", "-n", "5", "--oneline"],
  "cwd": "/absolute/path/to/repo"
}
```

## Safety Notes

- Only read-only git commands are allowed (`log`, `show`, `status`, `rev-parse`).
- All commands are validated against a whitelist for safety.
- Commands have timeouts (default 8s) and output size limits (default 1MB).
- Working directories are validated to ensure they exist and are git repositories.
- No write or destructive commands are permitted.
- Environment variables can be used to configure timeouts and output limits:
  - `TERMINAL_TIMEOUT_MS`: Command timeout in milliseconds (default: 8000)
  - `TERMINAL_MAX_BYTES`: Maximum output size in bytes (default: 1048576)

## Environment Variables

- `GITHUB_TOKEN`: GitHub personal access token for API access
- `TERMINAL_TIMEOUT_MS`: Command timeout in milliseconds
- `TERMINAL_MAX_BYTES`: Maximum output size in bytes

## Feedback

If you have any feedback or suggestions, please open an issue on the GitHub repository.# daily_status_report_mcp
