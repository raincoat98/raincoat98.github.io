---
categories: [Vue]
title: Vue 라이브러리 선택
description: 화면 이동, 상태 공유, 폼 검증을 예로 들어 Vue와 브라우저 기본 기능으로 충분한 경우와 라이브러리를 추가할 기준을 살펴봅니다.
created: 2024-04-08
tags: [Vue|green, Vue Router|green, Pinia|green, Vue Query|green, VeeValidate|purple, 라이브러리|orange]
platform: Vue 3
readingTime: 4
---

할 일 목록에 검색창을 붙일 때, 이미 받은 목록을 현재 화면에서 거르는 일은 `ref`와 `computed`로 끝납니다. 검색 조건을 링크로 공유하거나 서버에서 다음 페이지를 가져와야 하면 필요한 도구가 달라집니다. 라이브러리를 고르기 전에 어떤 값을 어디에 두고, 누가 그 값을 다시 읽어야 하는지부터 정합니다.

## 한 화면에서만 쓰는 값

아래 컴포넌트는 검색어만 반응형 상태로 보관합니다. 표시할 목록은 검색어와 원본 목록에서 계산하므로 필터 결과를 별도 상태로 맞춰 둘 필요가 없습니다.

```vue
<script setup>
import { computed, ref } from "vue";

const search = ref("");
const tasks = ["문서 검토", "일정 등록"];

const visibleTasks = computed(() => {
  const term = search.value;
  return term ? tasks.filter((task) => task.includes(term)) : tasks;
});
</script>

<template>
  <label>
    할 일 검색
    <input v-model.trim="search" />
  </label>
  <ul>
    <li v-for="task in visibleTasks" :key="task">{{ task }}</li>
  </ul>
</template>
```

`문서`를 입력하면 `문서 검토`만 남고, 입력을 지우면 두 항목이 모두 표시됩니다. 이 검색은 서버에 요청을 보내지 않습니다. 다른 컴포넌트도 같은 검색어를 써야 한다면 먼저 [공통 부모로 상태를 올리고](https://vuejs.org/guide/scaling-up/state-management.html) 필요한 자식에게 `props`로 전달할 수 있는지 봅니다.

## 주소로 화면을 복원할 때

서버가 페이지를 각각 제공하거나 외부 페이지로 이동한다면 일반 `<a>` 링크로 충분합니다. 페이지를 새로 받지 않고 `/tasks/42`를 상세 화면에 연결하거나 브라우저의 뒤로 가기로 이전 화면을 복원하려면 [Vue Router](https://router.vuejs.org/guide/)를 사용합니다.

검색 조건까지 공유해야 한다면 `/tasks?q=문서`처럼 URL에 둡니다. `route.query.q`에서 검색어를 읽으면 링크를 열거나 새로고침해도 같은 조건을 복원할 수 있습니다. 이때 화면의 `ref`에 검색어를 한 번 더 복제하면 주소가 바뀔 때 두 값을 따로 맞춰야 합니다.

## 여러 화면에서 같은 값을 쓸 때

특정 컴포넌트 아래에서만 쓰는 상태는 Vue의 [`provide`와 `inject`](https://vuejs.org/guide/components/provide-inject.html)로 공유할 수 있습니다. 헤더와 여러 페이지에서 같은 표시 설정을 읽고 바꾼다면 [Pinia](https://pinia.vuejs.org/introduction.html)에 상태와 변경 동작을 모아 두는 편이 찾기 쉽습니다. 변경 경로를 Vue DevTools에서 추적할 수 있는 점도 여러 화면이 상태를 수정할 때 유용합니다.

서버에서 받은 할 일 목록은 갱신 기준이 다릅니다. 한 화면에서 한 번 불러오는 데이터라면 `fetch`로 시작할 수 있습니다. 목록과 상세 화면에서 서버 응답을 재사용하거나 저장 후 다시 조회해야 한다면 [TanStack Query의 Vue Query](https://tanstack.com/query/v5/docs/framework/vue/guides/important-defaults)로 요청과 캐시를 관리합니다. 같은 응답을 Pinia에 복사하면 이후 두 곳을 함께 갱신해야 하므로, 서버 응답은 쿼리 캐시에서 읽습니다.

## 폼 규칙이 늘어날 때

필수 입력과 이메일 형식만 확인할 때는 [`v-model`](https://vuejs.org/guide/essentials/forms.html)로 값을 읽고 `required`, `type="email"`로 브라우저 검증을 사용합니다. 입력 UI는 유지하면서 필드별 오류나 비동기 검증 상태를 함께 다뤄야 한다면 [VeeValidate 4](https://vee-validate.logaretm.com/v4/guide/composition-api/getting-started/)를 검토합니다.

여러 설문을 설정 객체로 정의하고 그 설정으로 입력 요소까지 렌더링해야 한다면 [Vueform](https://vueform.com/docs/rendering-forms)의 `schema` 방식이 맞습니다. 폼을 어떤 방식으로 그리든 제출 데이터는 서버에서도 검증해야 합니다.

## 위젯의 동작을 직접 만들기 어려울 때

버튼 옆에 도움말을 항상 표시할 수 있다면 텍스트로 두는 편이 간단합니다. 툴팁이나 드롭다운이 화면 가장자리에서 잘리지 않도록 배치해야 한다면 [Floating Vue](https://floating-vue.starpad.dev/guide/)를 살펴봅니다. 날짜 하나를 고를 때는 `<input type="date">`로 시작하고, 주간 일정 위에 여러 예약을 표시해야 한다면 [Vue Cal](https://github.com/antoniandre/vue-cal)의 캘린더 뷰를 검토합니다.

정렬과 페이지 이동이 있는 표가 필요하다면 [PrimeVue의 DataTable](https://v4.primevue.org/datatable/)을 후보로 둘 수 있습니다. 공통 UI뿐 아니라 웹과 데스크톱 앱의 빌드 도구도 함께 고르는 상황이라면 [Quasar](https://quasar.dev/introduction-to-quasar/)의 CLI와 배포 모드를 살펴봅니다. UI 라이브러리는 데모만 보고 결정하기보다 실제 화면 하나에 붙여 키보드 조작, 좁은 화면에서의 배치, 테마 수정 범위를 확인하는 편이 좋습니다.

## 브라우저와 날짜 처리 코드가 반복될 때

브라우저 이벤트 하나를 구독한다면 Vue의 `onMounted`에서 리스너를 등록하고 `onUnmounted`에서 해제하면 됩니다. 여러 컴포넌트에서 같은 등록과 해제를 반복한다면 [VueUse의 `useEventListener`](https://vueuse.org/core/useeventlistener/)로 정리할 수 있습니다.

날짜를 사용자 언어와 시간대에 맞게 표시하는 일은 [`Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)으로 처리합니다. 날짜에 일수를 더하거나 `YYYY-MM-DD`처럼 서비스가 정한 형식을 여러 곳에서 쓴다면 [Day.js](https://day.js.org/docs/en/display/format)를 검토합니다. 어느 쪽이든 시간대가 결과에 영향을 주는 화면에서는 자정 전후의 값으로 표시 날짜를 확인합니다.
