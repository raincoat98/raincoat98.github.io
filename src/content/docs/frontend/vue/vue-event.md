---
categories: [Vue]
title: Vue 이벤트 처리
description: Vue 3에서 폼의 DOM 제출 이벤트를 처리하고, 자식 컴포넌트가 검색어를 부모에게 전달하는 방법을 설명합니다.
created: 2024-10-28
tags: [Vue|green, 이벤트|orange, 이벤트 수정자|orange, 템플릿|teal]
platform: Vue 3
readingTime: 3
---

검색창을 자식 컴포넌트로 분리한 뒤 부모에서 버튼의 클릭만 기다리면, 입력란에서 Enter로 제출하는 동작을 놓칠 수 있습니다. 검색창은 클릭과 키보드 제출을 모두 폼의 `submit` 이벤트로 처리합니다. 부모는 버튼이나 입력란의 구조를 알 필요 없이, 확정된 검색어만 받도록 설계합니다.

## 폼 제출과 검색 요청을 나누기

`@`는 `v-on:`의 줄임말입니다. `<form @submit>`의 `submit`은 브라우저가 발생시키는 DOM 이벤트입니다. `.prevent`는 기본 폼 제출을 막아 페이지가 이동하지 않도록 합니다.

```vue
<!-- SearchBox.vue -->
<script setup>
import { ref } from 'vue'

const query = ref('')
const emit = defineEmits(['search'])

function submitQuery() {
  if (query.value) {
    emit('search', query.value)
  }
}
</script>

<template>
  <form @submit.prevent="submitQuery">
    <label for="search-query">검색어</label>
    <input id="search-query" v-model.trim="query" type="search" required />
    <button type="submit">검색</button>
  </form>
</template>
```

`<SearchBox @search>`의 `search`는 자식이 `defineEmits`로 선언하고 직접 발생시키는 컴포넌트 이벤트입니다. 부모의 핸들러는 DOM의 `Event` 객체 대신 `emit`의 두 번째 인자인 검색어를 받습니다.

```vue
<!-- App.vue -->
<script setup>
import { ref } from 'vue'
import SearchBox from './SearchBox.vue'

const lastQuery = ref('')

function showQuery(query) {
  lastQuery.value = query
}
</script>

<template>
  <SearchBox @search="showQuery" />
  <p role="status">{{ lastQuery ? `마지막 검색어: ${lastQuery}` : '' }}</p>
</template>
```

같은 디렉터리에 두 파일을 두고, 검색어를 입력한 뒤 버튼을 눌러 봅니다. 입력란에 포커스를 두고 Enter를 눌러도 페이지 이동 없이 마지막 검색어가 갱신됩니다. 앞뒤에 공백을 넣어도 전달되는 값에서는 공백이 제거됩니다.

## 수정자를 붙일 위치

`.prevent`는 브라우저의 기본 동작을, `.stop`은 이벤트 전파를 막습니다. 예를 들어 카드 전체에 클릭 리스너가 있을 때 내부 버튼의 `@click.stop`은 버튼 클릭이 카드의 버블링 리스너까지 올라가는 것을 막습니다. 카드 자체가 클릭됐을 때만 반응해야 한다면 카드에 `@click.self`를 붙여 이벤트의 `target`이 카드인 경우만 처리할 수 있습니다.

`.capture`는 자식 요소에 도달하기 전의 캡처 단계에서 이벤트를 받습니다. `.passive`는 핸들러에서 기본 동작을 취소하지 않겠다는 설정이므로 `.prevent`와 함께 쓰지 않습니다. `.once`는 DOM 이벤트뿐 아니라 `@search.once`처럼 컴포넌트 이벤트에도 쓸 수 있습니다. 이 검색창에서는 검색할 때마다 값을 갱신해야 하므로 `.once`를 붙이지 않습니다.

컴포넌트 이벤트는 DOM 이벤트처럼 상위 요소로 버블링하지 않습니다. 직접적인 부모에서 받을 수 있고, 한 단계 위에서도 필요하면 부모가 다시 내보내야 합니다. 단일 루트 컴포넌트에서 선언하지 않은 `@click`은 기본 설정에 따라 루트 요소에 붙을 수 있습니다. 검색 요청처럼 컴포넌트의 의도를 전달할 때 이벤트를 따로 선언하면, 자식이 내부 버튼이나 루트 요소를 바꾸더라도 부모의 코드가 그 구조에 의존하지 않습니다.

수정자와 리스너 상속은 Vue 공식 문서의 [이벤트 핸들링](https://ko.vuejs.org/guide/essentials/event-handling.html), [컴포넌트 이벤트](https://ko.vuejs.org/guide/components/events.html), [리스너 상속](https://ko.vuejs.org/guide/components/attrs.html#v-on-listener-inheritance)에서 확인할 수 있습니다.
