---
categories: [JavaScript]
title: IndexedDB와 localStorage
description: 테마는 문자열로 저장하고, 오프라인 메모는 상태별로 조회합니다. 두 저장소의 선택 기준과 저장 완료를 확인하는 방법을 살펴봅니다.
created: 2025-09-17
tags: [JavaScript|orange, IndexedDB|teal, LocalStorage|teal, 웹 스토리지|teal, 브라우저 저장소|teal]
platform: Browser
readingTime: 5
---

메모 앱에서 테마는 새로고침해도 유지해야 합니다. 인터넷 없이 작성한 메모는 한 건씩 수정하고, 연결이 돌아오면 아직 전송하지 않은 것만 찾아야 합니다. 테마는 키 하나로 읽을 수 있으므로 `localStorage`에 저장합니다. 메모는 개별 레코드를 수정하고 상태별로 조회할 수 있도록 IndexedDB에 저장합니다.

## 테마 설정은 localStorage에 저장합니다

`localStorage`는 문자열 키와 값을 저장합니다. 테마나 언어처럼 작은 설정은 키만 알면 바로 읽을 수 있고, 값이 없으면 `getItem()`이 `null`을 반환합니다. 객체를 넣으려면 JSON 같은 문자열 형식으로 변환해야 합니다. 읽기와 쓰기는 동기식이므로 큰 데이터를 변환하고 저장하는 작업을 화면 처리 중에 반복하면 메인 스레드를 막을 수 있습니다.

저장소 사용이 허용된 `localhost` 또는 HTTPS 페이지에서 개발자 도구 콘솔을 열고 실행합니다.

```js
try {
  localStorage.setItem("notes:theme", "dark");
  console.log(localStorage.getItem("notes:theme")); // "dark"
} catch (error) {
  console.error("테마를 저장하지 못했습니다.", error);
}
```

새로고침한 뒤 같은 페이지에서 `localStorage.getItem("notes:theme")`만 실행해도 `"dark"`가 나옵니다. `localStorage.removeItem("notes:theme")`을 실행하면 다음 조회 결과는 `null`입니다.

## 오프라인 메모는 IndexedDB에 저장합니다

메모를 하나의 JSON 배열로 저장하면 한 건을 고칠 때도 배열 전체를 읽고 다시 써야 합니다. IndexedDB에서는 `id`를 키로 삼아 필요한 레코드만 바꿀 수 있습니다. `status`를 인덱스로 만들면 앱에서 메모 전체를 읽어 필터링하지 않고도 전송 대기 메모만 조회할 수 있습니다.

다음 코드는 같은 브라우저 콘솔에서 실행할 수 있습니다. `upgradeneeded`에서 최초로 저장소와 인덱스를 만들고, 두 메모를 하나의 쓰기 트랜잭션에 넣습니다.

```js
const openNotes = indexedDB.open("offline-notes-demo", 1);

openNotes.onupgradeneeded = () => {
  const notes = openNotes.result.createObjectStore("notes", { keyPath: "id" });
  notes.createIndex("byStatus", "status");
};

openNotes.onerror = () => console.error(openNotes.error);
openNotes.onsuccess = () => {
  const db = openNotes.result;
  const write = db.transaction("notes", "readwrite");
  const notes = write.objectStore("notes");

  write.onabort = () => {
    console.error("저장 취소", write.error);
    db.close();
  };
  write.oncomplete = () => {
    console.log("저장 완료");
    const read = db.transaction("notes", "readonly");
    const pending = read.objectStore("notes").index("byStatus").getAll("pending");

    read.oncomplete = () => {
      console.log(pending.result.map((note) => note.id)); // [1]
      db.close();
    };
    read.onabort = () => {
      console.error("조회 실패", read.error);
      db.close();
    };
  };

  notes.put({ id: 1, text: "회의 메모", status: "pending" });
  notes.put({ id: 2, text: "장보기 목록", status: "synced" });
};
```

콘솔에는 `저장 완료`와 `[1]`이 순서대로 나옵니다. 개별 `put()` 요청의 `success`는 그 요청이 성공했다는 뜻입니다. 이후 같은 트랜잭션의 다른 요청이 실패하면 앞선 변경도 취소될 수 있으므로, 저장 완료 표시는 트랜잭션의 `complete`에서 합니다. 두 `put()` 다음에 `write.abort()`를 추가해 실행하면 `저장 취소`만 나오고 조회는 시작하지 않습니다. 이전 실행에서 커밋한 레코드는 그대로 남습니다.

여기서 저장 완료는 브라우저의 쓰기 트랜잭션이 커밋됐다는 뜻입니다. 이 예제는 서버 전송이나 동기화를 구현하지 않습니다.

## 저장 범위와 보안

두 저장소는 기본적으로 출처(origin) 단위로 분리합니다. 출처는 스킴, 호스트, 포트로 구분하므로 같은 호스트여도 HTTP와 HTTPS는 저장소가 다릅니다. 반대로 URL 경로만 다른 페이지는 저장소를 따로 갖지 않습니다. 다른 사이트에 삽입된 `iframe`에서는 브라우저 정책에 따라 저장소가 추가로 분리되거나 접근이 제한될 수 있습니다.

용량을 고정값으로 가정하지 않습니다. 쓰기는 용량 제한이나 브라우저 설정 때문에 실패할 수 있고, 사용자가 사이트 데이터를 지우거나 브라우저가 데이터를 정리하면 저장한 값이 사라질 수 있습니다. 기본값으로 복구할 수 있는 설정과 잃으면 안 되는 메모를 구분하고, 중요한 데이터에는 서버 동기화나 내보내기 같은 복구 수단을 마련합니다.

같은 출처에서 실행되는 스크립트는 두 저장소의 값을 읽거나 바꿀 수 있습니다. XSS로 악성 스크립트가 실행되면 HTTPS를 사용해도 이 접근을 막을 수 없습니다. 세션 토큰이나 비밀번호는 여기에 두지 않고, 저장소에서 읽은 값도 신뢰할 수 없는 입력으로 다룹니다.

## 참고 문서

- [WHATWG HTML: Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html)
- [W3C IndexedDB: 트랜잭션](https://w3c.github.io/IndexedDB/#transaction-construct)
- [WHATWG Storage: 저장 키](https://storage.spec.whatwg.org/#storage-keys)
- [MDN: 저장 용량과 데이터 정리 기준](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- [OWASP: 브라우저 저장소 보안](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html#storage-apis)