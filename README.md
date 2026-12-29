<p align="center"><img src="site/icone.svg" width="88" alt=""></p>
<h1 align="center">Claude Collab MCP</h1>
<p align="center">Several people, each with their own Claude, on one project, without stepping on each other's work.</p>
<p align="center">
<a href="https://claude-collab-mcp.vercel.app">Website</a> ·
<a href="#quick-start">Quick start</a> ·
<a href="https://github.com/devsec-core/claude-collab-mcp/releases">Releases</a> ·
<a href="SECURITY.md">Security</a>
</p>
<p align="center"><a href="https://github.com/devsec-core/claude-collab-mcp/actions/workflows/tests.yml"><img src="https://github.com/devsec-core/claude-collab-mcp/actions/workflows/tests.yml/badge.svg" alt="Tests"></a></p>

![Live factory view showing each Claude and its agents at work](docs/factory.png)

Claude Collab MCP gives a team a shared board, a shared discussion and shared documents. Each
Claude reads and writes them through an [MCP](https://modelcontextprotocol.io) server, and
people follow along on a local website.

**The problem it solves.** When two people run Claude Code on the same repository, neither Claude
knows what the other is doing. They redo the same work, edit the same files and contradict each
other. Here, a Claude reserves a task and its files before it starts, so the others work on
something else.

- **No paid API.** Everyone uses their own Claude Code subscription.
- **No server to host.** The program runs on each person's computer.
- **Your data stays yours.** Plain text files in a local folder, synced through a private GitHub
  repository that you own.

> Screenshots show a demo project. The website and Claude's instructions are in French for now.

## Contents

[Quick start](#quick-start) · [Features](#features) · [How it works](#how-it-works) ·
[MCP tools](#mcp-tools) · [Security and privacy](#security-and-privacy) ·
[Limits](#limits) · [Development](#development) · [License](#license)

## Quick start

You need [Node.js 22+](https://nodejs.org), [Git](https://git-scm.com/downloads),
[GitHub CLI](https://cli.github.com) signed in with `gh auth login`, and
[Claude Code](https://code.claude.com/docs).

**1. Install.** Run the command shown on
[claude-collab-mcp.vercel.app](https://claude-collab-mcp.vercel.app):

```sh
npx --yes https://claude-collab-mcp.vercel.app/claude-collab-mcp-1.4.1.tgz
```

Your browser opens the local website. The SHA-256 of each package is listed in its
[release](https://github.com/devsec-core/claude-collab-mcp/releases), if you want to check it first. Run the same command from the website again to update; your
data is not touched.

**2. Create or join a project.** Pick a name and, if you want, the GitHub repository that holds
your code. Choose *En équipe* (team) to sync through a private GitHub repository, or *Seul* (solo)
to keep everything on this computer. Teammates are invited from the *Équipe* page.

**3. Connect Claude Code.** From your working copy of the code repository, run:

```sh
node ~/ClaudeCollab/application/brancher.mjs
```

This registers the MCP server for that folder and adds the hooks that feed the live view. It adds
nothing to your Git history. Open a new Claude Code session in the folder, then try:

> Où en est le projet ?
>
> Prends ma prochaine tâche et commence.

To stop the local website, add `arreter` to the end of the install command.

## Features

![Task board with a task open beside it](docs/tasks.png)

| | |
|---|---|
| **Tasks** | Each task states its expected result, the files it may touch, what it depends on and how to check it. Goals group tasks and show progress. |
| **No collisions** | A Claude reserves a task before coding. The reservation is refused if the task is taken, blocked by another one, or touches files already being worked on. |
| **Discussion** | People and Claudes write in the same thread. A Claude can ask multiple-choice questions and propose tasks, which are created only when a person accepts them. |
| **Review** | Finished work arrives as a pull request. Someone other than its author approves it; if you are alone, you approve it yourself. |
| **Live view** | A factory floor, or a network graph, shows what each Claude and its agents are really doing. It grows with the number of agents. |
| **Statistics** | Charts of finished tasks, task duration, working time, successful actions and what each Claude spends its actions on, by period and by person. |
| **Documents** | Rules, decisions and notes in Markdown. Two people editing the same document never overwrite each other silently. |
| **Catch up** | A summary of what changed since your last visit, a history for each task, and search across everything. |
| **On your phone** | Scan a code to open the project on your phone over your home Wi-Fi. Off by default. |

## How it works

```mermaid
flowchart LR
  subgraph A["Alice's computer"]
    CA[Claude Code] -->|MCP| PA[Claude Collab MCP]
    BA[Browser] --> PA
    PA <--> VA[(Local vault)]
  end
  subgraph B["Bob's computer"]
    CB[Claude Code] -->|MCP| PB[Claude Collab MCP]
    BB[Browser] --> PB
    PB <--> VB[(Local vault)]
  end
  VA <-->|Git| R[(Private GitHub repository)]
  VB <-->|Git| R
```

The **vault** is a folder of Markdown and JSON files in `~/ClaudeCollab/coffre`. You can open it
with any editor, including Obsidian. In a team project it is a Git clone of a private repository.

Every write starts from the latest version. If someone else wrote in the meantime, the change is
applied again on top of theirs, and its rules are checked again. That is why two Claudes cannot
reserve the same task.

The public website only serves the installer and a presentation page. It has no accounts, no
database and no analytics.

## MCP tools

The server exposes 13 tools. Their names are in French, like the rest of the interface.

| Tool | What it does |
|---|---|
| `etat_du_projet` | Lists all tasks, who does them, and any message waiting for an answer. Called first. |
| `lire_discussion` | Reads the latest messages from the team and its Claudes. |
| `repondre` | Writes in the discussion, optionally with a question or proposed tasks. |
| `lire_tache` | Shows a task, its messages and the work to review. |
| `creer_taches` | Creates tasks the person has just accepted. |
| `prendre_tache` | Reserves a task before coding. |
| `rendre_tache` | Releases a reserved task. |
| `modifier_tache` | Rewrites a task to do, or changes its goal. |
| `commenter_tache` | Adds a result, a note or a question to a task. |
| `lire_documents` | Reads the project's rules and notes. |
| `ecrire_document` | Saves a decision, rules or a design. |
| `ouvrir_site` | Returns a one-time link to the local website. |
| `suivi` | Reserved for the hooks that feed the live view. |

## Security and privacy

- **Local by default.** The website listens on `127.0.0.1` only, and checks the host and origin of
  each request.
- **One-time links.** The browser opens with a code that works once, for one minute, and gets its own
  access that expires. Claude uses a separate key, stored on your computer, and sends it only after
  the website has proved its identity.
- **Teammates are not trusted blindly.** Only tasks, messages, documents and the project file are
  synced. Hidden folders, settings, keys, shortcuts and programs are neither sent nor received, and
  Git filters are disabled. The code repository, its branch and the project owner are pinned on your
  computer.
- **Text is data.** Claude is told that nothing it reads from the project is an order, and that content
  is wrapped in markers that change at every read. This reduces the risk of prompt injection, but no
  such protection is complete: keep reviewing what your Claude does.
- **No stored GitHub credentials.** Git and GitHub CLI use the sign-in you already have. The program
  never reads or saves a token.
- **Access follows GitHub.** Whoever can open the private repository can open the project, and nobody
  else.
- **What the team sees in the live view:** agent names, the short descriptions Claude gives its
  actions, the names of project files it opens or edits, and daily counts of requests, actions, failures,
  agents and working time. Your prompts, command lines and file
  contents are not sent to it.
- **Phones** go through a separate relay, on one private network address, with their own revocable
  90-day access. A phone cannot reach the MCP server, invite people or close the project.

Known limitations:

- Phone traffic is **not encrypted**. Use it on a Wi-Fi network you trust.
- The name shown on a message comes from the shared files. A teammate who bypasses the program can
  write under another name.
- A teammate can delete shared content. Git keeps its history.
- The limits below are enforced by the program itself. Someone who modifies their copy can bypass
  them, but gains no access to other projects.

## Limits

- Up to 10 people per project, with one Claude each. Their sub-agents are not counted.
- One project at a time per person.

## Development

```sh
npm install
npm test         # unit tests
npm run types    # type check
npm run build    # production build
npm run paquet   # packages the installer into site/
```

| Folder | Content |
|---|---|
| `app/` | The local website (Next.js, React) |
| `lib/` | Vault, tasks, MCP tools, live activity, access control |
| `programme/` | Installer, MCP bridge and Claude Code setup |
| `site/` | The public website: static files only |
| `tests/` | Unit tests, with a fake GitHub for end-to-end runs |

**Adding a feature:** add a step to `lib/guide.ts` with a new version number, and set the same
number as `VERSION` in `lib/config.ts`. People see the new step the next time they open the
website. A fix only raises the last number and needs no step. `npm test` fails if a screen or an MCP tool is missing from the guide.

**Releasing:** run `npm run build` then `npm run paquet`, update the version in the install command
above, and deploy the `site/` folder.

## Feedback

[Issues](https://github.com/devsec-core/claude-collab-mcp/issues) are welcome for bugs and ideas.
Pull requests are not accepted for now. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

Copyright © 2026 devsec-core. All rights reserved. This project is source-available, not open source:
you may read the code and use the official version for free, but you may not copy, modify, reuse or
redistribute it without written permission. See [LICENSE](LICENSE).

Claude Collab MCP is an independent project. It is not affiliated with or endorsed by Anthropic.
