import {
  BadGatewayException,
  BadRequestException,
  Body,
  Controller,
  GatewayTimeoutException,
  Get,
  HttpException,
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
    @Body() body: { text?: unknown; annotationName?: unknown } | null,
  ): Promise<{ questions: { question: string; answer: string }[] }> {
    const hasBody = typeof body === 'object' && body !== null;
    const hasText = hasBody && Object.hasOwn(body, 'text');
    const hasAnnotationName = hasBody && Object.hasOwn(body, 'annotationName');
    if (!hasBody || hasText === hasAnnotationName) {
      throw new BadRequestException(
        'Informe exatamente um dos campos "text" ou "annotationName".',
      );
    }

    let annotationText: string;
    if (hasText) {
      if (typeof body.text !== 'string' || !body.text.trim()) {
        throw new BadRequestException('O campo "text" deve ser um texto não vazio.');
      }
      if (body.text.length > maxAnnotationLength) {
        throw new BadRequestException(
          `O texto deve ter no máximo ${maxAnnotationLength} caracteres.`,
        );
      }
      annotationText = body.text;
    } else {
      if (typeof body.annotationName !== 'string' || !body.annotationName.trim()) {
        throw new BadRequestException(
          'O campo "annotationName" deve conter o nome de um arquivo .md ou .txt.',
        );
      }
      annotationText = await this.annotations.read(body.annotationName);
    }

    try {
      return { questions: await this.ollama.generateQuestions(annotationText) };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.message.includes('excedeu o limite de 3 minutos'))
      ) {
        throw new GatewayTimeoutException(error.message);
      }

      const message = error instanceof Error ? error.message : 'Falha ao gerar questões.';
      throw new BadGatewayException(message);
    }
  }
}
