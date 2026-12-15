import {
  BadGatewayException,
  BadRequestException,
  Body,
  Controller,
  GatewayTimeoutException,
  Get,
  Post,
} from '@nestjs/common';
import { AnnotationsService } from './service/annotations.service';
import { OllamaService } from './service/ollama.service';
import { Throttle } from '@nestjs/throttler';

const maxAnnotationLength = 20_000;

@Controller()
export class QuestionsController {
  constructor(
    private readonly annotations: AnnotationsService,
    private readonly ollama: OllamaService,
  ) {}

  @Get('annotations')
  listAnnotations(): Promise<string[]> {
    return this.annotations.list();
  }
  
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('questions')
  async generateQuestions(
    @Body() body: { text?: unknown } | null,
  ): Promise<{ questions: { question: string; answer: string }[] }> {
    if (
      !body ||
      typeof body.text !== 'string' ||
      body.text.trim().length === 0
    ) {
      throw new BadRequestException('O campo "text" deve ser um texto não vazio.');
    }

    if (body.text.length > maxAnnotationLength) {
      throw new BadRequestException(
        `O texto deve ter no máximo ${maxAnnotationLength} caracteres.`,
      );
    }

    try {
      return { questions: await this.ollama.generateQuestions(body.text) };
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.message.includes('excedeu o limite de 3 minutos'))
      ) {
        throw new GatewayTimeoutException(error.message);
      }

      const message = error instanceof Error ? error.message : 'Falha ao gerar questões.';
      if (message === 'A anotação não contém trechos para gerar questões.') {
        throw new BadRequestException(message);
      }

      throw new BadGatewayException(message);
    }
  }
}
