---
categories: [Vue]
title: Quasar에 AOS 적용하기
series: Quasar
description: Vite 기반 Quasar SPA에서 AOS를 한 번 초기화하고, 동적으로 추가되는 카드와 동작 줄이기 설정을 처리합니다.
created: 2024-04-12
tags: [Vue|green, Quasar|blue, AOS|pink, 스크롤 애니메이션|teal]
platform: Vue 3 + Quasar 2 + Vite SPA + AOS 2.3.4
readingTime: 3
---

스크롤을 내려 카드가 화면에 들어올 때 효과를 주려면, AOS가 카드의 위치를 읽을 수 있어야 합니다. SPA에서 페이지마다 AOS를 초기화하면 화면을 이동할 때마다 전역 스크롤 리스너가 추가됩니다. 앱의 루트에서 한 번만 초기화하고, 나중에 렌더링된 카드는 AOS의 DOM 변경 감지에 맡깁니다.

## 루트 컴포넌트에서 한 번 초기화하기

이미 [Vite에 Quasar를 연결한 SPA](https://quasar.dev/start/vite-plugin/)를 기준으로 합니다. Quasar CLI with Vite를 사용하더라도 초기화 위치는 `src/App.vue`입니다. 기존 앱의 진입점이나 Quasar 등록 코드는 그대로 둡니다.

```bash
npm install --save-exact aos@2.3.4
```

타입스크립트로 작성하는 프로젝트에서는 `npm install -D @types/aos`로 타입 선언을 추가합니다.

아래는 브라우저의 기본 스크롤을 사용하는 `App.vue` 예시입니다. 라우터가 있는 앱에서는 기존 루트 템플릿을 유지하고 CSS 가져오기와 `onMounted` 초기화만 추가합니다. `data-aos`는 실제 효과를 줄 페이지의 요소에 붙입니다.

```vue
<script setup>
import { onMounted, ref } from "vue";
import AOS from "aos";
import "aos/dist/aos.css";

const cards = ref(1);

onMounted(() => {
  AOS.init({ duration: 400, offset: 0, once: true });
});
</script>

<template>
  <main>
    <button type="button" @click="cards++">카드 추가</button>

    <section class="cards" aria-label="배송 안내">
      <article v-for="number in cards" :key="number" data-aos="fade-up">
        <h2>배송 안내 {{ number }}</h2>
        <p>발송 후 배송 조회가 가능합니다.</p>
      </article>
    </section>
  </main>
</template>

<style>
.cards {
  padding-block: 100vh 40vh;
}

@media (prefers-reduced-motion: reduce) {
  [data-aos] {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
}
</style>
```

`once: true`는 화면을 다시 오가도 같은 요소의 효과를 반복하지 않도록 합니다. 예시의 위쪽 여백은 카드를 첫 화면 아래에 배치하기 위한 것입니다. [동작 줄이기 설정](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)이 켜져 있으면 CSS가 AOS의 숨김과 이동을 덮어씁니다. 처음에 있던 카드와 나중에 추가한 카드 모두 애니메이션 없이 읽을 수 있습니다.

## 나중에 추가되는 카드 확인하기

동작 줄이기를 끈 상태에서 페이지 상단의 `카드 추가`를 누른 뒤 아래로 스크롤합니다. 처음 카드뿐 아니라 추가한 카드에도 화면에 들어올 때 `aos-animate` 클래스가 붙어야 합니다. 개발자 도구에서 `prefers-reduced-motion: reduce`를 설정하고 다시 확인하면, 카드가 이동하거나 서서히 나타나지 않아야 합니다.

[AOS 2.3.4](https://github.com/michalsnik/aos/tree/v2.3.4#api)는 기본적으로 `data-aos` 요소가 DOM에 추가되거나 제거될 때 대상 목록을 다시 읽습니다. 변경 감지를 끈 앱에서는 목록을 갱신한 뒤 Vue의 [`await nextTick()`](https://vuejs.org/api/general.html#nexttick)으로 DOM 반영을 기다리고 `AOS.refreshHard()`를 호출합니다. 대상은 그대로인데 이미지 로딩으로 위치만 달라졌다면 이미지의 `load` 핸들러에서 `AOS.refresh()`를 호출해 위치만 다시 계산합니다.

AOS는 `window`의 스크롤을 기준으로 동작합니다. `QScrollArea`처럼 별도 컨테이너가 스크롤되는 화면이라면, 해당 컨테이너를 기준으로 요소 진입을 감지하는 `IntersectionObserver`가 더 적합합니다.
