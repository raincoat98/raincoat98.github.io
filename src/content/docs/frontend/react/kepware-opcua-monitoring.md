---
categories: [React]
title: Kepware OPC UA 구독과 React 모니터링
description: Kepware OPC UA 서버의 태그를 node-opcua 구독으로 수신하고 SSE로 React 대시보드에 전달하는 구성. 설정, 재연결, 백프레셔, 보안 주의사항까지 정리합니다.
created: 2025-11-28
tags: [React|blue, OPC UA|teal, Kepware|teal, 모니터링|orange, Node.js|green, 제조|teal]
platform: React + Node.js
readingTime: 7
---

제조 현장의 설비는 제조사마다 다른 프로토콜을 사용합니다. 미쓰비시는 MC Protocol, 지멘스는 S7, LS일렉트릭은 Cnet, 범용 장비는 Modbus를 쓰는 식입니다. Kepware(KEPServerEX)를 두면 이 프로토콜들을 OPC UA 하나로 통합할 수 있습니다.

문제는 그다음입니다. 브라우저는 `opc.tcp://`를 직접 다룰 수 없고, 요청마다 OPC UA 세션을 열어 값을 읽으면 값이 바뀌는 순간을 놓칩니다. 이 글은 Node.js가 OPC UA **구독**으로 값을 상시 수신하고, **SSE**(Server-Sent Events)로 React에 밀어주는 구성을 정리합니다.

## 전체 구조

```mermaid
flowchart LR
    PLC["PLC / 설비<br/>MC, S7, Cnet, Modbus"] -->|"제조사 프로토콜"| KW["Kepware<br/>Channel / Device / Tag"]
    KW -->|"OPC UA 구독"| NODE["Node.js<br/>node-opcua 클라이언트"]
    NODE -->|"SSE (text/event-stream)"| REACT["React 대시보드"]
```

- Kepware는 각 설비의 프로토콜을 처리하고 태그를 OPC UA 주소 공간으로 노출합니다.
- Node.js는 태그를 한 번 구독하고, 값이 바뀔 때만 알림을 받습니다.
- React는 `EventSource`로 연결을 유지하며 서버가 보내는 최신 값을 그립니다.

SSE를 고른 이유는 데이터 흐름이 서버에서 브라우저 방향 한쪽으로 충분하고, 브라우저가 재연결을 기본으로 처리하기 때문입니다. 설비 값을 다시 쓰는 기능까지 필요해지면 WebSocket이나 별도 POST 엔드포인트를 추가하는 편이 낫습니다.

## 환경별로 달라지는 값

아래 값들은 코드에 그대로 복사하면 안 되고, 현장에서 확인해야 합니다.

| 항목 | 이 글의 예시 | 확인 방법 |
| --- | --- | --- |
| OPC UA 엔드포인트 | `opc.tcp://192.168.0.100:49320` | Kepware OPC UA Configuration의 endpoint 목록 |
| 태그 NodeId | `ns=2;s=Channel1.PLC1.Temperature` | UA Expert에서 태그를 선택해 NodeId 복사 |
| Namespace index | `2` | Kepware가 사용자 태그를 노출하는 인덱스. 구성에 따라 다를 수 있음 |
| 갱신 주기 | 500ms | Kepware의 channel/device scan rate와 서버 부하를 보고 조정 |

`ns=2`는 Kepware에서 흔한 값이지만 고정값이 아닙니다. NodeId는 반드시 실제 서버에서 확인한 문자열을 씁니다.

## Kepware 설정

### OPC UA 서버와 엔드포인트

Kepware 설정에서 OPC UA Server를 활성화하고 endpoint URL과 포트를 확인합니다. KEPServerEX의 기본 OPC UA 포트는 49320이지만, 현장 구성에서 바뀔 수 있으므로 설정 화면에 표시된 값을 그대로 사용합니다.

### 인증과 보안

개발 단계에서는 연결 실패 원인을 줄이려고 다음처럼 단순하게 시작할 수 있습니다.

- Security Policy: `None`
- Message Security Mode: `None`
- 익명 로그인 허용

이 조합은 격리된 실습망에서만 사용합니다. 운영 환경에서는 서명과 암호화가 적용된 정책(예: `Basic256Sha256` + `SignAndEncrypt`)과 계정 인증을 사용하고, 클라이언트 인증서를 Kepware에서 신뢰하도록 등록해야 합니다.

### Channel, Device, Tag

Kepware의 주소 공간은 Channel 아래 Device, 그 아래 Tag로 구성됩니다. 예를 들어 `Channel1` > `PLC1` > `Temperature` 태그는 대략 다음 NodeId로 노출됩니다.

```text
ns=2;s=Channel1.PLC1.Temperature
```

여기서 `ns=2`는 namespace index, `s=`는 문자열 식별자, 나머지는 태그 경로입니다. 채널이나 장비의 scan rate는 Kepware가 설비에서 값을 읽는 주기이므로, 클라이언트의 sampling interval을 이보다 훨씬 짧게 잡아도 실제 값은 그만큼 자주 바뀌지 않습니다.

### NodeId 확인

UA Expert 같은 OPC UA 클라이언트로 Kepware에 접속해 `Objects` 아래에서 채널, 장비, 태그를 찾고 NodeId를 복사합니다. 같은 태그의 현재 값은 Kepware Quick Client에서도 확인할 수 있으므로, 두 도구의 값이 일치하는지 먼저 확인해 두면 이후 문제를 서버 쪽과 웹 쪽으로 나눠 볼 수 있습니다.

## Node.js: 구독 하나를 모든 클라이언트가 공유

```bash
npm install express cors node-opcua
```

```javascript
// server/index.js
const express = require("express");
const cors = require("cors");
const {
  AttributeIds,
  ClientSubscription,
  MessageSecurityMode,
  OPCUAClient,
  SecurityPolicy,
  TimestampsToReturn,
} = require("node-opcua");

const ENDPOINT_URL = process.env.OPCUA_ENDPOINT || "opc.tcp://192.168.0.100:49320";
const PORT = Number(process.env.PORT || 4000);

// 현장에 맞게 바꿀 태그 목록. NodeId는 서버에서 확인한 값을 사용합니다.
const TAGS = [
  { nodeId: "ns=2;s=Channel1.PLC1.Temperature", label: "온도" },
  { nodeId: "ns=2;s=Channel1.PLC1.Pressure", label: "압력" },
  { nodeId: "ns=2;s=Channel1.PLC1.Status", label: "상태" },
];

const FLUSH_INTERVAL_MS = 250;
const MAX_BUFFER_BYTES = 64 * 1024;

// 개발용 설정: 보안 없이 연결합니다.
const client = OPCUAClient.create({
  endpointMustExist: false,
  securityMode: MessageSecurityMode.None,
  securityPolicy: SecurityPolicy.None,
  connectionStrategy: { initialDelay: 1000, maxRetry: 10, maxDelay: 10000 },
});

const latest = new Map(); // nodeId -> 마지막 값
const streams = new Set(); // 열려 있는 SSE 응답

function toPayload(dataValue, nodeId) {
  const value = dataValue.value.value;
  return {
    nodeId,
    // Int64는 BigInt로 오므로 JSON.stringify 전에 문자열로 바꿉니다.
    value: typeof value === "bigint" ? value.toString() : value,
    statusCode: dataValue.statusCode.toString(),
    sourceTimestamp: dataValue.sourceTimestamp,
  };
}

function writeSnapshot(res) {
  if (latest.size === 0) return;
  res.write(`event: tags\ndata: ${JSON.stringify([...latest.values()])}\n\n`);
}

const app = express();
app.use(cors({ origin: "http://localhost:5173" }));

app.get("/api/stream", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // nginx 버퍼링 방지
  });
  res.write("retry: 3000\n\n");

  const stream = { res, dirty: false };
  streams.add(stream);
  writeSnapshot(res); // 새로 접속한 화면은 현재 값부터 받습니다.

  const heartbeat = setInterval(() => res.write(": ping\n\n"), 15000);

  res.on("close", () => {
    clearInterval(heartbeat);
    streams.delete(stream);
  });
  res.on("error", () => {
    clearInterval(heartbeat);
    streams.delete(stream);
  });
});

// 값이 바뀐 태그가 있으면 한 주기에 한 번만 묶어서 보냅니다.
setInterval(() => {
  for (const stream of streams) {
    if (!stream.dirty) continue;
    if (stream.res.writableLength > MAX_BUFFER_BYTES) continue; // 다음 주기에 재시도
    stream.dirty = false;
    stream.res.write(`event: tags\ndata: ${JSON.stringify([...latest.values()])}\n\n`);
  }
}, FLUSH_INTERVAL_MS);

let session;
let subscription;
let shuttingDown = false;

async function start() {
  await client.connect(ENDPOINT_URL);
  session = await client.createSession();

  session.on("session_closed", (statusCode) => {
    console.error("session closed:", statusCode.toString());
    if (!shuttingDown) process.exit(1); // 프로세스 관리자가 재시작하도록 둡니다.
  });
  session.on("session_restored", () => console.log("session restored"));

  subscription = ClientSubscription.create(session, {
    requestedPublishingInterval: 500,
    requestedLifetimeCount: 1000,
    requestedMaxKeepAliveCount: 10,
    maxNotificationsPerPublish: 100,
    publishingEnabled: true,
    priority: 10,
  });

  subscription.on("started", (id) => console.log("subscription started:", id));
  subscription.on("internal_error", (err) =>
    console.error("subscription error:", err.message)
  );

  for (const tag of TAGS) {
    // 최근 node-opcua 2.x에서 monitor()는 Promise를 반환합니다.
    const item = await subscription.monitor(
      { nodeId: tag.nodeId, attributeId: AttributeIds.Value },
      { samplingInterval: 500, discardOldest: true, queueSize: 10 },
      TimestampsToReturn.Both
    );

    item.on("changed", (dataValue) => {
      latest.set(tag.nodeId, toPayload(dataValue, tag.nodeId));
      for (const stream of streams) stream.dirty = true;
    });
    item.on("err", (message) => console.error(tag.nodeId, message));
  }

  console.log(`subscribed ${TAGS.length} tags on ${ENDPOINT_URL}`);
}

client.on("connection_lost", () => console.warn("connection lost, retrying"));
client.on("connection_reestablished", () =>
  console.log("connection reestablished")
);
client.on("backoff", (retry, delay) =>
  console.warn(`retry ${retry} in ${delay}ms`)
);

async function shutdown() {
  shuttingDown = true;
  for (const stream of streams) stream.res.end();
  try {
    if (subscription) await subscription.terminate();
    if (session) await session.close();
    await client.disconnect();
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start().catch((err) => {
  console.error("startup failed:", err.message);
  process.exit(1);
});

app.listen(PORT, () =>
  console.log(`SSE server on http://localhost:${PORT}`)
);
```

핵심은 OPC UA 구독이 **하나**라는 점입니다. 브라우저 탭이 늘어나도 Kepware에 대한 구독은 그대로이고, 서버 메모리의 `latest` 값을 각 SSE 연결에 복사해 보냅니다. 요청마다 세션을 열고 닫던 방식과 달리 값 변화가 바로 반영되고, 태그 수만큼 연결이 늘어나지 않습니다.

## React: EventSource로 받기

```jsx
// src/hooks/useKepwareStream.js
import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:4000";

export function useKepwareStream() {
  const [tags, setTags] = useState({});
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const source = new EventSource(`${API_BASE}/api/stream`);

    source.onopen = () => setConnected(true);
    // EventSource는 끊기면 스스로 다시 연결합니다. 화면 표시만 바꿉니다.
    source.onerror = () => setConnected(false);

    source.addEventListener("tags", (event) => {
      const list = JSON.parse(event.data);
      setTags(Object.fromEntries(list.map((tag) => [tag.nodeId, tag])));
    });

    return () => source.close();
  }, []);

  return { tags, connected };
}
```

```jsx
// src/App.jsx
import { useKepwareStream } from "./hooks/useKepwareStream";

const TAGS = [
  { nodeId: "ns=2;s=Channel1.PLC1.Temperature", label: "온도" },
  { nodeId: "ns=2;s=Channel1.PLC1.Pressure", label: "압력" },
  { nodeId: "ns=2;s=Channel1.PLC1.Status", label: "상태" },
];

export default function App() {
  const { tags, connected } = useKepwareStream();

  return (
    <main style={{ padding: 32, fontFamily: "system-ui" }}>
      <h1>설비 모니터링</h1>
      <p>{connected ? "스트림 연결됨" : "스트림 끊김, 재연결 중"}</p>

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th align="left">항목</th>
            <th align="left">값</th>
            <th align="left">상태</th>
            <th align="left">수신 시각</th>
          </tr>
        </thead>
        <tbody>
          {TAGS.map((tag) => {
            const item = tags[tag.nodeId];
            return (
              <tr key={tag.nodeId} style={{ borderTop: "1px solid #ddd" }}>
                <td>{tag.label}</td>
                <td>{item ? String(item.value) : "-"}</td>
                <td>
                  {!item
                    ? "-"
                    : item.statusCode.startsWith("Good")
                      ? "정상"
                      : "확인 필요"}
                </td>
                <td>
                  {item?.sourceTimestamp
                    ? new Date(item.sourceTimestamp).toLocaleTimeString()
                    : "-"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
```

`sourceTimestamp`는 설비나 Kepware가 값을 만든 시각이고, 브라우저가 받은 시각이 아닙니다. 통신 지연을 따로 재고 싶다면 수신 시각을 함께 기록해야 합니다.

상태 문자열은 버전에 따라 표기가 달라질 수 있어서 `startsWith("Good")`로 판정합니다. 정확한 코드 비교가 필요하면 `statusCode.toString()`의 전체 형식을 로그로 확인한 뒤 맞춥니다.

## 재연결

두 계층에서 각각 재연결이 일어납니다.

- **브라우저**: `EventSource`는 연결이 끊기면 서버가 보낸 `retry: 3000` 간격으로 다시 접속합니다. 다시 붙을 때 서버가 스냅샷을 보내므로 화면이 빈 채로 남지 않습니다.
- **Node.js**: node-opcua가 `connectionStrategy`에 따라 secure channel을 다시 연결하고, 가능하면 세션과 구독도 복원합니다(`session_restored`). 재시도 한도를 넘거나 세션이 닫히면 위 코드는 프로세스를 종료합니다.

프로세스를 종료하는 방식은 pm2나 systemd 같은 관리자가 재시작해 주는 환경을 전제로 합니다. 관리자 없이 `node index.js`로만 띄웠다면 이 경로에서는 복구되지 않으므로, 그때는 재시도 루프를 직접 두어야 합니다.

재연결 직후에는 같은 값이 한 번 더 도착할 수 있습니다. 화면이 `nodeId` 기준으로 상태를 덮어쓰는 구조라면 중복 수신은 문제가 되지 않지만, 이벤트를 누적하는 로직에는 중복 처리가 필요합니다.

## 백프레셔

OPC UA 알림은 브라우저가 소화하는 속도보다 빠를 수 있습니다. SSE 응답 버퍼가 계속 차면 Node.js 메모리가 늘어나므로, 위 코드는 두 가지로 막습니다.

- 태그별 최신 값 하나만 유지하고 250ms마다 묶어서 보냅니다. 중간 값은 버립니다.
- `res.writableLength`가 64KB를 넘으면 이번 주기를 건너뛰고 다음 주기에 최신 값으로 다시 시도합니다.

이 방식은 "현재 상태" 대시보드에 맞습니다. 파형이나 추세처럼 중간 값을 하나도 빠뜨리면 안 되는 데이터에는 맞지 않습니다. 그런 경우에는 샘플을 서버나 시계열 DB에 먼저 저장하고, 화면에는 집계된 결과를 보내야 합니다. WebSocket을 쓴다면 같은 판단을 `ws.bufferedAmount`로 합니다.

또한 sampling interval을 Kepware의 device scan rate보다 훨씬 짧게 잡으면 바뀌지 않은 값을 다시 받을 뿐입니다. 주기는 설비 갱신 주기와 화면에 필요한 해상도를 기준으로 정합니다.

## 보안

- `SecurityPolicy.None`과 익명 로그인은 격리된 개발망 전용입니다. 운영에서는 `Basic256Sha256`과 `SignAndEncrypt`, 계정 인증, 클라이언트 인증서 신뢰 설정을 사용합니다.
- OPC UA 포트(예: 49320)를 인터넷에 노출하지 않습니다. Node.js 서버도 리버스 프록시 뒤에 두고 TLS를 적용합니다.
- `/api/stream`에는 인증이 필요합니다. `EventSource`는 `Authorization` 헤더를 붙일 수 없으므로, 같은 사이트의 세션 쿠키를 쓰거나 짧은 수명의 토큰을 사용합니다. 토큰을 쿼리 문자열에 넣으면 접근 로그에 남을 수 있습니다.
- CORS는 개발용 `http://localhost:5173` 대신 운영 도메인만 허용합니다.
- 이 예제는 읽기 전용입니다. 값을 쓰는 API를 추가할 때는 NodeId와 값 범위를 서버에서 검증해야 합니다.

## 확인

1. **Kepware 확인**: UA Expert로 접속해 태그를 찾고 NodeId를 복사합니다. Quick Client의 값과 UA Expert의 값이 같은지 봅니다. 다르면 웹 이전에 Kepware나 설비 설정 문제입니다.
2. **서버 기동**: `node index.js`를 실행합니다. `subscription started`와 `subscribed 3 tags` 로그가 나오면 구독이 걸린 것입니다. 여기서 멈추면 엔드포인트, 방화벽, 보안 설정을 확인합니다.
3. **스트림 확인**: 다른 터미널에서 `curl -N http://localhost:4000/api/stream`을 실행합니다. 첫 응답으로 `retry: 3000`과 현재 값 스냅샷이 오고, 값이 바뀌면 `event: tags`가 추가로 출력됩니다. 15초마다 `: ping`도 보입니다. 구독 직후라면 스냅샷이 비어 있을 수 있고, 첫 데이터 변경 알림이 도착하면 값이 채워집니다.
4. **화면 확인**: React 앱을 띄우고 Quick Client에서 태그 값을 바꿉니다. 새로고침 없이 해당 행의 값과 수신 시각이 바뀌어야 합니다.
5. **끊김 확인**: Node.js 서버를 중지하면 화면이 "스트림 끊김"으로 바뀌고, 다시 실행하면 몇 초 안에 연결이 복구되며 스냅샷이 들어옵니다.

자주 만나는 실패는 다음과 같습니다.

| 증상 | 확인할 것 |
| --- | --- |
| `getaddrinfo ENOTFOUND` | 엔드포인트 호스트 이름, 네트워크 연결 |
| `ECONNREFUSED` | Kepware 실행 여부, 포트, 방화벽 |
| `BadSecureChannelClosed` | 보안 정책과 인증 방식이 Kepware 설정과 일치하는지 |
| 값이 계속 `-` | NodeId 오타, namespace index, 태그의 client access 권한 |

## 한계

- 최신 값만 메모리에 둡니다. 서버를 재시작하면 이력이 사라지고, 추세 분석에는 시계열 저장소가 따로 필요합니다.
- 태그 목록이 코드에 고정되어 있어 추가하려면 재시작해야 합니다.
- Node.js 프로세스 하나가 단일 장애점입니다. 여러 인스턴스로 늘리려면 구독을 공유할 브로커나 별도 수집기가 필요합니다.
- SSE는 서버에서 브라우저로만 흐릅니다. 설비 제어는 쓰기 API를 별도로 설계해야 합니다.
- HTTP/1.1에서는 브라우저가 도메인당 연결 수를 제한하므로(약 6개), 탭을 많이 열면 스트림이 대기할 수 있습니다. HTTP/2를 쓰거나 탭 수를 줄입니다.
- OPC UA 값은 타입이 있지만 JSON으로 바꾸면 타입 정보가 줄어듭니다. Int64를 문자열로 바꾼 것처럼, 배열이나 구조체도 화면에서 쓰기 좋은 형태로 변환해야 합니다.

## 참고

- [node-opcua 문서](https://node-opcua.github.io/)
- [node-opcua GitHub 저장소](https://github.com/node-opcua/node-opcua)
- [MDN: Server-sent events 사용하기](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- [OPC UA 명세 (OPC Foundation)](https://reference.opcfoundation.org/)
- [Kepware 제품 페이지](https://www.kepware.com/en-us/products/kepserverex/)