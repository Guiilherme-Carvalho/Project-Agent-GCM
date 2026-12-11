"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnnotationsService = void 0;
const common_1 = require("@nestjs/common");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const annotationExtensions = new Set(['.md', '.txt']);
let AnnotationsService = class AnnotationsService {
    annotationsDirectory = (0, node_path_1.join)(process.cwd(), 'annotations');
    async list() {
        try {
            const entries = await (0, promises_1.readdir)(this.annotationsDirectory, {
                withFileTypes: true,
            });
            return entries
                .filter((entry) => entry.isFile() &&
                annotationExtensions.has((0, node_path_1.parse)(entry.name).ext.toLowerCase()))
                .map((entry) => entry.name)
                .sort((left, right) => left.localeCompare(right));
        }
        catch (error) {
            if (error.code === 'ENOENT') {
                return [];
            }
            throw error;
        }
    }
    async read(name) {
        if (!name ||
            name !== (0, node_path_1.parse)(name).base ||
            !annotationExtensions.has((0, node_path_1.parse)(name).ext.toLowerCase())) {
            throw new Error('Use o nome de um arquivo .md ou .txt da pasta annotations.');
        }
        const annotations = await this.list();
        if (!annotations.includes(name)) {
            throw new Error(`Anotação não encontrada: ${name}`);
        }
        return (0, promises_1.readFile)((0, node_path_1.join)(this.annotationsDirectory, name), 'utf8');
    }
};
exports.AnnotationsService = AnnotationsService;
exports.AnnotationsService = AnnotationsService = __decorate([
    (0, common_1.Injectable)()
], AnnotationsService);
