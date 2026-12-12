import { Injectable } from '@nestjs/common';
import { AnnotationsService } from './service/annotations.service';
import { OllamaService } from './service/ollama.service';

@Injectable()
export class AnnotationsCli {
  constructor(private readonly annotations: AnnotationsService, private readonly ollama: OllamaService) {}

  async run(args: string[]): Promise<void> {
    const [command, name, ...extraArgs] = args;

    if (command === 'list' && args.length === 1) {
      const names = await this.annotations.list();
      console.log(
        names.length > 0
          ? names.join('\n')
          : 'Nenhuma anotação encontrada na pasta annotations.',
      );
      return;
    }

    if (command === 'read' && name && extraArgs.length === 0) {
      console.log(await this.annotations.read(name));
      return;
    }

    if (command === 'generate' && name && extraArgs.length === 0) {
  const text = await this.annotations.read(name);
  console.log(await this.ollama.generateQuestions(text));
  return;
}

    console.error(
      'npm start -- generate <arquivo.md|arquivo.txt>',
    );
    process.exitCode = 1;
  }
}
