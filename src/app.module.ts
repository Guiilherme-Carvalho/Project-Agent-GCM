import { Module } from '@nestjs/common';
import { AnnotationsCli } from './annotations.cli';
import { AnnotationsService } from './service/annotations.service';
import { OllamaService } from './service/ollama.service';



@Module({
  providers: [AnnotationsCli, AnnotationsService, OllamaService],
  
})
export class AppModule {}
