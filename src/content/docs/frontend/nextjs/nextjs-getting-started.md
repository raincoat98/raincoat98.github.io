---
categories: [Next.js]
title: Next.js 시작하기
description: Next.js가 하는 일부터 페이지와 주소, 서버와 클라이언트 컴포넌트, 데이터 저장과 배포까지 예제로 설명합니다.
created: 2026-11-30
tags: [Next.js|blue, React|blue, App Router|teal]
platform: Next.js 16
readingTime: 14
---

Next.js를 처음 접한다면 “React는 알겠는데, 왜 다른 프레임워크가 필요하지?”라는 질문부터 시작하기 쉽습니다. 이 글은 화면 하나를 띄우는 것부터 시작해, 블로그 목록과 상세 페이지, 데이터 저장까지 같은 프로젝트에서 차례로 확장합니다. 코드를 복사해 실행하면서 각 파일이 왜 필요한지 확인합니다.

## Next.js란?

Next.js는 React로 만든 화면을 실제 웹사이트로 묶어 주는 프레임워크입니다. React는 버튼이나 목록 같은 UI를 컴포넌트로 만드는 라이브러리이고, 주소마다 어떤 컴포넌트를 보여 줄지, 첫 HTML을 서버에서 만들지, 비밀 키를 쓰는 코드를 어디에 둘지는 정하지 않습니다. Next.js는 이 부분을 정해진 규칙으로 제공합니다.

그래서 Next.js 프로젝트에서는 `app` 폴더에 파일을 만들면 그 위치가 주소가 됩니다. `app/page.tsx`는 `/`, `app/about/page.tsx`는 `/about`입니다. 페이지에서 데이터를 직접 읽는 코드를 쓸 수 있고, 브라우저에는 JavaScript가 필요한 부분만 보낼 수 있습니다. 서버가 필요 없는 정적 사이트로도 만들 수 있습니다.

React 자체를 대신하는 도구가 아니므로 `useState`, `onClick`, JSX 같은 React 문법은 그대로 사용합니다. 다만 Next.js에는 서버와 브라우저에서 실행되는 코드의 경계가 있고, 배포할 때 서버가 필요한 기능이 따로 있습니다. 이 글에서는 그 경계를 직접 확인합니다.

## React와 Next.js의 차이

[React](https://react.dev/)는 컴포넌트로 UI를 만드는 라이브러리입니다. `useState`, 이벤트 처리, JSX는 Next.js에서도 그대로 씁니다. [Next.js](https://nextjs.org/docs)는 React 위에서 주소를 화면에 연결하고, HTML을 언제 만들지 정하며, 서버 코드를 실행할 수 있게 하는 프레임워크입니다.

| 비교 기준 | React와 Vite로 만든 SPA | Next.js App Router |
|---|---|---|
| 주소와 화면 연결 | React Router 같은 도구를 선택해 연결합니다. | `app`의 폴더와 `page.tsx`로 주소를 정합니다. |
| 첫 화면 | 일반적인 SPA 구성에서는 브라우저가 JavaScript를 실행해 화면을 만듭니다. | 빌드하거나 요청을 받을 때 HTML을 만들 수 있습니다. |
| 데이터 접근 | 브라우저에서 기존 API를 호출하는 구성이 흔합니다. | 서버 컴포넌트에서 데이터 소스를 직접 읽거나 브라우저에서 API를 호출할 수 있습니다. |
| 배포 | 빌드한 파일을 정적 호스팅에 올릴 수 있습니다. | 정적 내보내기도 가능하지만, 요청 시 실행할 기능에는 서버가 필요합니다. |

여기서 비교 대상은 React 자체가 아니라 Vite로 만든 일반적인 SPA입니다. React Router에 서버 렌더링을 붙이는 구성도 가능하고, Next.js에서도 브라우저에서만 데이터를 읽을 수 있습니다.

공개 상품 상세나 기술 블로그처럼 본문과 제목을 주소별로 제공하거나, 비밀 키를 쓰는 데이터 요청을 화면과 같은 프로젝트에서 처리해야 한다면 Next.js를 검토할 만합니다. 반면 로그인 뒤에만 보이는 관리 화면에 이미 별도 API가 있고 정적 파일만 배포하면 된다면 React와 Vite만으로도 충분할 수 있습니다. Next.js를 선택하면 서버 실행 환경과 데이터 갱신 시점도 함께 설계해야 합니다.

## 프로젝트 만들기

예제는 Next.js 16의 **App Router**와 TypeScript를 사용합니다. 기존 프로젝트에서 `pages` 폴더와 `getServerSideProps`를 본다면 Pages Router 쪽 문서입니다. 새 실습에서는 `app` 폴더의 규칙만 사용합니다. Node.js는 [최소 20.9](https://nextjs.org/docs/app/getting-started/installation)가 필요하며 새로 설치할 때는 지원 중인 LTS를 사용합니다.

```bash
npx create-next-app@16 next-start --ts --app --no-src-dir --no-tailwind --no-cache-components --use-npm --empty --yes
cd next-start
npm run dev
```

`--no-src-dir`을 사용하므로 아래 파일들은 프로젝트 루트의 `app` 폴더 아래에 만듭니다. 예제에서는 빌드 시 생성되는 페이지와 요청마다 만드는 페이지를 먼저 구분하려고 `--no-cache-components`를 지정합니다. 개발 서버가 켜지면 터미널의 `Local` 주소를 엽니다.

## 첫 페이지를 열어 봅니다

`app/page.tsx`를 아래 코드로 바꾼 뒤 브라우저를 새로고침합니다. 화면에 `첫 화면입니다`가 나오면 첫 페이지가 동작한 것입니다. 파일을 저장하면 개발 서버가 자동으로 화면을 갱신합니다.

```tsx
export default function Home() {
  return <h1>첫 화면입니다</h1>;
}
```

파일 이름이 `page.tsx`인 것이 중요합니다. `app/page.tsx`는 `/`, `app/about/page.tsx`는 `/about`의 화면입니다. 폴더만 만들고 `page.tsx`가 없으면 그 주소는 열리지 않습니다. 이 규칙이 [파일 기반 라우팅](https://nextjs.org/docs/app/getting-started/layouts-and-pages)입니다.

같은 폴더의 `app/layout.tsx`는 모든 페이지를 감싸는 공통 틀입니다. `children` 자리에 현재 페이지가 들어가고, `<html>`과 `<body>`는 이 파일에 한 번만 둡니다. 나중에 페이지 간 메뉴를 추가할 때도 레이아웃을 고칩니다.

## 용어를 먼저 정리합니다

| 용어 | 이 글에서의 뜻 |
|---|---|
| 페이지 | 특정 주소에서 보여 주는 화면입니다. `page.tsx`로 만듭니다. |
| 레이아웃 | 여러 페이지가 공유하는 바깥 틀입니다. `layout.tsx`로 만듭니다. |
| 서버 컴포넌트 | 서버에서 실행되고 브라우저로 보내는 JavaScript를 늘리지 않는 기본 컴포넌트입니다. |
| 클라이언트 컴포넌트 | 상태나 클릭 처리처럼 브라우저에서 실행되어야 하는 컴포넌트입니다. `'use client'`로 표시합니다. |
| Server Action | 폼 제출 같은 변경 작업을 서버에서 실행하는 함수입니다. `'use server'`로 표시합니다. |
| Route Handler | 다른 프로그램이 호출할 수 있는 HTTP API를 만드는 `route.ts` 파일입니다. |
| 정적 렌더링 | 빌드할 때 HTML을 미리 만들어 두는 방식입니다. |
| 동적 렌더링 | 요청마다 HTML을 새로 만드는 방식입니다. |

## 목록과 상세 주소를 연결합니다

지금까지 만든 홈 페이지를 글 목록으로 바꾸고, 글마다 상세 주소를 붙입니다.

`app/layout.tsx`에는 페이지마다 반복할 메뉴를 둡니다. `children`에 현재 페이지가 들어갑니다. 루트 레이아웃의 `html`과 `body`는 필수이며, `Link`를 쓰면 내부 주소로 이동할 때 Next.js가 화면 전환을 처리합니다.

```tsx
import Link from 'next/link';
import type { ReactNode } from 'react';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <nav aria-label="주 메뉴"><Link href="/">글 목록</Link></nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
```

실습은 외부 API나 DB 없이 실행할 수 있도록 `app/posts/data.ts`에 공개 글 두 편을 둡니다. 이 파일은 요청을 처리하는 페이지가 아니라 페이지와 API가 함께 읽는 데이터입니다.

```ts
export const posts = [
  {
    slug: 'first-post',
    title: '첫 글',
    summary: '목록에서 상세 페이지를 여는 예제입니다.',
    body: '이 주소를 새 탭에 붙여 넣어도 같은 글을 열 수 있습니다.',
  },
  {
    slug: 'second-post',
    title: '두 번째 글',
    summary: '다른 주소에 다른 글이 연결되는 예제입니다.',
    body: '주소에 들어 있는 slug로 화면에 표시할 글을 고릅니다.',
  },
];

export function findPost(slug: string) {
  return posts.find((post) => post.slug === slug);
}
```

`app/page.tsx`에는 목록만 표시합니다. 서버 컴포넌트에서는 데이터 파일을 직접 읽을 수 있으므로 뒤에서 만들 `/api/posts`에 HTTP 요청을 보낼 필요가 없습니다.

```tsx
import Link from 'next/link';
import { posts } from './posts/data';

export default function Home() {
  return (
    <>
      <h1>글 목록</h1>
      <ul>
        {posts.map(({ slug, title }) => (
          <li key={slug}><Link href={`/posts/${slug}`}>{title}</Link></li>
        ))}
      </ul>
    </>
  );
}
```

## 클릭이 필요한 부분만 브라우저에 둡니다

App Router의 페이지와 레이아웃은 기본적으로 [서버 컴포넌트](https://nextjs.org/docs/app/getting-started/server-and-client-components)입니다. 상세 페이지는 글을 읽고 표시합니다. 요약을 펼쳤는지 기억하고 클릭을 처리하는 일은 브라우저에 남겨 둡니다. `app/posts/[slug]/summary-button.tsx`를 아래처럼 작성합니다.

```tsx
'use client';

import { useState } from 'react';

export default function SummaryButton({ summary }: { summary: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? '요약 접기' : '요약 펼치기'}
      </button>
      {open && <p>{summary}</p>}
    </>
  );
}
```

`'use client'`는 브라우저로 보낼 모듈의 경계를 정합니다. 파일이 가져오는 모듈도 그 경계에 들어가므로 데이터베이스 코드나 비밀 키를 그곳에서 가져오지 않습니다. 클라이언트 컴포넌트도 첫 방문 때 HTML 생성에 참여할 수 있고, 브라우저에서 이벤트가 연결된 뒤 버튼이 동작합니다. `window`나 `localStorage`를 쓴다면 첫 렌더링에 바로 접근하지 않고 이벤트 처리나 `useEffect`에서 읽습니다.

## 상세 페이지에서 제목과 읽기 기록을 처리합니다

`app/posts/[slug]/page.tsx`는 `params`를 기다려 글을 찾습니다. 없는 글은 `notFound()`로 처리합니다. `generateMetadata()`는 브라우저 탭에 표시할 제목과 검색 또는 공유에 사용할 설명을 만듭니다. 메타데이터를 지정한다고 검색 순위가 보장되는 것은 아닙니다.

읽기 기록은 화면에서만 기억하는 요약 상태와 다르게 새로고침 후에도 남아야 합니다. 마지막으로 읽은 글 하나만 [쿠키](https://nextjs.org/docs/app/api-reference/functions/cookies)에 저장합니다. 폼을 제출하면 [Server Action](https://nextjs.org/docs/app/getting-started/mutating-data)이 서버에서 쿠키를 설정하고, Next.js가 갱신된 화면을 반환합니다.

```tsx
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { findPost } from '../data';
import SummaryButton from './summary-button';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = findPost((await params).slug);
  if (!post) notFound();
  return { title: post.title, description: post.summary };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = findPost(slug);
  if (!post) notFound();

  const lastRead = (await cookies()).get('last-read')?.value;

  async function markAsRead() {
    'use server';
    (await cookies()).set('last-read', slug, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  return (
    <article>
      <h1>{post.title}</h1>
      <p>{post.body}</p>
      <SummaryButton summary={post.summary} />
      <form action={markAsRead}>
        <button type="submit">마지막으로 읽은 글로 저장</button>
      </form>
      {lastRead === slug && <p>마지막으로 읽은 글입니다.</p>}
    </article>
  );
}
```

목록에서 첫 글을 열면 주소와 브라우저 탭 제목이 바뀝니다. 요약을 펼치고 글을 읽은 것으로 저장한 뒤 새로고침합니다. 요약 버튼은 다시 접히지만 읽기 표시는 남습니다. 두 번째 글을 저장하면 표시는 그 글에만 나옵니다. 존재하지 않는 `/posts/missing`에서는 글 대신 기본 오류 페이지가 표시됩니다.

이 쿠키는 브라우저 하나의 읽기 표시일 뿐 계정 데이터는 아닙니다. 계정에 속한 데이터를 바꾸는 액션이라면 서버에서 로그인과 해당 데이터에 대한 권한을 다시 확인합니다. [데이터 보안 문서](https://nextjs.org/docs/app/guides/data-security)에서 서버 함수와 클라이언트에 전달할 데이터의 경계를 확인할 수 있습니다.

## 다른 프로그램에서 읽을 API를 만듭니다

서버 컴포넌트가 같은 앱의 데이터를 읽을 때는 함수 호출로 충분합니다. 다른 앱이나 외부 도구가 HTTP로 글 목록을 받아야 한다면 [Route Handler](https://nextjs.org/docs/app/getting-started/route-handlers)를 둡니다. `app/api/posts/route.ts`를 만들고 `GET`을 내보냅니다. `route.ts`는 HTML 페이지가 아닌 HTTP 응답을 반환하며, 같은 주소에 `page.tsx`와 함께 둘 수 없습니다.

```ts
import { posts } from '../../posts/data';

export function GET() {
  return Response.json(posts.map(({ slug, title }) => ({ slug, title })));
}
```

```bash
curl -i http://localhost:3000/api/posts
```

응답은 `200`과 글 두 편의 `slug`, `title`을 담은 JSON 배열입니다. 요약이나 본문은 목록을 쓰는 쪽에 필요하지 않아 응답에서 뺐습니다. 앱의 폼에서 서버 함수를 호출할 때는 Server Action이, 다른 프로그램과 URL 기반 요청 규칙을 공유할 때는 Route Handler가 맞습니다.

## 렌더링 시점과 캐시를 구분합니다

CSR은 브라우저에서 화면을 만드는 방식입니다. SSG는 빌드 단계에서 HTML을 미리 만들고, SSR은 요청을 받았을 때 서버에서 화면을 만듭니다. ISR은 미리 만든 페이지를 배포 이후에도 다시 생성할 수 있게 합니다. 서버 컴포넌트라는 이름만으로 요청마다 다시 실행된다고 판단할 수는 없습니다. 이 예제에서 목록은 빌드할 때 만들 수 있지만, 상세 페이지는 브라우저마다 다른 쿠키를 읽어야 하므로 요청 시 렌더링됩니다.

데이터를 다시 요청할지 정하는 캐시와, 페이지 HTML을 언제 생성할지는 별개의 결정입니다. 예제처럼 Cache Components를 끈 상태에서 서버 `fetch()`를 쓴다면 같은 응답을 재사용할 때 `cache: 'force-cache'`, 매 요청에서 새로 읽어야 할 때 `cache: 'no-store'`를 지정합니다. 몇 분 전 데이터도 괜찮다면 `next: { revalidate: 300 }`처럼 갱신 주기를 정할 수 있습니다. 로그인한 사람마다 다른 응답에는 공유 캐시를 적용하기 전에 캐시 범위를 먼저 확인합니다.

Cache Components를 켠 프로젝트에서는 [`use cache`와 `cacheLife`](https://nextjs.org/docs/app/getting-started/caching)를 기준으로 봅니다. 느린 목록 조회를 기다리는 동안 페이지 단위 안내가 필요하면 `loading.tsx`, 일부 영역만 늦게 표시하려면 `Suspense`를 사용합니다. 없는 데이터는 `notFound()`, 예상하지 못한 렌더링 오류는 [`error.tsx`](https://nextjs.org/docs/app/getting-started/error-handling)로 나눠 처리합니다. 이 예제의 데이터는 로컬에 있어 로딩 화면을 보기 위해 지연을 추가하지 않았습니다.

## SQLite에 저장한 메모를 조회하고 갱신합니다

앞의 글 목록은 소스 코드에 고정되어 있습니다. 사용자가 내용을 추가하는 화면에서는 DB가 원본이 됩니다. `/notes`를 추가해 서버 컴포넌트에서 SQLite를 조회하고, 메모를 저장한 사람이 새 항목을 바로 볼 수 있도록 캐시를 갱신합니다.

이 실습에는 Node.js 24 LTS의 [`node:sqlite`](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)를 사용합니다. 프로젝트 루트에서 `npm install -D @types/node@24`를 실행합니다. 서버가 처음 DB를 열 때 프로젝트 루트에 `notes.sqlite`를 만듭니다. 이 파일은 Git에 올리지 않습니다.

`app/notes/data.ts`에 조회와 저장을 둡니다. 조회 결과에는 [캐시 태그](https://nextjs.org/docs/app/api-reference/functions/unstable_cache)를 붙입니다. 태그는 저장 뒤 어떤 조회 결과를 만료할지 가리키는 이름입니다. SQL의 `?` 자리에 제목을 전달하므로 사용자 입력을 SQL 문장에 직접 붙이지 않습니다.

```ts
import { unstable_cache } from 'next/cache';
import { DatabaseSync } from 'node:sqlite';

type Note = { id: number; title: string };
export const NOTES_TAG = 'notes';

let database: DatabaseSync | undefined;

function getDatabase() {
  if (database) return database;

  database = new DatabaseSync('notes.sqlite');
  database.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL
    )
  `);
  return database;
}

export const listNotes = unstable_cache(
  async () =>
    getDatabase().prepare('SELECT id, title FROM notes ORDER BY id DESC').all() as Note[],
  ['notes-list'],
  { tags: [NOTES_TAG], revalidate: 60 },
);

export function insertNote(title: string) {
  getDatabase().prepare('INSERT INTO notes (title) VALUES (?)').run(title);
}
```

`app/notes/page.tsx`에서는 요청이 올 때까지 기다린 뒤 목록을 읽습니다. [`connection()`](https://nextjs.org/docs/app/api-reference/functions/connection)을 `listNotes()` 앞에 두면 빌드 중에 로컬 DB를 열지 않습니다. 폼을 제출하면 Server Action이 입력을 검사하고 DB에 먼저 저장한 뒤 [`updateTag()`](https://nextjs.org/docs/app/api-reference/functions/updateTag)로 기존 목록 캐시를 만료합니다.

```tsx
import { updateTag } from 'next/cache';
import { connection } from 'next/server';
import { insertNote, listNotes, NOTES_TAG } from './data';

export default async function NotesPage() {
  await connection();
  const notes = await listNotes();

  async function addNote(formData: FormData) {
    'use server';
    const value = formData.get('title');
    if (typeof value !== 'string') return;
    const title = value.trim();
    if (!title || title.length > 100) return;

    insertNote(title);
    updateTag(NOTES_TAG);
  }

  return (
    <>
      <h1>메모</h1>
      <form action={addNote}>
        <label>
          제목 <input name="title" required maxLength={100} pattern={'.*\\S.*'} />
        </label>
        <button type="submit">메모 추가</button>
      </form>
      {notes.length === 0 ? (
        <p>저장된 메모가 없습니다.</p>
      ) : (
        <ul>
          {notes.map(({ id, title }) => <li key={id}>{title}</li>)}
        </ul>
      )}
    </>
  );
}
```

개발 서버를 켜고 `/notes`에서 빈 목록을 확인합니다. 메모를 두 개 등록하면 새로고침하지 않아도 최근 메모가 위에 나타납니다. 새로고침하거나 서버를 재시작해도 `notes.sqlite`가 남아 있으면 목록을 다시 읽을 수 있습니다.

페이지가 요청 시 렌더링된다고 해서 매번 DB를 읽는 것은 아닙니다. 목록은 캐시에서 가져올 수 있기 때문에 DB에만 저장하고 캐시를 비우지 않으면 이전 목록이 보일 수 있습니다. `updateTag()`는 태그가 붙은 결과를 즉시 만료시켜, 저장 직후 화면을 다시 만들 때 DB에서 새 결과를 읽게 합니다.

이 예제는 Cache Components를 끈 구성에 맞춰 `unstable_cache()`를 사용합니다. Cache Components를 켠 프로젝트에서는 [`use cache`와 `cacheTag`](https://nextjs.org/docs/app/getting-started/caching)로 조회 캐시에 태그를 붙일 수 있습니다. 또한 이 메모 목록은 모든 방문자에게 공개되는 로컬 실습입니다. 개인 메모라면 서버에서 사용자 권한을 확인하고 캐시도 사용자별로 분리합니다. 서버가 여러 대이거나 로컬 파일이 배포 때 사라지는 환경이라면 각 서버의 SQLite 파일을 공유 DB처럼 사용할 수 없습니다.

## 운영 빌드와 배포 방식 고르기

개발 서버를 끄고 아래 명령으로 운영 환경에 가까운 상태를 확인합니다. 빌드 출력에서 정적 경로와 요청 시 실행하는 경로를 구분할 수 있습니다.

```bash
npm run build
npm run start
```

이 예제처럼 요청 시 쿠키를 읽고 Server Action을 실행하는 앱은 서버가 필요합니다. Vercel이 필수는 아닙니다. Node.js 호스팅이나 Docker에서도 실행할 수 있습니다. GitHub Pages처럼 정적 파일만 제공하는 곳에는 [`output: 'export'`](https://nextjs.org/docs/app/guides/static-exports)를 사용할 수 있지만, 이 경우 요청 시 동작하는 쿠키 처리나 Server Action은 사용할 수 없습니다.

프로젝트가 커지면 [환경 변수](https://nextjs.org/docs/app/guides/environment-variables)에서 비밀 키를 서버에만 두고, 브라우저에 공개해도 되는 변수에만 `NEXT_PUBLIC_`을 붙입니다. 화면에서는 [이미지](https://nextjs.org/docs/app/getting-started/images), [폰트](https://nextjs.org/docs/app/getting-started/fonts), [CSS](https://nextjs.org/docs/app/getting-started/css)를 실제 배포 방식과 함께 확인합니다. 정적 호스팅인지 서버 배포인지 먼저 정하면, 개발 중에 동작하던 기능이 배포 후 사라지는 일을 줄일 수 있습니다.
