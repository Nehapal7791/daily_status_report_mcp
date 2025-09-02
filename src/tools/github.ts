import { Octokit } from "octokit";

const githubClient = new Octokit({ auth: process.env.GITHUB_TOKEN });

export class GithubClient {
    gitHub = githubClient;

    async getRepoContents(owner: string, repo: string, path: string) {
        const response = await this.gitHub.rest.repos.getContent({
            owner,
            repo,
            path,
        });

        if (Array.isArray(response.data)) {
            throw new Error("Expected a file but got a directory");
        }

        if ("content" in response.data && response.data.content) {
            const content = Buffer.from(response.data.content, 'base64').toString('utf-8');
            return content;
        } else {
            throw new Error("File content is not available");
        }
    }

    async getCommitsByAuthor(params: {
        owner: string;
        repo: string;
        author: string;
        since?: string; // ISO string
        until?: string; // ISO string
    }) {
        const { owner, repo, author, since, until } = params;
        const response = await this.gitHub.rest.repos.listCommits({
            owner,
            repo,
            author,
            since,
            until,
            per_page: 100,
        });
        return response.data.map((c) => ({
            sha: c.sha,
            message: c.commit?.message || "",
            date: c.commit?.author?.date || "",
            url: c.html_url || "",
        }));
    }

    async getPullRequestsByAuthor(params: {
        owner: string;
        repo: string;
        author: string;
        since?: string; // ISO
        until?: string; // ISO
    }) {
        const { owner, repo, author, since, until } = params;
        const dateFilter = this.buildDateRangeQualifier("created", since, until);
        const q = [`type:pr`, `repo:${owner}/${repo}`, `author:${author}`, dateFilter]
            .filter(Boolean)
            .join(" ");
        const res = await this.gitHub.rest.search.issuesAndPullRequests({ q, per_page: 100 });
        return res.data.items.map((i) => ({
            number: i.number,
            title: i.title || "",
            state: i.state || "",
            url: i.html_url || "",
            created_at: i.created_at || "",
            closed_at: (i as any).closed_at || "",
            merged_at: (i as any).pull_request?.merged_at || (i as any).merged_at || undefined,
        }));
    }

    async getMergedPullRequestsByAuthor(params: {
        owner: string;
        repo: string;
        author: string;
        since?: string;
        until?: string;
    }) {
        const { owner, repo, author, since, until } = params;
        const dateFilter = this.buildDateRangeQualifier("merged", since, until);
        const q = [`type:pr`, `is:merged`, `repo:${owner}/${repo}`, `author:${author}`, dateFilter]
            .filter(Boolean)
            .join(" ");
        const res = await this.gitHub.rest.search.issuesAndPullRequests({ q, per_page: 100 });
        return res.data.items.map((i) => ({
            number: i.number,
            title: i.title || "",
            url: i.html_url || "",
            merged_at: (i as any).pull_request?.merged_at || (i as any).merged_at || undefined,
        }));
    }

    async getIssuesByAuthor(params: {
        owner: string;
        repo: string;
        author: string;
        since?: string;
        until?: string;
    }) {
        const { owner, repo, author, since, until } = params;
        const dateFilter = this.buildDateRangeQualifier("created", since, until);
        const q = [`type:issue`, `repo:${owner}/${repo}`, `author:${author}`, dateFilter]
            .filter(Boolean)
            .join(" ");
        const res = await this.gitHub.rest.search.issuesAndPullRequests({ q, per_page: 100 });
        return res.data.items.map((i) => ({
            number: i.number,
            title: i.title || "",
            state: i.state || "",
            url: i.html_url || "",
            created_at: i.created_at || "",
            closed_at: (i as any).closed_at || "",
        }));
    }

    async summarizeActivity(params: {
        repos: Array<{ owner: string; repo: string }>;
        author: string;
        since?: string;
        until?: string;
    }) {
        const { repos, author, since, until } = params;
        const summary: string[] = [];
        let totalCommits = 0;
        let totalPRsCreated = 0;
        let totalPRsMerged = 0;
        let totalIssues = 0;

        for (const r of repos) {
            const [commits, prsCreated, prsMerged, issues] = await Promise.all([
                this.getCommitsByAuthor({ ...r, author, since, until }),
                this.getPullRequestsByAuthor({ ...r, author, since, until }),
                this.getMergedPullRequestsByAuthor({ ...r, author, since, until }),
                this.getIssuesByAuthor({ ...r, author, since, until }),
            ]);

            totalCommits += commits.length;
            totalPRsCreated += prsCreated.length;
            totalPRsMerged += prsMerged.length;
            totalIssues += issues.length;

            summary.push(
                `Repo ${r.owner}/${r.repo}:\n` +
                `- Commits: ${commits.length}` + (commits.length ? `\n  - ${commits.slice(0, 5).map(c => `#${c.sha.slice(0,7)} ${c.message.split('\n')[0]}`).join("\n  - ")}` : "") +
                `\n- PRs Created: ${prsCreated.length}` + (prsCreated.length ? `\n  - ${prsCreated.slice(0, 5).map(p => `#${p.number} ${p.title}`).join("\n  - ")}` : "") +
                `\n- PRs Merged: ${prsMerged.length}` + (prsMerged.length ? `\n  - ${prsMerged.slice(0, 5).map(p => `#${p.number} ${p.title}`).join("\n  - ")}` : "") +
                `\n- Issues Opened: ${issues.length}` + (issues.length ? `\n  - ${issues.slice(0, 5).map(i => `#${i.number} ${i.title}`).join("\n  - ")}` : "") +
                `\n`
            );
        }

        const header = `GitHub Daily Status Report for @${author} (${this.formatDateRange(since, until)})`;
        const totals = `Totals: commits=${totalCommits}, prs_created=${totalPRsCreated}, prs_merged=${totalPRsMerged}, issues=${totalIssues}`;

        return {
            text: [header, totals, "", ...summary].join("\n"),
            totals: { totalCommits, totalPRsCreated, totalPRsMerged, totalIssues },
        };
    }

    private buildDateRangeQualifier(field: "created" | "merged", since?: string, until?: string) {
        if (!since && !until) return "";
        const from = since ? this.toDateOnly(since) : "*";
        const to = until ? this.toDateOnly(until) : "*";
        return `${field}:${from}..${to}`;
    }

    private toDateOnly(iso: string) {
            return new Date(iso).toISOString().slice(0, 10);
    }

    private formatDateRange(since?: string, until?: string) {
        if (!since && !until) return "all time";
        const from = since ? new Date(since).toISOString() : "(start)";
        const to = until ? new Date(until).toISOString() : "(now)";
        return `${from} -> ${to}`;
    }
}