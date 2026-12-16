import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, parse } from 'node:path';

const annotationExtensions = new Set(['.md', '.txt']);
const maxAnnotationBytes = 2 * 1024 * 1024;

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
      throw new BadRequestException(
        'Use o nome de um arquivo .md ou .txt da pasta annotations.',
      );
    }

    const annotations = await this.list();
    if (!annotations.includes(name)) {
      throw new NotFoundException(`Anotação não encontrada: ${name}`);
    }

    const filePath = join(this.annotationsDirectory, name);
    const fileInfo = await stat(filePath);
    if (fileInfo.size > maxAnnotationBytes) {
      throw new BadRequestException(
        `A anotação deve ter no máximo ${maxAnnotationBytes / 1024 / 1024} MB.`,
      );
    }

    const contents = await readFile(filePath);
    if (contents.byteLength > maxAnnotationBytes) {
      throw new BadRequestException(
        `A anotação deve ter no máximo ${maxAnnotationBytes / 1024 / 1024} MB.`,
      );
    }

    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(contents);
    } catch {
      throw new BadRequestException('A anotação não está codificada em UTF-8 válido.');
    }
  }
}
