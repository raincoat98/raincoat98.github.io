---
categories: [JavaScript]
title: JavaScript 배열 메서드 선택하기
description: 주문 목록을 예로 들어 map, filter, reduce의 차이와 비동기 순회 방법을 설명합니다.
created: 2024-11-04
tags: [JavaScript|orange, 배열|orange, map|teal, filter|teal, reduce|teal, forEach|teal, 비동기|blue]
platform: Browser / Node.js
readingTime: 3
---

주문 목록에서 결제된 주문만 보여 주고 합계도 표시해야 한다고 가정합니다. 두 작업 모두 배열을 순회하지만 하나는 목록을 만들고, 다른 하나는 숫자 하나를 만듭니다. 루프를 어떻게 돌릴지 정하기 전에 필요한 결과가 새 배열인지, 값 하나인지, 실행할 동작인지를 구분합니다.

## 목록을 고르거나 형태를 바꿉니다

`filter()`는 조건에 맞는 항목을 남깁니다. `map()`은 선택한 항목을 화면에서 쓸 형태로 바꿉니다. 아래 예제에서는 결제된 주문을 고른 뒤 주문 번호만 꺼냅니다. 합계에는 금액이 필요하므로 주문 번호 배열이 아닌 `paidOrders`를 사용합니다.

```js
const orders = [
  { id: "A01", paid: true, amount: 12000 },
  { id: "A02", paid: false, amount: 8000 },
  { id: "A03", paid: true, amount: 5000 },
];

const paidOrders = orders.filter((order) => order.paid);
const paidIds = paidOrders.map((order) => order.id);
const total = paidOrders.reduce((sum, order) => sum + order.amount, 0);

console.log(paidIds); // ["A01", "A03"]
console.log(total);   // 17000
```

`reduce()`에 초기값 `0`을 주면 결제된 주문이 없어도 합계는 `0`입니다. `filter()`가 만든 배열은 새 배열이지만, 배열 안의 주문 객체까지 복사하지는 않습니다. `paidOrders[0].amount`를 바꾸면 `orders`의 같은 객체도 바뀝니다.

## 한 건이나 참과 거짓만 필요하면 중간에 멈춥니다

미결제 주문 한 건을 찾을 때는 `find()`를 씁니다. 존재 여부만 필요하면 `some()`, 모든 주문이 결제됐는지 확인하려면 `every()`를 씁니다. 첫 결과만 쓰려고 `filter()`로 일치 항목 전체를 모을 필요는 없습니다.

```js
const orders = [{ id: "A01", paid: true }, { id: "A02", paid: false }];

console.log(orders.find((order) => !order.paid)?.id); // "A02"
console.log(orders.some((order) => !order.paid));     // true
console.log(orders.every((order) => order.paid));     // false
```

빈 배열에서는 `find()`가 `undefined`, `some()`이 `false`, `every()`가 `true`를 반환합니다. 주문이 한 건도 없는 상태를 결제 완료로 보면 안 되는 화면이라면 건수도 확인합니다.

## 다음 작업을 시작하기 전에 기다려야 한다면

결과 배열 없이 로그만 남기는 동기 작업에는 `forEach()`를 쓸 수 있습니다. 다만 [`forEach()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/forEach)는 콜백이 반환한 Promise를 기다리지 않습니다. 앞 주문 처리가 끝난 뒤 다음 주문을 처리해야 한다면 `for...of` 안에서 작업을 기다립니다.

```js
async function processOrders() {
  for (const [id, delay] of [["A01", 20], ["A02", 0]]) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    console.log(id);
  }
}

processOrders(); // A01, A02 순서로 출력
```

이 예제는 A01의 대기 시간이 더 길어도 A01이 끝난 뒤 A02를 시작합니다. 작업이 서로 독립적이고 동시에 실행해도 된다면 `Promise.all()`에 `map()`으로 만든 Promise 배열을 넘깁니다. `Promise.all()`은 배열의 결과 순서를 유지하지만, 각 작업이 완료되는 순서까지 맞춰 주지는 않습니다.