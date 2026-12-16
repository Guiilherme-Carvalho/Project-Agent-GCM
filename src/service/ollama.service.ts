import { Injectable } from '@nestjs/common';
import { AnnotationPipelineService } from './annotation-pipeline.service';

interface OllamaChatResponse {
  message: {
    content: string;
  };
}

interface GeneratedQuestion {
  question: string;
  sourceId: number;
}

interface ContextExcerpt {
  section: string;
  text: string;
}

export interface QuestionAnswer {
  question: string;
  answer: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readNumberEnv(
  name: string,
  defaultValue: number,
  isValid: (value: number) => boolean,
): number {
  const rawValue = process.env[name];
  if (rawValue === undefined) {
    return defaultValue;
  }

  const value = Number(rawValue);
  if (
    rawValue.trim() === '' ||
    !Number.isFinite(value) ||
    !isValid(value)
  ) {
    throw new Error(`A variável de ambiente ${name} tem um valor inválido.`);
  }

  return value;
}

function extractExcerpts(
  chunks: { section: string; text: string }[],
): ContextExcerpt[] {
  return chunks.flatMap(({ section, text }) =>
    (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [])
      .map((sentence) => sentence.trim())
      .filter(Boolean)
      .map((sentence) => ({ section, text: sentence })),
  );
}

function selectContext(excerpts: ContextExcerpt[]): ContextExcerpt[] {
  const maxContextCharacters = 12_000;
  const maxExcerptCount = 20;
  const size = (excerpt: ContextExcerpt) => excerpt.section.length + excerpt.text.length + 12;
  const total = excerpts.reduce((sum, excerpt) => sum + size(excerpt), 0);
  if (total <= maxContextCharacters) return excerpts;

  for (let count = Math.min(maxExcerptCount, excerpts.length); count >= 1; count -= 1) {
    const selectedIndexes = new Set<number>();
    for (let index = 0; index < count; index += 1) {
      selectedIndexes.add(
        count === 1
          ? Math.floor((excerpts.length - 1) / 2)
          : Math.round((index * (excerpts.length - 1)) / (count - 1)),
      );
    }
    const selected = [...selectedIndexes].sort((left, right) => left - right)
      .map((index) => excerpts[index]);
    if (selected.reduce((sum, excerpt) => sum + size(excerpt), 0) <= maxContextCharacters) {
      return selected;
    }
  }

  return [excerpts[Math.floor((excerpts.length - 1) / 2)]];
}

function parseQuestions(
  content: string,
  excerptCount: number,
): GeneratedQuestion[] {
  let data: unknown;

  try {
    data = JSON.parse(content);
  } catch {
    throw new Error('Ollama retornou uma resposta que não é JSON válido.');
  }

  if (
    !isRecord(data) ||
    !Array.isArray(data.questions) ||
    data.questions.length === 0 ||
    data.questions.length > 5
  ) {
    throw new Error('Ollama não retornou nenhuma questão válida.');
  }

  return data.questions.map((item, index) => {
    if (
      !isRecord(item) ||
      typeof item.question !== 'string' ||
      !item.question.trim() ||
      typeof item.sourceId !== 'number' ||
      !Number.isInteger(item.sourceId) ||
      item.sourceId < 1 ||
      item.sourceId > excerptCount
    ) {
      throw new Error(
        `Ollama retornou uma referência inválida para a questão ${index + 1}.`,
      );
    }

    return {
      question: item.question,
      sourceId: item.sourceId,
    };
  });
}

const questionResponseFormat = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      minItems: 1,
      maxItems: 5,
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          sourceId: { type: 'integer' },
        },
        required: ['question', 'sourceId'],
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
};

const ollamaRequestTimeoutMs = 3 * 60 * 1000;

@Injectable()
export class OllamaService {
  constructor(private readonly pipeline: AnnotationPipelineService) {}

  async generateQuestions(text: string): Promise<QuestionAnswer[]> {
    const baseUrl = process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434';
    const model = process.env.OLLAMA_MODEL ?? 'llama3.2:1b';
    const temperature = readNumberEnv(
      'OLLAMA_TEMPERATURE',
      0.2,
      (value) => value >= 0 && value <= 2,
    );
    const topP = readNumberEnv(
      'OLLAMA_TOP_P',
      0.9,
      (value) => value > 0 && value <= 1,
    );
    const numPredict = readNumberEnv(
      'OLLAMA_NUM_PREDICT',
      512,
      (value) => Number.isInteger(value) && value >= 1,
    );
    const chunks = this.pipeline.prepare(text);
    const excerpts = selectContext(extractExcerpts(chunks));

    if (excerpts.length === 0) {
      throw new Error('A anotação não contém trechos para gerar questões.');
    }

    let result: OllamaChatResponse;
    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          format: questionResponseFormat,
          messages: [
            {
              role: 'system',
              content: [
                'Crie perguntas que possam ser respondidas diretamente pelos trechos numerados fornecidos.',
                'Você pode formular as perguntas com suas próprias palavras, mas não use fatos externos nem faça inferências.',
                'Para cada pergunta, retorne o sourceId do trecho que contém a resposta.',
                'Não gere respostas. O programa usará o trecho original indicado como resposta literal.',
                'Retorne de 1 a 5 perguntas e use somente sourceId existentes.',
              ].join('\n'),
            },
            {
              role: 'user',
              content: `Gere perguntas de estudo com base somente nestes trechos da anotação:\n\n${excerpts
                .map(
                  (excerpt, index) =>
                    `[${index + 1}] Seção: ${excerpt.section}\n${excerpt.text}`,
                )
                .join('\n')}`,
            },
          ],
          options: {
            temperature,
            top_p: topP,
            num_predict: numPredict,
          },
        }),
        signal: AbortSignal.timeout(ollamaRequestTimeoutMs),
      });

      if (!response.ok) {
        throw new Error(`Ollama respondeu com HTTP ${response.status}`);
      }

      result = (await response.json()) as OllamaChatResponse;
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        throw new Error('A chamada ao Ollama excedeu o limite de 3 minutos.');
      }

      throw error;
    }

    const questions = parseQuestions(result.message.content, excerpts.length);

    return questions.map(({ question, sourceId }) => ({
      question,
      answer: excerpts[sourceId - 1].text,
    }));
  }
}
