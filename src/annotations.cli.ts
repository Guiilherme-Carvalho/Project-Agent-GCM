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
      const questions = await this.ollama.generateQuestions(text);
      const questionSection = questions
        .map(({ question }, index) => `${index + 1}. ${question}`)
        .join('\n\n');
      const answerSection = questions
        .map(({ answer }, index) => `${index + 1}. ${answer}`)
        .join('\n');

      console.log(
        `## Questões\n\n${questionSection}\n\n## Gabarito (trechos literais da anotação)\n\n${answerSection}`,
      );
      return;
    }

    console.error(
      'npm start -- generate <arquivo.md|arquivo.txt>',
    );
    process.exitCode = 1;
  }
}
