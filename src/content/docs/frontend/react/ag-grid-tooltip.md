---
categories: [React]
title: AG Grid 셀과 헤더 툴팁 설정
series: AG Grid
order: 10
description: AG Grid v33에서 tooltipField, tooltipValueGetter, headerTooltip으로 셀과 헤더 툴팁을 붙이고 표시 조건과 지연을 설정하는 방법입니다.
created: 2026-05-31
tags: [AG Grid|blue, React|blue, Tooltip|teal, tooltipField|teal, tooltipValueGetter|teal]
platform: AG Grid v33+
readingTime: 3
---

상품 코드만 보이는 목록에서는 코드가 어떤 상품인지 바로 알기 어렵습니다. 컬럼을 넓히면 표가 답답해지고, 상품명 컬럼을 하나 더 두면 같은 정보가 중복됩니다. 셀에는 코드를 그대로 두고 툴팁에 상품명을 표시하면 표의 구조를 바꾸지 않고 정보를 보완할 수 있습니다. 이 글은 AG Grid v33에서 셀과 헤더 툴팁을 설정하고, 표시 조건과 지연을 조정하는 방법을 설명합니다.

## 예제 그리드

아래 예제는 상품 코드 셀의 툴팁에 상품명을, 가격 셀의 툴팁에 상품명과 가격을 표시합니다. 상품 코드 헤더에는 설명을 붙입니다.

```tsx
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import type { ColDef } from 'ag-grid-community';
import { AgGridReact } from 'ag-grid-react';

ModuleRegistry.registerModules([AllCommunityModule]);

type Product = {
  sku: string;
  name: string;
  price: number;
};

const rowData: Product[] = [
  { sku: 'KB-01', name: '기계식 키보드', price: 129000 },
  { sku: 'MS-02', name: '무선 마우스', price: 39000 },
  { sku: 'MN-03', name: '27인치 모니터', price: 329000 },
];

const columnDefs: ColDef<Product>[] = [
  {
    field: 'sku',
    headerName: '상품 코드',
    width: 140,
    tooltipField: 'name',
    headerTooltip: '상품 코드는 SKU 형식입니다.',
  },
  {
    field: 'price',
    headerName: '가격',
    width: 140,
    tooltipValueGetter: ({ data }) =>
      data ? `${data.name}의 가격: ${data.price.toLocaleString('ko-KR')}원` : undefined,
  },
];

export default function ProductGrid() {
  return (
    <div style={{ height: 240 }}>
      <AgGridReact<Product>
        rowData={rowData}
        columnDefs={columnDefs}
        tooltipShowDelay={400}
      />
    </div>
  );
}
```

코드 셀에 마우스를 올리면 상품명이, 가격 셀에는 상품명과 가격이 표시됩니다. `tooltipShowDelay={400}`이므로 0.4초 뒤에 나타납니다. 헤더에 마우스를 올리면 헤더 설명이 표시됩니다.

## 셀 툴팁 지정

셀 툴팁은 컬럼 정의에서 설정합니다. `tooltipField`에는 행 데이터의 필드 이름을 지정합니다. 화면에 표시하는 필드와 달라도 되므로, 예제의 `sku` 셀은 `name` 필드를 툴팁으로 사용합니다.

`tooltipValueGetter`는 콜백을 받습니다. 여러 필드를 조합하거나 값을 가공할 때 사용합니다. 예제의 가격 셀은 `data`에서 상품명과 가격을 읽어 하나의 문자열을 만듭니다.

두 옵션을 함께 지정하면 `tooltipField`가 우선합니다. 한 컬럼에는 하나만 사용하는 편이 의도가 분명합니다.

툴팁으로 사용할 값이 `undefined`, `null`, 빈 문자열이면 툴팁이 표시되지 않습니다. 빈 값에도 안내를 보여주려면 `tooltipValueGetter`가 대체 문자열을 반환해야 합니다.

## 헤더 툴팁

`headerTooltip`은 컬럼 정의에서 컬럼 헤더에 표시할 문자열을 지정합니다. 셀 값과 무관하게 컬럼 정의에 한 번만 작성합니다. 예제에서는 상품 코드 헤더에 코드 형식 설명을 넣었습니다. 헤더 툴팁도 셀 툴팁과 같은 표시 조건과 지연 설정을 따릅니다.

## 표시 조건

`tooltipShowMode`는 그리드 옵션이며 기본값은 `'standard'`입니다. 이 모드에서는 툴팁이 설정된 셀과 헤더에 마우스를 올리면 값이 잘렸는지와 관계없이 툴팁이 표시됩니다.

텍스트가 잘린 경우에만 보여주려면 `tooltipShowMode="whenTruncated"`를 지정합니다. 셀 내용이 표시 영역보다 넓을 때만 툴팁이 나타납니다. 기본 헤더 컴포넌트에서는 헤더 텍스트가 잘릴 때만 표시됩니다.

그리드 옵션인 `enableBrowserTooltips`를 `true`로 설정하면 그리드 툴팁 대신 브라우저의 `title` 속성을 사용합니다. 이때 `tooltipShowMode`와 지연 설정은 적용되지 않고, 표시 시점과 모양은 브라우저가 결정합니다. 이 옵션은 그리드를 초기화할 때만 읽습니다.

## 표시 지연

그리드 옵션인 `tooltipShowDelay`의 기본값은 2000ms이고, `tooltipHideDelay`의 기본값은 10000ms입니다. 예제의 400은 0.4초를 뜻합니다. 값을 줄이면 툴팁이 더 빨리 나타나고, 늘리면 마우스가 잠시 지나갈 때 툴팁이 뜨지 않습니다.

AG Grid 36 이상에는 `tooltipSwitchShowDelay`도 있습니다. 한 툴팁이 열린 상태에서 다른 툴팁으로 이동할 때의 지연이며 기본값은 200ms입니다. 브라우저 툴팁을 사용하면 표시와 숨김 시점을 그리드가 제어하지 못합니다.

## 확인과 한계

예제를 실행한 뒤 다음을 확인합니다.

- 상품 코드 셀에 마우스를 올리면 상품명이 표시됩니다.
- 가격 셀에는 상품명과 가격이 함께 표시됩니다.
- 상품 코드 헤더에는 설명이 표시됩니다.
- `tooltipShowMode="whenTruncated"`로 바꾸고 컬럼 너비를 넓히면, 잘리지 않은 셀에는 툴팁이 표시되지 않습니다.

`tooltipField`가 가리키는 값이 비어 있으면 툴팁이 없습니다. 빈 값 안내가 필요하면 getter를 사용합니다. `enableBrowserTooltips`를 켜면 잘림 조건과 지연을 그리드가 제어할 수 없습니다.

AG Grid 36.2부터는 `tooltipField`와 `tooltipValueGetter` 대신 `tooltip` 속성을 권장합니다. 기존 속성은 계속 동작합니다.

공식 문서: [AG Grid Tooltips](https://www.ag-grid.com/react-data-grid/tooltips/), [AG Grid v33 Tooltips](https://www.ag-grid.com/archive/33.0.0/react-data-grid/tooltips/)