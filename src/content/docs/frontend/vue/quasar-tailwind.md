---
categories: [Vue]
title: Quasar에 Tailwind CSS 추가하기
series: Quasar
description: Quasar CLI의 PostCSS 설정에 Tailwind CSS 3을 추가하고 Preflight를 꺼서 기존 기본 스타일을 유지합니다.
created: 2024-04-10
tags: [Vue|green, Quasar|blue, Tailwind CSS|teal, PostCSS|purple]
platform: Quasar CLI with Vite + Tailwind CSS 3.4.17
readingTime: 3
---

Quasar로 만든 화면에서 여백이나 글자 크기만 유틸리티 클래스로 지정하고 싶을 때, Tailwind CSS의 기본 설정을 그대로 추가하면 제목이나 목록처럼 클래스를 붙이지 않은 요소까지 달라질 수 있습니다. Tailwind의 전역 초기화인 Preflight가 이런 요소에도 적용되기 때문입니다. 여기서는 기존 기본 스타일을 유지하고, Tailwind의 유틸리티를 필요한 요소에만 붙입니다.

## PostCSS에 Tailwind 연결하기

이미 실행되는 Quasar CLI with Vite 프로젝트에서 Tailwind CSS `3.4.17`을 사용합니다. 아래는 [Tailwind CSS 3의 PostCSS 설치 방식](https://v3.tailwindcss.com/docs/installation/using-postcss)이며, Tailwind CSS 4에는 그대로 적용하지 않습니다.

```bash
npm install -D tailwindcss@3.4.17 postcss@8 autoprefixer@10
```

프로젝트 루트의 PostCSS 설정에 `tailwindcss`를 추가합니다. 기존 설정 파일이 있으면 새 파일을 만들지 말고 플러그인 목록에 추가합니다. `autoprefixer`가 이미 들어 있으면 중복 등록하지 않습니다. 아래는 별도 설정이 없을 때의 `postcss.config.cjs` 예시입니다.

```js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

프로젝트 루트의 `tailwind.config.cjs`에서 클래스를 찾을 파일을 지정합니다. `prefix`는 Quasar와 Tailwind의 클래스 이름이 겹치는 것을 막고, `corePlugins.preflight`는 클래스 이름과 무관하게 적용되는 초기화를 끕니다.

```js
module.exports = {
  content: ["./index.html", "./src/**/*.{vue,js,ts,jsx,tsx}"],
  prefix: "tw-",
  corePlugins: { preflight: false },
};
```

`src/css/tailwind.css`를 만들고 아래 지시문을 넣습니다. Preflight를 꺼도 Tailwind 유틸리티가 사용하는 CSS 변수의 초기값은 필요하므로 `@tailwind base`는 남깁니다.

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

이 파일을 읽도록 [`quasar.config`의 `css` 배열](https://quasar.dev/quasar-cli-vite/quasar-config-file/#css) 끝에 `tailwind.css`를 추가합니다. 예를 들어 기존 전역 스타일 파일이 `app.scss`라면 설정 객체의 해당 항목은 다음과 같습니다.

```js
css: ["app.scss", "tailwind.css"],
```

## 생성된 클래스와 기존 스타일 확인하기

`src` 아래에서 실제로 렌더링되는 Vue 페이지의 템플릿에 다음 요소를 넣습니다.

```html
<p class="tw-rounded-lg tw-bg-sky-100 tw-p-4">배송은 내일 시작합니다.</p>
```

`npx quasar dev`로 페이지를 열면 문단에 옅은 파란색 배경과 여백이 보여야 합니다. 개발자 도구에서 문단을 선택하고 스타일 패널에 `.tw-bg-sky-100` 규칙이 표시되는지 확인합니다. 규칙이 없다면 페이지 경로가 `content`에 포함되는지, `tailwind.css`가 전역 스타일로 등록됐는지 확인합니다. 유틸리티를 붙이지 않은 기존 제목과 목록도 추가 전과 비교합니다.

[Preflight를 끄면](https://v3.tailwindcss.com/docs/preflight#disabling-preflight) Tailwind가 제공하는 테두리 기본값도 사라집니다. 테두리가 필요한 요소에는 `tw-border`로 두께를 주고 `tw-border-solid`와 `tw-border-slate-300`으로 선 모양과 색을 함께 지정합니다.
