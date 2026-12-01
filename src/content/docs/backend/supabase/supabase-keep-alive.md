---
categories: [BaaS]
title: Supabase 무료 플랜 자동 정지 방지
series: Supabase
order: 20
description: Supabase 무료 프로젝트가 일시 정지되는 조건과 GitHub Actions로 데이터베이스 요청을 예약하는 방법을 설명합니다.
created: 2026-05-05
tags: [Supabase|teal, GitHub Actions|orange, DevOps|teal]
platform: Supabase
readingTime: 5
---

Supabase 무료 프로젝트는 최근 7일간 데이터베이스 활동이 적으면 일시 정지될 수 있습니다. 가끔 열어 보는 데모라면 필요할 때 대시보드에서 다시 켜면 됩니다. 실행 상태를 주기적으로 확인하고 싶다면 GitHub Actions로 데이터베이스에 요청을 보낼 수 있습니다. 이 방법이 자동 정지를 막는다고 보장하지는 않습니다.

## 데이터베이스 확인 함수 만들기

Supabase 대시보드의 **SQL Editor**에서 다음 SQL을 실행합니다. `ping()`은 데이터를 읽거나 수정하지 않고 `pong`만 반환합니다. 로그인 없이 공개 키로 호출할 수 있도록 `anon` 역할에 실행 권한을 주며, 함수 소유자의 권한으로 실행하지 않습니다.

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

프로젝트에서 Data API가 켜져 있고 `public` 스키마가 API에 노출되어 있어야 합니다.

## GitHub Actions에서 매일 호출하기

GitHub 저장소의 **Settings → Secrets and variables → Actions**에서 저장소 시크릿 두 개를 등록합니다.

- `SUPABASE_URL`: Supabase 프로젝트 URL
- `SUPABASE_PUBLISHABLE_KEY`: Supabase 공개 키. `secret`이나 `service_role` 키는 사용하지 않습니다.

기본 브랜치에 `.github/workflows/supabase-keep-alive.yml`을 추가합니다. 이 예제는 매일 한국 시간 오전 9시 17분에 함수를 호출하며, API 요청이 실패하면 워크플로도 실패로 표시합니다.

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

GitHub의 **Actions** 탭에서 **Run workflow**로 먼저 실행합니다. 로그에 `"pong"`이 나오면 Data API를 통해 함수가 실행된 것입니다. 인증 서비스의 `/auth/v1/health`가 응답해도 이 데이터베이스 호출이 성공했다는 뜻은 아니므로, 실패 시 헬스 체크로 대체하지 않습니다.

## 이미 정지됐거나 계속 켜둬야 한다면

이미 멈춘 프로젝트는 Supabase 대시보드에서 **Resume project**를 눌러 재개합니다. GitHub의 예약 실행은 지연되거나 누락될 수 있고, 공개 저장소에 60일간 활동이 없으면 자동으로 비활성화될 수 있습니다. 비활성으로 인한 자동 정지가 없어야 하는 프로젝트라면 예약 실행에 의존하지 않고 Pro를 사용합니다.

공식 문서: [Supabase 프로젝트 일시 정지](https://supabase.com/docs/guides/platform/free-project-pausing), [GitHub Actions 예약 실행](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
