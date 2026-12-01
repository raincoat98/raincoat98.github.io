---
categories: [BaaS]
title: Chrome 확장 프로그램 Google 로그인
series: Firebase
order: 40
description: Chrome Identity로 Google 액세스 토큰을 받고 Firebase Auth에 로그인합니다.
created: 2025-11-21
tags: [Chrome Extension|blue, Firebase|orange, Google 로그인|blue, MV3|teal]
platform: Chrome Extension MV3
readingTime: 5
---

웹앱에서 쓰던 Firebase `signInWithPopup()`을 Manifest V3 확장 프로그램에 그대로 옮기면 외부 스크립트를 불러오는 단계에서 막힙니다. Google 로그인만 필요하다면 Chrome이 제공하는 `chrome.identity.getAuthToken()`으로 토큰을 받고, Firebase에는 그 토큰을 넘겨 로그인할 수 있습니다. 별도로 로그인 페이지를 호스팅할 필요가 없습니다.

로그인 화면은 확장 아이콘을 누르면 새 탭으로 엽니다. 툴바 팝업은 포커스를 잃으면 닫힐 수 있지만, 탭은 Google 인증 화면으로 이동해도 남아 있습니다. 예제는 Node.js 22 이상과 최신 Google Chrome을 기준으로 합니다. `getAuthToken()`의 결과를 Promise로 받는 형태는 Chrome 105부터 지원됩니다.

## 확장 프로그램 ID와 OAuth 클라이언트를 연결합니다

Firebase SDK는 확장 패키지 안에 포함되도록 esbuild로 묶습니다. 먼저 프로젝트와 확장 파일을 둘 폴더를 만듭니다.

```bash
mkdir mv3-firebase-login
cd mv3-firebase-login
npm init -y
npm install firebase@12
npm install -D esbuild
mkdir extension
```

`extension/manifest.json`에는 `identity` 권한과 OAuth 클라이언트를 지정합니다. 아래는 최종 형태입니다. 아직 확장 ID가 없다면 첫 로드에 한해 `oauth2` 항목을 통째로 뺀 뒤, ID를 확인하고 실제 클라이언트 ID가 들어간 항목을 추가합니다.

```json
{
  "manifest_version": 3,
  "name": "Firebase Google 로그인 예제",
  "version": "1.0.0",
  "minimum_chrome_version": "105",
  "permissions": ["identity"],
  "oauth2": {
    "client_id": "YOUR_CLIENT_ID.apps.googleusercontent.com",
    "scopes": [
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile"
    ]
  },
  "action": { "default_title": "로그인 페이지 열기" },
  "background": { "service_worker": "background.js" }
}
```

`extension/background.js`의 역할은 새 탭을 여는 것뿐입니다. 토큰을 받는 요청은 탭의 로그인 버튼을 눌렀을 때 실행합니다.

```js
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("login.html") });
});
```

`chrome://extensions`에서 개발자 모드를 켜고 `extension` 폴더를 압축 해제된 확장 프로그램으로 로드합니다. 목록에 표시된 확장 ID를 복사합니다. [Firebase 콘솔](https://console.firebase.google.com/)에서 웹 앱을 등록해 구성 값을 복사하고, Authentication의 로그인 제공업체에서 Google을 활성화합니다.

같은 Google Cloud 프로젝트의 [Google Auth Platform Clients](https://console.cloud.google.com/auth/clients)에서 유형이 **Chrome Extension**인 OAuth 클라이언트를 만듭니다. **Item ID**에는 방금 복사한 확장 ID를 입력하고, 발급된 클라이언트 ID를 `oauth2.client_id`에 넣습니다. 외부 사용자를 대상으로 OAuth 앱을 테스트 중이라면 로그인에 쓸 Google 계정을 **Audience**의 테스트 사용자에 추가합니다. 개발 환경과 배포 환경의 ID를 맞춰야 한다면 [Chrome의 확장 ID 고정 방법](https://developer.chrome.com/docs/extensions/how-to/integrate/oauth#keep-consistent-id)을 참고합니다.

## Google 토큰으로 Firebase 세션을 만듭니다

`extension/login.html`에 로그인 화면을 작성합니다. 처음에는 버튼을 잠그고 Firebase가 저장된 로그인 상태를 읽은 뒤 활성화합니다.

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8">
    <title>Google 로그인</title>
  </head>
  <body>
    <h1>Google 로그인</h1>
    <button id="auth-button" type="button" disabled>Google로 로그인</button>
    <p id="status" role="status">로그인 상태를 확인하는 중입니다.</p>
    <script type="module" src="login.bundle.js"></script>
  </body>
</html>
```

프로젝트 루트에 `login.js`를 만들고 `firebaseConfig`를 Firebase 콘솔의 웹 앱 구성으로 바꿉니다. 확장 프로그램 코드에서는 [Firebase Auth의 확장 전용 진입점](https://firebase.google.com/docs/auth/web/chrome-extension)을 사용합니다.

```js
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
  signOut,
} from "firebase/auth/web-extension";

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  appId: "YOUR_APP_ID",
};

const auth = getAuth(initializeApp(firebaseConfig));
const button = document.querySelector("#auth-button");
const status = document.querySelector("#status");

function showAuthState() {
  const user = auth.currentUser;
  button.textContent = user ? "로그아웃" : "Google로 로그인";
  status.textContent = user
    ? `로그인됨: ${user.displayName || user.email || user.uid}`
    : "로그인되지 않았습니다.";
}

await auth.authStateReady();
showAuthState();
button.disabled = false;

button.addEventListener("click", async () => {
  button.disabled = true;
  try {
    if (auth.currentUser) {
      await signOut(auth);
    } else {
      const { token } = await chrome.identity.getAuthToken({ interactive: true });
      if (!token) throw new Error("Google 액세스 토큰을 받지 못했습니다.");

      const credential = GoogleAuthProvider.credential(null, token);
      await signInWithCredential(auth, credential);
    }
    showAuthState();
  } catch (error) {
    status.textContent = `인증 실패: ${error instanceof Error ? error.message : String(error)}`;
  } finally {
    button.disabled = false;
  }
});
```

[Chrome Identity](https://developer.chrome.com/docs/extensions/reference/api/identity#method-getAuthToken)가 반환하는 값은 Google 액세스 토큰입니다. `GoogleAuthProvider.credential()`의 첫 번째 인자는 ID 토큰이고 두 번째는 액세스 토큰이므로, 첫 번째에는 `null`을 넣습니다. Firebase 세션은 Chrome에서 토큰을 받았을 때가 아니라 `signInWithCredential()`이 성공했을 때 만들어집니다.

## Chrome에서 로그인과 로그아웃을 확인합니다

프로젝트 루트에서 아래 명령을 실행해 `extension/login.bundle.js`를 만듭니다. 확장 프로그램이 Firebase SDK를 원격에서 불러오지 않도록 패키지에 묶고, HTML과 맞춰 ES 모듈로 출력합니다.

```bash
npx esbuild login.js --bundle --platform=browser --format=esm --target=chrome105 --outfile=extension/login.bundle.js
```

`chrome://extensions`에서 확장 프로그램을 새로고침한 뒤 툴바 아이콘을 누릅니다. **Google로 로그인**을 누르면 페이지에 이름이나 이메일이 나오고, Firebase 콘솔의 Authentication 사용자 목록에도 계정이 보여야 합니다. 탭을 새로고침해도 로그인 상태가 유지되는지 확인합니다.

토큰을 받기 전에 실패하면 Chrome 프로필에 Google 계정이 로그인되어 있는지, OAuth 클라이언트에 현재 확장 ID를 등록했는지 확인합니다. 토큰을 받은 뒤 Firebase 로그인에서 실패하면 웹 앱 구성과 Google 제공업체 설정을 확인합니다.

로그아웃 버튼은 Firebase 세션만 종료합니다. Chrome 프로필의 Google 계정이나 Chrome이 캐시한 액세스 토큰은 그대로이므로 다시 로그인할 때 동의 화면이 생략될 수 있습니다. 다른 인증 제공업체가 필요하거나 `signInWithPopup()`을 써야 한다면 [Firebase의 Offscreen Document 안내](https://firebase.google.com/docs/auth/web/chrome-extension#use_offscreen_documents)를 참고합니다.
