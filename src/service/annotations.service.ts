import { Injectable } from '@nestjs/common';
import { readdir, readFile } from 'node:fs/promises';
import { join, parse } from 'node:path';

const annotationExtensions = new Set(['.md', '.txt']);

@Injectable()
export class AnnotationsService {
  private readonly annotationsDirectory = join(process.cwd(), 'annotations');

  async list(): Promise<string[]> {
    try {
      const entries = await readdir(this.annotationsDirectory, {
        withFileTypes: true,
      });

      return entries
        .filter(
          (entry) =>
            entry.isFile() &&
            annotationExtensions.has(parse(entry.name).ext.toLowerCase()),
        )
        .map((entry) => entry.name)
        .sort((left, right) => left.localeCompare(right));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }

      throw error;
    }
  }

  async read(name: string): Promise<string> {
    if (
      !name ||
      name !== parse(name).base ||
      !annotationExtensions.has(parse(name).ext.toLowerCase())
    ) {
      throw new Error('Use o nome de um arquivo .md ou .txt da pasta annotations.');
    }

    const annotations = await this.list();
    if (!annotations.includes(name)) {
      throw new Error(`Anotação não encontrada: ${name}`);
    }

    return readFile(join(this.annotationsDirectory, name), 'utf8');
  }
}
