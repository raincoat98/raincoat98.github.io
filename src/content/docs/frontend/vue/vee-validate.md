---
categories: [Vue]
title: Vue 폼 검증
description: VeeValidate 4와 Yup으로 이메일, 휴대전화 번호, 생년월일을 검증하고 제출과 초기화를 처리합니다.
created: 2024-08-28
tags: [Vue|green, VeeValidate|purple, Yup|purple, 폼 검증]
platform: Vue 3.4.26 이상
readingTime: 4
---

가입 폼에서 입력할 때와 제출할 때 검증 규칙을 따로 작성하면, 한쪽만 수정했을 때 화면에서 정상으로 보이는 값을 제출 단계에서 거절할 수 있습니다. 이메일, 휴대전화 번호, 생년월일 규칙을 Yup 스키마에 모으고, VeeValidate가 입력과 제출에 같은 스키마를 사용하도록 연결합니다.

## 스키마를 폼에 연결하기

Vue 3.4.26 이상인 프로젝트에서 예제에 쓰는 VeeValidate 4와 Yup 버전을 설치합니다.

```bash
npm install --save-exact vee-validate@4.15.1 yup@1.7.1
```

`useForm`에 스키마를 넘긴 뒤 `defineField`로 각 입력란을 연결합니다. `defineField`가 반환하는 첫 번째 값은 `v-model`에, 두 번째 값은 `v-bind`에 사용합니다. 두 번째 값에는 입력란이 포커스를 잃었을 때 호출되는 리스너처럼 필드 상태를 갱신하는 데 필요한 바인딩이 들어 있습니다.

생년월일은 날짜 입력란이 넘겨주는 `YYYY-MM-DD` 문자열로 유지합니다. 달력에 실제로 있는 날짜인지 확인할 때만 임시로 `Date`를 사용합니다. 범위를 검사할 때에는 같은 형식의 문자열끼리 비교하므로 시간대 변환을 거치지 않습니다.

```vue
<!-- App.vue -->
<script setup>
import { ref } from 'vue'
import { useForm } from 'vee-validate'
import * as yup from 'yup'

function localToday() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function isBirthdateInRange(value) {
  if (!value) return true
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime())
    && date.toISOString().slice(0, 10) === value
    && value >= '1900-01-01'
    && value <= localToday()
}

const { defineField, errors, handleSubmit, resetForm } = useForm({
  initialValues: { email: '', phone: '', birthdate: '' },
  validationSchema: yup.object({
    email: yup.string().trim().required('이메일을 입력하세요.')
      .email('이메일 형식을 확인하세요.'),
    phone: yup.string().required('휴대전화 번호를 입력하세요.')
      .matches(/^01[0-9]\d{7,8}$/, {
        message: '01로 시작하는 숫자 10자리 또는 11자리를 입력하세요.',
        excludeEmptyString: true,
      }),
    birthdate: yup.string().required('생년월일을 입력하세요.')
      .test('birthdate-range', '1900년 1월 1일부터 오늘까지의 날짜를 입력하세요.', isBirthdateInRange),
  }),
})

const [email, emailAttrs] = defineField('email')
const [phone, phoneAttrs] = defineField('phone')
const [birthdate, birthdateAttrs] = defineField('birthdate')
const accepted = ref(false)

const submit = handleSubmit(
  () => { accepted.value = true },
  () => { accepted.value = false },
)

function reset() {
  resetForm()
  accepted.value = false
}
</script>

<template>
  <form novalidate @submit="submit">
    <div>
      <label for="email">이메일</label>
      <input id="email" v-model="email" v-bind="emailAttrs" type="email"
        autocomplete="email" :aria-invalid="Boolean(errors.email)"
        :aria-describedby="errors.email ? 'email-error' : undefined" required />
      <p v-if="errors.email" id="email-error">{{ errors.email }}</p>
    </div>

    <div>
      <label for="phone">휴대전화 번호</label>
      <input id="phone" v-model="phone" v-bind="phoneAttrs" type="tel"
        inputmode="numeric" autocomplete="tel-national" :aria-invalid="Boolean(errors.phone)"
        :aria-describedby="errors.phone ? 'phone-error' : undefined" required />
      <p v-if="errors.phone" id="phone-error">{{ errors.phone }}</p>
    </div>

    <div>
      <label for="birthdate">생년월일</label>
      <input id="birthdate" v-model="birthdate" v-bind="birthdateAttrs" type="date"
        autocomplete="bday" :aria-invalid="Boolean(errors.birthdate)"
        :aria-describedby="errors.birthdate ? 'birthdate-error' : undefined" required />
      <p v-if="errors.birthdate" id="birthdate-error">{{ errors.birthdate }}</p>
    </div>

    <button type="submit">제출</button>
    <button type="button" @click="reset">초기화</button>
    <p role="status">{{ accepted ? '마지막 제출이 검증을 통과했습니다.' : '' }}</p>
  </form>
</template>
```

폼의 `novalidate`는 브라우저가 자체 검증으로 제출 이벤트를 막지 않도록 합니다. `handleSubmit`이 브라우저의 기본 제출을 막고 전체 스키마를 검증한 뒤, 성공 또는 실패에 맞는 콜백을 호출합니다. 예제는 성공 메시지만 표시하며 데이터를 전송하지 않습니다.

## 입력과 제출 확인하기

1. 빈 폼을 제출하면 세 입력란의 필수 오류가 나타납니다.
2. `user@example.com`, `01012345678`, `2000-02-29`를 입력해 제출하면 통과 문구가 나타납니다. 전화번호에 하이픈을 넣거나 생년월일을 내일로 바꾸면 각 입력란에 오류가 표시됩니다.
3. `초기화`를 누르면 `resetForm`이 입력값을 초기값으로 되돌리고 오류를 지웁니다. 함께 초기화한 제출 결과도 화면에서 사라집니다.

`defineField`는 기본적으로 값이 바뀔 때 검증합니다. 입력 도중 오류가 너무 일찍 보이는 필드는 `validateOnModelUpdate: false`로 값 변경에 따른 검증을 끌 수 있습니다. 제출 시에는 여전히 모든 필드를 검증합니다. 휴대전화 번호 규칙은 입력 형식만 확인하므로 실제 사용 중인 번호인지 알아내지는 못합니다. 폼을 서버에 연결하면 서버에서도 받은 값을 검증해야 합니다.

필드 바인딩과 제출 처리의 자세한 동작은 [VeeValidate 4의 Composition API](https://vee-validate.logaretm.com/v4/guide/composition-api/getting-started/)와 [폼 제출 문서](https://vee-validate.logaretm.com/v4/guide/composition-api/handling-forms/)에 나와 있습니다. 문자열 규칙과 사용자 정의 검증은 [Yup 스키마 문서](https://github.com/jquense/yup#api)에서 확인할 수 있습니다.
