import { Module } from '@nestjs/common';
import { AnnotationsCli } from './annotations.cli';
import { AnnotationsService } from './annotations.service';

@Module({
  providers: [AnnotationsCli, AnnotationsService],
})
export class AppModule {}
