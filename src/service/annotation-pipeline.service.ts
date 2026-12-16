import { BadRequestException, Injectable } from '@nestjs/common';

export interface AnnotationChunk {
  section: string;
  text: string;
}

const maxChunkCharacters = 1_800;

function splitLongBlock(block: string): string[] {
  const remaining = Array.from(block);
  const pieces: string[] = [];

  while (remaining.length > maxChunkCharacters) {
    let splitAt = maxChunkCharacters;
    for (let index = maxChunkCharacters; index > maxChunkCharacters * 0.75; index -= 1) {
      if (/\s/.test(remaining[index - 1])) {
        splitAt = index;
        break;
      }
    }
    pieces.push(remaining.splice(0, splitAt).join('').trim());
  }

  const tail = remaining.join('').trim();
  if (tail) pieces.push(tail);
  return pieces;
}

@Injectable()
export class AnnotationPipelineService {
  prepare(text: string): AnnotationChunk[] {
    const normalizedText = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (!normalizedText.trim()) {
      throw new BadRequestException('A anotação está vazia.');
    }

    const sections: { title: string; lines: string[] }[] = [];
    let currentSection = { title: 'Documento', lines: [] as string[] };

    for (const line of normalizedText.split('\n')) {
      const heading = line.match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
      if (heading) {
        if (currentSection.lines.some((item) => item.trim())) {
          sections.push(currentSection);
        }
        currentSection = { title: heading[1].trim(), lines: [] };
      } else {
        currentSection.lines.push(line);
      }
    }
    sections.push(currentSection);

    const chunks: AnnotationChunk[] = [];
    for (const section of sections) {
      const paragraphs = section.lines
        .join('\n')
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.trim())
        .filter(Boolean);
      let current = '';

      const appendBlock = (block: string): void => {
        if (!block) return;
        if (block.length > maxChunkCharacters) {
          if (current) {
            chunks.push({ section: section.title, text: current });
            current = '';
          }
          for (const piece of splitLongBlock(block)) {
            chunks.push({ section: section.title, text: piece });
          }
          return;
        }

        const combined = current ? `${current}\n\n${block}` : block;
        if (combined.length > maxChunkCharacters) {
          chunks.push({ section: section.title, text: current });
          current = block;
        } else {
          current = combined;
        }
      };

      for (const paragraph of paragraphs) appendBlock(paragraph);
      if (current) chunks.push({ section: section.title, text: current });
    }

    if (chunks.length === 0) {
      throw new BadRequestException('A anotação não contém conteúdo útil.');
    }
    return chunks;
  }
}
