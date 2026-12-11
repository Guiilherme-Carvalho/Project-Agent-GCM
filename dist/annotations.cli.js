"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnnotationsCli = void 0;
const common_1 = require("@nestjs/common");
const annotations_service_1 = require("./annotations.service");
let AnnotationsCli = class AnnotationsCli {
    annotations;
    constructor(annotations) {
        this.annotations = annotations;
    }
    async run(args) {
        const [command, name, ...extraArgs] = args;
        if (command === 'list' && args.length === 1) {
            const names = await this.annotations.list();
            console.log(names.length > 0
                ? names.join('\n')
                : 'Nenhuma anotação encontrada na pasta annotations.');
            return;
        }
        if (command === 'read' && name && extraArgs.length === 0) {
            console.log(await this.annotations.read(name));
            return;
        }
        console.error('Uso:\n  npm start -- list\n  npm start -- read <arquivo.md|arquivo.txt>');
        process.exitCode = 1;
    }
};
exports.AnnotationsCli = AnnotationsCli;
exports.AnnotationsCli = AnnotationsCli = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [annotations_service_1.AnnotationsService])
], AnnotationsCli);
