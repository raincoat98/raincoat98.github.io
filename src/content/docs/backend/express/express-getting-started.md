---
categories: [Express]
title: Express 시작하기
description: Express 5로 메모를 조회하고 등록하는 JSON API를 만듭니다.
created: 2026-11-30
tags: [Express|green, Node.js|green, REST API|blue]
platform: Express 5
readingTime: 4
---

메모 화면을 만들기 전에 서버가 목록을 어떻게 내려주고, 새 메모가 들어오면 어떤 응답을 보낼지 정할 수 있습니다. Express에서는 `GET /notes`와 `POST /notes`처럼 HTTP 메서드와 주소를 처리 함수에 직접 연결합니다. 메모는 메모리에만 저장하고 요청이 들어와 응답이 나가기까지의 흐름을 확인합니다.

## Express 프로젝트 만들기

[Express 5](https://expressjs.com/en/5x/starter/installing/)에는 Node.js 18 이상이 필요합니다. 새로 설치한다면 지원 중인 [Node.js LTS](https://nodejs.org/)를 사용합니다. 새 폴더에서 npm 프로젝트를 만들고 Express를 설치합니다.

```bash
mkdir express-notes
cd express-notes
npm init -y
npm install express@5
```

## JSON 요청을 읽고 입력을 확인합니다

프로젝트 루트에 `server.mjs`를 만듭니다. JSON 본문을 읽는 `express.json()`은 라우트보다 먼저 등록합니다. JSON을 읽을 수 있다는 것과 필요한 값이 들어 있다는 것은 별개이므로, 등록 처리 함수에서 제목의 타입과 공백을 확인합니다.

```js
import express from 'express';

const app = express();
const notes = [];
let nextId = 1;

app.use(express.json());

app.get('/notes', (_req, res) => {
  res.json(notes);
});

app.post('/notes', (req, res) => {
  const title = req.body?.title;
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ message: '제목을 입력하세요.' });
  }

  const note = { id: nextId++, title: title.trim() };
  notes.push(note);
  return res.status(201).json(note);
});

app.listen(3000, '127.0.0.1', () => {
  console.log('http://127.0.0.1:3000');
});
```

`app.use()`로 먼저 등록한 미들웨어가 `Content-Type: application/json` 요청의 본문을 읽어 `req.body`에 넣습니다. 조회는 기본 상태 코드인 `200`과 목록을 반환합니다. 등록은 메모를 만든 뒤 `201`과 새 메모를 반환합니다. 제목이 비어 있을 때는 저장하기 전에 `400`으로 응답합니다.

## 화면 없이 요청을 확인합니다

`node server.mjs`로 서버를 켜고 다른 터미널에서 아래 요청을 보냅니다. `-i`를 붙이면 응답 본문과 상태 코드를 함께 볼 수 있습니다.

```bash
curl -i http://127.0.0.1:3000/notes
curl -i -H 'Content-Type: application/json' \
  -d '{"title":" 첫 메모 "}' http://127.0.0.1:3000/notes
curl -i -H 'Content-Type: application/json' \
  -d '{"title":" "}' http://127.0.0.1:3000/notes
curl -i http://127.0.0.1:3000/notes
```

서버를 처음 켰다면 첫 목록은 `[]`입니다. 두 번째 요청은 `201`과 `{"id":1,"title":"첫 메모"}`를 반환하고, 빈 제목은 `400`으로 거절합니다. 마지막 목록에는 성공한 메모 한 건만 있어야 합니다.

이 예제는 서버를 재시작하면 메모가 사라집니다. 저장소를 연결하거나 여러 기능을 추가할 때는 [Express Router](https://expressjs.com/en/5x/guide/routing/)로 관련 경로를 모으고, 저장 로직은 요청 처리 함수에서 분리할 수 있습니다. 그 역할 구분을 프레임워크의 구조에 맞춰 시작하려면 [NestJS 시작하기](/backend/nestjs/nestjs-getting-started/)에서 같은 메모 API를 확인할 수 있습니다.
