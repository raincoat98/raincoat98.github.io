---
categories: [React]
title: React useMemo, useCallback, memo 차이
description: useMemo, useCallback, memo가 각각 무엇을 재사용하는지 상품 목록 예제로 비교하고, Profiler로 필요성을 확인하는 방법을 정리합니다.
created: 2026-05-05
tags: [React|blue, 성능 최적화|orange, useMemo|teal, useCallback|teal]
platform: React
readingTime: 4
---

상품 목록 화면에서 검색어를 입력하면 목록을 다시 계산해야 하지만, 장바구니 개수만 바뀔 때는 같은 목록을 다시 만들 이유가 없습니다. `useMemo`, `useCallback`, `memo`는 모두 이 낭비를 줄이는 도구지만 재사용하는 대상이 다릅니다. 셋을 구분하지 않고 습관적으로 붙이면 코드만 늘고 효과는 없을 수 있습니다.

## 무엇을 재사용하는가

| 도구 | 재사용하는 것 | 적용 대상 |
| --- | --- | --- |
| `useMemo` | 의존성이 같을 때 이전 계산 결과 | 비용이 큰 계산, 자식에게 넘길 배열이나 객체 |
| `useCallback` | 의존성이 같을 때 이전 함수 참조 | `memo`로 감싼 자식에게 넘기는 함수 |
| `memo` | props가 같을 때 이전 렌더링 결과 | 같은 props로 자주 다시 렌더링되는 자식 컴포넌트 |

`useMemo`와 `useCallback`은 컴포넌트 자신의 렌더링을 막지 않습니다. `memo`도 자식의 상태나 자식이 읽는 Context가 바뀌면 렌더링을 건너뛰지 않습니다.

## 상품 목록 예제

검색어가 바뀌면 목록을 다시 계산하고, 장바구니 개수만 바뀌면 기존 목록과 함수 참조를 그대로 넘기는 예제입니다.

```jsx
import { memo, useCallback, useMemo, useState } from 'react';

const products = [
  { id: 1, name: '노트북' },
  { id: 2, name: '마우스' },
  { id: 3, name: '키보드' },
];

const ProductList = memo(function ProductList({ items, onAdd }) {
  return (
    <ul>
      {items.map(({ id, name }) => (
        <li key={id}>
          {name} <button onClick={onAdd}>담기</button>
        </li>
      ))}
    </ul>
  );
});

export default function ProductPage() {
  const [query, setQuery] = useState('');
  const [cartCount, setCartCount] = useState(0);

  const filtered = useMemo(
    () => products.filter(({ name }) => name.includes(query)),
    [query],
  );

  const addToCart = useCallback(() => {
    setCartCount((count) => count + 1);
  }, []);

  return (
    <>
      <label>
        상품 검색
        <input value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <p>장바구니: {cartCount}개</p>
      <ProductList items={filtered} onAdd={addToCart} />
    </>
  );
}
```

`담기`를 누르면 `ProductPage`가 다시 렌더링됩니다. `query`는 그대로이므로 `useMemo`는 이전 배열을 반환하고, `addToCart`는 의존성이 비어 있어 이전 함수 참조를 반환합니다. 두 props의 참조가 같으므로 `memo`는 `ProductList`의 렌더링을 건너뛸 수 있습니다.

`addToCart`가 `cartCount`를 직접 읽지 않고 상태 업데이트 함수가 받은 값을 쓰는 이유도 여기에 있습니다. `cartCount`를 의존성에 넣으면 `addToCart`가 매번 새로 만들어져 `memo`의 효과가 사라집니다.

## memo가 무력해지는 경우

`memo`는 각 prop을 `Object.is`로 비교합니다. 값이 객체나 배열이면 내용이 같아도 참조가 달라지면 렌더링합니다.

- `items={products.filter(...)}`처럼 렌더링마다 `filter()`를 호출하면 새 배열이 생깁니다. 이때는 `useMemo`가 필요합니다.
- `onAdd={() => setCartCount((count) => count + 1)}`처럼 인라인 함수를 넘기면 새 함수가 생깁니다. 이때는 `useCallback`이 필요합니다.
- `children`으로 JSX를 넘기면 부모가 렌더링할 때마다 새 엘리먼트가 만들어지므로 `memo`만으로는 건너뛰기 어렵습니다.

## Profiler로 필요성 확인하기

상품이 세 개뿐인 예제라면 메모이제이션 없이 `filter()`를 그대로 호출해도 충분합니다. 실제 화면이 느릴 때 React DevTools의 Profiler로 기록을 시작하고, 문제가 되는 상호작용을 재현해 어느 컴포넌트가 다시 렌더링되는지와 렌더링에 걸린 시간을 확인합니다. 비용이 큰 컴포넌트에만 적용하고 같은 조작을 다시 기록해 달라졌는지 비교합니다.

`담기`를 눌렀을 때 기록에서 `ProductPage`는 다시 렌더링되고 `ProductList`는 다시 렌더링되지 않으면 의도대로 동작한 것입니다. `memo`를 적용하기 전과 후를 같은 조작으로 비교하면 효과를 확인할 수 있습니다.

## 남는 제약

- `useMemo`는 성능 최적화일 뿐 동작을 보장하는 장치가 아닙니다. React는 메모리 회수를 위해 캐시를 버릴 수 있으므로 계산 결과의 정확성을 `useMemo`에 의존하면 안 됩니다.
- 의존성 배열에서 계산이나 함수가 사용하는 반응형 값을 빼면 이전 값을 읽게 됩니다.
- `memo`의 props 비교에도 비용이 들고, Context나 자체 상태 변경은 막지 못합니다. 렌더링 비용이 큰 자식에만 적용합니다.

공식 문서: [useMemo](https://react.dev/reference/react/useMemo), [useCallback](https://react.dev/reference/react/useCallback), [memo](https://react.dev/reference/react/memo)