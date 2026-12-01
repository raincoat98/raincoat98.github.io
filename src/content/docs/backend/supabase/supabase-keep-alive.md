---
categories: [BaaS]
title: Supabase 무료 프로젝트 정지 대응
series: Supabase
order: 20
description: 무료 프로젝트를 다시 켜는 방법과 GitHub Actions로 DB 응답을 확인하는 방법을 설명합니다.
created: 2026-05-05
tags: [Supabase|teal, GitHub Actions|orange, DevOps|teal]
platform: Supabase
readingTime: 3
---

오랜만에 개인 프로젝트를 열었는데 화면은 뜨고 데이터만 불러오지 못한다면, Supabase 대시보드에서 프로젝트 상태부터 확인합니다. 무료 프로젝트는 최근 7일 동안 데이터베이스 활동이 적으면 [일시 정지](https://supabase.com/docs/guides/platform/free-project-pausing)될 수 있습니다.

## 가끔 쓰는 프로젝트는 필요할 때 다시 켭니다

대시보드에서 정지된 프로젝트를 열고 **Resume project**를 누릅니다. 재개가 끝난 뒤 앱에서 목록을 다시 조회합니다. Supabase 문서에 따르면 정지된 시점부터 1년 동안 대시보드에서 재개할 수 있습니다.

## API에서 데이터베이스까지 응답하는지 확인합니다

공유한 데모를 주기적으로 점검하고 싶다면 GitHub Actions에서 실제 데이터베이스 함수를 호출합니다. 인증 서비스의 헬스 체크가 성공해도 DB 요청까지 성공했다는 뜻은 아니기 때문입니다. 아래 함수는 앱 데이터를 읽거나 수정하지 않고 `pong`만 반환합니다.

Supabase 대시보드의 **SQL Editor**에서 아래 SQL을 실행합니다. `security invoker`를 사용해 함수 소유자의 권한을 빌리지 않고, 공개 키로 로그인 없이 호출하는 `anon` 역할에 이 함수의 실행 권한만 줍니다.

```sql
create or replace function public.ping()
returns text
language sql
security invoker
as $$
  select 'pong'::text;
$$;

revoke execute on function public.ping() from public, anon, authenticated;
grant execute on function public.ping() to anon;
```

Data API가 켜져 있고 `public` 스키마가 노출되어 있어야 API에서 함수를 호출할 수 있습니다.

## GitHub Actions에서 직접 실행한 뒤 예약합니다

Supabase의 Connect 화면에서 **Project URL**과 **Publishable key**를 복사합니다. GitHub 저장소의 **Settings → Secrets and variables → Actions**에서 각각 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`로 등록합니다. 이 점검에는 관리자 권한을 가진 `secret` 키나 `service_role` 키가 필요하지 않습니다.

아래 파일을 `.github/workflows/supabase-keep-alive.yml`로 저장하고 기본 브랜치에 반영합니다. `workflow_dispatch`는 첫 실행을 수동으로 확인하기 위한 설정입니다. 예약 시간은 매일 00:17 UTC, 한국 시간으로 오전 9시 17분입니다.

```yaml
name: Supabase DB ping

on:
  schedule:
    - cron: '17 0 * * *'
  workflow_dispatch:

permissions: {}

jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Call Supabase ping
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_PUBLISHABLE_KEY: ${{ secrets.SUPABASE_PUBLISHABLE_KEY }}
        run: |
          curl --fail --silent --show-error --max-time 30 \
            --request POST "${SUPABASE_URL%/}/rest/v1/rpc/ping" \
            --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
            --header 'Content-Type: application/json' \
            --data '{}'
```

GitHub의 **Actions** 탭에서 **Run workflow**를 눌러 첫 호출을 확인합니다. 로그에 `"pong"`이 나오면 Data API를 통해 함수가 실행된 것입니다. HTTP 400번대나 500번대 응답을 받거나 연결에 실패하면 `curl`이 오류로 종료합니다. 이때는 프로젝트가 정지됐는지 먼저 보고, 프로젝트가 실행 중이라면 공개 키와 함수의 실행 권한을 확인합니다.

## 예약 실행에 의존하지 않는 편이 나을 때

`"pong"`은 그 시점에 DB 함수가 응답했다는 뜻입니다. 무료 프로젝트가 계속 실행된다는 보장은 아닙니다. [GitHub 예약 실행](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)은 지연되거나 누락될 수 있고, 공개 저장소는 60일간 활동이 없으면 예약 실행이 비활성화됩니다. 비활성으로 인한 정지가 없어야 하는 프로젝트라면 예약 호출로 버티기보다 Pro를 선택합니다.
