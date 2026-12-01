---
categories: [React]
title: nuqs로 URL 상태 관리하기
description: React 18.3과 Ant Design 목록에서 검색어, 카테고리, 페이지 번호를 URL에 저장하고 nuqs v2로 읽고 쓰는 방법입니다.
created: 2026-06-01
tags: [React|blue, Next.js|blue, nuqs|teal, URL 상태|teal, query string|teal]
platform: nuqs v2
readingTime: 4
---

상품 목록의 검색어와 페이지 번호를 `useState`로만 관리하면 새로고침하는 순간 초기 목록으로 돌아가고, 링크를 보내도 받은 사람은 같은 결과를 볼 수 없습니다. URL을 상태의 저장소로 삼으면 주소 자체가 화면 상태가 되어 새로고침, 공유, 뒤로 가기가 같은 규칙으로 동작합니다.

이 글은 Vite의 React 18.3과 Ant Design 5에서 nuqs v2로 검색 조건을 URL에 묶는 방법을 다룹니다. Next.js App Router에 붙이는 방법은 마지막에 짧게 정리합니다.

## 브라우저 API 대신 nuqs를 쓰는 이유

`URLSearchParams`로 값을 읽고 `history.replaceState()`로 주소를 바꾸는 것만으로도 URL 상태를 만들 수 있습니다. nuqs는 그 위에서 반복되는 작업을 줄입니다.

| 작업 | URLSearchParams | nuqs |
| --- | --- | --- |
| 페이지 번호 읽기 | 문자열을 숫자로 바꾸고 기본값을 직접 정합니다. | `parseAsInteger.withDefault(1)`이 변환과 기본값을 함께 처리합니다. |
| 검색어 변경과 페이지 초기화 | 두 키를 각각 수정하고 화면 상태도 함께 갱신합니다. | `setFilters({ q, page: 1 })` 한 번으로 두 키를 바꿉니다. |
| 뒤로 가기 후 복원 | `popstate`에서 주소를 다시 읽어 상태를 맞춥니다. | 훅이 읽는 값이 주소 변경을 따라갑니다. |

파라미터 하나를 읽기만 한다면 `URLSearchParams`로 충분합니다. 검색어, 필터, 페이지처럼 함께 바뀌는 값이 여러 개라면 nuqs 쪽 코드가 짧아집니다.

## 설치와 어댑터 설정

```bash
npm install react@18.3 react-dom@18.3 nuqs@2 antd@5
npm install -D @types/react@18 @types/react-dom@18
```

nuqs는 어댑터를 통해 URL 변경을 감지합니다. Vite처럼 React만 쓰는 환경에서는 `src/main.tsx`에서 앱을 `NuqsAdapter`로 감쌉니다.

```tsx
import { createRoot } from 'react-dom/client';
import { NuqsAdapter } from 'nuqs/adapters/react';
import ProductList from './ProductList';

createRoot(document.getElementById('root')!).render(
  <NuqsAdapter>
    <ProductList />
  </NuqsAdapter>,
);
```

## 검색어, 카테고리, 페이지 번호 묶기

파서는 URL 문자열을 화면에서 쓸 값으로 바꿉니다. `page=2`는 숫자 `2`로 읽고, `category`는 선언한 값만 받습니다. 값이 없거나 파서가 읽을 수 없으면 `.withDefault()`에 지정한 값을 사용합니다. 기본값은 URL에 쓰이지 않으므로 `page=1`인 주소는 `page` 키 없이도 같은 화면을 뜻합니다.

검색 조건을 바꿀 때 페이지도 1로 되돌려야 하므로 `useQueryState` 대신 `useQueryStates`로 세 값을 함께 다룹니다.

`src/ProductList.tsx`:

```tsx
'use client';

import { Button, Input, Select, Space, Table } from 'antd';
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs';

const categories = ['all', 'peripherals', 'audio'] as const;
type Category = (typeof categories)[number];

const parsers = {
  q: parseAsString.withDefault(''),
  category: parseAsStringLiteral(categories).withDefault('all'),
  page: parseAsInteger.withDefault(1),
};

const products = [
  { name: 'Keyboard Basic', category: 'peripherals' },
  { name: 'Keyboard Pro', category: 'peripherals' },
  { name: 'Keyboard Mini', category: 'peripherals' },
  { name: 'Headphones', category: 'audio' },
];
const pageSize = 2;

export default function ProductList() {
  const [{ q, category, page }, setFilters] = useQueryStates(parsers);
  const term = q.trim().toLowerCase();
  const matches = products.filter(
    (product) =>
      (category === 'all' || category === product.category) &&
      product.name.toLowerCase().includes(term),
  );
  const lastPage = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), lastPage);

  return (
    <main>
      <Space wrap>
        <Input
          aria-label="상품 검색"
          placeholder="상품명"
          value={q}
          onChange={(event) => setFilters({ q: event.target.value, page: 1 })}
        />
        <Select<Category>
          aria-label="카테고리"
          value={category}
          options={[
            { value: 'all', label: '전체' },
            { value: 'peripherals', label: '주변기기' },
            { value: 'audio', label: '오디오' },
          ]}
          onChange={(value) => setFilters({ category: value, page: 1 })}
        />
        <Button onClick={() => setFilters(null)}>초기화</Button>
      </Space>
      <Table
        rowKey="name"
        dataSource={matches}
        columns={[{ title: '상품명', dataIndex: 'name' }]}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: false,
          onChange: (nextPage) => setFilters({ page: nextPage }, { history: 'push' }),
        }}
      />
    </main>
  );
}
```

`Table`에는 필터링한 배열 전체를 넘기고, 현재 페이지는 URL에서 읽은 값을 `pagination.current`로 전달합니다. `setFilters`는 인자로 받은 키만 갱신하므로 카테고리를 바꿔도 검색어는 유지됩니다. `setFilters(null)`은 이 훅이 관리하는 세 키를 모두 제거합니다.

## 동작 확인

1. `/?q=keyboard&category=peripherals&page=2`를 열면 2페이지에 `Keyboard Mini`가 표시됩니다.
2. 검색어를 `pro`로 바꾸면 `Keyboard Pro`가 있는 1페이지로 돌아가고, 주소에서 `page`가 빠집니다.
3. 초기화 버튼을 누르면 `q`, `category`, `page`가 모두 사라지고 전체 목록의 1페이지가 표시됩니다.
4. 페이지 2를 선택한 뒤 브라우저에서 뒤로 가기를 하면 1페이지로 돌아갑니다.

## 뒤로 가기와 history 옵션

nuqs의 기본값은 `history: 'replace'`입니다. 검색어를 한 글자씩 입력할 때마다 방문 기록이 쌓이지 않도록 검색어와 카테고리는 기본값을 그대로 씁니다. 페이지 이동은 돌아올 지점이 필요하므로 `{ history: 'push' }`를 지정해 새 기록을 추가합니다.

## Next.js App Router에 붙이기

같은 목록 컴포넌트를 서버 환경에서도 쓸 수 있습니다. 루트 레이아웃에 `nuqs/adapters/next/app`의 어댑터를 추가합니다.

```tsx
// app/layout.tsx
import type { ReactNode } from 'react';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <NuqsAdapter>{children}</NuqsAdapter>
      </body>
    </html>
  );
}
```

목록 컴포넌트를 `app/products/ProductList.tsx`로 옮기고 `app/products/page.tsx`에서 불러옵니다. 정적 렌더링에서 검색 파라미터를 읽는 컴포넌트는 `Suspense` 경계 안에 두어야 합니다.

```tsx
// app/products/page.tsx
import { Suspense } from 'react';
import ProductList from './ProductList';

export default function ProductsPage() {
  return (
    <Suspense fallback={<p>목록을 불러오는 중</p>}>
      <ProductList />
    </Suspense>
  );
}
```

이 예제는 브라우저에서 목록을 필터링하므로 기본값인 `shallow: true`를 유지합니다. 이때 서버 요청은 발생하지 않습니다. 서버 컴포넌트가 `searchParams`를 읽어 결과를 다시 렌더링해야 한다면 해당 업데이트에 `shallow: false`를 지정하고, 서버 응답을 기다리는 동안 로딩 상태가 필요하면 `useTransition`을 함께 사용합니다. `shallow` 옵션은 서버 렌더링이 가능한 프레임워크에서만 의미가 있고 React SPA에서는 효과가 없습니다.

## 남는 제약

- `/?page=999`처럼 범위를 벗어난 주소로 들어오면 마지막 페이지를 표시하지만 주소를 고쳐 쓰지는 않습니다.
- nuqs는 자신의 훅을 통한 변경을 추적합니다. 컴포넌트 밖에서 `history.pushState()`를 직접 호출하면 훅이 갱신되지 않습니다.
- 필터 결과를 서버에서 조회한다면 URL 상태와 데이터 요청 시점을 따로 맞춰야 합니다. 이 글의 예제는 클라이언트 필터링만 다룹니다.

공식 문서: [nuqs 소개](https://nuqs.dev/), [기본 사용법](https://nuqs.dev/docs/basic-usage), [옵션](https://nuqs.dev/docs/options), [어댑터](https://nuqs.dev/docs/adapters), [Ant Design Table](https://ant.design/components/table/)