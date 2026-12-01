---
categories: [JavaScript]
title: JavaScript 정규식
description: 주문 번호의 형식을 검사하고 여러 줄에서 번호를 추출하거나 표시를 바꿉니다. 앵커와 g 플래그의 동작을 예제로 확인합니다.
created: 2024-12-20
tags: [JavaScript|orange, 정규식|red, RegExp|red, 패턴 매칭|red, 문자열 검증|red]
platform: Browser / Node.js
readingTime: 4
---

관리 화면에서 주문 번호를 `ORD-0042`처럼 `ORD-` 뒤에 숫자 네 자리가 붙는 형식으로 받는다고 가정합니다. 검색이라면 문장에 번호가 들어 있기만 해도 되지만, 입력란에서는 `주문 ORD-0042`처럼 앞에 다른 문자가 붙은 값을 거부해야 합니다.

## 입력 전체의 형식을 검사합니다

`^`는 입력의 시작, `$`는 입력의 끝을 확인하는 앵커입니다. `\d`는 `0`부터 `9`까지의 숫자 한 자리이고, `{4}`는 바로 앞 패턴을 정확히 네 번 반복합니다. 두 앵커를 붙이면 부분 문자열이 아니라 입력 전체의 형식을 검사할 수 있습니다.

아래 예제는 브라우저 콘솔이나 Node.js에서 실행할 수 있습니다. `test()`는 일치하는 부분이 있는지 불리언으로 반환합니다.

```js
const orderId = /^ORD-\d{4}$/;

console.log(orderId.test("ORD-0042"));       // true
console.log(orderId.test("주문 ORD-0042")); // false
console.log(orderId.test("ORD-042"));        // false
console.log(orderId.test("ORD-0042\n"));     // false
```

`m` 플래그를 켜면 `^`와 `$`가 줄의 시작과 끝에도 일치합니다. 예를 들어 `/^ORD-\d{4}$/m.test("점검\nORD-0042")`는 `true`입니다. 한 칸에 입력한 값을 검사할 때는 `m`을 빼고, 여러 줄에서 형식에 맞는 줄을 찾을 때 사용합니다.

이 검사는 주문 번호가 정해진 모양인지 확인합니다. 실제로 발급된 번호인지, 사용자가 해당 주문에 접근할 수 있는지는 별도로 확인해야 합니다.

## 리터럴과 생성자의 이스케이프를 구분합니다

패턴이 고정이면 `/.../` 리터럴을 사용합니다. 실행 중에 자릿수처럼 패턴의 일부를 정해야 한다면 문자열로 패턴을 만들어 `new RegExp()`에 전달할 수 있습니다. 아래 두 패턴은 같은 동작을 합니다.

```js
const literal = /^ORD-\d{4}$/;
const digits = 4;
const constructed = new RegExp(`^ORD-\\d{${digits}}$`);

console.log(literal.source === constructed.source); // true
console.log(constructed.test("ORD-0042"));          // true
```

생성자에 전달하는 템플릿 문자열은 JavaScript가 먼저 해석합니다. `\\`를 적어야 실제 백슬래시 하나가 남고, 정규식이 그 뒤의 `d`와 함께 `\d`로 해석합니다. 예제처럼 숫자로 제어하는 값과 달리, 사용자가 입력한 검색어를 패턴에 그대로 끼우면 `.` 같은 문자가 정규식 문법이 됩니다. 글자 그대로 포함되는지만 찾는다면 `includes()`로 충분합니다.

## g 플래그가 다음 검색 위치를 바꿉니다

`g`는 여러 일치를 순서대로 찾을 때 사용합니다. `g`가 있는 정규식에 `test()`를 호출하면 일치한 끝 위치가 `lastIndex`에 저장됩니다. 다음 호출은 같은 문자열을 다시 전달해도 그 위치부터 검색하고, 일치하지 않으면 `lastIndex`가 0으로 돌아갑니다.

```js
const stateful = /^ORD-\d{4}$/g;

console.log(stateful.test("ORD-0042"), stateful.lastIndex); // true 8
console.log(stateful.test("ORD-0042"), stateful.lastIndex); // false 0
```

번호 하나의 형식을 여러 번 검사하려면 첫 예제처럼 `g` 없이 `test()`를 호출합니다.

## 일치한 줄에서 번호를 추출하고 바꿉니다

여러 줄에서 주문 번호를 모을 때는 줄 경계를 보는 `m`과 모든 일치를 찾는 `g`를 함께 사용합니다. 괄호로 캡처한 숫자 네 자리는 `matchAll()` 결과의 각 일치에서 인덱스 `1`로 읽을 수 있습니다. `replace()`에서는 같은 캡처를 `$1`로 참조합니다.

```js
const report = "ORD-0042\n점검 중\nORD-0105";
const orderLine = /^ORD-(\d{4})$/gm;

const numbers = Array.from(report.matchAll(orderLine), (match) => match[1]);
console.log(numbers); // ["0042", "0105"]
console.log(report.replace(orderLine, "#$1"));
// #0042
// 점검 중
// #0105
```

번호가 들어 있어도 줄 전체가 `ORD-숫자 네 자리` 형식이 아니면 추출하거나 바꾸지 않습니다. 번호에 붙은 앞자리 `0`을 유지하려면 캡처 결과를 숫자로 변환하지 않고 문자열로 둡니다.

## 참고 문서

- [ECMAScript 명세: RegExp](https://tc39.es/ecma262/multipage/text-processing.html#sec-regexp-regular-expression-objects)
- [MDN: 입력 경계 앵커](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Input_boundary_assertion)
- [MDN: RegExp 생성자](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/RegExp)
- [MDN: RegExp의 lastIndex](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/lastIndex)
