<p align="center"><img src="site/icone.svg" width="88" alt=""></p>
<h1 align="center">Claude Collab MCP</h1>
<p align="center"><b>Several people, each with their own Claude Code, on one project,<br>without stepping on each other's work.</b></p>
<p align="center">
<a href="https://github.com/devsec-core/claude-collab-mcp/actions/workflows/tests.yml"><img src="https://github.com/devsec-core/claude-collab-mcp/actions/workflows/tests.yml/badge.svg?branch=main" alt="Tests"></a>
<a href="https://github.com/devsec-core/claude-collab-mcp/releases/latest"><img src="https://img.shields.io/github/v/release/devsec-core/claude-collab-mcp" alt="Latest release"></a>
<img src="https://img.shields.io/badge/Node.js-22%2B-417e38" alt="Node.js 22 or later">
<img src="https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-555" alt="Windows, macOS and Linux">
<a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache_2.0-555" alt="License: Apache 2.0"></a>
</p>
<p align="center">
<a href="#quick-start">Quick start</a> ·
<a href="https://claude-collab-mcp.vercel.app/en/">Website</a> ·
<a href="#faq">FAQ</a> ·
<a href="https://github.com/devsec-core/claude-collab-mcp/discussions">Discussions</a> ·
<a href="CHANGELOG.md">Changelog</a>
</p>

![Live view: three Claudes and their agents at work, each in their own room](docs/demo.gif)

<p align="center"><sub>A demo project with simulated activity. In yours, each figure is a real agent, in the room of the Claude that started it.</sub></p>

When two people run Claude Code on the same repository, neither Claude knows what the other is
doing. They redo the same work, edit the same files and contradict each other.

Claude Collab MCP gives them one task board, one discussion and one set of documents, through an
[MCP](https://modelcontextprotocol.io) server. **A Claude reserves a task and its files before it
starts, so the others work on something else.** People follow along on a local website.

- **No paid API.** Everyone uses their own Claude Code subscription.
- **No server to host.** The program runs on each person's computer.
- **Your data stays yours.** Plain text files in a local folder, synced through a private GitHub
  repository that you own.
- **In English or French.** Each person picks their language. Teammates can use different ones on the
  same project.

## Contents

[Quick start](#quick-start) · [A typical day](#a-typical-day) · [Features](#features) ·
[How it compares](#how-it-compares) · [How it works](#how-it-works) · [MCP tools](#mcp-tools) ·
[Security and privacy](#security-and-privacy) · [Limits](#limits) · [FAQ](#faq) ·
[Development](#development) · [License](#license)

## Quick start

You need [Node.js 22+](https://nodejs.org), [Git](https://git-scm.com/downloads),
[GitHub CLI](https://cli.github.com) signed in with `gh auth login`, and
[Claude Code](https://code.claude.com/docs).

**1. Install.** Run the command shown on
[claude-collab-mcp.vercel.app](https://claude-collab-mcp.vercel.app/en/):

```sh
npx --yes https://github.com/devsec-core/claude-collab-mcp/releases/download/v1.11.1/claude-collab-mcp-1.11.1.tgz
```

Your browser opens the local website. The SHA-256 of each package is listed in its
[release](https://github.com/devsec-core/claude-collab-mcp/releases), if you want to check it first.

**2. Create or join a project.** Pick a name and, if you want, the GitHub repository that holds
your code. Choose *As a team* to sync through a private GitHub repository, or *On your own*
to keep everything on this computer. Teammates are invited from the *Team* page.

**3. Connect Claude Code.** From your working copy of the code repository, run:

```sh
node ~/ClaudeCollab/application/brancher.mjs
```

This registers the MCP server for that folder and adds the hooks that feed the live view. It adds
nothing to your Git history. Open a new Claude Code session in the folder, then try:

> Where is the project at?
>
> Take my next task and start.

The app tells you when a new version is out, and gives you the command to copy: your data is not touched. To stop the local
website, add `arreter` to the end of the install command.

## A typical day

1. Alice writes *"What should we build next?"* in the discussion.
2. Bob's Claude reads the project and proposes three tasks, each with its files and a way to check it.
3. Alice accepts them. Her Claude takes one, Bob's takes another. If both reach for the same task, the
   second one is refused. If both need the same file, the second one waits in a queue until the first
   task is done.
4. Each Claude works on its own branch and opens a pull request.
5. Alice's Claude reads Bob's pull request and gives its opinion. Alice decides, and approves it. Bob
   does the same for hers.

## Features

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/tasks-dark.png">
  <img src="docs/tasks.png" alt="Task board: goals with their progress, and tasks sorted by status">
</picture>

| | |
|---|---|
| **Tasks** | Each task states its expected result, the files it may touch, what it depends on and how to check it. Goals group tasks and show progress. Filter by person, and edit a task until someone starts it. |
| **No collisions** | A Claude reserves a task before coding. The reservation is refused if the task is taken, blocked by another one, or touches files already being worked on. If a file turns out to be busy along the way, the Claude waits in a queue until it is free. |
| **Checked work** | When the check is a command, the program makes sure it succeeded before the task is handed in. When no command can prove it, the Claude writes down what it observed, and the task page says so. |
| **Discussion** | People and Claudes write in the same thread. A Claude can ask multiple-choice questions and propose tasks, which are created only when a person accepts them. |
| **Review** | Finished work arrives as a pull request. Another person's Claude reads it first and gives its opinion. Someone other than its author approves it; if you are alone, you approve it yourself. |
| **Continuous mode** | Let your Claude chain 2, 3, 5 or 10 tasks: it fixes what it was asked to fix, reviews someone else's work, or takes your next task. It stops when there is nothing left to do or when a decision is yours. Off by default. |
| **Handover** | Each finished task leaves a note for the next one: what was decided and where things are. News from the team also reaches each Claude while it works. |
| **Live view** | A factory floor, or a network graph, shows what each Claude and its agents are really doing. It grows with the number of agents. |
| **Statistics** | Charts of finished tasks, task duration, working time, successful actions and what each Claude spends its actions on, by period and by person. |
| **Documents** | Rules, decisions and notes in Markdown. Two people editing the same document never overwrite each other silently. A deleted document stays in the Git history. A second tab browses the files of your code repository. |
| **Up to date** | The app checks GitHub twice a day and tells you when a new version is out. Nothing installs without you. |
| **Catch up** | A summary of what changed since your last visit, a history for each task, and search across everything. |
| **On your phone** | Scan a code to open the project on your phone over your home Wi-Fi. Off by default. The page shows which phones are connected. |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/statistics-dark.png">
  <img src="docs/statistics.png" alt="Statistics: finished tasks, working time, successful actions and what Claude spends its actions on">
</picture>

## How it compares

| | Best when | What is missing for a team |
|---|---|---|
| [Agent teams](https://code.claude.com/docs/en/agent-teams) in Claude Code | One person wants several agents on one job | A team belongs to one session, so a colleague's Claude cannot join it |
| [Git worktrees](https://code.claude.com/docs/en/worktrees) | You want separate copies of the code | Nobody knows who is doing what until the merge |
| GitHub issues | People plan the work | An assigned issue does not stop two Claudes from editing the same files |
| **Claude Collab MCP** | **Several people, each with their own Claude** | See the [limits](#limits) |

They work together: a Claude in this project can still use its own agents and worktrees.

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

The server exposes 18 tools. Their names are in French so that existing setups keep working.
Their descriptions and answers follow the language you chose.

| Tool | What it does |
|---|---|
| `etat_du_projet` | Lists all tasks, who does them, and any message waiting for an answer. Called first. |
| `lire_discussion` | Reads the latest messages from the team and its Claudes. |
| `repondre` | Writes in the discussion, optionally with a question or proposed tasks. |
| `lire_tache` | Shows a task, its messages and the work to review. |
| `creer_taches` | Creates tasks the person has just accepted. |
| `prendre_tache` | Reserves a task before coding. |
| `finir_tache` | Hands in a finished task with its confirmed check, opens the pull request and leaves a summary for the next Claude. |
| `relire_tache` | Reviews the work of another person's Claude. |
| `rendre_tache` | Releases a reserved task. |
| `modifier_tache` | Rewrites a task to do, or changes its goal. |
| `commenter_tache` | Adds a result, a note or a question to a task. |
| `lire_documents` | Reads the project's rules and notes. |
| `ecrire_document` | Saves a decision, rules or a design. |
| `ouvrir_site` | Returns a one-time link to the local website. |
| `attendre_fichier` | Waits for a file another task is using. |
| `rendre_fichier` | Gives back an unchanged file, or leaves its queue. |
| `garde` | Reserved for the hooks that keep each file to one task at a time. |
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
- **Update check.** Twice a day at most, the program asks GitHub for the number of the latest release, with
  your existing sign-in. It sends nothing about you or your project.
- **Access follows GitHub.** Whoever can open the private repository can open the project, and nobody
  else.
- **What the team sees in the live view:** agent names, the short descriptions Claude gives its
  actions, the names of project files it opens or edits, and daily counts of requests, actions, failures,
  agents and working time. Your prompts, command lines and file
  contents are not sent to it.
- **Phones** go through a separate relay, on one private network address, with their own revocable
  90-day access. A phone cannot reach the MCP server, invite people, or disconnect, close or delete the project.

Known limitations:

- Phone traffic is **not encrypted**. Use it on a Wi-Fi network you trust.
- The name shown on a message comes from the shared files. A teammate who bypasses the program can
  write under another name.
- A teammate can delete shared content. Git keeps its history.
- Only the person who created the project can delete it for good. The app asks for the exact names, and
  GitHub needs the `delete_repo` permission, which the app never requests on its own.
- The limits below are enforced by the program itself. Someone who modifies their copy can bypass
  them, but gains no access to other projects.

## Limits

- Up to 10 people per project, with one Claude each. Their sub-agents are not counted.
- One project at a time per person.

## FAQ

**Does it cost anything?** No. It uses the Claude Code subscription each person already has, and a
free private GitHub repository. Work done by Claude counts towards your usual usage limits.

**Can I use it alone?** Yes. Choose *On your own*: nothing leaves your computer, and you approve your own
work.

**Do I need a GitHub repository for my code?** No, but task branches and pull requests need one.

**Does it send my code anywhere?** Not through this program. It syncs tasks, messages, documents and
activity through your private repository. Your code goes where it already goes: your own repository
and Claude Code.

**What if a Claude reserves a task and stops?** Anyone in the project can release the task, as long as it has
no open pull request.

**Does it work with other AI tools?** It is built and tested for Claude Code only.

**How do I uninstall it?** Stop the local website, run
`claude mcp remove --scope local claude-collab-mcp` in your code folder, remove the hooks that name
`claude-collab-mcp` from its `.claude/settings.local.json`, then delete `~/ClaudeCollab`. That last
folder also holds your vault: if you work alone, copy `coffre` first, because it exists nowhere else.

**It does not start.** Run `node --version` (22 or later) and `gh auth status`, then read
`~/ClaudeCollab/journal.txt`. If that does not help, open a
[bug report](https://github.com/devsec-core/claude-collab-mcp/issues/new?template=bug.yml).

## Development

```sh
npm install
npm test         # unit tests
npm run types    # type check
npm run build    # production build
npm run paquet   # packages the installer into site/
```

Each push is tested on Linux and Windows. A weekly run on macOS is set up but has not completed yet: reports
from Mac users are welcome.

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

**Releasing:** the install command downloads the package from GitHub Releases, so the order matters.

1. Set the new version in `lib/config.ts` and `server.json`, and describe it in
   [CHANGELOG.md](CHANGELOG.md).
2. Run `npm test` and `npm run types`, then `npm run build` and `npm run paquet`. The last one also
   updates the version in the install commands.
3. Commit, push and wait for the tests to pass.
4. Create the GitHub release `vX.Y.Z` with `site/claude-collab-mcp-X.Y.Z.tgz` attached and its SHA-256
   in the notes. From this moment, people using the app are told about the new version.
5. Run the new install command in an empty folder.
6. Only then, deploy the `site/` folder. Before the release exists, its install command would fail.

## Feedback

If this is useful to you, a star helps other people find it. Questions and stories go in
[Discussions](https://github.com/devsec-core/claude-collab-mcp/discussions), bugs and ideas in
[Issues](https://github.com/devsec-core/claude-collab-mcp/issues). Pull requests are not accepted:
[CONTRIBUTING.md](CONTRIBUTING.md) says why. To report a vulnerability, see
[SECURITY.md](SECURITY.md).

## License

Copyright 2026 devsec-core. Open source under the [Apache License 2.0](LICENSE): you may use, modify
and share the code, including at work. If you distribute it, or something based on it, keep the
copyright and the [NOTICE](NOTICE) that names devsec-core as its author, and say what you changed. The
project's name and logo are not covered by the license.

Versions up to 1.6.0 were published under a more restrictive license.

Claude Collab MCP is an independent project. It is not affiliated with or endorsed by Anthropic.
