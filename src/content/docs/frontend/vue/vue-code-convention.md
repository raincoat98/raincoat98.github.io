---
categories: [Vue]
title: Vue Composition API로 컴포넌트 로직 정리하기
description: Vue 3에서 할 일 목록을 만들며 상태와 계산값을 구분하고, 반복되는 검색 로직을 composable로 분리합니다.
created: 2024-04-12
tags: [Vue|green, Composition API|green, Composable|purple]
platform: Vue 3
readingTime: 4
---

할 일 목록에 검색 기능을 붙이면 원본 목록, 검색어, 검색 결과가 생깁니다. 검색 결과까지 별도 상태에 저장하면 검색어가 바뀔 때뿐 아니라 할 일을 추가하거나 삭제할 때도 결과를 갱신해야 합니다. 한 곳에서 갱신을 빠뜨리면 화면에 이전 목록이 남을 수 있습니다.

이 예제에서는 원본과 사용자 입력만 상태로 저장합니다. 화면에 보이는 목록은 그 상태에서 계산하고, 같은 검색 동작이 다른 화면에도 필요해질 때만 별도 함수로 분리합니다.

## 한 기능에 필요한 코드를 가까이 둡니다

[Composition API](https://vuejs.org/guide/extras/composition-api-faq.html)는 `ref()` 같은 함수를 조합해 Vue 컴포넌트를 작성하는 방식입니다. Options API에서는 데이터, 계산값, 메서드를 각각 `data`, `computed`, `methods`에 둡니다. Composition API에서는 검색어와 검색 결과를 서로 가까이 둘 수 있고, 목록을 추가하는 동작은 입력 상태 옆에 둘 수 있습니다. 어느 선언이 앞에 와야 한다는 규칙보다, 한 동작을 바꿀 때 함께 읽어야 하는 코드가 어디에 있는지를 기준으로 배치합니다.

## 검색 결과는 저장하지 않고 계산합니다

Vue 3 프로젝트의 `App.vue`에서 실행할 수 있는 예제입니다. `todos`는 원본 목록이고, `query`와 `newTitle`은 각각 검색어와 새 할 일의 제목입니다. `visibleTodos`는 원본 목록과 검색어에 따라 결정되므로 `computed()`로 선언합니다.

```vue
<script setup>
import { computed, ref } from 'vue'

const todos = ref([
  { id: 1, title: 'Vue 문서 읽기' },
  { id: 2, title: '컴포넌트 분리하기' },
])
let nextId = 3

const query = ref('')
const visibleTodos = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return todos.value.filter((todo) => todo.title.toLowerCase().includes(keyword))
})

const newTitle = ref('')

function addTodo() {
  const title = newTitle.value.trim()
  if (!title) return

  todos.value.push({ id: nextId++, title })
  newTitle.value = ''
}
</script>

<template>
  <label>
    할 일 검색
    <input v-model="query" type="search">
  </label>

  <form @submit.prevent="addTodo">
    <label>
      새 할 일
      <input v-model="newTitle">
    </label>
    <button type="submit">추가</button>
  </form>

  <p>검색 결과 {{ visibleTodos.length }}개</p>
  <ul>
    <li v-for="todo in visibleTodos" :key="todo.id">{{ todo.title }}</li>
  </ul>
</template>
```

[`<script setup>`](https://vuejs.org/api/sfc-script-setup.html)의 최상위에서 선언한 값은 템플릿에서 바로 쓸 수 있습니다. 스크립트에서는 `query.value`로 읽지만, 템플릿의 `v-model="query"`에는 `.value`를 붙이지 않습니다.

`vue`로 검색한 상태에서 `Vue 예제 만들기`를 추가하면 결과가 두 건이 됩니다. 검색어를 지우면 전체 세 건이 보입니다. [`computed()`](https://vuejs.org/guide/essentials/computed.html)는 원본 목록이나 검색어가 바뀌면 새 결과를 계산하므로 `addTodo()`에서 검색 결과를 따로 갱신할 필요가 없습니다.

[`watch()`](https://vuejs.org/guide/essentials/watchers.html)는 상태가 바뀔 때 저장소에 쓰거나 서버에 요청을 보내는 동작에 사용합니다. 이 예제의 검색은 이미 가진 목록에서 값을 계산하는 작업이라 `watch()`가 필요하지 않습니다. 버튼을 눌렀을 때만 일어나는 동작도 `watch()`로 우회하지 않고 이벤트 처리 함수에 둡니다.

## 같은 검색 동작을 다른 화면에서도 쓸 때 분리합니다

할 일 목록과 완료한 일 목록이 같은 검색 규칙을 쓴다면, 검색어와 결과 계산을 [composable](https://vuejs.org/guide/reusability/composables.html)로 옮길 수 있습니다. Composable은 반응형 상태와 그 상태에 관련된 동작을 재사용하는 함수입니다. 할 일 추가는 화면에 남겨 두고 검색에 필요한 원본 목록만 인자로 받습니다.

`App.vue` 옆에 `useTodoFilter.js`를 만듭니다.

```js
import { computed, ref } from 'vue'

export function useTodoFilter(todos) {
  const query = ref('')
  const visibleTodos = computed(() => {
    const keyword = query.value.trim().toLowerCase()
    return todos.value.filter((todo) => todo.title.toLowerCase().includes(keyword))
  })

  return { query, visibleTodos }
}
```

`App.vue`에서 `computed` 임포트를 빼고 `import { useTodoFilter } from './useTodoFilter.js'`를 추가합니다. 기존 `query`와 `visibleTodos` 선언은 다음 한 줄로 바꿉니다. 템플릿과 `addTodo()`는 그대로 둡니다.

```js
const { query, visibleTodos } = useTodoFilter(todos)
```

`todos.value` 대신 `todos`를 전달하므로 원본 배열을 통째로 교체해도 검색 결과가 갱신됩니다. `query`는 함수 안에서 만들기 때문에 같은 목록으로 함수를 두 번 호출해도 두 검색어는 서로 영향을 주지 않습니다.

검색을 한 화면에서만 쓴다면 컴포넌트 안에 두는 편이 읽기 쉽습니다. 두 화면에서 같은 검색 규칙을 관리해야 할 때 분리하면, 규칙을 바꿀 곳은 한 파일로 줄고 화면마다 원본 목록과 입력 상태는 독립적으로 유지할 수 있습니다.
