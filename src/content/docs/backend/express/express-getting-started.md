---
categories: [백엔드]
title: Express 시작하기
description: 서버와 미들웨어, 라우터, 오류 처리를 메모 API 예제로 설명합니다.
created: 2026-11-30
tags: [Express|green, Node.js|green, REST API|blue]
platform: Express 5
readingTime: 8
---

Node.js만으로 서버를 만들면 요청 주소를 직접 비교하고, JSON 본문을 읽고, 오류마다 응답 형식을 정해야 합니다. Express는 이 반복 작업을 라우트와 미들웨어로 나눠 쓸 수 있게 합니다. 작은 서버 하나에서 시작해 메모 API로 확장하면서 주소, 요청 처리, 오류 응답이 어디에 붙는지 확인합니다.

## Express란?

Express는 Node.js에서 HTTP 서버를 만드는 프레임워크입니다. 기본 `node:http` 모듈 위에서 동작하며, 요청 메서드와 경로를 처리 함수에 연결합니다. 예를 들어 `app.get('/notes', handler)`는 `GET /notes` 요청이 오면 `handler`를 실행하라는 뜻입니다. 처리 함수는 요청(`req`)과 응답(`res`)을 받고, `res.json()`이나 `res.send()`로 응답을 끝냅니다. 함수 사이에서 다음 처리를 넘겨야 할 때는 `next()`를 호출합니다. 이 연결을 미들웨어라고 부릅니다. Express 애플리케이션은 미들웨어가 순서대로 실행되는 구조입니다.

프로젝트 폴더나 파일 이름을 강제하지 않습니다. 라우터로 기능을 나누는 방식도 Application 코드에서 직접 정합니다. 컨트롤러와 서비스, 모듈처럼 규칙을 더 정하고 싶다면 [NestJS 핵심 정리](/backend/nestjs/nestjs-getting-started/)와 비교할 수 있습니다. 작은 API나 이미 구조가 정해진 프로젝트라면 Express만으로 충분합니다.

## 첫 서버 만들기

[Express 5](https://expressjs.com/en/5x/starter/installing/)에는 Node.js 18 이상이 필요합니다. 새 폴더에서 npm 프로젝트를 만들고 Express를 설치합니다.

```bash
mkdir express-notes
cd express-notes
npm init -y
npm pkg set type=module
npm install express@5
```

`server.mjs`를 만듭니다. `app.get('/')`은 루트 주소에 대한 처리 함수를 등록하고, `app.listen()`은 서버를 실제로 실행합니다. 마지막 인자는 포트와 호스트, 서버가 시작된 뒤 실행할 함수입니다.

```js
import express from 'express';

const app = express();

app.get('/', (_req, res) => {
  res.send('Hello Express');
});

app.listen(3000, '127.0.0.1', () => {
  console.log('http://127.0.0.1:3000');
});
```

`node server.mjs`로 실행하고 다른 터미널에서 `curl -i http://127.0.0.1:3000/`을 보냅니다. `200`과 `Hello Express`가 나오면 서버가 동작한 것입니다. 처리 함수의 첫 인자 `req`는 이 예제에서 쓰지 않으므로 `_req`로 표시했습니다. 이름 앞의 밑줄은 사용하지 않는 인자를 표시하는 관례입니다.

## 주소와 HTTP 메서드로 처리 함수를 고릅니다

같은 `/notes` 주소라도 `GET`은 목록을 읽고, `POST`는 새 메모를 만듭니다. Express의 메서드가 이 차이를 표시합니다.

| 메서드 | 메모 API에서 하는 일 | Express 표기 |
|---|---|---|
| `GET` | 목록이나 메모 한 건을 조회합니다. | `app.get()` |
| `POST` | 새 메모를 등록합니다. | `app.post()` |
| `PUT` | 제목과 완료 여부를 모두 받아 메모를 교체합니다. | `app.put()` |
| `PATCH` | 보낸 값만 수정합니다. | `app.patch()` |
| `DELETE` | 메모를 삭제합니다. | `app.delete()` |

주소 일부를 변수처럼 받을 때는 콜론을 붙입니다. `app.get('/notes/:id', ...)`는 `/notes/1`에서 `req.params.id`에 `'1'`을 넣습니다. 물음표 뒤의 값은 `req.query`로 읽습니다. 문자열로 들어오므로 숫자가 필요하면 변환해야 합니다. 이 글에서는 목록 조회, 등록, 전체 수정, 일부 수정, 삭제를 모두 구현합니다.

## 미들웨어는 요청이 지나가는 함수의 연결입니다

`app.use()`로 등록한 함수는 요청이 들어올 때마다 실행됩니다. 다음 미들웨어로 넘기려면 `next()`를 호출하고, 응답을 보냈다면 `next()`를 부르지 않습니다. 등록한 순서대로 실행되므로, 본문을 읽는 `express.json()`은 `req.body`를 쓰는 라우트보다 먼저 둡니다.

![HTTP 요청은 로그 미들웨어, express.json(), 메모 라우터를 차례로 지납니다. 성공하면 200이나 201, 맞는 경로가 없으면 404, 처리 중 오류가 나면 오류 미들웨어가 400이나 500으로 응답합니다.](/images/express-middleware-flow.svg)

`app.use('/notes', notesRouter)`처럼 경로를 붙여 등록하면, 그 미들웨어는 해당 경로에서 시작하는 요청에만 적용됩니다. 공통 로그나 JSON 파서는 경로 없이 등록합니다. 오류 미들웨어는 오류가 발생했을 때만 실행되며, 응답을 보내는 위치는 그림의 마지막 세 갈래입니다.

## 메모 API를 라우터로 나눕니다

저장과 라우트를 한 파일에 모두 두면, 저장 방식을 바꿀 때 서버 설정까지 같이 읽어야 합니다. 아래 예제는 저장을 `storage.js`, 메모 경로를 `notes.js`, 서버 조립을 `server.mjs`로 나눕니다.

| 파일 | 역할 |
|---|---|
| `server.mjs` | 공통 미들웨어를 연결하고 라우터를 붙인 뒤 서버를 실행합니다. |
| `notes.js` | 메모 주소, 입력 확인, HTTP 상태 코드를 담당합니다. |
| `storage.js` | 메모를 저장하고 조회합니다. 나중에 데이터베이스로 바꿀 위치입니다. |

`storage.js`는 메모 배열과 조회, 등록, 수정, 삭제 함수를 둡니다. 함수는 나중에 데이터베이스로 바꾸기 쉽도록 비동기로 만듭니다.

```js
const notes = [];
let nextId = 1;

export async function listNotes() {
  return notes;
}

export async function findNote(id) {
  return notes.find((note) => note.id === id);
}

export async function createNote(title, done) {
  const note = { id: nextId++, title, done };
  notes.push(note);
  return note;
}

export async function updateNote(id, changes) {
  const note = notes.find((item) => item.id === id);
  if (!note) return undefined;

  Object.assign(note, changes);
  return note;
}

export async function deleteNote(id) {
  const index = notes.findIndex((note) => note.id === id);
  if (index === -1) return false;

  notes.splice(index, 1);
  return true;
}
```

`notes.js`는 `express.Router()`로 메모 관련 경로를 묶습니다. 라우터의 경로는 나중에 서버에서 붙인 `/notes`를 기준으로 해석됩니다. 잘못된 ID와 없는 메모는 저장소가 아니라 라우터가 HTTP 응답으로 구분합니다.

```js
import { Router } from 'express';
import {
  createNote, deleteNote, findNote, listNotes, updateNote,
} from './storage.js';

export const notesRouter = Router();

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

notesRouter.get('/', async (_req, res) => {
  res.json(await listNotes());
});

notesRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ message: '숫자 ID를 사용하세요.' });
  }

  const note = await findNote(id);
  if (!note) {
    return res.status(404).json({ message: '메모를 찾을 수 없습니다.' });
  }

  return res.json(note);
});

notesRouter.post('/', async (req, res) => {
  const { title, done = false } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ message: '제목을 입력하세요.' });
  }
  if (typeof done !== 'boolean') {
    return res.status(400).json({ message: '완료 여부는 true 또는 false여야 합니다.' });
  }

  const note = await createNote(title.trim(), done);
  return res.status(201).json(note);
});

notesRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ message: '숫자 ID를 사용하세요.' });
  }

  const { title, done } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim() || typeof done !== 'boolean') {
    return res.status(400).json({ message: 'title과 done을 모두 보내세요.' });
  }

  const note = await updateNote(id, { title: title.trim(), done });
  if (!note) {
    return res.status(404).json({ message: '메모를 찾을 수 없습니다.' });
  }

  return res.json(note);
});

notesRouter.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ message: '숫자 ID를 사용하세요.' });
  }

  const body = req.body ?? {};
  const changes = {};
  if ('title' in body) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return res.status(400).json({ message: '제목을 확인하세요.' });
    }
    changes.title = body.title.trim();
  }
  if ('done' in body) {
    if (typeof body.done !== 'boolean') {
      return res.status(400).json({ message: '완료 여부를 확인하세요.' });
    }
    changes.done = body.done;
  }
  if (Object.keys(changes).length === 0) {
    return res.status(400).json({ message: '수정할 값을 보내세요.' });
  }

  const note = await updateNote(id, changes);
  if (!note) {
    return res.status(404).json({ message: '메모를 찾을 수 없습니다.' });
  }

  return res.json(note);
});

notesRouter.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ message: '숫자 ID를 사용하세요.' });
  }

  if (!(await deleteNote(id))) {
    return res.status(404).json({ message: '메모를 찾을 수 없습니다.' });
  }

  return res.status(204).end();
});
```

`PUT`은 `title`과 `done`을 둘 다 요구하고, `PATCH`는 보낸 값만 바꿉니다. 그래서 완료 여부만 바꿀 때는 `PATCH`에 `{"done": true}`를 보내면 됩니다. `DELETE`는 삭제에 성공하면 본문 없이 `204`를 반환합니다. 같은 ID를 다시 삭제하면 `404`입니다.

`server.mjs`는 공통 미들웨어와 메모 라우터를 연결하고, 마지막에 404와 오류 처리를 둡니다. 처리 함수가 없으면 응답이 끝나지 않으므로, 라우트에 해당하지 않는 요청은 404 미들웨어가 응답합니다.

```js
import express from 'express';
import { notesRouter } from './notes.js';

const app = express();

app.use((req, _res, next) => {
  console.log(req.method, req.path);
  next();
});

app.use(express.json());
app.use('/notes', notesRouter);

app.use((_req, res) => {
  res.status(404).json({ message: '주소를 찾을 수 없습니다.' });
});

app.use((error, _req, res, _next) => {
  const status = error.status ?? 500;
  res.status(status).json({
    message: status === 400 ? '요청 본문이 올바른 JSON이 아닙니다.' : '서버 오류가 발생했습니다.',
  });
});

app.listen(process.env.PORT ?? 3000, '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${process.env.PORT ?? 3000}`);
});
```

오류 미들웨어는 인자가 네 개(`error`, `req`, `res`, `next`)인 함수로 구분합니다. 일반 미들웨어 세 개와 모양이 다르기 때문에, 404 처리 뒤에 두어도 다른 요청에는 실행되지 않습니다. `express.json()`은 JSON이 아닌 본문을 만나면 `status`가 `400`인 오류를 만들고, Express가 이를 오류 미들웨어로 넘깁니다.

Express 5에서는 비동기 처리 함수가 `Promise`를 반환하고 그 Promise가 거절되면 자동으로 오류 미들웨어로 전달됩니다. 예제의 `await findNote()`나 `await createNote()`에서 예외가 나도 응답 방식은 오류 미들웨어 한 곳에서 정할 수 있습니다. 직접 오류를 잡았다면 `next(error)`를 호출해야 합니다.

## 요청과 응답을 확인합니다

서버를 실행하고 다른 터미널에서 아래 요청을 보냅니다. `-i`는 응답 헤더와 상태 코드를 함께 표시합니다.

```bash
curl -i http://127.0.0.1:3000/notes
curl -i -H 'Content-Type: application/json' \
  -d '{"title":" 첫 메모 "}' http://127.0.0.1:3000/notes
curl -i -X PUT -H 'Content-Type: application/json' \
  -d '{"title":"수정한 메모","done":true}' http://127.0.0.1:3000/notes/1
curl -i -X PATCH -H 'Content-Type: application/json' \
  -d '{"done":false}' http://127.0.0.1:3000/notes/1
curl -i http://127.0.0.1:3000/notes/1
curl -i -X DELETE http://127.0.0.1:3000/notes/1
curl -i http://127.0.0.1:3000/notes/1
curl -i -X DELETE http://127.0.0.1:3000/notes/1
curl -i -H 'Content-Type: application/json' \
  -d '{"title":" "}' http://127.0.0.1:3000/notes
curl -i http://127.0.0.1:3000/notes/abc
curl -i http://127.0.0.1:3000/notes/999
curl -i http://127.0.0.1:3000/missing
curl -i -H 'Content-Type: application/json' \
  -d '{"title":' http://127.0.0.1:3000/notes
```

처음 목록은 `200`과 `[]`입니다. 등록은 `201`과 `{"id":1,"title":"첫 메모","done":false}`를 반환하며 입력 앞뒤 공백은 제거됩니다. `PUT`은 `200`과 `{"id":1,"title":"수정한 메모","done":true}`를 반환하고, 이어서 보낸 `PATCH`는 제목을 유지한 채 `done`만 `false`로 바꿉니다. `DELETE`는 `204`와 빈 본문을 반환합니다. 그 뒤 상세 조회와 다시 삭제한 요청은 `404`입니다.

공백 제목, 숫자가 아닌 ID, 깨진 JSON은 `400`입니다. 정수지만 없는 `999`와 등록하지 않은 주소는 `404`입니다. `PUT`에서 `done`을 빼고 보내도 `400`이 나며, `PATCH`에 수정할 값을 하나도 보내지 않으면 `400`입니다.

이 예제의 메모는 프로세스 메모리에만 있어 서버를 재시작하면 사라지고, 서버를 여러 대 실행하면 각자의 목록을 가집니다. 실제 저장이 필요하면 `storage.js`의 함수를 데이터베이스 호출로 바꿉니다. 라우터와 오류 응답은 그대로 두고 저장 함수만 교체할 수 있는지가 이 구조를 나눈 이유입니다.