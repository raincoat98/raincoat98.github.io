---
categories: [JavaScript]
title: JavaScript 깊은 복사 방법 비교
description: 복사할 값의 타입과 참조를 기준으로 structuredClone, JSON 변환, Lodash cloneDeep을 비교합니다.
created: 2024-01-01
tags: [JavaScript|orange, Frontend|blue]
platform: Frontend
readingTime: 3
---

편집 화면에서 원본과 별도로 수정할 초안을 만든다고 가정합니다. `{ ...original }`은 중첩된 객체를 원본과 공유하고, JSON으로 변환했다가 읽으면 `Date`가 문자열로 바뀝니다. 어떤 값의 타입을 보존해야 하는지, 어떤 참조를 새로 만들어야 하는지 먼저 확인하면 복사 방법을 고를 수 있습니다.

## 중첩 데이터와 순환 참조

[`structuredClone()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone)은 실행 환경이 지원하는 내장 API입니다. 중첩된 일반 객체뿐 아니라 `Date`, `Map`, `Set` 같은 값의 타입을 보존합니다. 이미 복사한 객체를 기억하므로 순환 참조도 새 객체 안에서 다시 연결합니다.

```javascript
const original = {
  savedAt: new Date("2024-01-01T00:00:00Z"),
  items: new Map([["pencil", { quantity: 1 }]]),
};
original.self = original;

const draft = structuredClone(original);
draft.items.get("pencil").quantity = 2;

console.log(draft.savedAt instanceof Date); // true
console.log(original.items.get("pencil").quantity); // 1
console.log(draft.self === draft); // true
```

[구조화 복제 알고리즘](https://html.spec.whatwg.org/multipage/structured-data.html#structuredserializeinternal)은 복사 대상에서 함수나 DOM 노드를 만나면 `DataCloneError`를 던집니다. 타입이 유지되는 경우에도 모든 상태가 보존되는 것은 아닙니다. 예를 들어 `RegExp`는 복사하지만 검색 위치인 `lastIndex`는 보존하지 않습니다.

## JSON으로 보낼 데이터

[`JSON.parse(JSON.stringify(value))`](https://tc39.es/ecma262/multipage/structured-data.html#sec-json.stringify)는 값을 JSON 문자열로 바꾼 뒤 다시 읽습니다. API로 보내거나 파일에 저장할 값이 JSON으로 어떻게 바뀌는지 확인할 때 유용합니다.

```javascript
const original = {
  savedAt: new Date("2024-01-01T00:00:00Z"),
  labels: new Set(["draft"]),
};

const parsed = JSON.parse(JSON.stringify(original));
console.log(typeof parsed.savedAt, parsed.savedAt);
// string 2024-01-01T00:00:00.000Z
console.log(parsed.labels); // {}
```

별도의 변환 규칙 없이 `Map`과 `Set`을 직렬화하면 보통 `{}`가 됩니다. 함수와 `undefined`는 객체 속성에서 빠지고 배열에서는 `null`이 됩니다. 순환 참조나 `BigInt`가 있으면 기본 설정의 `JSON.stringify()`는 `TypeError`를 던집니다.

## 함수 참조와 클래스 인스턴스

[`_.cloneDeep()`](https://lodash.com/docs/4.18.1#cloneDeep)은 `Date`, `Map`, `Set`과 순환 참조를 처리합니다. 다만 [Lodash 4.18.1 구현](https://github.com/lodash/lodash/blob/4.18.1/lodash.js#L2665-L2742)에서는 `Map`의 값은 재귀적으로 복사하지만 객체 키는 원본 참조를 그대로 씁니다. `structuredClone()`은 키도 복사하므로, 복사본을 원본의 객체 키로 조회해야 한다면 이 차이가 중요합니다.

일반적인 사용자 정의 인스턴스를 복사할 때 `structuredClone()`과 JSON 변환 결과에는 클래스의 프로토타입이 남지 않습니다. Lodash는 아래와 같은 인스턴스의 프로토타입을 유지하고, 객체 속성으로 들어 있는 함수는 원본과 참조를 공유합니다.

예제와 같은 버전을 쓰려면 `npm install lodash@4.18.1`로 설치한 뒤 아래 코드를 `.mjs` 파일로 저장해 Node.js에서 실행합니다. `structuredClone()`은 [Node.js 17부터](https://nodejs.org/api/globals.html#structuredclonevalue-options) 제공됩니다. 브라우저에서는 [호환성 표](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone#browser_compatibility)를 확인합니다.

```javascript
import lodash from "lodash";

class Counter {
  count = 1;
  read() {
    return this.count;
  }
}

const counter = new Counter();
const data = { counter, onSave: () => counter.read() };
const copy = lodash.cloneDeep(data);

console.log(structuredClone(counter) instanceof Counter); // false
console.log(JSON.parse(JSON.stringify(counter)) instanceof Counter); // false
console.log(copy.counter instanceof Counter); // true
console.log(copy.onSave === data.onSave); // true
console.log(copy.onSave()); // 1
counter.count = 2;
console.log(copy.counter.read(), copy.onSave()); // 1 2

try {
  structuredClone(data);
} catch (error) {
  console.log(error.name); // DataCloneError
}
```

`copy.onSave`는 여전히 원본 `counter`를 참조합니다. 또한 Lodash가 프로토타입을 유지하더라도 생성자를 다시 실행하거나 `#private` 필드를 복사하지는 않습니다. 생성자로 초기화한 비공개 상태까지 필요하다면 클래스가 직접 새 인스턴스를 만드는 복사 메서드를 두는 편이 명확합니다.

## 버퍼를 복사할지 넘길지

일반 `ArrayBuffer`를 `structuredClone()`으로 복사하면 원본도 계속 사용할 수 있습니다. 반면 `transfer`로 버퍼를 넘기면 원본 버퍼가 분리되어 원본 쪽에서는 더 이상 그 데이터를 읽거나 쓸 수 없습니다.

```javascript
const bytes = new Uint8Array([7, 9]);
const copied = structuredClone(bytes);
console.log(bytes.byteLength, copied[0]); // 2 7

const moved = structuredClone(bytes, { transfer: [bytes.buffer] });
console.log(bytes.byteLength, moved[0]); // 0 7
```

`Uint8Array` 자체가 아니라 그 아래의 `ArrayBuffer`를 `transfer`에 넣습니다. JSON 변환과 Lodash `cloneDeep`에는 원본 버퍼를 분리하고 소유권을 넘기는 옵션이 없습니다. [전송 가능한 값](https://html.spec.whatwg.org/multipage/structured-data.html#transferable-objects)인지 확인하고, 원본을 계속 써야 한다면 `transfer`를 생략합니다.
