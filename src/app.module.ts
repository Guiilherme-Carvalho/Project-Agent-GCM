import { Module } from '@nestjs/common';
import { AnnotationsCli } from './annotations.cli';
import { AnnotationsService } from './service/annotations.service';
import { OllamaService } from './service/ollama.service';
import { AnnotationPipelineService } from './service/annotation-pipeline.service';
import { QuestionsController } from './questions.controller';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 30 }],
    }),
  ],
  controllers: [QuestionsController],
  providers: [
    AnnotationsCli,
    AnnotationsService,
    AnnotationPipelineService,
    OllamaService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}



