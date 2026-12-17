# Project-AgentGCM

A NestJS CLI and local HTTP API for reading notes and generating study
questions with Ollama.

## Requirements

- Node.js 22.9 or later.
- Ollama installed and running.
- A model available in Ollama, such as `llama3.2:1b`.

Download a model:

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

The `start` and `start:api` scripts automatically load `.env` from the project
root when it exists. Environment variables already set in the shell take
precedence over values in `.env`. Local `.env` files are ignored by Git.

## Notes

Place `.md` or `.txt` files in the `annotations/` folder at the project root.
CLI commands accept only the file name, not a path.

Example:

```text
annotations/my-notes.md
```

## CLI

List available notes:

```sh
npm start -- list
```

Read a note:

```sh
npm start -- read my-notes.md
```

Generate questions:

```sh
npm start -- generate my-notes.md
```

The CLI reads the selected note, passes its text to `OllamaService`, and prints
the generated questions and their answers. Each selected pipeline block is sent
in its own Ollama request; its answer is the exact original block text.

### Pipeline fixtures

The `annotations/` folder includes files for manual pipeline checks:

- `teste-secoes.md` checks Markdown headings, paragraphs, and quoted content.
- `teste-texto.txt` checks ordinary text split into paragraphs.
- `teste-bom.txt` checks removal of a UTF-8 BOM; `teste-utf8-invalido.txt`
  checks rejection of invalid UTF-8.
- `teste-bloco-longo.txt` checks splitting a paragraph into bounded blocks;
  `teste-contexto-longo.txt` checks the 12,000-character model context cap.
- `teste-vazia.txt` and `teste-so-titulos.md` check empty or content-free notes.
- `teste-arquivo-limite.txt` is exactly 2 MiB and
  `teste-arquivo-acima-limite.txt` is one byte over the file limit.
- `teste-api-20000.txt` and `teste-api-20001.txt` contain exactly 20,000 and
  20,001 characters for the API text-size boundary.

For the API text-size boundary, use each file's content as the `text` field in
`POST /questions`. For file validations, send the filename as `annotationName`.
The invalid encoding and oversized file should be rejected before Ollama is
called. Avoid sending the exact-limit and long-context fixtures to a live model
unless you intend to exercise generation as well.

## HTTP API

Start the API:

```sh
npm run start:api
```

The API listens on `127.0.0.1:3000` by default. Set `PORT` in `.env` or the
environment to change the port. It is bound to the local machine and is not
accessible from other devices on the network. CORS is disabled.

Endpoints:

- `GET /annotations` — returns the filenames of `.md` and `.txt` notes in
  `annotations/`.
- `POST /questions` — generates questions from the supplied note text.

Example request body:

```json
{
  "text": "Photosynthesis converts light energy into chemical energy."
}
```

Send exactly one of `text` or `annotationName`. To process a file already in
`annotations/`, send its filename:

```json
{
  "annotationName": "my-notes.md"
}
```

The `text` field must be a non-empty string of at most 20,000 characters.
Selected files are limited to 2 MiB and must contain valid UTF-8. Empty files
are rejected. Both input paths use the same pipeline: Markdown headings define
sections, plain text is grouped by paragraphs, and content is divided into
blocks of at most 1,800 characters. The pipeline selects up to 20 blocks and
12,000 characters sampled across the document. The application sends each
selected block in a separate Ollama request, sequentially, and pairs the
generated question with that exact block as its literal answer. This prevents
the model from generating or selecting the answer, but can increase total
generation time. Each request has a 3-minute timeout.

The response contains a `questions` array followed by an `answers` array. Each
answer matches the question at the same index:

```json
{
  "questions": ["What does photosynthesis convert?"],
  "answers": ["Photosynthesis converts light energy into chemical energy."]
}
```

Rate limits are per IP address: 30 requests per minute by default and 5
requests per minute for `POST /questions`. Exceeding a limit returns HTTP
`429`. Limits are held in memory and reset when the API process restarts; they
are not shared between multiple API instances. The API currently has no
authentication; keep it local until authentication and per-user limits are
implemented.

## Ollama Configuration

Configure the model, API address, and generation parameters in `.env` or with
environment variables:

```dotenv
OLLAMA_MODEL=llama3.2:1b
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_TEMPERATURE=0.2
OLLAMA_TOP_P=0.9
OLLAMA_NUM_PREDICT=512
```

- `OLLAMA_MODEL` defaults to `llama3.2:1b`.
- `OLLAMA_URL` defaults to `http://127.0.0.1:11434`.
- `OLLAMA_TEMPERATURE` defaults to `0.2` and accepts values from `0` to `2`.
- `OLLAMA_TOP_P` defaults to `0.9` and accepts values greater than `0` and up
  to `1`.
- `OLLAMA_NUM_PREDICT` defaults to `512` and must be a positive integer.

Invalid parameter values cause an error. Requests to Ollama have a fixed
timeout of 3 minutes.
