# Project-AgentGCM

A NestJS CLI for reading local notes and generating study questions using a
model served by Ollama.

## Requirements

- Node.js 18 or later.
- Ollama installed and running.
- A model available in Ollama, such as `llama3.2:1b`.

Download the model once:

```sh
ollama pull llama3.2:1b
```

By default, the project connects to Ollama at `http://127.0.0.1:11434`.

## Installation

```sh
npm install
npm run build
```

## Notes

Place `.md` or `.txt` files in the `annotations/` folder at the project root.
Commands accept only the file name, not a path.

Example:

```text
annotations/my-notes.md
```

## Commands

List available notes:

```sh
npm start -- list
```

Read a note:

```sh
npm start -- read my-notes.md
```

Generate questions and an answer key:

```sh
OLLAMA_MODEL=llama3.2:1b npm start -- generate my-notes.md
```

The `generate` command sends excerpts from the note to the model. The model
phrases the questions and identifies the excerpt that answers each one; the
program builds the answer key from the original note text instead of asking
the model to invent or paraphrase answers.

Answers in the answer key are literal excerpts from the note. The model
generates the question wording, which is guided by the provided content but
should still be reviewed.

## Ollama Configuration

You can select a different model and API address with environment variables:

```sh
OLLAMA_MODEL=llama3.2:1b \
OLLAMA_URL=http://127.0.0.1:11434 \
npm start -- generate my-notes.md
```

`OLLAMA_MODEL` defaults to `llama3.2:1b`. `OLLAMA_URL` defaults to
`http://127.0.0.1:11434`.
