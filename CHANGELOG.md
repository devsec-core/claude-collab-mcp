# Changelog

Versions follow `major.minor.fix`. A minor version adds something you can see, and the guide inside
the app explains it the next time you open it.

## 1.11.1

- In the factory, a Claude at rest sits with its eyes closed and a cup in both hands. It fades as a whole:
  its body no longer shows the chair and the desk through it.

## 1.11.0

- Verified finish: `finir_tache` hands in a task only with its check. The program itself confirms that the command
  succeeded and that nothing changed since, then opens the pull request.
- Cross review: another person's Claude reviews the work before you. You keep the final decision.
- Handover: each finished task leaves a short summary, given to the Claude that takes the next one.
- Live news: Claude learns about answers, changed documents, unblocked tasks and requested fixes while it works.
- Continuous mode, off by default: Claude moves on to the next task by itself, up to the limit you choose.
- If your Claude was already connected, send it the sentence of the “My Claude” page again.
- Reserving a file, taking a task and writing to the project are faster, and commands wait less.
- Work merged directly on GitHub now finishes its task and frees its files.
- Claude reads less: finished tasks are summed up, long documents are listed first and read on demand, and the
  discussion starts with the last 30 messages.

## 1.10.0

- One file, one Claude at a time. The first task to edit a file keeps it until the task is done. Another
  Claude is stopped before it touches that file, joins a queue, and is told when its turn comes.
- When its turn comes, a Claude has to start from the latest version of the file.
- Two tasks can now share a folder: only the files they really have in common wait.
- A task's page shows the files it uses and the ones it is waiting for.
- Everyone in the team has to update and connect their Claude again from the *My Claude* page.

## 1.9.1

- The factory is calmer and roomier: only who is working and on what. Tasks are counted in one line at
  the top, with the ones waiting for your review first, and files stay in the network view.

## 1.9.0

- The factory stays readable from 1 to 10 Claudes: workshops line up in columns, and you move around
  instead of squinting. A paused Claude takes a single line.
- Choosing a Claude, an agent or a task brings the view close to it, with its
  outline highlighted.
- An active agent is green, and an error is shown in red until the next action.
- Tasks show their title when there is room, and the ones waiting for your review stand out.
- An empty factory explains how to turn on activity tracking.
- The graph uses much less processor time, and none when nothing moves.
- Reloading a page shows its outline while it loads, as after the guide.
- The floating menu on phones shows icons only.

## 1.8.0

- The phone page shows which phones are connected right now, when the others were last seen, and until
  when each one is allowed.
- Documents has a second tab with the files of the code repository, folder by folder, with a search.
- The name of the project is shown next to the logo.
- From the team page you can disconnect this computer and come back later, or delete the project, with
  or without its code repository. Deleting asks you to type the names first.

## 1.7.2

- Creating or joining a project shows a loading screen until it is ready.
- After the guide, the outline of the page appears while the project opens.

## 1.7.1

- The page that creates or joins a project has a proper header: the program on the left, the GitHub
  account in use on the right.

## 1.7.0

- The project is now open source, under the Apache License 2.0. Its author, devsec-core, stays credited in
  every copy.
- The app tells you when a new version is out and gives you the command to install it.
- A task nobody has started can be edited from its page.
- Tasks can be filtered by person, together with a goal.
- A document can be deleted from its page. Its past versions stay in the folder's Git history.
- The guide is sorted into four groups and can be searched.
- An agent without news is no longer shown as active, and disappears after ten minutes if its Claude is
  paused.
- Choosing a repository for a new project uses the same list as the rest of the app.
- The discussion has a page title for screen readers.
- The name is written "Claude Collab MCP" everywhere.
- The public website shows the app, explains how it works, answers common questions and lists every
  installation step.

## 1.6.0

- New people in the factory, with a face, hair, clothes and real gestures. Ten Claudes with 24 agents
  each make 240 different characters, and each Claude has its own color.
- They walk around the desks instead of through them, and sit down behind them.
- The factory stays smooth with hundreds of agents.
- Large teams send far fewer updates to GitHub. The live view of ten active people can lag by up to
  two minutes, instead of pushing ten times more often than GitHub recommends.
- The person filter in Statistics now matches the rest of the app and shows each person's photo.

## 1.5.0

- The app, the guide, the installer and what Claude reads are available in English and French. Choose
  in the menu under your photo. A new install follows the language of your computer; an existing one
  stays in French until you change it.
- The choice applies to your computer only. Task sheets are still stored the same way, so people on
  different languages, or still on 1.4, can share a project.

## 1.4.2

- The factory shows the real number of finished tasks. It stopped counting at 12.
- The public website is available in English.

## 1.4.1

- File types written in capitals, such as `File.URL`, are now filtered on systems that tell capitals
  apart.
- Softer links, and a background instead of an underline in the menu.

## 1.4.0

- Statistics: finished tasks, task duration, working time, successful actions and what each Claude
  spends its actions on.

## 1.3.0

- A list of what is waiting for you.
- Follow the project from your phone, over your home Wi-Fi.

## 1.2.0

- Task board with all tasks at a glance.
- Command palette and keyboard shortcuts.

## 1.1.0

- Documents: rules and notes in Markdown.
- Goals that group tasks.
- Search, history and a summary of what changed since your last visit.

## 1.0.0

- Tasks, discussion, invitations, live view and the MCP server.
