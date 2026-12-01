---
categories: [Vue]
title: Vue 팝업 하루 숨기기
description: 쿠키를 다음 현지 자정에 만료시켜 공지 팝업을 오늘만 숨기고, 일반 닫기와 구분합니다.
created: 2024-04-05
tags: [Vue|green, Cookie|orange, 팝업|pink, vue-cookies|green]
platform: Vue 3
readingTime: 3
outline: deep
---

밤 11시에 공지 팝업에서 `오늘 하루 보지 않기`를 눌렀다면, 다음 날 아침에는 공지가 다시 보여야 합니다. 쿠키의 유효 기간을 `1d`로 주면 누른 시점부터 24시간 동안 유지됩니다. `오늘 하루`에 맞추려면 브라우저가 사용하는 현지 시간으로 다음 자정을 구해 쿠키의 만료 시각으로 지정합니다.

## 다음 자정에 만료되는 쿠키

Vue 3 프로젝트에 `vue-cookies`를 설치한 뒤 아래 코드를 `App.vue`에 넣습니다. 이 예제는 패키지에서 쿠키 메서드를 직접 가져오므로 Vue 플러그인 등록이 필요하지 않습니다.

```bash
npm install vue-cookies@1.8.6
```

```vue
<script setup>
import { onMounted, ref } from 'vue'
import cookies from 'vue-cookies'

const noticeKey = 'maintenance_notice_hidden'
const dialog = ref(null)

onMounted(() => {
  if (!cookies.isKey(noticeKey)) {
    dialog.value.showModal()
  }
})

function hideForToday() {
  const midnight = new Date()
  midnight.setHours(24, 0, 0, 0)
  cookies.set(noticeKey, '1', midnight, '/')
  dialog.value.close()
}

function dismiss() {
  dialog.value.close()
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="maintenance-title">
    <h2 id="maintenance-title">서비스 점검 안내</h2>
    <p>오늘 오후 11시부터 한 시간 동안 서비스를 이용할 수 없습니다.</p>
    <button type="button" autofocus @click="dismiss">닫기</button>
    <button type="button" @click="hideForToday">오늘 하루 보지 않기</button>
  </dialog>
</template>
```

`setHours(24, 0, 0, 0)`은 현지 시간의 날짜를 하루 넘겨 다음 날 0시로 설정합니다. `vue-cookies`는 `Date`를 쿠키의 `Expires`에 쓸 UTC 시각으로 바꿉니다. 자정이 지나면 쿠키가 만료되므로, 다시 접속할 때 저장된 날짜를 따로 읽어 비교할 필요가 없습니다.

쿠키는 `onMounted`에서 확인합니다. 서버에서는 브라우저의 쿠키에 직접 접근하지 않고, 화면에서도 확인을 마치기 전에 팝업이 잠깐 나타나지 않습니다. `닫기` 버튼이나 `Esc`는 팝업만 닫으므로, 새로고침하면 다시 표시됩니다.

## 닫기와 만료 확인하기

1. 개발자 도구에서 `maintenance_notice_hidden` 쿠키를 지운 뒤 새로고침합니다. 팝업을 `닫기`로 닫고 새로고침하면 다시 나타납니다.
2. `오늘 하루 보지 않기`를 누르고 새로고침하면 팝업이 열리지 않습니다. 쿠키의 만료 시각을 브라우저의 현지 시간으로 환산하면 다음 날 0시입니다.
3. 다음 자정이 지난 뒤 새로고침하면 팝업이 다시 열립니다. 기다리지 않고 확인하려면 개발자 도구에서 쿠키의 만료 시각을 과거로 바꾼 다음 새로고침합니다.

쿠키는 누른 시점에 계산한 자정에 만료됩니다. 그 뒤 기기의 시간대를 바꾸더라도 만료 시각은 다시 계산되지 않습니다. 이 예제는 팝업을 마운트할 때만 쿠키를 읽기 때문에, 열린 탭에서 자정이 지나도 자동으로 팝업을 띄우지 않습니다. 공지마다 숨김 여부를 따로 관리하려면 공지별로 쿠키 이름을 정합니다.

만료 인자는 [`vue-cookies`의 날짜 예제](https://github.com/cmp-cc/vue-cookies#set-expire-support-date), 현지 시각 계산은 [MDN의 `Date.setHours()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/setHours)에 나와 있습니다. 버튼과 `Esc`의 동작은 [MDN의 `dialog` 문서](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog#closing_dialogs)에서 확인할 수 있습니다.
