FONT 2.0 배포 패키지

포함 파일
- index.html : 사용자가 제공한 수정본 index+(1).html을 기준으로 Supabase 클라우드 연결 UI/동기화 브리지를 추가한 파일
- admin/ : 관리자 페이지와 Supabase 연결 설정
- font-cloud.js : 기존 IndexedDB 문서를 유지하면서 관리자 로그인 시 Supabase와 동기화

중요 사항
1. Supabase Publishable Key는 브라우저에 공개되는 키입니다. 이 패키지에는 Publishable Key만 들어 있습니다.
2. service_role/secret key 또는 관리자 비밀번호는 절대 GitHub에 올리지 마세요.
3. Supabase Auth에 만든 사용자 UUID가 public.font_admins.user_id와 일치하고 active=true여야 합니다.
4. GitHub Pages 저장소의 기존 index.html을 백업한 뒤 이 패키지의 index.html로 교체하고, admin 폴더와 font-cloud.js를 저장소 루트에 올리세요.
5. 배포 주소: https://henghwa17.github.io/ 및 https://henghwa17.github.io/admin/
6. 클라우드 동기화는 관리자 계정 로그인 후 동작합니다. 기존 문서는 브라우저 IndexedDB에 남아 있으며, 로그인 시 서버와 병합됩니다. 먼저 중요한 문서는 기존 내보내기 기능으로 백업하세요.
7. 본 패키지는 실제 브라우저/실제 Supabase 프로젝트에서 인증·RLS·데이터 동작을 직접 실행 검증한 것은 아닙니다. 배포 후 테스트 계정으로 로그인, 새 문서 저장, 관리자 문서 목록, 삭제를 확인하세요.
8. Supabase 테이블 컬럼이 다음 스키마와 일치해야 합니다.
   font_admins(user_id, display_name, active)
   font_documents(id, owner_id, title, content, created_at, updated_at)
   font_site_settings(key, value, is_public, updated_at, updated_by)
   font_activity_logs(id, actor_id, action, target_type, target_id, details, created_at)

GitHub 업로드 구조
저장소 루트/
  index.html
  font-cloud.js
  admin/
    index.html
    admin.js
    config.js
    style.css

현재 저장소의 index.html을 교체하기 전 반드시 사본을 보관하세요.
