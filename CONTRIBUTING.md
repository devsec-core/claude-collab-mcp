# Contributing

Thank you for your interest. Bug reports, ideas and code are all welcome.

- **Bugs:** open a [bug report](https://github.com/devsec-core/claude-collab-mcp/issues/new?template=bug.yml)
  with the steps, your version and your system.
- **Ideas:** open an [idea](https://github.com/devsec-core/claude-collab-mcp/issues/new?template=idea.yml).
  Start with the situation you are in, then the change you would like.
- **Questions and stories:** use
  [Discussions](https://github.com/devsec-core/claude-collab-mcp/discussions).
- **Vulnerabilities:** never in public. See [SECURITY.md](SECURITY.md).

## Pull requests

1. For anything bigger than a small fix, open an issue first, so that nobody works for nothing.
2. Fork the repository, create a branch and keep the change to one subject.
3. Run `npm test` and `npm run types`. Add a test when you fix a bug or add a rule.
4. Every text shown to people exists in French in the code and in English in `lib/anglais.ts`. The type
   check fails if a translation is missing. If you only speak one of the two languages, say so in the pull
   request.
5. Say what a person will see or be able to do after your change.

devsec-core reviews every pull request and decides what goes in.

By sending a contribution, you agree that it is distributed under the project's
[Apache License 2.0](LICENSE), as its section 5 describes. You keep the copyright on what you wrote.

## Before you post

- Remove private information from screenshots and logs: project names, file paths, keys.
- Search the existing issues first, and add your case to one that matches.
- Write in English or French.
