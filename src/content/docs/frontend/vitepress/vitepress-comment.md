---
categories: [Astro]
title: Astro 블로그에 댓글 추가하기
description: Astro에서 Utterances를 연결하고 글마다 GitHub 이슈로 댓글을 관리합니다.
created: 2024-04-17
tags: [Astro|orange, Utterances|purple, 댓글|pink, GitHub|orange]
platform: Astro
readingTime: 3
---

정적 블로그는 글을 HTML로 배포하지만 방문자가 남긴 댓글을 저장할 곳은 따로 필요합니다. 이 블로그는 댓글용 서버를 두는 대신 [Utterances](https://utteranc.es/)를 사용합니다. Astro는 글 아래에 댓글 위젯을 띄우고, 댓글은 GitHub 이슈에 저장됩니다. 댓글을 남기는 독자에게는 GitHub 계정이 필요합니다.

## 댓글용 GitHub 저장소를 준비합니다

GitHub에 공개 저장소를 만들고 **Issues**를 활성화합니다. [Utterances GitHub 앱](https://github.com/apps/utterances)을 설치할 때 댓글용 저장소만 선택합니다. 블로그 소스와 댓글을 다른 저장소에 두면 글 수정에 사용하는 이슈와 독자가 남긴 댓글을 구분할 수 있습니다.

Utterances에 `issue-term="pathname"`을 주면 글의 URL 경로로 이슈를 찾습니다. 연결된 이슈가 없다면 첫 댓글이 달릴 때 생성됩니다. 글 제목이 바뀌어도 경로가 같으면 같은 이슈를 사용합니다. 반대로 글 경로를 바꾸면 이전 댓글은 GitHub에 남지만 새 주소에는 자동으로 표시되지 않습니다.

## Astro 글 레이아웃에서 댓글을 불러옵니다

`src/components/Comments.astro`를 만들고 `OWNER/REPO`를 댓글 저장소 이름으로 바꿉니다. 예제는 이 블로그처럼 `<html data-theme="dark">`로 다크 모드를 표시하는 구성을 가정합니다. 테마를 따로 관리하지 않는 사이트에서는 `github-light`로 고정해도 됩니다.

```astro
<section aria-label="댓글">
  <h2>댓글</h2>
  <div id="comments-container"></div>
</section>

<script>
  const container = document.getElementById("comments-container");
  if (container) {
    const dark = document.documentElement.dataset.theme === "dark";
    const script = document.createElement("script");
    script.src = "https://utteranc.es/client.js";
    script.setAttribute("repo", "OWNER/REPO");
    script.setAttribute("issue-term", "pathname");
    script.setAttribute("theme", dark ? "github-dark" : "github-light");
    script.crossOrigin = "anonymous";
    script.async = true;
    container.appendChild(script);
  }
</script>
```

이 블로그에서는 `src/pages/[...slug].astro`의 앞부분에서 `import Comments from "../components/Comments.astro";`로 가져온 뒤, 글 본문 아래에 `{!isExamples && <Comments />}`로 배치합니다. 공통 헤더가 아니라 글 페이지에서만 불러오므로 홈이나 카테고리에는 댓글이 붙지 않습니다.

테마는 페이지를 열 때 한 번 읽습니다. 위 예제는 사용자가 페이지에서 테마를 바꿔도 이미 열린 위젯에는 즉시 반영하지 않습니다. 바꾼 테마로 위젯을 확인하려면 페이지를 새로고침합니다.

## 배포한 주소에서 확인합니다

배포된 글을 열고 댓글 위젯이 표시되는지 확인합니다. 테스트 댓글을 남긴 뒤 GitHub 저장소에서 해당 글 경로에 맞는 이슈가 생겼는지 확인합니다. 위젯은 보이는데 이슈를 만들지 못한다면 저장소 이름, Issues 활성화 여부, GitHub 앱 설치 대상을 확인합니다.

글을 옮길 때 리다이렉트는 독자를 새 주소로 보내지만 댓글 이슈까지 옮기지는 않습니다. 기존 대화를 새 주소에서도 보여줘야 한다면 경로를 유지하거나, 해당 글에서 기존 이슈 번호를 직접 지정하는 [Utterances 설정](https://utteranc.es/)을 사용합니다.
