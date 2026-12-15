# Project-AgentGCM

A NestJS CLI for reading local notes and generating study questions using a
model served by Ollama.

## Requirements

- Node.js 22.9 or later.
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
cp .env.example .env
```

The `start` script automatically loads `.env` from the project root when the
file exists. Environment variables already set in the shell take precedence
over values in `.env`.

## Notes

Place `.md` or `.txt` files in the `annotations/` folder at the project root.
Commands accept only the file name, not a path.

Example:

```text
annotations/my-notes.md
```

## Commands

Start the HTTP API:

```sh
npm run build
npm run start:api
```

The API listens on port `3000` by default (`PORT` changes it) and provides:

- `GET /annotations` — lists note filenames from `annotations/`.
- `POST /questions` — generates questions from supplied text. Send JSON such as
  `{"text":"A fotossíntese converte luz em energia química."}`. The response
  contains a `questions` array with each question and its literal answer.

The API allows cross-origin requests for mobile development. It currently has
no authentication; deploy it only in a trusted environment until authentication
and per-user usage limits are added.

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

You can configure the model, API address, and generation parameters in `.env`
or with environment variables:

```sh
OLLAMA_MODEL=llama3.2:1b \
OLLAMA_URL=http://127.0.0.1:11434 \
OLLAMA_TEMPERATURE=0.2 \
OLLAMA_TOP_P=0.9 \
OLLAMA_NUM_PREDICT=512 \
npm start -- generate my-notes.md
```

- `OLLAMA_MODEL` defaults to `llama3.2:1b`.
- `OLLAMA_URL` defaults to `http://127.0.0.1:11434`.
- `OLLAMA_TEMPERATURE` defaults to `0.2` and accepts values from `0` to `2`.
- `OLLAMA_TOP_P` defaults to `0.9` and accepts values greater than `0` and up
  to `1`.
- `OLLAMA_NUM_PREDICT` defaults to `512` and must be a positive integer.

Invalid parameter values cause the command to fail with an error.
Requests to Ollama have a fixed timeout of 3 minutes.
