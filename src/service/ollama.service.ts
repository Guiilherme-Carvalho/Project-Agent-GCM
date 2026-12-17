import { Injectable } from '@nestjs/common';
import { AnnotationPipelineService } from './annotation-pipeline.service';

interface OllamaChatResponse {
  message: {
    content: string;
  };
}

interface GeneratedQuestion {
  question: string;
}

interface ContextExcerpt {
  text: string;
}

interface QuestionResponse {
  question: string;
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

function selectContext(excerpts: ContextExcerpt[]): ContextExcerpt[] {
  const maxContextCharacters = 12_000;
  const maxExcerptCount = 20;
  const countLimit = Math.min(maxExcerptCount, excerpts.length);

  for (let count = countLimit; count >= 1; count -= 1) {
    const selectedIndexes = new Set<number>();
    for (let index = 0; index < count; index += 1) {
      selectedIndexes.add(
        count === 1
          ? Math.floor((excerpts.length - 1) / 2)
          : Math.round((index * (excerpts.length - 1)) / (count - 1)),
      );
    }
    const selected = [...selectedIndexes]
      .sort((left, right) => left - right)
      .map((index) => excerpts[index]);
    if (
      selected.reduce((sum, excerpt) => sum + excerpt.text.length, 0) <=
      maxContextCharacters
    ) {
      return selected;
    }
  }

  return [excerpts[Math.floor((excerpts.length - 1) / 2)]];
}

function parseQuestion(content: string): GeneratedQuestion {
  let data: unknown;

  try {
    data = JSON.parse(content);
  } catch {
    throw new Error('Ollama retornou uma resposta que não é JSON válido.');
  }

  if (
    !isRecord(data) ||
    typeof data.question !== 'string' ||
    !data.question.trim()
  ) {
    throw new Error(
      'Ollama não retornou uma pergunta válida para o trecho.',
    );
  }

  return { question: data.question.trim() };
}

const questionResponseFormat = {
  type: 'object',
  properties: {
    question: { type: 'string' },
  },
  required: ['question'],
  additionalProperties: false,
};

const ollamaRequestTimeoutMs = 3 * 60 * 1000;

@Injectable()
export class OllamaService {
  constructor(private readonly pipeline: AnnotationPipelineService) {}

  async generateQuestions(
    text: string,
  ): Promise<{ questions: string[]; answers: string[] }> {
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
    const excerpts = selectContext(this.pipeline.prepare(text));

    if (excerpts.length === 0) {
      throw new Error('A anotação não contém trechos para gerar questões.');
    }

    const questions: string[] = [];
    const answers: string[] = [];

    for (const excerpt of excerpts) {
      const question = await this.generateQuestionForExcerpt({
        baseUrl,
        model,
        temperature,
        topP,
        numPredict,
        excerpt,
      });
      questions.push(question);
      answers.push(excerpt.text);
    }

    return {
      questions,
      answers,
    };
  }

  private async generateQuestionForExcerpt({
    baseUrl,
    model,
    temperature,
    topP,
    numPredict,
    excerpt,
  }: {
    baseUrl: string;
    model: string;
    temperature: number;
    topP: number;
    numPredict: number;
    excerpt: ContextExcerpt;
  }): Promise<string> {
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
                'Crie exatamente uma pergunta de estudo em português que possa ser respondida diretamente pelo trecho fornecido.',
                'Não use fatos externos nem faça inferências.',
                'Retorne somente a pergunta no campo question, sem resposta, gabarito, rótulo ou explicação.',
              ].join('\n'),
            },
            {
              role: 'user',
              content: `Crie uma pergunta sobre este trecho:\n\n${excerpt.text}`,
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

    return parseQuestion(result.message.content).question;
  }
}
