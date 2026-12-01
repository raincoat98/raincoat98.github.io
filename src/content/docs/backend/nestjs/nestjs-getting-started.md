---
categories: [NestJS]
title: NestJS 시작하기
description: 메모 API를 만들며 NestJS의 컨트롤러, 서비스, 모듈이 맡는 역할을 설명합니다.
created: 2026-11-30
tags: [NestJS|red, Node.js|green, TypeScript|blue]
platform: NestJS 11
readingTime: 5
---

메모를 등록하는 코드에는 HTTP 요청에서 제목을 읽는 일과, 메모에 ID를 붙여 저장하는 일이 함께 들어갑니다. 저장 방식을 바꿀 때마다 요청 처리까지 수정할 필요는 없습니다. NestJS는 요청을 받는 컨트롤러와 데이터를 다루는 서비스를 나누고, 모듈에서 둘을 연결합니다. 목록 조회와 등록을 만들며 그 경계를 확인합니다.

## Nest CLI로 프로젝트 만들기

[NestJS 첫 단계 문서](https://docs.nestjs.com/first-steps)를 참고하되, 아래 예제는 NestJS 11의 TypeScript 프로젝트를 기준으로 합니다. Node.js 24 LTS와 npm이 있는 환경에서 CLI를 전역에 설치하지 않고 프로젝트를 만듭니다.

```bash
npx @nestjs/cli@11 new nest-notes --package-manager npm --skip-git
cd nest-notes
```

생성된 `src/main.ts`는 `AppModule`을 읽어 HTTP 서버를 시작합니다. 실행 코드는 그대로 두고 `src`에 메모 기능을 추가합니다.

## 서비스는 메모를 저장합니다

`src/notes.service.ts`를 만듭니다. 서비스에는 HTTP 메서드나 상태 코드를 넣지 않습니다. 나중에 배열 대신 데이터베이스를 쓰더라도 컨트롤러가 메모를 추가하는 방법은 `create(title)`로 유지할 수 있습니다.

```ts
import { Injectable } from '@nestjs/common';

type Note = { id: number; title: string };

@Injectable()
export class NotesService {
  private readonly notes: Note[] = [];
  private nextId = 1;

  findAll(): readonly Note[] {
    return this.notes;
  }

  create(title: string): Note {
    const note = { id: this.nextId++, title };
    this.notes.push(note);
    return note;
  }
}
```

## 컨트롤러는 요청을 받고 응답을 반환합니다

`src/notes.controller.ts`를 만듭니다. `@Controller('notes')`는 공통 경로를 정하고, `@Get()`과 `@Post()`는 같은 경로에서 처리할 메서드를 구분합니다. `@Body('title')`로 읽은 값은 TypeScript 타입만으로 검증되지 않으므로 코드에서 확인합니다.

```ts
import { BadRequestException, Body, Controller, Get, Post } from '@nestjs/common';
import { NotesService } from './notes.service.js';

@Controller('notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  findAll() {
    return this.notes.findAll();
  }

  @Post()
  create(@Body('title') title: unknown) {
    if (typeof title !== 'string' || !title.trim()) {
      throw new BadRequestException('제목을 입력하세요.');
    }

    return this.notes.create(title.trim());
  }
}
```

컨트롤러가 반환한 배열이나 객체는 Nest가 JSON으로 변환합니다. 기본 상태 코드는 `GET`이 `200`, `POST`가 `201`입니다. `BadRequestException`을 던지면 `400`으로 응답합니다.

## 모듈에 등록하고 요청을 확인합니다

`src/app.module.ts`에서 메모 컨트롤러를 `controllers`에, 서비스를 `providers`에 추가합니다. 아래 코드는 CLI가 만든 기본 홈 경로도 유지합니다. Nest는 모듈에 등록된 서비스를 생성해, 컨트롤러의 생성자에 전달합니다.

```ts
import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';

@Module({
  controllers: [AppController, NotesController],
  providers: [AppService, NotesService],
})
export class AppModule {}
```

`npm run start:dev`로 서버를 켜고 다른 터미널에서 다음 요청을 보냅니다. 포트가 겹치면 먼저 실행 중인 서버를 종료합니다.

```bash
curl -i http://localhost:3000/notes
curl -i -H 'Content-Type: application/json' \
  -d '{"title":" 첫 메모 "}' http://localhost:3000/notes
curl -i -H 'Content-Type: application/json' \
  -d '{"title":" "}' http://localhost:3000/notes
curl -i http://localhost:3000/notes
```

첫 목록은 `[]`입니다. 등록에 성공하면 `201`과 `{"id":1,"title":"첫 메모"}`가 반환됩니다. 빈 제목은 `400`으로 거절되고, 마지막 목록에는 메모 한 건만 남습니다. 서버를 다시 켜면 목록은 비어 있습니다.

예제는 필드가 하나라서 컨트롤러에서 직접 검사합니다. 여러 요청에서 같은 규칙을 쓰거나 필드가 늘어나면 [NestJS 검증 문서](https://docs.nestjs.com/techniques/validation)의 DTO와 `ValidationPipe`를 검토합니다. 같은 API를 파일 하나로 먼저 만들어 보고 싶다면 [Express 시작하기](/backend/express/express-getting-started/)를 참고합니다.
