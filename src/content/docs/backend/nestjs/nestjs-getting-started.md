---
categories: [백엔드]
title: NestJS 핵심 정리
description: 첫 API부터 HTTP 메서드, 모듈과 의존성 주입, 요청 처리 순서까지 예제로 설명합니다.
created: 2026-11-30
tags: [NestJS|red, Node.js|green, TypeScript|blue]
platform: NestJS 11
readingTime: 12
---

## NestJS란?

NestJS는 Node.js에서 API 서버를 만드는 프레임워크입니다. 예를 들어 웹 화면이 서버에 메모 목록을 요청하면, NestJS는 그 요청을 목록을 담당하는 함수에 연결합니다. 함수가 배열을 반환하면 NestJS가 JSON 응답을 보냅니다.

NestJS 11은 기본적으로 Express로 HTTP 요청을 받습니다. Express에서는 라우트와 프로젝트 구조를 직접 정하고, NestJS에서는 컨트롤러, 서비스, 모듈이라는 공통 구조를 사용합니다. 작은 API라면 Express만으로도 충분합니다. 기능이 늘어나고 여러 사람이 같은 방식으로 코드를 나눠야 할 때 NestJS의 구조가 도움이 됩니다. HTTP 처리 도구를 바꿔야 한다면 [Fastify 어댑터](https://docs.nestjs.com/techniques/performance)도 사용할 수 있습니다.

먼저 주소 하나에 JSON을 반환하는 간단한 예제를 보여드리겠습니다. 그다음 같은 프로젝트에 메모 기능을 추가하면서 각 파일이 맡는 역할을 살펴봅니다.

## 첫 API 만들기

Node.js 24 LTS와 npm을 준비합니다. [Nest CLI](https://docs.nestjs.com/first-steps)로 NestJS 11 프로젝트를 만듭니다.

```bash
npx @nestjs/cli@11 new nest-notes --package-manager npm --skip-git
cd nest-notes
```

`src/app.controller.ts`를 아래 코드로 바꿉니다. 기본 홈 주소는 그대로 두고 `/hello`를 추가합니다. 메서드 위의 `@Get('hello')`는 NestJS에 `GET /hello` 요청이 오면 바로 아래 함수를 실행하라고 알려줍니다.

```ts
import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello() {
    return this.appService.getHello();
  }

  @Get('hello')
  hello() {
    return { message: '안녕하세요, NestJS!' };
  }
}
```

`npm run start:dev`로 서버를 켜고 브라우저에서 `http://localhost:3000/hello`를 엽니다. `{"message":"안녕하세요, NestJS!"}`가 보이면 첫 API가 동작한 것입니다. `/hello`의 응답을 보내는 함수 이름은 `hello`가 아니어도 됩니다. 주소를 결정하는 것은 `@Get('hello')`입니다.

## 조회와 변경을 HTTP 메서드로 구분합니다

같은 `/notes` 주소라도 `GET`은 목록을 읽고, `POST`는 새 메모를 만듭니다. NestJS의 `@Get()`과 `@Post()`는 이 차이를 코드에 표시합니다.

| HTTP 메서드 | 메모 API에서 하는 일 | NestJS 표기 |
|---|---|---|
| `GET` | 목록이나 메모 한 건을 조회합니다. | `@Get()` |
| `POST` | 새 메모를 등록합니다. | `@Post()` |
| `PUT` | 메모를 전체 교체합니다. | `@Put()` |
| `PATCH` | 제목처럼 일부 값만 수정합니다. | `@Patch()` |
| `DELETE` | 메모를 삭제합니다. | `@Delete()` |

이 글에서는 `GET`과 `POST`를 구현합니다. 주소가 `/notes/1`이면 `@Param('id')`로 `1`을 읽고, `/notes?limit=10`이면 `@Query('limit')`로 `10`을 읽습니다. 등록할 제목처럼 요청 본문에 담은 값은 `@Body()`로 받습니다. 더 많은 예시는 [NestJS 컨트롤러 문서](https://docs.nestjs.com/controllers)에서 볼 수 있습니다.

## 모듈, 컨트롤러, 서비스는 어떻게 연결되나요?

[모듈](https://docs.nestjs.com/modules)은 관련 기능을 한곳에 묶습니다. 애플리케이션은 루트인 `AppModule`에서 시작하며, 메모 기능은 `NotesModule`에 둡니다. 컨트롤러는 HTTP 주소와 메서드를 처리하고, 서비스는 메모 조회와 저장을 맡습니다.

```text
main.ts
  ↓ NestFactory.create(AppModule)
AppModule
  ↓ imports
NotesModule
  ├─ controllers: NotesController
  └─ providers:   NotesService

NotesController ── 생성자로 주입받음 ──▶ NotesService
```

`NotesService`처럼 Nest가 생성하고 다른 곳에 전달하는 객체를 프로바이더라고 합니다. 컨트롤러가 직접 `new NotesService()`를 호출하지 않아도 Nest가 `providers` 등록을 보고 생성자에 전달합니다. 이 방식이 [의존성 주입](https://docs.nestjs.com/providers)입니다. 다른 모듈이 이 서비스를 써야 할 때는 제공하는 모듈에서 `exports`에 넣고, 사용하는 모듈에서 `imports`로 가져옵니다. 같은 모듈 안에서만 쓰는 서비스는 내보낼 필요가 없습니다.

기본 프로바이더는 여러 요청에서 같은 인스턴스를 씁니다. DB 연결 풀을 공유할 수 있지만, 현재 로그인한 사용자처럼 요청마다 달라지는 값을 서비스의 필드에 두면 요청이 서로 영향을 줄 수 있습니다. 그런 값은 메서드 인자로 전달합니다. 요청마다 별도 인스턴스가 필요한 경우에만 [요청 범위와 생성 비용](https://docs.nestjs.com/fundamentals/injection-scopes)을 확인합니다.

## 메모 API로 구조를 확인합니다

앞에서 만든 프로젝트를 그대로 사용합니다. 실행 중인 서버를 잠시 끄고 등록 요청을 검증할 패키지를 설치합니다.

```bash
npm install class-validator class-transformer
```

### 서비스는 저장과 조회만 맡습니다

`src/notes/notes.service.ts`를 만듭니다. 이 실습은 배열을 저장소로 씁니다. 메모를 찾을 수 없을 때의 HTTP 상태 코드는 서비스가 아니라 컨트롤러가 결정합니다.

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

  findOne(id: number): Note | undefined {
    return this.notes.find((note) => note.id === id);
  }

  create(title: string): Note {
    const note = { id: this.nextId++, title };
    this.notes.push(note);
    return note;
  }
}
```

### 입력은 컨트롤러에 도착하기 전에 검증합니다

`src/notes/create-note.dto.ts`에 등록 요청의 형태를 정의합니다. DTO는 요청으로 받아들일 필드를 표현하는 클래스입니다. TypeScript 타입만으로는 외부에서 들어온 JSON을 검사할 수 없으므로, 검증 데코레이터가 붙은 클래스를 사용합니다.

```ts
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class CreateNoteDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 100)
  title!: string;
}
```

`src/notes/notes.controller.ts`는 세 경로를 처리합니다. `ParseIntPipe`는 경로에서 받은 ID를 정수로 바꾸며, 변환할 수 없는 값은 `400`으로 거절합니다. 잘 변환됐지만 없는 ID에는 `404`를 반환합니다.

```ts
import {
  Body, Controller, Get, NotFoundException, Param, ParseIntPipe, Post,
} from '@nestjs/common';
import { CreateNoteDto } from './create-note.dto.js';
import { NotesService } from './notes.service.js';

@Controller('notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  findAll() {
    return this.notes.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    const note = this.notes.findOne(id);
    if (!note) throw new NotFoundException('메모를 찾을 수 없습니다.');
    return note;
  }

  @Post()
  create(@Body() input: CreateNoteDto) {
    return this.notes.create(input.title);
  }
}
```

### 모듈에 등록하고 공통 검증을 켭니다

`src/notes/notes.module.ts`에 컨트롤러와 서비스를 등록합니다.

```ts
import { Module } from '@nestjs/common';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';

@Module({
  controllers: [NotesController],
  providers: [NotesService],
})
export class NotesModule {}
```

`src/app.module.ts`에서 `NotesModule`을 가져옵니다. CLI가 만든 기본 홈 경로는 유지합니다.

```ts
import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { NotesModule } from './notes/notes.module.js';

@Module({
  imports: [NotesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
```

`src/main.ts`에서 [전역 `ValidationPipe`](https://docs.nestjs.com/techniques/validation)를 등록합니다. `transform`을 켜면 변환된 DTO가 컨트롤러에 전달됩니다. `whitelist`와 `forbidNonWhitelisted`를 함께 쓰면 DTO에 검증 규칙이 없는 필드를 거절합니다. `enableShutdownHooks()`는 종료 신호가 들어왔을 때 Nest가 종료 훅을 실행하도록 설정합니다.

```ts
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }));
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
```

### 응답을 확인합니다

`npm run start:dev`로 서버를 켜고 다른 터미널에서 실행합니다. 서버를 처음 켰다면 목록은 비어 있습니다.

```bash
curl -i http://localhost:3000/notes
curl -i -H 'Content-Type: application/json' \
  -d '{"title":" 첫 메모 "}' http://localhost:3000/notes
curl -i http://localhost:3000/notes/1
curl -i -H 'Content-Type: application/json' \
  -d '{"title":" "}' http://localhost:3000/notes
curl -i http://localhost:3000/notes/abc
curl -i http://localhost:3000/notes/999
```

첫 목록은 `200`과 `[]`입니다. 등록은 `201`과 `{"id":1,"title":"첫 메모"}`를 반환하고, 상세 조회에서는 같은 메모가 나옵니다. 공백 제목과 정수가 아닌 ID는 `400`입니다. `999`는 정수지만 데이터가 없으므로 `404`입니다. 같은 API를 라우트 함수로 직접 만드는 구성은 [Express 시작하기](/backend/express/express-getting-started/)에서 비교할 수 있습니다.

## HTTP 요청은 어떤 순서로 처리되나요?

![NestJS 요청은 미들웨어, 가드, 인터셉터 진입, 파이프, 컨트롤러, 인터셉터 복귀 순으로 진행합니다. 처리되지 않은 예외는 예외 필터가 응답으로 바꿉니다.](/images/nestjs-request-lifecycle.svg)

| 코드가 할 일 | 둘 위치 | 실행 시점 |
|---|---|---|
| 요청 ID 부여나 기본 요청 로그 | 미들웨어 | 컨트롤러 실행 전 |
| 로그인과 접근 권한 판단 | 가드 | 파이프가 입력을 검사하기 전 |
| 처리 시간 측정이나 응답 형식 변환 | 인터셉터 | 처리 함수를 감싸며 요청과 응답 양쪽에서 |
| 본문 검증이나 경로의 문자열을 숫자로 변환 | 파이프 | 컨트롤러에 인자를 넘기기 전 |
| 처리되지 않은 예외를 HTTP 응답으로 변환 | 예외 필터 | 일반 응답 흐름에서 벗어났을 때 |

가드에서 요청을 거절하면 컨트롤러까지 가지 않습니다. 파이프에서 등록 본문을 거절하면 저장 서비스도 호출되지 않습니다. 인터셉터는 정상 응답뿐 아니라 자신이 감싼 작업의 오류도 다룰 수 있습니다. 그곳에서 처리하지 않은 예외가 남으면 예외 필터가 처리합니다.

[요청 라이프사이클](https://docs.nestjs.com/faq/request-lifecycle)에서 실행 범위도 구분합니다. 가드와 인터셉터의 진입은 전역, 컨트롤러, 라우트 순이고, 인터셉터의 응답 처리는 반대입니다. 예외 필터는 라우트부터 살펴보고, 그다음 컨트롤러와 전역으로 올라갑니다. 이미 한 필터가 처리한 예외는 다음 필터에 전달되지 않습니다.

## 앱 시작과 종료에도 라이프사이클이 있습니다

앞의 그림은 HTTP 요청 한 건의 순서입니다. [애플리케이션 라이프사이클](https://docs.nestjs.com/fundamentals/lifecycle-events)은 프로세스가 모듈을 초기화하고 서버를 열고 닫는 순서입니다. DB 연결을 준비하거나 백그라운드 작업을 정리할 때 이 훅을 사용합니다.

```text
모듈 의존성 해결
  ↓ onModuleInit()
모든 모듈 초기화 완료
  ↓ onApplicationBootstrap()
HTTP 요청 수신
  ↓ 종료 시작
onModuleDestroy()
  ↓
beforeApplicationShutdown()
  ↓ 서버 연결 종료
onApplicationShutdown()
```

`onModuleInit()`에서는 해당 모듈의 의존성이 준비된 뒤 필요한 초기화를 합니다. 모든 모듈이 준비된 뒤 요청을 받기 전에 실행할 코드는 `onApplicationBootstrap()`에 둡니다. 시작 훅에서 비동기 초기화를 기다리면 준비되기 전에 요청을 받는 일을 피할 수 있습니다.

종료 훅은 `app.close()`를 호출하면 실행됩니다. `SIGTERM` 같은 프로세스 신호에도 반응하려면 예제처럼 `enableShutdownHooks()`를 호출합니다. 훅 안에서 타이머나 작업을 정리해야 하며, `app.close()`만으로 Node.js 프로세스가 무조건 종료되는 것은 아닙니다. 이 훅들은 요청 범위 프로바이더에 적용되지 않습니다.

## 실제 서비스로 갈 때 바뀌는 것

예제 배열은 재시작하면 비고, 실행 중인 서버가 여러 대라면 목록도 서로 다릅니다. 여러 사용자가 같은 데이터를 다룬다면 [데이터베이스 연동](https://docs.nestjs.com/techniques/database)을 추가하고, 포트와 접속 정보는 [`ConfigModule`](https://docs.nestjs.com/techniques/configuration)에서 읽어 시작할 때 검증합니다.

공개 실습과 달리 개인 메모는 [인증](https://docs.nestjs.com/security/authentication)으로 사용자를 확인하고, [인가](https://docs.nestjs.com/security/authorization)에서 그 사용자가 해당 메모에 접근할 수 있는지 판단해야 합니다. 로그인한 사실만 검사해서는 다른 사람의 메모를 막을 수 없습니다. DTO는 입력 형식만 검증하므로 이 권한 판단을 대신하지 않습니다.

[테스트](https://docs.nestjs.com/fundamentals/testing)에서는 서비스의 저장 규칙은 단위 테스트로, 상태 코드와 전역 파이프까지 포함한 동작은 HTTP 통합 테스트로 확인합니다. Nest 테스트 모듈로 앱을 따로 만들면 `main.ts`의 전역 설정이 자동으로 실행되지 않으므로, 운영과 같은 설정을 적용해야 합니다. 다른 팀에서 API를 사용할 때는 [OpenAPI](https://docs.nestjs.com/openapi/introduction)로 요청과 응답 규칙을 공유할 수 있습니다.

운영 서버에서는 개발용 `start:dev` 대신 `npm run build` 후 `npm run start:prod`를 사용합니다. 배포 전에 포트와 DB 설정, 종료 흐름을 확인합니다. 어떤 코드를 어디에 둘지 헷갈릴 때는 처리 시점을 먼저 봅니다. 여러 요청의 권한 판단은 가드에, 들어온 값의 검증은 파이프에, HTTP와 무관한 기능 규칙은 서비스에 둡니다.
