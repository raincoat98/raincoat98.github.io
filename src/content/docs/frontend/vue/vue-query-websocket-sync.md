---
categories: [Vue]
title: Vue WebSocket 동기화
description: WebSocket으로 문서 변경을 알리고 Vue Query로 최신 본문을 다시 조회합니다. 구독이 끊겼을 때의 표시와 재연결 후 갱신도 다룹니다.
created: 2025-11-26
tags: [Vue|green, WebSocket|blue, Vue Query|green, 실시간 동기화|teal]
platform: Vue 3
readingTime: 6
---

두 사람이 같은 문서를 보고 있을 때 한 사람이 저장해도 다른 사람의 화면에는 이전 본문이 남을 수 있습니다. 문서를 처음 열 때 보낸 HTTP 요청은 이후 변경을 알려 주지 않기 때문입니다. 문서별 WebSocket 연결이 이미 있다면 변경 알림만 소켓으로 보내고, 본문은 Vue Query로 다시 조회합니다.

## 소켓은 변경만 알립니다

Vue Query는 처음 문서를 불러올 때와 다시 조회할 때 같은 `GET` 요청을 사용합니다. WebSocket에서 변경을 알리면 [`invalidateQueries`](https://tanstack.com/query/v5/docs/framework/vue/guides/query-invalidation)로 해당 문서의 쿼리를 무효화합니다. 무효화는 캐시를 지우지 않습니다. 캐시를 오래된 것으로 표시하고 현재 화면에서 쓰는 쿼리를 다시 실행합니다.

이 방식은 변경 알림에 본문이나 수정 순서를 담지 않아도 됩니다. 읽기 응답을 화면에 표시할 기준으로 삼는 대신, 알림이 올 때마다 다시 읽는 비용이 생깁니다. 변경이 드물고 몇 초 늦게 보여도 된다면 [Vue Query 폴링](https://tanstack.com/query/v5/docs/framework/vue/guides/polling)만으로도 충분합니다. 별도 연결이 없고 서버에서 변경을 알려 주기만 하면 된다면, 저장은 HTTP로 두고 알림에 [SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)를 쓰는 방법도 있습니다.

## 서버가 지켜야 할 약속

예제는 저장된 문서를 보여 주는 읽기 화면입니다. 편집 충돌 처리와 서버 구현은 다루지 않습니다. 앱과 같은 출처에 다음 HTTP API와 WebSocket 경로가 있다고 가정합니다.

1. `GET /api/documents/:id`는 저장된 본문을 `{ "content": "문서 본문" }` 형태로 반환합니다.
2. `PATCH /api/documents/:id`는 같은 형태의 요청 본문을 저장합니다. 저장에 성공하면 `204`를 반환하고, 해당 문서를 구독한 소켓에 `{"type":"document_updated"}`를 보냅니다. 알림 이후의 `GET`에서 저장 결과를 읽을 수 있어야 합니다.
3. WebSocket `/api/documents/:id/events`는 읽기 권한을 확인하고 해당 문서의 구독을 등록한 뒤, 첫 메시지로 `{"type":"ready"}`를 보냅니다. 메시지는 JSON 텍스트로 보내며, 연결이 끊긴 사이의 알림을 다시 보내지는 않습니다.

`ready`는 서버가 구독을 등록했다는 신호입니다. 초기 조회와 구독 등록 사이에 변경이 있었을 수 있으므로 첫 연결에서도 `ready`를 받으면 다시 읽습니다. 재연결에서도 같은 방법으로 놓친 변경을 최신 본문 한 번으로 따라잡습니다.

## 문서 쿼리만 갱신하기

Vue 3.3 이상과 [`@tanstack/vue-query` 5](https://tanstack.com/query/v5/docs/framework/vue/installation)를 사용합니다. 앱을 마운트하기 전에 패키지에서 `VueQueryPlugin`을 가져와 `app.use(VueQueryPlugin)`으로 등록합니다. `DocumentView.vue`는 한 인스턴스에서 문서 하나를 봅니다. 부모에서 `<DocumentView :key="documentId" :document-id="documentId" />`처럼 키를 주면 문서가 바뀔 때 기존 연결을 닫고 새 문서를 구독합니다.

```vue
<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";

const props = defineProps({
  documentId: { type: String, required: true },
});

const queryKey = ["documents", props.documentId];
const target = { queryKey, exact: true };
const path = `/api/documents/${encodeURIComponent(props.documentId)}`;
const queryClient = useQueryClient();
const { data: snapshot, isFetching, error } = useQuery({
  queryKey,
  queryFn: async ({ signal }) => {
    const response = await fetch(path, { signal, cache: "no-store" });
    if (!response.ok) {
      throw new Error(`문서를 불러오지 못했습니다 (${response.status}).`);
    }
    return response.json();
  },
});

const connection = ref("connecting");
let socket;

async function refreshDocument() {
  await queryClient.cancelQueries(target);
  await queryClient.invalidateQueries(target);
}

function connect() {
  if (socket) return;
  connection.value = "connecting";

  const current = new WebSocket(`${path}/events`);
  socket = current;

  current.onmessage = ({ data }) => {
    if (typeof data !== "string") return;

    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }

    if (message?.type === "ready") {
      connection.value = "ready";
    } else if (message?.type !== "document_updated") {
      return;
    }
    void refreshDocument();
  };

  current.onclose = () => {
    socket = undefined;
    connection.value = "closed";
  };
}

onMounted(connect);
onUnmounted(() => {
  if (!socket) return;
  socket.onmessage = null;
  socket.onclose = null;
  socket.close();
});
</script>

<template>
  <div v-if="connection === 'closed'">
    <p role="status">변경 알림이 끊겼습니다. 본문이 최신이 아닐 수 있습니다.</p>
    <button type="button" @click="connect">다시 연결</button>
  </div>
  <p v-else-if="connection === 'connecting'">변경 알림에 연결하는 중입니다.</p>
  <p v-if="isFetching">서버에서 본문을 확인하는 중입니다.</p>
  <p v-if="error" role="alert">{{ error.message }}</p>
  <pre v-if="snapshot">{{ snapshot.content }}</pre>
</template>
```

알림보다 먼저 시작한 `GET`에는 이전 본문이 담길 수 있습니다. 캐시가 비어 있어 첫 요청이 진행 중인 경우까지 처리하려고, 알림을 받으면 해당 요청을 먼저 취소하고 다시 조회합니다. `fetch`에 Vue Query의 [`signal`](https://tanstack.com/query/v5/docs/framework/vue/guides/query-cancellation)을 전달하므로 진행 중인 요청도 중단할 수 있습니다. `exact: true`는 `["documents", id, "revisions"]`처럼 같은 문서의 변경 이력을 담은 쿼리까지 무효화되는 일을 막습니다.

[Vue의 생명주기 훅](https://vuejs.org/api/composition-api-lifecycle.html#onunmounted)에서 소켓을 정리합니다. [`close()`](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket/close)는 연결을 시도하는 중에도 호출할 수 있습니다. 연결이 끊긴 동안에는 마지막으로 읽은 본문을 표시할 수 있지만 최신이라고 볼 수는 없습니다.

[Vue Query의 기본 설정](https://tanstack.com/query/v5/docs/framework/vue/guides/important-defaults)은 탭 복귀나 네트워크 복구 시 오래된 쿼리를 다시 조회할 수 있지만, WebSocket 연결은 복구하지 않습니다. 이 예제는 버튼으로 재연결합니다. 재연결 후 `ready`를 받아도 `GET`이 성공해야 새 본문을 표시할 수 있습니다.

## 두 화면에서 확인하기

1. 같은 문서를 두 탭에서 열어 두 번째 탭의 `GET`과 소켓의 `ready` 메시지를 확인합니다.
2. 첫 번째 탭에서 서버의 `PATCH` API로 본문을 바꿉니다. 두 번째 탭에서는 `document_updated`를 받은 뒤, 새로고침 없이 `GET` 요청이 나가고 본문이 바뀌어야 합니다.
3. 두 번째 탭의 소켓만 서버에서 닫은 다음 첫 번째 탭에서 문서를 다시 저장합니다. 두 번째 탭에서 `다시 연결`을 누르면, 새 변경 알림이 없어도 `ready` 이후 읽은 본문이 바뀌어야 합니다.
4. 문서 화면을 떠나거나 문서 ID를 바꿉니다. 이전 소켓이 닫히고, 이전 문서를 수정해도 그 소켓에서 메시지를 받지 않아야 합니다.

저장이 잦으면 진행 중인 `GET`이 거듭 취소되어 새 본문 표시가 늦어질 수 있습니다. 그런 화면에서는 알림을 짧은 간격으로 모아 한 번만 조회하는 방식부터 검토합니다. 알림으로 캐시를 직접 갱신하려면 서버가 발급한 버전으로 오래된 응답을 가려내고, 중간 버전이 누락됐을 때는 전체 본문을 다시 읽어야 합니다.
