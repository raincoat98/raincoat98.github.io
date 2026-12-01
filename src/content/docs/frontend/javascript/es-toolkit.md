---
categories: [JavaScript]
title: es-toolkit이 필요한 경우
description: 기본 JavaScript와 es-toolkit으로 여러 기준 정렬, 깊은 복사, 검색 입력 처리를 구현하는 방법을 비교합니다.
created: 2024-09-02
tags: [JavaScript|orange, es-toolkit|teal, lodash|teal, 유틸리티|orange]
platform: Browser / Node.js
readingTime: 5
---

상품 목록을 가격순으로 보여 주는 데는 배열 메서드 하나면 충분합니다. 카테고리순으로 정렬한 뒤 같은 카테고리에서는 재고가 많은 상품을 먼저 보여 주거나, 입력이 멈춘 뒤 마지막 검색어만 처리하려면 조건이 더 필요합니다. es-toolkit은 정렬 조건이나 호출 시점을 직접 관리하는 코드가 반복될 때 쓸 수 있는 유틸리티 라이브러리입니다.

## 기본 기능으로 충분한 경우

가격처럼 숫자 기준이 하나라면 [`toSorted()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)에 비교 함수를 넘깁니다. 숫자 비교 함수를 지정하면 문자열 순서로 정렬하는 기본 동작을 피할 수 있습니다. `sort()`와 달리 `toSorted()`는 원본 배열을 바꾸지 않습니다.

```javascript
const prices = [20, 3, 12];

console.log(prices.toSorted((a, b) => a - b)); // [3, 12, 20]
console.log(prices); // [20, 3, 12]
```

대상 런타임에 `toSorted()`가 없다면 이처럼 빈 슬롯이 없는 배열에서는 `[...prices].sort((a, b) => a - b)`로 복사본을 정렬할 수 있습니다. 값이 `null`인지 `undefined`인지만 확인한다면 `isNil`을 가져오는 대신 `value === null || value === undefined`로 조건을 바로 표현할 수 있습니다.

## 설치와 실행 환경

예제는 npm의 `es-toolkit` 1.x를 사용합니다. 아래 명령으로 설치하고, `import`가 있는 예제는 각각 `.mjs` 파일에 저장해 `node 파일이름.mjs`로 실행합니다.

```sh
npm install es-toolkit@1
```

[공식 설치 문서](https://es-toolkit.dev/usage.html)에 따르면 Node.js 18 이상을 지원합니다. 이는 패키지의 지원 범위이며, 위의 `toSorted()` 같은 내장 메서드의 지원 범위와는 별개입니다. 새 프로젝트에서는 지원 중인 Node.js LTS를 사용하고, 기존 프로젝트에서는 잠금 파일에 기록된 패키지 버전과 대상 브라우저를 기준으로 지원 여부를 확인합니다.

## 여러 기준으로 정렬하기

모든 기준을 오름차순으로 적용하려면 [`sortBy`](https://es-toolkit.dev/reference/array/sortBy.html)를 사용합니다. 기준마다 방향이 다르면 [`orderBy`](https://es-toolkit.dev/reference/array/orderBy.html)에 기준과 방향을 나란히 넘깁니다. 두 함수 모두 앞의 기준이 같은 항목에만 다음 기준을 적용합니다.

```javascript
import { orderBy, sortBy } from "es-toolkit";

const products = [
  { name: "pencil", category: "office", stock: 4 },
  { name: "mug", category: "kitchen", stock: 8 },
  { name: "notebook", category: "office", stock: 12 },
];

const byStockAscending = sortBy(products, ["category", "stock"]);
const byStockDescending = orderBy(
  products,
  ["category", "stock"],
  ["asc", "desc"],
);

console.log(byStockAscending.map(({ name }) => name));
// ["mug", "pencil", "notebook"]
console.log(byStockDescending.map(({ name }) => name));
// ["mug", "notebook", "pencil"]
```

두 결과 모두 카테고리 순서는 같습니다. 같은 카테고리에 속한 `pencil`과 `notebook`의 순서만 바뀝니다. 기준으로 속성 이름이나 값을 계산하는 함수를 넣을 수 있습니다. 정렬 결과는 새 배열이지만 각 상품 객체는 원본과 공유합니다.

## 중첩된 데이터 복사하기

편집 화면에서 설정을 임시로 바꿀 때 `{ ...settings }`로만 복사하면 중첩된 객체는 원본과 공유합니다. 바꿀 경로가 정해져 있다면 그 경로만 복사하고, 여러 경로를 독립적으로 편집해야 한다면 깊은 복사를 고려합니다. 값이 모두 [구조화 복제 대상](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm#supported_types)이고 실행 환경이 지원한다면 `structuredClone()`으로 충분합니다.

[`cloneDeep`](https://es-toolkit.dev/reference/object/cloneDeep.html)은 중첩 데이터를 복사하면서 함수 속성을 기존 참조로 남길 수 있습니다. 다음처럼 설정 값과 콜백을 함께 들고 있고 콜백을 의도적으로 공유할 때 두 동작을 확인할 수 있습니다.

```javascript
import { cloneDeep } from "es-toolkit";

const settings = {
  filters: { inStock: true },
  format: (name) => name.toUpperCase(),
};

const draft = cloneDeep(settings);
draft.filters.inStock = false;

console.log(settings.filters.inStock); // true
console.log(draft.format === settings.format); // true
```

콜백과 콜백이 참조하는 상태까지 분리되는 것은 아닙니다. 데이터만 복사하면 되는 경우에는 콜백을 설정 데이터와 따로 관리하는 편이 복사 범위를 명확히 드러냅니다.

## 마지막 검색어만 처리하고 예약 취소하기

검색창에서 글자가 바뀔 때마다 요청을 보내면 입력 중간의 검색어까지 처리합니다. 한 번 실행을 미루는 데는 `setTimeout()`이면 되지만, 연속 입력에서는 이전 예약을 지우고 마지막 인자를 남겨야 합니다. [`debounce`](https://es-toolkit.dev/reference/function/debounce.html)는 기본 설정에서 마지막 호출 후 지정한 시간이 지나면 그 인자로 한 번 실행합니다.

```javascript
import { debounce } from "es-toolkit";

const search = debounce((query) => console.log(query), 200);

search("자");
search("자바");
await new Promise((resolve) => setTimeout(resolve, 250));

search("취소할 검색어");
search.cancel();
await new Promise((resolve) => setTimeout(resolve, 250));
```

콘솔에는 `자바`만 출력됩니다. 화면이 닫힐 때는 입력 리스너를 제거하고 `cancel()`을 호출해 남은 예약도 지웁니다. 라이브러리의 `signal` 옵션으로도 예약을 취소할 수 있습니다. 둘 다 이미 시작된 요청까지 중단하지는 않으므로, 요청도 중단해야 한다면 `fetch()`에 별도로 취소 신호를 연결합니다.

## Lodash에서 옮길 때 확인할 것

일반 `es-toolkit`과 `es-toolkit/compat`는 구분합니다. 예를 들어 일반 `es-toolkit`의 `debounce`는 실행 시점을 `edges`로 지정하며, [Lodash `debounce`](https://lodash.com/docs/#debounce)의 `maxWait` 옵션을 받지 않습니다. 기존 Lodash 호출을 유지해야 한다면 [호환 모드 문서](https://es-toolkit.dev/compat/intro.html)에서 지원 범위를 확인하고, 사용 중인 옵션과 경계값에 대한 동작을 확인한 뒤 import를 바꿉니다.
