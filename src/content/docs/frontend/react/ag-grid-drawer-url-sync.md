---
categories: [React]
title: AG Grid 상세 Drawer와 URL 동기화
series: AG Grid
order: 20
description: React Router의 useSearchParams로 상품 ID와 페이지 번호를 URL에 저장하고, 새로고침이나 링크 공유 후에도 Ant Design Drawer와 AG Grid의 선택 행, 페이지를 복원하는 방법입니다.
created: 2026-02-13
tags: [React|blue, AG Grid|blue, Drawer|teal, URL 상태|teal, React Router|teal]
platform: AG Grid v33+
readingTime: 5
---

상품 목록의 2페이지에서 상세를 열고 새로고침하면 Drawer가 닫히고 1페이지로 돌아갑니다. 상세 화면의 URL을 동료에게 보내도 같은 상품이 열리지 않습니다. 상세 열림 상태와 페이지 번호를 컴포넌트 상태에만 두었기 때문입니다.

이 글은 URL의 `page`와 `id`를 상태의 원본으로 두고 Ant Design Drawer, AG Grid의 페이지와 선택 행을 그 값에서 파생하는 방법을 설명합니다. React Router 6, AG Grid v33, Ant Design 5를 사용합니다.

## URL에 저장할 값

`/products?page=2&id=p8`은 2페이지에서 `p8` 상품의 상세를 연 상태입니다. `page`는 1부터 세고, AG Grid의 페이지 인덱스는 0부터 시작합니다. `id`가 없으면 Drawer를 닫고, 있으면 해당 상품을 찾아 엽니다. Drawer의 열림 상태를 따로 저장하지 않습니다.

`page`는 그리드 페이지를, `id`는 Drawer 내용을 정합니다. 행을 열 때는 현재 페이지도 함께 기록하고, 페이지를 이동할 때는 `id`를 지워 Drawer를 닫습니다. URL을 직접 고쳐 `page`가 `id`의 페이지와 다르면 Drawer만 열리고 행은 선택되지 않습니다.

`page`가 없고 `id`만 있으면 `id`가 있는 페이지를 그리드 페이지로 사용합니다. 앱에서 행을 열 때는 항상 `page`도 기록하므로, 이 규칙은 직접 만든 링크를 위한 보완입니다.

`useSearchParams`는 현재 쿼리를 읽고, setter로 주소를 바꾸면 컴포넌트를 다시 렌더링합니다. setter는 기본적으로 방문 기록을 추가하므로 뒤로 가기로 이전 URL에 돌아갈 수 있습니다.

## 예제 실행 준비

필요한 패키지를 설치합니다.

```bash
npm install ag-grid-community@33 ag-grid-react@33 antd@5 react-router-dom@6
```

컴포넌트는 React Router 6의 `BrowserRouter` 안에서 렌더링합니다.

```tsx
// src/main.tsx
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import ProductsPage from './ProductsPage';

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <ProductsPage />
  </BrowserRouter>,
);
```

## 목록과 Drawer 연결

```tsx
// src/ProductsPage.tsx
import { useEffect, useState } from 'react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import type { ColDef, GetRowIdParams, GridApi } from 'ag-grid-community';
import { AgGridReact } from 'ag-grid-react';
import { Button, Drawer } from 'antd';
import { useSearchParams } from 'react-router-dom';

ModuleRegistry.registerModules([AllCommunityModule]);

type Product = {
  id: string;
  name: string;
  price: number;
};

const products: Product[] = [
  { id: 'p1', name: '키보드', price: 69000 },
  { id: 'p2', name: '마우스', price: 29000 },
  { id: 'p3', name: '모니터', price: 249000 },
  { id: 'p4', name: '헤드폰', price: 89000 },
  { id: 'p5', name: '웹캠', price: 49000 },
  { id: 'p6', name: '마이크', price: 59000 },
  { id: 'p7', name: '스피커', price: 119000 },
  { id: 'p8', name: '태블릿', price: 429000 },
  { id: 'p9', name: '노트북', price: 1290000 },
  { id: 'p10', name: '프린터', price: 189000 },
];

const pageSize = 5;
const pageCount = Math.ceil(products.length / pageSize);

const columnDefs: ColDef<Product>[] = [
  { field: 'name', headerName: '상품명', flex: 1 },
  {
    field: 'price',
    headerName: '가격',
    width: 120,
    valueFormatter: ({ value }) => `${(value ?? 0).toLocaleString('ko-KR')}원`,
  },
];

const rowSelection = {
  mode: 'singleRow',
  checkboxes: false,
  enableClickSelection: false,
} as const;

const getRowId = (params: GetRowIdParams<Product>) => params.data.id;

function clampPage(value: number, fallback: number) {
  if (!Number.isSafeInteger(value)) return fallback;
  return Math.min(Math.max(value, 1), pageCount);
}

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const [api, setApi] = useState<GridApi<Product> | null>(null);

  const selectedId = params.get('id') || undefined;
  const productIndex = selectedId
    ? products.findIndex((product) => product.id === selectedId)
    : -1;
  const product = productIndex >= 0 ? products[productIndex] : undefined;

  const productPage = product ? Math.floor(productIndex / pageSize) + 1 : 1;
  const pageParam = params.get('page');
  const page =
    pageParam === null ? productPage : clampPage(Number(pageParam), productPage);

  function updateUrl(nextPage: number, id?: string) {
    const next = new URLSearchParams(params);
    next.set('page', String(nextPage));
    if (id) next.set('id', id);
    else next.delete('id');
    setParams(next);
  }

  useEffect(() => {
    if (!api) return;

    const targetPage = page - 1;
    if (api.paginationGetCurrentPage() !== targetPage) {
      api.paginationGoToPage(targetPage);
    }

    const node = selectedId ? api.getRowNode(selectedId) : undefined;
    const rowIndex = node?.rowIndex ?? null;
    const isOnPage =
      rowIndex !== null &&
      Math.floor(rowIndex / api.paginationGetPageSize()) === targetPage;

    if (node && isOnPage) {
      node.setSelected(true);
      api.ensureNodeVisible(node, 'middle');
    } else {
      api.deselectAll();
    }
  }, [api, page, selectedId]);

  return (
    <>
      <div style={{ height: 160 }}>
        <AgGridReact<Product>
          rowData={products}
          columnDefs={columnDefs}
          rowHeight={40}
          getRowId={getRowId}
          rowSelection={rowSelection}
          pagination
          paginationPageSize={pageSize}
          suppressPaginationPanel
          onFirstDataRendered={(event) => setApi(event.api)}
          onRowClicked={({ data }) => {
            if (data && data.id !== selectedId) {
              updateUrl(page, data.id);
            }
          }}
        />
      </div>

      <Button disabled={page === 1} onClick={() => updateUrl(page - 1)}>
        이전
      </Button>
      <span style={{ margin: '0 12px' }}>
        {page} / {pageCount}
      </span>
      <Button disabled={page === pageCount} onClick={() => updateUrl(page + 1)}>
        다음
      </Button>

      <Drawer
        title={product?.name ?? '상품 상세'}
        open={Boolean(product)}
        onClose={() => updateUrl(page)}
      >
        {product && <p>가격: {product.price.toLocaleString('ko-KR')}원</p>}
      </Drawer>
    </>
  );
}
```

## 그리드 페이지 맞추기

effect는 api가 준비된 뒤 실행됩니다. 먼저 `paginationGetCurrentPage()`로 그리드의 현재 페이지를 확인하고, URL의 page와 다를 때만 `paginationGoToPage(page - 1)`를 호출합니다. 같은 페이지로 다시 이동하지 않도록 하는 조건입니다.

URL의 page는 1부터, AG Grid의 페이지 인덱스는 0부터입니다. `paginationGoToPage`는 없는 페이지를 요청하면 마지막 페이지로 이동하므로, URL 값을 1과 `pageCount` 사이로 자른 뒤 넘깁니다.

## 선택 행과 스크롤

`getRowId`가 상품 id를 반환하므로 `getRowNode(selectedId)`로 행을 찾을 수 있습니다. 예제의 클라이언트 행 모델에서 행의 `rowIndex`는 페이지가 아니라 전체 데이터 기준입니다. `paginationGetPageSize()`로 나눈 몫이 현재 페이지 인덱스와 같을 때만 선택하고 스크롤합니다.

`ensureNodeVisible(node, 'middle')`은 대상 행을 뷰포트 안으로 스크롤합니다. 이 함수는 페이지를 바꾸지 않으므로, 다른 페이지의 행이면 선택하지 않고 `deselectAll()`로 선택을 비웁니다.

`ensureNodeVisible`은 첫 데이터 렌더링 전에는 효과가 없습니다. 그래서 `onFirstDataRendered`에서 api를 저장한 뒤 effect에서 호출합니다.

## 클릭과 선택

`rowSelection`은 단일 행 선택으로 두고 체크박스와 클릭 선택을 끕니다. v33의 선택 옵션에서 `checkboxes` 기본값은 `true`, `enableClickSelection` 기본값은 `false`입니다. 클릭으로 그리드가 선택을 바꾸면 URL과 선택이 어긋날 수 있으므로, 클릭은 URL만 바꾸고 선택은 effect가 URL을 보고 적용합니다.

`onRowClicked`는 이미 열린 상품을 다시 클릭하면 URL을 바꾸지 않습니다.

## 페이지 버튼

이전과 다음 버튼은 URL의 page를 바꾸고 `id`를 지웁니다. 페이지를 이동하면 Drawer를 닫는 동작입니다. 그리드의 기본 페이지 패널은 `suppressPaginationPanel`로 숨깁니다. 페이지를 바꾸는 주체를 URL로 하나만 두기 위해서입니다. 기본 패널을 그대로 두면 그리드 내부 페이지와 URL이 따로 바뀔 수 있습니다.

## 확인

1. `/products`를 열면 1페이지가 보이고 Drawer는 닫혀 있습니다.
2. `p3` 행을 클릭하면 URL이 `?page=1&id=p3`이 되고 Drawer와 선택 행이 표시됩니다.
3. 새로고침해도 같은 페이지, 같은 상품, 같은 선택이 복원됩니다.
4. Drawer를 닫고 다음 버튼을 누르면 URL이 `?page=2`가 되고 `p6`부터 표시됩니다.
5. `p6`을 클릭하면 `?page=2&id=p6`이 되고 해당 행이 선택됩니다.
6. 새 탭에서 `/products?id=p10`을 열면 page가 없으므로 2페이지로 계산되고, `p10`이 보이도록 스크롤되며 선택됩니다.
7. 메인 탭에서 뒤로 가기를 누르면 이전 URL로 돌아가고 Drawer와 선택도 그 값에 맞춰집니다.

## 한계

서버 페이지네이션이나 무한 스크롤을 쓰면 URL의 페이지 데이터가 아직 없을 수 있습니다. 이때는 페이지 데이터를 먼저 요청하고, 행이 모델에 들어온 뒤 선택과 스크롤을 적용해야 합니다. `getRowNode`가 `undefined`를 반환하면 아직 로드되지 않았거나 해당 id가 없는 상태입니다. `onFirstDataRendered`는 한 번만 호출되므로, 데이터를 교체한 뒤에는 같은 복원 로직을 다시 실행해야 합니다.

`id`가 데이터에 없으면 Drawer는 닫히지만 URL에는 `id`가 남습니다. 필요하면 effect에서 `id`를 지우는 처리를 추가합니다.

정렬을 켜면 상품 배열의 순서와 그리드의 행 순서가 달라집니다. 예제는 정렬과 필터를 사용하지 않으며, `id`만 있는 URL의 페이지를 상품 배열 순서로 계산합니다. 정렬을 쓰는 화면에서는 `page`를 항상 URL에 함께 기록해야 합니다.

공식 문서: [React Router useSearchParams](https://reactrouter.com/6.30.1/hooks/use-search-params), [AG Grid 행 ID](https://www.ag-grid.com/react-data-grid/row-ids/), [AG Grid 페이지네이션](https://www.ag-grid.com/react-data-grid/row-pagination/), [AG Grid 행 선택](https://www.ag-grid.com/react-data-grid/row-selection/), [Ant Design Drawer](https://ant.design/components/drawer/)