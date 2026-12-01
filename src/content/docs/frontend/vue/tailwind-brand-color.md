---
categories: [Vue]
title: Tailwind CSS 브랜드 색상
description: Tailwind CSS 3의 기본 팔레트를 유지하면서 브랜드 보라색을 추가하고 접두어로 Quasar의 색상 클래스와 구분합니다.
created: 2024-04-12
tags: [Vue|green, Tailwind CSS|teal, 브랜드 색상|purple]
platform: Vue 3 + Tailwind CSS 3.4.17
readingTime: 2
---

버튼 배경과 마우스를 올렸을 때의 색을 화면마다 직접 적으면, 브랜드 색이 바뀔 때 여러 컴포넌트를 수정해야 합니다. 기본색과 강조색을 Tailwind 설정에 모아 두면 화면에서는 색상 값 대신 `primary`와 단계 이름을 사용합니다.

## 기본 팔레트에 브랜드 색상 추가하기

[PostCSS로 연결한 Tailwind CSS](https://v3.tailwindcss.com/docs/installation/using-postcss) `3.4.17`을 기준으로 합니다. 프로젝트 루트의 `tailwind.config.cjs`에서 [`theme.extend.colors`](https://v3.tailwindcss.com/docs/customizing-colors#adding-additional-colors)에 색을 추가합니다. `theme.colors`를 직접 지정하면 기본 팔레트를 대체하지만, `extend.colors`를 사용하면 `white`처럼 기존에 쓰던 색도 남습니다.

```js
module.exports = {
  content: ["./index.html", "./src/**/*.{vue,js,ts,jsx,tsx}"],
  prefix: "tw-",
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#6F61C0",
          50: "#F3F2FA",
          100: "#E1DCF6",
          200: "#C4BAED",
          300: "#A797E4",
          400: "#8A74DB",
          500: "#6F61C0",
          600: "#564DA9",
          700: "#3D3981",
          800: "#272559",
          900: "#0F1131",
        },
      },
    },
  },
};
```

이 설정에서 `tw-bg-primary`와 `tw-bg-primary-500`은 같은 색을 사용합니다. 일반 버튼에는 `DEFAULT`에 해당하는 `tw-bg-primary`를 쓰고, 색상 단계를 직접 고를 때는 `tw-bg-primary-600`처럼 번호를 붙입니다.

## 접두어가 붙은 클래스 확인하기

Quasar와 함께 쓰면 `bg-primary`가 어느 쪽 클래스인지 구분할 수 있도록 Tailwind에 [`tw-` 접두어](https://v3.tailwindcss.com/docs/configuration#prefix)를 둡니다. `hover:`처럼 상태를 지정하는 부분은 접두어 앞에 놓습니다. 이 예제는 Tailwind의 전역 초기화인 Preflight도 끕니다. 접두어는 클래스 이름만 바꾸므로, 기존 Quasar의 기본 스타일을 유지하려면 전역 초기화를 별도로 꺼야 합니다.

```html
<button
  type="button"
  class="tw-rounded-lg tw-bg-primary tw-px-4 tw-py-2 tw-text-white hover:tw-bg-primary-600"
>
  배송지 저장
</button>
```

`src` 아래의 Vue 템플릿에 버튼을 넣고, 개발자 도구에서 `.tw-bg-primary` 규칙과 계산된 배경색 `rgb(111, 97, 192)`을 확인합니다. `:hover`를 강제로 적용하면 배경색이 `rgb(86, 77, 169)`로 바뀌어야 합니다. 규칙이 생성되려면 `content`에 포함된 파일에 완성된 클래스 이름이 있어야 합니다. 상태별로 색을 바꾼다면 `tw-bg-primary-${level}`처럼 조합하는 대신 [`tw-bg-primary-500`, `tw-bg-primary-600` 같은 완성된 이름](https://v3.tailwindcss.com/docs/content-configuration#dynamic-class-names)을 코드에 적습니다.

이미 Tailwind를 쓰는 앱에 접두어를 새로 도입하면 기존 유틸리티 이름도 함께 바꿔야 합니다. 이 설정은 Quasar의 `primary` 색을 바꾸지 않으므로 `color="primary"`를 쓰는 Quasar 컴포넌트까지 같은 색을 적용하려면 [Quasar의 브랜드 색상](https://quasar.dev/style/color-palette/#brand-colors)도 맞춰야 합니다.
