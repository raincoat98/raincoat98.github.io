---
categories: [BaaS]
title: Supabase 시작하기
series: Supabase
order: 10
description: Supabase 요금제를 살펴보고 로그인과 메모 CRUD를 실습합니다.
created: 2026-11-27
tags: [React|blue, Supabase|teal, TanStack Query|orange, TypeScript|blue]
platform: Supabase
readingTime: 8
---

개인 프로젝트에서 먼저 확인하고 싶었던 것은 서버를 어떻게 운영할지가 아니라, 만들려는 기능이 쓸 만한지였습니다. 화면은 Vercel에 배포하고, 데이터베이스와 로그인은 Supabase에 맡겼습니다. PostgreSQL을 직접 설치하거나 로그인 API를 따로 만들지 않아도 기능을 만들어 테스트할 수 있었기 때문입니다.

Supabase는 PostgreSQL에 인증, 파일 저장, 실시간 구독을 더한 백엔드 서비스입니다. 여기서는 기능을 한꺼번에 붙이는 대신 로그인한 사람만 자기 메모를 다룰 수 있는 작은 앱의 데이터 흐름을 확인합니다. 화면을 만들기 전에 JavaScript 스크립트로 등록, 조회, 수정, 삭제부터 검증합니다.

## 개발을 시작하기 전에 비용을 계산합니다

비상업적인 개인 프로젝트는 [Vercel Hobby](https://vercel.com/docs/plans/hobby)와 Supabase Free의 한도 안에서 구독료 없이 시작할 수 있습니다. 두 서비스의 요금은 별개입니다. [Vercel Pro](https://vercel.com/pricing)가 필요하면 월 20달러부터 별도로 계산합니다.

## 무료로 시작할 때와 Pro로 전환할 때

**Free는 활성 프로젝트를 최대 2개**까지 둘 수 있습니다. 프로젝트마다 최근 7일간 데이터베이스 활동이 적으면 자동으로 일시 정지될 수 있습니다. 프로젝트를 여러 개 만들었기 때문에 정지되는 것은 아닙니다. 정지된 프로젝트는 활성 한도에 포함되지 않으며, 다시 쓸 때는 대시보드에서 [재개](https://supabase.com/docs/guides/platform/free-project-pausing)할 수 있습니다.

**Pro는 조직당 월 25달러부터** 시작하며, 사용량이 적어도 프로젝트가 자동으로 정지되지 않습니다. 조직에 매월 10달러의 컴퓨팅 크레딧이 들어와 기본 Micro 인스턴스 한 개의 비용을 충당합니다. 같은 조직에서 Micro 프로젝트를 한 달 내내 실행하면 1개는 25달러, 2개는 35달러, 3개는 45달러입니다. 세금, 사용량 초과분, 추가 옵션을 제외한 예시입니다.

요금제는 프로젝트가 아니라 **조직(Organization) 단위**로 적용됩니다. 운영 프로젝트만 Pro에 두고 테스트는 무료로 쓰려면 `운영 조직(Pro)`과 `테스트 조직(Free)`으로 나눕니다. Free 조직을 여러 개 만들어도 본인이 소유자 또는 관리자인 조직 전체에서 활성 무료 프로젝트는 최대 2개입니다. 자세한 조건은 [Supabase 요금표](https://supabase.com/pricing)와 [조직 단위 과금 문서](https://supabase.com/docs/guides/platform/billing-on-supabase)에서 확인할 수 있습니다.

## 1. 프로젝트 만들고 접속 정보 확인하기

[Supabase 대시보드](https://supabase.com/dashboard/new)에서 실습 프로젝트를 만듭니다. 프로젝트의 Connect 화면에서 **Project URL**과 **Publishable key**를 복사합니다. 예제에는 PostgreSQL의 직접 연결 주소가 아니라 Supabase 프로젝트 URL을 사용합니다. 프로젝트의 Data API가 꺼져 있다면 켜고 `public` 스키마가 노출되어 있는지 확인합니다.

Publishable key는 브라우저에서도 사용할 수 있습니다. 이 키는 앱을 식별하며, 사용자의 권한은 로그인 세션과 데이터베이스 정책으로 결정됩니다. `secret`이나 `service_role` 키는 RLS를 우회할 수 있으므로 브라우저 코드에 넣지 않습니다.

## 2. 실습용 계정 만들기

**Authentication → Users**에서 이메일과 비밀번호가 있는 실습용 사용자 A와 B를 만듭니다. 두 계정은 이메일이 확인된 상태로 만들고, Email 제공업체가 활성화되어 있는지 확인합니다. 테스트할 때는 관리자 권한이 아닌 각 사용자의 이메일과 비밀번호로 로그인합니다.

직접 회원가입 기능을 붙일 때는 `supabase.auth.signUp()`을 사용합니다. 이메일 확인이 켜져 있으면 가입 직후 세션이 없을 수 있으므로, 확인 메일을 보내는 단계와 로그인 완료 상태를 구분합니다.

## 3. 메모 테이블과 접근 권한 설정하기

계정마다 테이블을 만드는 대신 메모마다 작성자를 기록합니다. React 화면에서 다른 사람의 메모를 숨겨도 API에 직접 요청하면 화면의 필터는 적용되지 않습니다. 따라서 조회뿐 아니라 등록, 수정, 삭제에도 데이터베이스에서 소유권을 확인합니다.

새 실습 프로젝트의 **SQL Editor**에서 다음 SQL을 실행합니다. `owner_id`의 기본값은 현재 로그인한 사용자 ID입니다. 따라서 메모를 등록할 때 제목만 넘기면 됩니다.

```sql
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  title text not null check (length(btrim(title)) > 0)
);

create index notes_owner_id_idx on public.notes (owner_id);

alter table public.notes enable row level security;
revoke all on table public.notes from anon, authenticated;
grant select, delete on table public.notes to authenticated;
grant insert (title), update (title) on table public.notes to authenticated;

create policy "Read own notes" on public.notes
for select to authenticated
using (owner_id = (select auth.uid()));

create policy "Create own notes" on public.notes
for insert to authenticated
with check (owner_id = (select auth.uid()));

create policy "Update own notes" on public.notes
for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Delete own notes" on public.notes
for delete to authenticated
using (owner_id = (select auth.uid()));
```

`grant`는 로그인 역할이 어떤 작업과 컬럼을 사용할 수 있는지 정합니다. 행 수준 보안(RLS)은 그 작업이 어느 행에 적용되는지 정합니다. `using`은 기존 행을, `with check`는 등록하거나 수정한 뒤의 행을 검사합니다. 이 예제는 등록과 수정에 `title`만 허용하므로 사용자가 소유자를 직접 지정하거나 바꿀 수 없습니다.

## 4. JavaScript로 로그인과 CRUD 실행하기

Node.js 22 이상을 사용합니다. 새 폴더에서 SDK를 설치합니다.

```bash
mkdir supabase-practice
cd supabase-practice
npm init -y
npm install @supabase/supabase-js@2
```

`.env.local`에 1단계에서 확인한 접속 정보와 사용자 A의 로그인 정보를 넣습니다. 비밀번호가 들어 있는 이 파일은 Git에 올리지 않습니다.

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_EMAIL=practice@example.com
SUPABASE_PASSWORD="실습 계정 비밀번호"
```

다음 코드를 `practice.mjs`로 저장합니다. 이 스크립트는 실행할 때 추가한 메모 한 건만 수정하고 삭제합니다.

```js
import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_EMAIL, SUPABASE_PASSWORD,
} = process.env;

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_EMAIL || !SUPABASE_PASSWORD) {
  throw new Error('.env.local에 프로젝트 URL, 공개 키, 이메일, 비밀번호를 지정합니다.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { error: signInError } = await supabase.auth.signInWithPassword({
  email: SUPABASE_EMAIL,
  password: SUPABASE_PASSWORD,
});
if (signInError) throw signInError;

const { data: created } = await supabase.from('notes')
  .insert({ title: '첫 번째 메모' })
  .select('id, title').single().throwOnError();
console.log('등록:', created.title);

const { data: notes } = await supabase.from('notes')
  .select('id, title').order('title').order('id').limit(20).throwOnError();
console.log('목록:', notes.map((note) => note.title));

const { data: updated } = await supabase.from('notes')
  .update({ title: '수정한 메모' }).eq('id', created.id)
  .select('id, title').single().throwOnError();
console.log('수정:', updated.title);

await supabase.from('notes').delete().eq('id', created.id)
  .select('id').single().throwOnError();
console.log('실습 메모 삭제 완료');
```

```bash
node --env-file=.env.local practice.mjs
```

변경한 행을 응답으로 받으려면 `.select()`를 붙입니다. 수정과 삭제에는 ID 조건을 지정하고, `.single()`로 결과 한 건을 요구합니다. 권한이나 ID 문제로 변경된 행이 없으면 성공으로 처리하지 않습니다.

### 다른 사용자에게 보이지 않는지 확인하기

SQL Editor에서 `owner_id`가 각각 A와 B인 메모를 추가합니다. 사용자 ID는 Authentication의 Users 화면에서 확인할 수 있습니다. 목록에 들도록 메모가 20개 미만인 실습 프로젝트에서 사용자 A로 실행합니다. A의 목록에 B의 메모가 나오면 안 됩니다. B로도 실행해 반대 방향을 확인합니다. 관리자 화면에서 두 사용자 메모가 모두 보이는 것은 일반 사용자의 접근 권한을 확인한 결과가 아닙니다.

## 5. React에서 사용하기

Vite 앱에서는 프로젝트 URL과 공개 키를 `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`에 설정하고, 브라우저에서 `createClient()`로 클라이언트를 한 번 만듭니다. 실습 스크립트와 달리 브라우저의 기본 세션 저장과 자동 갱신 설정은 유지합니다. 로그인 폼에서 받은 값으로 `signInWithPassword()`를 호출하며, 사용자 비밀번호를 `VITE_` 환경 변수에 넣지 않습니다. 이 접두사가 붙은 변수는 브라우저 번들에 포함될 수 있습니다.

`onAuthStateChange()`로 로그인 상태를 구독하고 화면이 사라지면 구독을 해제합니다. 로그인 상태를 확인한 뒤 메모를 조회하고, 로그아웃에는 `supabase.auth.signOut()`을 사용합니다. 여러 화면에서 같은 목록을 사용한다면 조회와 변경을 함수에 모읍니다. TanStack Query로 목록을 캐시한다면 키에 사용자 ID를 넣고, 저장 후 그 사용자의 목록만 갱신합니다. 로그아웃 시에는 해당 계정의 캐시도 제거합니다.

## 6. 파일 저장과 배포 전에 확인할 점

첨부 파일은 [Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control)에 올리고 메모에는 파일 경로를 기록할 수 있습니다. 개인 파일은 비공개 버킷에 두고 `storage.objects`에 별도 정책을 설정합니다. `notes` 테이블의 RLS는 파일에 자동으로 적용되지 않습니다.

다른 탭이나 기기에서 저장한 변경도 즉시 반영해야 한다면 [Realtime Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)를 검토합니다. 같은 화면에서 저장 후 목록만 새로 가져오면 된다면 구독을 추가할 필요는 없습니다.

테이블과 정책 변경은 [마이그레이션 파일](https://supabase.com/docs/guides/deployment/database-migrations)로 관리합니다. 운영 반영 전에는 일반 계정으로 허용되는 요청과 차단되는 요청을 모두 확인합니다. [백업 문서](https://supabase.com/docs/guides/platform/backups)에서 프로젝트 요금제의 복구 옵션을 확인합니다. 데이터베이스 백업에는 Storage 파일 자체가 포함되지 않으므로 별도로 백업합니다.

공식 문서: [React 시작하기](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs), [비밀번호 로그인](https://supabase.com/docs/guides/auth/passwords), [행 수준 보안](https://supabase.com/docs/guides/database/postgres/row-level-security)
