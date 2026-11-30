---
categories: [React]
title: "PocketBase 시작하기: 설치부터 로그인과 CRUD까지"
description: PocketBase를 로컬에 설치하고 식물 관리 예제로 컬렉션, 로그인, CRUD, API 접근 규칙, 파일 업로드와 백업을 익힙니다.
created: 2026-11-27
tags: [PocketBase|teal, SQLite|blue, JavaScript|blue]
platform: PocketBase
readingTime: 8
---

PocketBase는 SQLite 데이터베이스, 사용자 인증, 파일 저장, 실시간 구독을 한 프로그램에 묶은 백엔드입니다. 실행 파일 하나로 서버를 켜고, 관리자 화면에서 데이터 구조와 접근 권한을 설정할 수 있습니다.

이 글에서는 로그인한 사용자가 자신의 식물 기록만 추가하고 수정할 수 있는 예제를 만듭니다. React 없이 JavaScript로 먼저 API를 확인한 뒤, 웹앱에 연결할 때 달라지는 점을 설명합니다.

## 1. 설치하고 관리자 계정 만들기

[PocketBase 공식 다운로드](https://pocketbase.io/docs/)에서 운영체제와 CPU에 맞는 압축 파일을 받습니다. Apple Silicon Mac은 macOS ARM64를 선택합니다. 압축을 풀고 실행 파일이 있는 폴더에서 서버를 시작합니다.

macOS와 Linux:

```bash
./pocketbase serve
```

Windows PowerShell:

```powershell
.\pocketbase.exe serve
```

처음 실행하면 터미널에 관리자 계정 생성 링크가 표시됩니다. 링크를 열어 첫 관리자 계정을 만든 뒤, [관리자 화면](http://127.0.0.1:8090/_/)에서 로그인합니다. 기본 API 주소는 `http://127.0.0.1:8090/api/`입니다. JavaScript SDK에 넘길 때는 `/api/`를 뺀 서버 주소를 사용합니다.

## 2. 사용자와 식물 컬렉션 만들기

컬렉션은 데이터베이스 테이블처럼 필드와 레코드를 묶는 단위입니다. 일반 데이터에는 Base 컬렉션을, 로그인 계정에는 Auth 컬렉션을 사용합니다. View 컬렉션은 SQL 조회 결과를 읽기 전용으로 보여 줄 때 사용합니다.

관리자 화면의 **Collections**에서 기본 Auth 컬렉션인 `users`를 확인합니다. 없다면 같은 이름으로 만듭니다. 이메일과 비밀번호로 로그인할 수 있도록 `Identity/Password` 설정을 확인한 뒤, 실습용 일반 사용자 A와 B를 각각 추가합니다. 관리자 계정을 실습 코드에 넣지 않습니다.

새 Base 컬렉션을 만들고 이름을 `plants`로 지정합니다. 다음 필드를 추가합니다.

| 필드 | 유형 | 설정 |
| --- | --- | --- |
| `name` | Text | 필수 |
| `owner` | Relation | `users`를 참조하며 한 명만 선택, 필수 |
| `photo` | File | 파일 1개, 선택 입력, Protected 활성화 |

`id`는 PocketBase가 생성하므로 직접 추가하지 않습니다.

## 3. 본인 기록에만 접근할 수 있게 설정하기

`plants`의 **API Rules**에서 작업별로 잠금을 풀고 아래 규칙을 입력합니다. 잠금은 관리자만 허용한다는 뜻입니다. 잠금을 풀고 규칙을 비워 두면 로그인하지 않은 사람도 해당 작업을 할 수 있습니다.

| 작업 | 규칙 |
| --- | --- |
| List, View, Delete | `@request.auth.id != "" && owner = @request.auth.id` |
| Create | `@request.auth.id != "" && @request.body.owner = @request.auth.id` |
| Update | `@request.auth.id != "" && owner = @request.auth.id && @request.body.owner:changed = false` |

조회와 삭제는 기존 레코드의 `owner`를 확인합니다. 등록은 아직 레코드가 없으므로 요청에 담긴 `owner`를 확인합니다. 수정은 기존 소유자인지 확인하고, 소유권 자체를 변경할 수 없도록 막습니다.

프런트엔드의 필터는 표시할 결과를 좁힐 뿐입니다. API 규칙이 접근 권한을 결정합니다. 관리자 요청에는 규칙이 적용되지 않으므로 권한은 일반 사용자 계정으로 확인합니다.

## 4. JavaScript로 로그인하고 CRUD 실행하기

Node.js 20 이상을 사용합니다. PocketBase 서버는 계속 실행하고, 새 터미널에서 실습용 폴더를 만듭니다.

```bash
mkdir pocketbase-practice
cd pocketbase-practice
npm init -y
npm install pocketbase
```

아래 코드를 `practice.mjs`로 저장합니다. 관리자 화면에서 만든 일반 사용자 A의 이메일과 비밀번호를 사용합니다. 예제는 실행할 때 새 식물 하나를 만들고, 그 기록만 수정하고 삭제합니다. 기존 기록은 변경하지 않습니다.

```js
import PocketBase from 'pocketbase';

const pb = new PocketBase('http://127.0.0.1:8090');
const { PB_EMAIL, PB_PASSWORD } = process.env;
if (!PB_EMAIL || !PB_PASSWORD) {
  throw new Error('PB_EMAIL과 PB_PASSWORD를 설정합니다.');
}

const { record: user } = await pb.collection('users')
  .authWithPassword(PB_EMAIL, PB_PASSWORD);

const plants = pb.collection('plants');

const created = await plants.create({ name: '몬스테라', owner: user.id });
const record = await plants.getOne(created.id);
console.log('등록:', record.name);

const page = await plants.getList(1, 20, { sort: 'name,id' });
console.log('목록:', page.items.map(({ name }) => name));

const updated = await plants.update(created.id, { name: '몬스테라 델리시오사' });
console.log('수정:', updated.name);

await plants.delete(created.id);
console.log('실습 기록 삭제 완료');
pb.authStore.clear();
```

프로젝트 폴더에 `.env.local`을 만들고 실습 계정으로 채웁니다. 비밀번호가 담긴 파일은 Git에 올리지 않습니다.

```dotenv
PB_EMAIL=practice@example.com
PB_PASSWORD="실습 계정 비밀번호"
```

```bash
node --env-file=.env.local practice.mjs
```

실행하면 등록한 이름, 목록, 변경한 이름이 차례로 출력됩니다. `getList(1, 20)`은 첫 페이지에서 최대 20개를 반환합니다. 검색 조건이 필요하면 문자열을 직접 이어 붙이는 대신 `pb.filter('name ~ {:keyword}', { keyword })`로 검색어를 전달합니다.

### 권한이 적용되는지 확인하기

관리자 화면에서 `owner`가 각각 A와 B인 식물을 하나씩 남긴 뒤 일반 사용자 A로 확인합니다. A의 목록에 B의 식물이 나오지 않아야 합니다. A가 B의 식물 ID로 상세 조회하거나 수정하면 `404`가 반환됩니다. `404`는 실제로 없는 기록과 접근할 수 없는 기록을 구분하지 않으므로, 응답만 보고 데이터가 삭제됐다고 판단하지 않습니다.

## 5. 사진을 올리고 소유자만 열 수 있게 하기

다음 코드는 앞의 `practice.mjs`에서 **삭제 호출 전에** 넣을 수 있습니다. 같은 폴더에 `plant.jpg`를 둡니다. Protected로 설정한 파일은 일반 파일과 달리 URL만 알아서는 열 수 없으며, 단기 파일 토큰과 레코드의 View 규칙을 사용합니다.

```js
const { readFile } = await import('node:fs/promises');
const bytes = await readFile(new URL('./plant.jpg', import.meta.url));
const photo = new File([bytes], 'plant.jpg', { type: 'image/jpeg' });

const withPhoto = await plants.update(created.id, { photo });
const token = await pb.files.getToken();
const photoUrl = pb.files.getURL(withPhoto, withPhoto.photo, { token });
const response = await fetch(photoUrl);
if (!response.ok) throw new Error(`사진 조회 실패: ${response.status}`);
console.log('보호된 사진 조회:', response.status);
```

웹앱에서는 파일 입력에서 받은 `File`을 그대로 넘길 수 있습니다. 이미지 프리뷰에는 발급한 URL을 사용하되, 토큰이 포함된 주소를 로그나 영구 데이터에 남기지 않습니다.

## 6. React에 연결하기

브라우저에서 실행하는 React 앱은 PocketBase 클라이언트를 한 번 만들고 로그인과 데이터 조회에 같이 사용합니다. 새로고침 뒤 저장된 토큰을 확인하려면 `authRefresh()`를 호출합니다. `authStore.isValid`는 저장된 토큰이 만료됐는지 판단하는 데 쓰이며, 서버에서 여전히 유효한지 확인하는 요청은 아닙니다. 로그아웃은 `pb.authStore.clear()`로 로컬 토큰을 지웁니다. 서버에서 토큰을 즉시 폐기하는 동작은 아닙니다.

목록을 여러 화면에 표시한다면 `listPlants`, `renamePlant` 같은 함수에 SDK 호출을 모읍니다. TanStack Query를 쓴다면 캐시 키에 사용자 ID를 넣고 수정 후 해당 계정의 목록만 갱신합니다. 로그아웃할 때는 사용자 전용 캐시도 제거합니다. 서버 렌더링에서는 사용자 인증 상태가 섞이지 않도록 브라우저 예제의 전역 클라이언트를 서버 요청 간에 공유하지 않습니다.

다른 기기에서 바뀐 내용도 바로 보여 줘야 한다면 [Realtime API](https://pocketbase.io/docs/api-realtime/)로 변경 이벤트를 구독합니다. 현재 화면에서 저장 후 목록만 갱신하면 되는 경우에는 실시간 연결이 필요하지 않습니다.

## 7. 배포 전에 데이터와 백업 챙기기

- `pb_data`에는 SQLite 파일과 로컬 업로드 파일이 들어 있습니다. Git에서 제외하고 배포하거나 재시작해도 남는 경로에 둡니다. 컨테이너를 사용한다면 영구 볼륨을 연결합니다.
- `pb_migrations`에는 컬렉션과 API 규칙 변경을 재현하는 마이그레이션 파일을 둡니다. 데이터 디렉터리와 달리 Git에서 관리합니다.
- 공개 서버는 HTTPS로 제공하고, 관리자 접근 범위와 요청 제한을 설정합니다. 관리자 토큰과 비밀번호는 브라우저에 전달하지 않습니다.
- 관리자 화면의 **Settings → Backups**에서 백업하고, 별도 환경에서 복원해 봅니다. 외부 S3 저장소에 올린 파일은 기본 백업에 포함되지 않으므로 별도로 보호합니다.
- PocketBase는 1.0 이전 버전에서 완전한 하위 호환을 보장하지 않습니다. 버전을 고정하고, 업그레이드 전 변경 내역을 읽고 백업과 복원을 확인합니다. 중단이나 데이터 손실에 민감한 시스템이라면 도입 전에 이 제약을 검토합니다.

공식 문서: [설치](https://pocketbase.io/docs/), [인증](https://pocketbase.io/docs/authentication/), [API 규칙](https://pocketbase.io/docs/api-rules-and-filters/), [파일 처리](https://pocketbase.io/docs/files-handling/), [운영 배포와 백업](https://pocketbase.io/docs/going-to-production/)
