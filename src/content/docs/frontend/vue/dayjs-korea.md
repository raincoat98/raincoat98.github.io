---
categories: [Vue]
title: dayjs로 한국 시간 표시하기
description: Vue에서 서버의 UTC 시간을 한국 시간으로 표시하고 날짜 입력을 해석하는 방법을 설명합니다.
created: 2025-05-08
tags: [Vue|green, dayjs|orange, 시간대|teal]
platform: Vue 3
readingTime: 3
---

서버가 게시글 작성 시각을 UTC로 보내고 화면에서 브라우저의 기본 시간대로 표시하면, 접속한 기기마다 날짜와 시간이 다를 수 있습니다. 한국 시간으로 운영하는 서비스라면 서버 값은 그대로 두고 화면에서 `Asia/Seoul`로 변환합니다. 9시간을 직접 더하면 표시만 바뀌는 것이 아니라 원래 시각과 다른 값이 됩니다.

## UTC에서 받은 값을 서울 시간으로 표시합니다

[dayjs의 UTC와 Timezone 플러그인](https://day.js.org/docs/en/plugin/timezone)은 `dayjs` 패키지에 들어 있습니다. Vue 프로젝트에서 `npm install dayjs@1`을 실행하고, `src/App.vue` 옆에 `format-seoul.js`를 만듭니다.

```js
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'
import timezone from 'dayjs/plugin/timezone.js'
import 'dayjs/locale/ko.js'

dayjs.extend(utc)
dayjs.extend(timezone)

export function formatSeoul(isoTimestamp) {
  return dayjs.utc(isoTimestamp)
    .tz('Asia/Seoul')
    .locale('ko')
    .format('YYYY년 M월 D일 dddd A h:mm')
}
```

`.tz('Asia/Seoul')`는 같은 순간을 서울 시간으로 표시합니다. `.locale('ko')`는 요일과 오전, 오후의 표기만 바꿉니다. 시간대는 함수에 직접 지정했습니다. `dayjs.tz.setDefault()`를 쓰더라도 일반 `dayjs()` 호출에는 그 기본값이 적용되지 않기 때문입니다.

## Vue 화면에서는 원본과 표시값을 분리합니다

아래 예제는 `App.vue`에서 서버 값 대신 고정된 두 시각을 사용합니다. API 응답에 연결할 때도 `createdAt`에는 `Z`나 `+09:00`처럼 시간대 정보가 포함된 원본을 넣습니다. 템플릿에는 읽기 쉬운 값을 표시하고, `<time>`의 `datetime`에는 원본을 남깁니다.

```vue
<script setup>
import { computed, ref } from 'vue'
import { formatSeoul } from './format-seoul.js'

const createdAt = ref('2025-05-08T06:00:00Z')
const displayTime = computed(() => formatSeoul(createdAt.value))
</script>

<template>
  <p>작성 시각: <time :datetime="createdAt">{{ displayTime }}</time></p>
  <button type="button" @click="createdAt = '2025-05-08T18:00:00Z'">
    자정을 넘는 예시 보기
  </button>
</template>
```

처음에는 `2025년 5월 8일 목요일 오후 3:00`이 표시됩니다. 버튼을 누르면 UTC 날짜는 그대로 5월 8일이지만 화면에는 `2025년 5월 9일 금요일 오전 3:00`이 표시됩니다. 변환 코드를 확인할 때는 시각뿐 아니라 날짜도 바뀌는 입력을 넣는 편이 좋습니다.

## 시간대 없는 입력은 먼저 의미를 정합니다

입력 폼의 `2025-05-08 15:00`을 서울에서 오후 3시로 해석해야 한다면, 위 함수와 달리 `dayjs.tz('2025-05-08 15:00', 'Asia/Seoul')`로 읽습니다. 이 값의 `toISOString()`은 `2025-05-08T06:00:00.000Z`입니다. 서버가 준 시각의 표기만 바꾸는 경우와, 사용자 입력에 시간대를 부여하는 경우를 구분해야 합니다.

날짜를 표시하는 기능만 필요하다면 브라우저의 [`Intl.DateTimeFormat`](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)에 `timeZone: 'Asia/Seoul'`을 지정하는 것으로 충분합니다. 이미 dayjs를 쓰고 있거나 사용자가 입력한 현지 시각을 UTC로 바꿔야 할 때 플러그인을 추가합니다.
