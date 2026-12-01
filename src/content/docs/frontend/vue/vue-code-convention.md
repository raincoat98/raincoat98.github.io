---
categories: [Vue]
title: Vue Composition API 입문
description: 할 일 목록에서 원본 상태와 화면에 표시할 값을 구분하고, 필터를 composable로 분리하는 기준을 설명합니다.
created: 2024-04-12
tags: [Vue|green, Composition API|green, Composable|purple]
platform: Vue 3
readingTime: 3
---

할 일 목록에서 `미완료만 보기`를 켜면 항목을 완료하는 순간 그 항목이 화면에서 빠져야 합니다. 전체 목록과 미완료 목록을 각각 저장하면, 완료 상태를 바꿀 때 목록 두 개를 맞춰야 합니다. 이 화면에서는 전체 목록과 필터 설정만 저장하고, 표시할 항목은 두 값으로 계산합니다.

## 상태를 바꾸는 코드와 화면에 보여 줄 값을 구분합니다

[Composition API](https://vuejs.org/guide/extras/composition-api-faq.html)는 `ref()`와 `computed()` 같은 함수를 조합해 컴포넌트의 로직을 작성하는 방식입니다. Options API는 상태를 `data`에, 계산값을 `computed`에, 동작을 `methods`에 둡니다. Composition API에서는 필터 설정과 결과 계산을 가까이 두고, 할 일의 완료 처리와 따로 읽을 수 있습니다.

Vue 3 프로젝트의 `App.vue`에 아래 예제를 넣습니다. 실제로 저장하는 값은 원본 목록과 체크박스 상태입니다. `visibleTodos`는 두 값으로 정해지므로 새 상태가 아니라 계산값으로 둡니다.

```vue
<script setup>
import { computed, ref } from 'vue'

const todos = ref([
  { id: 1, title: 'Vue 문서 읽기', done: false },
  { id: 2, title: '개발 서버 실행하기', done: true },
])

const onlyOpen = ref(false)
const visibleTodos = computed(() =>
  onlyOpen.value ? todos.value.filter((todo) => !todo.done) : todos.value,
)
</script>

<template>
  <label>
    <input v-model="onlyOpen" type="checkbox">
    미완료만 보기
  </label>

  <ul>
    <li v-for="todo in visibleTodos" :key="todo.id">
      <label>
        <input v-model="todo.done" type="checkbox">
        {{ todo.title }}
      </label>
    </li>
  </ul>
  <p v-if="visibleTodos.length === 0">표시할 할 일이 없습니다.</p>
</template>
```

`미완료만 보기`를 켜면 `Vue 문서 읽기`만 남습니다. 이 항목을 완료하면 빈 목록 안내가 표시됩니다. 필터를 끄면 두 항목 모두 완료된 상태로 나타납니다. [`computed()`](https://vuejs.org/guide/essentials/computed.html)가 원본에서 결과를 계산하기 때문에 완료 처리에서 목록을 따로 수정할 필요가 없습니다.

`<script setup>`에서는 `onlyOpen.value`처럼 값을 꺼내지만, 템플릿에서는 최상위에 선언한 ref의 `.value`를 Vue가 꺼내 줍니다. 저장이나 API 요청처럼 상태가 바뀐 뒤 해야 할 작업이 생기면 [`watch()`](https://vuejs.org/guide/essentials/watchers.html)를 검토합니다. 이 예제처럼 화면에 필요한 값만 계산할 때는 `computed()`면 충분합니다.

## 같은 필터를 여러 화면에서 쓸 때 분리합니다

여러 화면에서 같은 기준으로 완료 항목을 걸러야 한다면 필터 설정과 계산을 한 함수로 모읍니다. Vue의 반응형 상태와 관련 동작을 묶은 이런 함수를 [composable](https://vuejs.org/guide/reusability/composables.html)이라고 합니다.

`App.vue` 옆에 `useOpenTodos.js`를 만듭니다. 함수는 원본 배열이 아니라 원본을 담은 ref를 받습니다. 그래야 목록의 항목을 변경할 때뿐 아니라 API 응답으로 배열을 교체할 때도 새 값을 읽을 수 있습니다.

```js
import { computed, ref } from 'vue'

export function useOpenTodos(todos) {
  const onlyOpen = ref(false)
  const visibleTodos = computed(() =>
    onlyOpen.value ? todos.value.filter((todo) => !todo.done) : todos.value,
  )

  return { onlyOpen, visibleTodos }
}
```

`App.vue`에서 Vue의 `computed` 임포트를 제거하고 `import { useOpenTodos } from './useOpenTodos.js'`를 추가합니다. `onlyOpen`과 `visibleTodos` 선언은 아래 한 줄로 바꾸고 템플릿은 그대로 둡니다.

```js
const { onlyOpen, visibleTodos } = useOpenTodos(todos)
```

화면이 두 곳이어도 각 호출에서 `onlyOpen`을 따로 만들기 때문에 한쪽의 체크박스가 다른 쪽을 바꾸지 않습니다. 반대로 필터 설정을 여러 화면에서 함께 유지해야 한다면 이 함수 안에 둘 상태가 아닙니다. 상태를 누가 소유해야 하는지 먼저 정한 뒤 분리할 범위를 고릅니다.
