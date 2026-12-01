---
categories: [Next.js]
title: Next.js 시작하기
description: 프로젝트를 만들고 App Router에서 페이지와 공통 레이아웃을 구성합니다.
created: 2026-11-30
tags: [Next.js|blue, React|blue, App Router|teal]
platform: Next.js 16
readingTime: 4
---

React에서 화면을 컴포넌트로 나누는 것과, 주소마다 어떤 화면을 보여 줄지 정하는 것은 별개의 작업입니다. Next.js의 App Router에서는 파일 위치로 주소를 정하고, 여러 페이지에서 반복하는 화면은 레이아웃에 둡니다. 홈과 카운터 페이지를 만들면서 주소가 어디에서 정해지고 버튼에만 상태가 필요한 이유를 확인합니다.

## 프로젝트를 만들고 개발 서버를 실행합니다

이 예제는 Next.js 16과 TypeScript를 사용합니다. [설치 문서](https://nextjs.org/docs/app/getting-started/installation)의 최소 요구 사항은 Node.js 20.9입니다. 새로 설치한다면 지원 중인 [Node.js LTS](https://nodejs.org/)를 사용합니다.

```bash
npx create-next-app@16 next-start --ts --app --no-src-dir --no-tailwind --use-npm --empty --yes
cd next-start
npm run dev
```

`--app`은 App Router를 사용하고, `--no-src-dir`은 프로젝트 최상단에 `app` 폴더를 만듭니다. `--empty`로 시작 화면을 간단하게 만듭니다. 서버가 실행되면 [http://localhost:3000](http://localhost:3000)을 엽니다. 3000번 포트가 이미 사용 중이면 터미널의 `Local` 주소를 사용합니다.

## 파일 위치로 주소를 정합니다

[App Router](https://nextjs.org/docs/app/getting-started/layouts-and-pages)에서 `app/page.tsx`는 `/`, `app/counter/page.tsx`는 `/counter`의 화면입니다. 폴더를 나누는 것만으로 화면이 생기지는 않습니다. 브라우저에 표시할 페이지에는 `page.tsx`를 두고 컴포넌트를 기본 내보내기로 제공합니다.

먼저 `app/layout.tsx`를 아래 코드로 바꿉니다. 두 페이지에 들어갈 메뉴를 한 곳에서 관리합니다. `children`에는 현재 주소의 페이지가 들어갑니다. 가장 바깥 레이아웃에는 `html`과 `body`가 필요합니다.

```tsx
import Link from 'next/link';
import type { ReactNode } from 'react';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <nav aria-label="주 메뉴">
          <Link href="/">홈</Link>{' | '}
          <Link href="/counter">카운터</Link>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
```

`app/page.tsx`에는 홈에만 나오는 내용을 넣습니다.

```tsx
export default function Home() {
  return <h1>Next.js 첫 페이지</h1>;
}
```

## 클릭을 처리하는 부분만 클라이언트 컴포넌트로 둡니다

App Router의 페이지와 레이아웃은 기본적으로 서버 컴포넌트입니다. 카운터 페이지에서 제목을 표시하는 데는 클릭 이벤트가 필요하지 않습니다. 숫자를 기억하고 바꾸는 버튼에만 `useState`와 `onClick`이 필요하므로 해당 컴포넌트를 별도 파일로 둡니다.

`app/counter/counter-button.tsx`를 만듭니다. 파일 맨 위의 `'use client'`는 브라우저에서 상호작용할 컴포넌트의 진입점을 표시합니다.

```tsx
'use client';

import { useState } from 'react';

export default function CounterButton() {
  const [count, setCount] = useState(0);

  return (
    <button type="button" onClick={() => setCount((current) => current + 1)}>
      누른 횟수: {count}
    </button>
  );
}
```

같은 폴더에 `app/counter/page.tsx`를 만듭니다. 서버 컴포넌트인 페이지가 클라이언트 컴포넌트인 버튼을 불러와도 페이지 파일에 `'use client'`를 붙일 필요는 없습니다.

```tsx
import CounterButton from './counter-button';

export default function CounterPage() {
  return (
    <>
      <h1>카운터</h1>
      <CounterButton />
    </>
  );
}
```

홈의 `카운터` 링크를 누르면 주소가 `/counter`로 바뀌고 메뉴는 그대로 표시됩니다. 버튼을 두 번 누르면 `누른 횟수: 2`가 됩니다. 페이지를 새로고침하면 `0`으로 돌아옵니다. 이 예제는 컴포넌트 상태만 쓰므로, 다시 열어도 값이 남아야 한다면 브라우저 저장소나 서버에 별도로 저장해야 합니다.

어디에 `'use client'`를 붙일지 고민된다면 상태나 이벤트가 필요한 파일부터 찾습니다. 반대로 데이터베이스를 읽거나 비밀 키를 쓰는 코드는 서버에 둡니다. [서버와 클라이언트 컴포넌트 공식 문서](https://nextjs.org/docs/app/getting-started/server-and-client-components)에서 첫 화면이 만들어지는 과정과 두 컴포넌트를 함께 쓰는 예제를 확인할 수 있습니다.
