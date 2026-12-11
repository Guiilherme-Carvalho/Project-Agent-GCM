import { Injectable } from '@nestjs/common';
import { AnnotationsService } from './annotations.service';

@Injectable()
export class AnnotationsCli {
  constructor(private readonly annotations: AnnotationsService) {}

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

    console.error(
      'Uso:\n  npm start -- list\n  npm start -- read <arquivo.md|arquivo.txt>',
    );
    process.exitCode = 1;
  }
}
