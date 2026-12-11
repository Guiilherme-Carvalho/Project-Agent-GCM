# Spring_ArquiteturaDeSoftware

## Leitor de anotações

Aplicação inicial em NestJS, operada somente pelo terminal. Ela lê arquivos
`.md` e `.txt` colocados na pasta `annotations/`; não cria nem altera anotações.

```sh
npm install
npm run build
npm start -- list
npm start -- read nome-do-arquivo.md
```

O nome informado em `read` deve ser apenas o nome do arquivo dentro de
`annotations/`, sem caminhos. Se a pasta ainda não existir ou estiver vazia,
`list` informa que não há anotações disponíveis.