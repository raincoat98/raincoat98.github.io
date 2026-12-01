---
categories: [React]
title: React에서 IndexedDB 업로드 큐 구현하기
description: 네트워크가 끊기거나 탭이 닫혀도 파일이 유실되지 않도록 IndexedDB에 먼저 저장하고, 재시도 가능한 업로드 큐를 React 훅과 함께 구현합니다.
created: 2025-11-26
tags: [React|blue, IndexedDB|teal, 오프라인|orange]
platform: Browser
readingTime: 7
---

파일을 고르자마자 `fetch`로 전송하면, 응답을 받기 전에 네트워크가 끊기거나 탭을 닫는 순간 업로드가 사라집니다. `File` 객체는 메모리에만 있었으므로 브라우저에는 재시도할 기록이 남지 않고, 서버가 파일을 받았는지도 확인할 수 없습니다. 사용자는 파일을 처음부터 다시 선택해야 합니다.

순서를 바꾸면 이 문제가 사라집니다. 파일을 먼저 IndexedDB에 저장하고, 업로드는 저장된 항목을 읽어 수행하는 별도 단계로 분리합니다. 네트워크는 재시도할 수 있는 단계가 되고, 실패해도 원본은 브라우저에 남습니다.

## IndexedDB를 쓰는 이유

`localStorage`는 문자열만 저장하므로 Blob을 넣으려면 base64로 바꿔야 하고 크기 제한도 작습니다. Cache API는 요청과 응답 쌍을 저장하는 용도라 업로드 전 파일을 담아 두기에 맞지 않습니다. IndexedDB는 Blob을 구조화 복제로 그대로 저장할 수 있고, 트랜잭션과 인덱스를 제공하므로 큐를 만들기에 적합합니다.

브라우저 API만으로도 충분하지만 `idb` 라이브러리를 쓰면 요청을 Promise로 다룰 수 있어 코드가 짧아집니다. 예제는 `idb`를 사용합니다. Vite의 React 프로젝트에서 설치합니다.

```bash
npm install idb
```

참고: [idb 저장소](https://github.com/jakearchibald/idb), [MDN IndexedDB 사용법](https://developer.mozilla.org/ko/docs/Web/API/IndexedDB_API/Using_IndexedDB)

## 큐 저장소와 항목 구조

```js
import { openDB } from "idb";

const DB_NAME = "upload-queue";
const DB_VERSION = 1;
const STORE = "uploads";

export function openQueueDB() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const store = db.createObjectStore(STORE, { keyPath: "id" });
      store.createIndex("by-status", "status");
      store.createIndex("by-created", "createdAt");
    },
  });
}
```

`upgrade`는 저장소 버전이 올라갈 때만 실행됩니다. 나중에 필드를 추가하려면 `DB_VERSION`을 올리고 같은 블록에 마이그레이션 코드를 넣습니다.

항목은 파일과 상태를 함께 가집니다.

| 필드 | 용도 |
| --- | --- |
| `blob`, `name`, `type`, `size` | 업로드할 원본과 서버에 알려 줄 정보 |
| `status` | `pending`, `uploading`, `failed` 중 하나 |
| `attempts`, `nextAttemptAt` | 재시도 횟수와 다음 시도 시각 |
| `claimedAt` | 업로드를 시작한 시각, 중단된 항목 복구에 사용 |
| `meta` | 화면에서 넘긴 부가 정보 |

## 큐에 넣기

```js
export async function enqueueFile(file, meta = {}) {
  const db = await openQueueDB();
  const item = {
    id: crypto.randomUUID(),
    blob: file,
    name: file.name,
    type: file.type,
    size: file.size,
    meta,
    status: "pending",
    attempts: 0,
    nextAttemptAt: 0,
    claimedAt: 0,
    lastError: null,
    createdAt: Date.now(),
  };

  await db.add(STORE, item);
  return item.id;
}
```

`db.add`는 트랜잭션이 커밋된 뒤에 resolve됩니다. 따라서 이 호출이 끝났다면 항목은 실제로 저장된 상태이고, 이 시점에 사용자에게 "저장됨"을 보여 줄 수 있습니다.

Blob을 그대로 넣기 때문에 직렬화 코드가 필요 없습니다. 저장 공간이 부족하면 `QuotaExceededError`가 발생하므로 호출부에서 처리해야 합니다.

## 업로드 루프와 트랜잭션 경계

여기서 가장 흔한 실수가 나옵니다. IndexedDB 트랜잭션은 대기 중인 요청이 없으면 자동으로 커밋됩니다. 트랜잭션을 연 채로 `await fetch(...)`를 기다리면 그 사이 트랜잭션은 이미 끝나 있고, 이어서 하는 쓰기는 `TransactionInactiveError`가 됩니다. 네트워크 호출은 반드시 트랜잭션 밖에서 해야 합니다.

그래서 한 항목의 처리를 세 단계로 나눕니다. 상태를 `uploading`으로 바꾸는 짧은 트랜잭션, 네트워크 요청, 그리고 결과를 반영하는 또 다른 짧은 트랜잭션입니다.

```js
const UPLOAD_URL = "/api/upload";
const MAX_ATTEMPTS = 5;
const BATCH = 10;
const STALE_MS = 5 * 60 * 1000;

let flushing = false;

function backoffMs(attempts) {
  return Math.min(60_000, 1000 * 2 ** attempts);
}

async function claim(id) {
  const db = await openQueueDB();
  const tx = db.transaction(STORE, "readwrite");
  const item = await tx.store.get(id);

  if (!item || item.status !== "pending") {
    await tx.done;
    return null;
  }

  const claimed = { ...item, status: "uploading", claimedAt: Date.now() };
  await tx.store.put(claimed);
  await tx.done;
  return claimed;
}
```

`claim`은 읽기와 쓰기를 한 트랜잭션에 묶습니다. 여러 탭이 같은 항목을 동시에 집어도 한쪽만 `pending`을 볼 수 있으므로 중복 처리가 줄어듭니다.

```js
async function upload(item) {
  const db = await openQueueDB();
  const body = new FormData();
  body.append("file", item.blob, item.name);
  body.append("meta", JSON.stringify(item.meta));

  try {
    const response = await fetch(UPLOAD_URL, {
      method: "POST",
      body,
      headers: { "Idempotency-Key": item.id },
      signal: AbortSignal.timeout(30_000),
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    await db.delete(STORE, item.id);
  } catch (error) {
    const attempts = item.attempts + 1;
    await db.put(STORE, {
      ...item,
      status: attempts >= MAX_ATTEMPTS ? "failed" : "pending",
      attempts,
      nextAttemptAt: Date.now() + backoffMs(attempts),
      lastError: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function flushQueue() {
  if (flushing || !navigator.onLine) return;
  flushing = true;

  try {
    await recoverStale();
    const db = await openQueueDB();
    const keys = await db.getAllKeysFromIndex(STORE, "by-status", "pending");
    let processed = 0;

    for (const key of keys) {
      if (processed >= BATCH) break;
      const item = await db.get(STORE, key);
      if (!item || item.nextAttemptAt > Date.now()) continue;

      const claimed = await claim(key);
      if (claimed) {
        await upload(claimed);
        processed++;
      }
    }
  } finally {
    flushing = false;
  }
}
```

인덱스에서는 키만 먼저 읽고, 실제 항목과 Blob은 처리할 때 하나씩 읽습니다. 재시도 시각이 아직 오지 않은 항목은 건너뛰고 다음 항목을 확인하므로, 앞쪽 항목이 대기 중이어도 뒤의 업로드 가능한 항목이 막히지 않습니다. 한 번 실행에서 처리하는 수는 `BATCH`로 제한합니다.

업로드 요청에는 항목 ID를 `Idempotency-Key`로 붙였습니다. 응답을 받기 전에 실패하면 서버는 파일을 받았는데 클라이언트는 모르는 상태가 될 수 있습니다. 서버가 이 키로 중복을 걸러야 재시도가 안전합니다.

## 재시도와 중단된 항목 복구

업로드 중에 탭이 닫히면 항목은 `uploading`으로 남습니다. 시작할 때 일정 시간이 지난 `uploading` 항목을 `pending`으로 되돌립니다.

```js
async function recoverStale() {
  const db = await openQueueDB();
  const tx = db.transaction(STORE, "readwrite");
  const items = await tx.store.index("by-status").getAll("uploading");
  const now = Date.now();

  for (const item of items) {
    if (now - item.claimedAt > STALE_MS) {
      await tx.store.put({ ...item, status: "pending" });
    }
  }

  await tx.done;
}
```

대기 시간은 `attempts`에 따라 늘어나고 최대 1분입니다. `MAX_ATTEMPTS`에 도달하면 `failed`로 두고 자동 재시도를 멈춥니다. 사용자가 직접 다시 시도할 수 있게 하려면 상태만 되돌리면 됩니다.

```js
export async function retryFailed(id) {
  const db = await openQueueDB();
  const item = await db.get(STORE, id);
  if (!item) return;

  await db.put(STORE, { ...item, status: "pending", attempts: 0, nextAttemptAt: 0 });
}
```

```js
export async function countPending() {
  const db = await openQueueDB();
  return db.countFromIndex(STORE, "by-status", "pending");
}
```

## React 훅으로 연결하기

업로드를 시작할 시점은 네 가지입니다. 페이지 로드, 네트워크 복구, 탭으로 돌아왔을 때, 그리고 주기적 확인입니다. 훅 하나에 모아 두면 컴포넌트는 큐의 상태만 읽으면 됩니다.

```jsx
import { useCallback, useEffect, useRef, useState } from "react";
import { countPending, enqueueFile, flushQueue } from "./upload-queue";

export function useUploadQueue() {
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(() => navigator.onLine);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    const count = await countPending();
    if (mounted.current) setPending(count);
  }, []);

  const run = useCallback(async () => {
    try {
      await flushQueue();
      await refresh();
    } catch (err) {
      console.error("업로드 큐 처리 실패", err);
    }
  }, [refresh]);

  useEffect(() => {
    mounted.current = true;

    const onOnline = () => {
      setOnline(true);
      run();
    };
    const onOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(run, 30_000);

    run();

    return () => {
      mounted.current = false;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [run]);

  const add = useCallback(
    async (file) => {
      await enqueueFile(file, { source: "uploader" });
      await refresh();
      void flushQueue()
        .then(refresh)
        .catch((err) => console.error("업로드 실패", err));
    },
    [refresh],
  );

  return { pending, online, add };
}
```

`flushQueue` 안의 `flushing` 플래그는 같은 탭에서 루프가 겹치지 않게 막습니다. 이미 실행 중이면 호출은 즉시 반환되고, 남은 항목은 다음 트리거에서 처리됩니다.

```jsx
import { useState } from "react";
import { useUploadQueue } from "./use-upload-queue";

export default function FileUploader() {
  const { pending, online, add } = useUploadQueue();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setSaving(true);
    setError(null);
    try {
      await add(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <p>{online ? "온라인" : "오프라인"}</p>
      <p>대기 중인 업로드: {pending}개</p>
      {error && <p role="alert">{error}</p>}
      <input type="file" onChange={handleChange} disabled={saving} />
    </div>
  );
}
```

입력 값을 바로 비우는 이유는 같은 파일을 다시 선택할 수 있게 하기 위해서입니다.

## 오래된 항목 정리와 저장 공간

자동 재시도를 포기한 항목은 계속 쌓이면 공간만 차지합니다. 일주일이 지난 `failed` 항목을 지우는 함수를 앱 시작 시 한 번 호출합니다.

```js
export async function cleanupOldFailures(maxAgeMs = 7 * 24 * 60 * 60 * 1000) {
  const db = await openQueueDB();
  const tx = db.transaction(STORE, "readwrite");
  const failed = await tx.store.index("by-status").getAll("failed");
  const cutoff = Date.now() - maxAgeMs;

  for (const item of failed) {
    if (item.createdAt < cutoff) await tx.store.delete(item.id);
  }

  await tx.done;
}
```

저장 가능한 용량은 origin 단위로 제한되고 기기와 사용량에 따라 달라집니다. 남은 공간을 확인하고 부족할 때 정리하려면 다음 값을 사용합니다.

```js
export async function storagePressure() {
  if (!navigator.storage?.estimate) return null;
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  if (quota === 0) return null;
  return usage / quota;
}
```

이 비율이 높다고 해서 업로드가 실패하는 것은 아니므로, 정리 여부를 정하는 임계값은 서비스에 맞게 정합니다. 브라우저가 저장소를 임의로 비우지 않게 하려면 `navigator.storage.persist()`를 요청할 수 있지만, 브라우저가 거부할 수 있고 시크릿 모드에서는 창을 닫을 때 데이터가 사라집니다. 참고: [StorageManager.estimate](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate)

## 확인 방법

1. 개발자 도구의 Application 탭에서 IndexedDB의 `upload-queue` 저장소를 엽니다.
2. Network를 Offline으로 바꾸고 파일을 선택합니다. 대기 개수가 1로 표시되고 항목이 `pending`으로 남습니다.
3. Offline을 해제하면 항목이 `uploading`을 거쳐 사라지고, 서버에 파일이 도착합니다.
4. 2번 상태에서 새로고침해도 항목이 남아 있고, 온라인이 되면 자동으로 업로드됩니다.

## 한계

- 탭을 닫으면 페이지의 JavaScript도 멈추므로 업로드가 이어지지 않습니다. 서비스 워커의 Background Sync를 쓰면 다음 실행 시점으로 미룰 수 있지만 Chromium 계열 브라우저에서만 동작합니다. Safari와 Firefox에서는 사용자가 페이지를 다시 열어야 합니다. 참고: [Background Synchronization API](https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API)
- 재시도는 at-least-once입니다. 서버가 `Idempotency-Key`를 처리하지 않으면 같은 파일이 두 번 저장될 수 있습니다.
- IndexedDB는 같은 origin의 모든 탭이 공유합니다. `claim` 트랜잭션이 동시 처리를 막지만, 업로드 완료 여부는 서버가 판단해야 합니다.
- 저장 공간은 보장되지 않습니다. 브라우저가 공간을 회수하면 대기 중인 항목이 사라질 수 있으므로, 중요한 파일은 큐에만 의존하지 않는 편이 안전합니다.