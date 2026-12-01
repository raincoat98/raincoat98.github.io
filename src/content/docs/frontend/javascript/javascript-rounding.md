---
categories: [JavaScript]
title: JavaScript 소수점 반올림
description: 1.005가 1.01로 반올림되지 않는 이유와 표시용 숫자, 정산용 금액을 다루는 방법을 설명합니다.
created: 2026-01-08
tags: [JavaScript|orange, 반올림|orange, 부동소수점|orange, decimal.js|teal]
platform: Browser / Node.js
readingTime: 3
---

`Math.round(1.005 * 100) / 100`은 `1.01`이 아니라 `1`을 반환합니다. 계산 규칙을 바꾸기 전에, 입력을 근삿값으로 다뤄도 되는지부터 정합니다. 그래프의 숫자를 보여 주는 일과 결제 금액을 확정하는 일에는 같은 방법을 쓰기 어렵습니다.

## 반올림 전에 이미 값이 달라집니다

JavaScript의 `Number`는 2진 부동소수점입니다. `1.005`를 정확히 표현할 수 없어 가까운 값으로 저장합니다. 그 값에 `100`을 곱하면 반올림 경계인 `100.5`에 못 미칩니다.

```js
console.log((1.005).toFixed(20)); // "1.00499999999999989342"
console.log(1.005 * 100);        // 100.49999999999999
console.log(Math.round(1.005 * 100) / 100); // 1
```

[`Number.EPSILON`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/EPSILON)은 `1`과 그다음으로 표현할 수 있는 수의 차이입니다. 크기가 다른 숫자에 같은 값을 더한다고 같은 효과가 나지는 않습니다. `10.075`처럼 `Number.EPSILON`을 더해도 소수 둘째 자리 반올림이 기대와 다른 값이 있습니다.

## 표시할 자릿수만 정할 때

센서에서 받은 근삿값을 화면에 소수 둘째 자리까지 보여 주려면 [`toFixed(2)`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/toFixed)를 사용할 수 있습니다. 결과는 문자열이므로 계산에 다시 넣지 않고 화면에 그대로 표시합니다.

```js
const temperature = 23.5;
console.log(temperature.toFixed(2)); // "23.50"
```

`toFixed()`도 이미 저장된 `Number`를 대상으로 동작합니다. 정확한 10진 입력에 정해진 반올림 규칙을 적용해야 할 때는 표시 함수에 계산을 맡기지 않습니다.

## 금액의 반올림 규칙을 코드에 적습니다

서버가 센트처럼 가장 작은 단위의 정수를 준다면 합산도 그 단위로 합니다. `Number`로 합산할 때는 합계가 안전한 정수 범위를 넘지 않아야 합니다. 세율처럼 소수 입력이 있고 반올림 경계가 중요하다면, 원본을 문자열로 받아 10진 계산을 하는 편이 명확합니다.

Node.js 프로젝트에서 `npm install decimal.js@10`을 실행하고 아래 코드를 `rounding.mjs`에 넣어 실행합니다. 이 예제의 규칙은 절반인 경우 0에서 멀어지는 쪽으로 반올림하는 것입니다. 이미 `Number`로 계산한 값에 `Decimal`을 적용해도 앞서 잃은 정밀도가 돌아오지는 않습니다.

```js
import Decimal from "decimal.js";

const price = new Decimal("10.075");
const refund = new Decimal("-10.075");

console.log(price.toFixed(2, Decimal.ROUND_HALF_UP));  // "10.08"
console.log(refund.toFixed(2, Decimal.ROUND_HALF_UP)); // "-10.08"
```

[`decimal.js`](https://mikemcl.github.io/decimal.js/#toFixed)를 사용해도 정책은 별도로 정해야 합니다. 품목마다 반올림한 뒤 합산할지, 합산한 뒤 한 번만 반올림할지에 따라 결제 금액이 달라질 수 있습니다. 양수와 음수의 경계값뿐 아니라 반올림이 적용되는 단계도 검증합니다.