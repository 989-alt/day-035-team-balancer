const { test, expect } = require('@playwright/test');

// Each test clears localStorage and stubs browser APIs before navigation
async function freshPage(page) {
  await page.addInitScript(() => {
    localStorage.clear();
    // Stub any browser APIs that might be missing in headless
    if (typeof window.speechSynthesis === 'undefined') {
      window.speechSynthesis = { speak: () => {}, cancel: () => {}, getVoices: () => [] };
    }
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}

async function addStudents(page, names) {
  for (const name of names) {
    await page.fill('[data-testid="student-name-input"]', name);
    await page.click('[data-testid="add-student-btn"]');
  }
}

// ─── TEST 1: 페이지 로드 ───────────────────────────────────────
test('페이지가 올바르게 로드된다', async ({ page }) => {
  await freshPage(page);

  // 타이틀 텍스트 확인
  const title = await page.textContent('.app-title');
  expect(title).toContain('자동 생성기');

  // 주요 UI 요소 존재
  await expect(page.locator('[data-testid="student-name-input"]')).toBeVisible();
  await expect(page.locator('[data-testid="add-student-btn"]')).toBeVisible();
  await expect(page.locator('[data-testid="split-btn"]')).toBeVisible();

  // 초기 상태: 팀 나누기 버튼 비활성화
  await expect(page.locator('[data-testid="split-btn"]')).toBeDisabled();
});

// ─── TEST 2: 학생 추가 ────────────────────────────────────────
test('학생을 추가 버튼으로 등록할 수 있다', async ({ page }) => {
  await freshPage(page);

  await page.fill('[data-testid="student-name-input"]', '홍길동');
  await page.click('[data-testid="add-student-btn"]');

  // 1명 등록 확인
  await expect(page.locator('[data-testid="student-count"]')).toHaveText('1');
  const items = page.locator('[data-testid="student-item"]');
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText('홍길동');

  // 팀 나누기 버튼 활성화
  await expect(page.locator('[data-testid="split-btn"]')).toBeEnabled();
});

// ─── TEST 3: Enter 키로 학생 추가 ────────────────────────────
test('Enter 키로 학생을 추가할 수 있다', async ({ page }) => {
  await freshPage(page);

  await page.fill('[data-testid="student-name-input"]', '김철수');
  await page.press('[data-testid="student-name-input"]', 'Enter');

  await page.fill('[data-testid="student-name-input"]', '이영희');
  await page.press('[data-testid="student-name-input"]', 'Enter');

  await expect(page.locator('[data-testid="student-count"]')).toHaveText('2');
  await expect(page.locator('[data-testid="student-item"]')).toHaveCount(2);
});

// ─── TEST 4: 학생 삭제 ───────────────────────────────────────
test('학생을 삭제할 수 있다', async ({ page }) => {
  await freshPage(page);

  await addStudents(page, ['박민준', '최서연', '정지호']);
  await expect(page.locator('[data-testid="student-count"]')).toHaveText('3');

  // 첫 번째 학생 삭제
  await page.locator('[data-testid="delete-student-btn"]').first().click();
  await expect(page.locator('[data-testid="student-count"]')).toHaveText('2');
  await expect(page.locator('[data-testid="student-item"]')).toHaveCount(2);
});

// ─── TEST 5: 팀 나누기 실행 ──────────────────────────────────
test('팀 나누기 버튼 클릭 시 두 팀으로 분배된다', async ({ page }) => {
  await freshPage(page);

  // 6명 추가
  await addStudents(page, ['가', '나', '다', '라', '마', '바']);
  await expect(page.locator('[data-testid="student-count"]')).toHaveText('6');

  // 팀 나누기
  await page.click('[data-testid="split-btn"]');

  // 결과 영역 표시
  const results = page.locator('[data-testid="results-section"]');
  await expect(results).toBeVisible();

  // 팀 인원 합 = 6
  const countA = parseInt(await page.locator('[data-testid="team-a-count"]').textContent());
  const countB = parseInt(await page.locator('[data-testid="team-b-count"]').textContent());
  expect(countA + countB).toBe(6);

  // 각 팀 최소 1명 이상
  expect(countA).toBeGreaterThanOrEqual(1);
  expect(countB).toBeGreaterThanOrEqual(1);
});

// ─── TEST 6: 홀수 인원 팀 나누기 ─────────────────────────────
test('홀수 인원도 두 팀으로 균등 분배된다', async ({ page }) => {
  await freshPage(page);

  // 5명 (홀수)
  await addStudents(page, ['가', '나', '다', '라', '마']);
  await page.click('[data-testid="split-btn"]');

  const countA = parseInt(await page.locator('[data-testid="team-a-count"]').textContent());
  const countB = parseInt(await page.locator('[data-testid="team-b-count"]').textContent());

  // 합 = 5
  expect(countA + countB).toBe(5);
  // 차이 ≤ 1 (균형)
  expect(Math.abs(countA - countB)).toBeLessThanOrEqual(1);
});

// ─── TEST 7: 다시 섞기 버튼 ──────────────────────────────────
test('다시 섞기 버튼으로 재배분할 수 있다', async ({ page }) => {
  await freshPage(page);

  await addStudents(page, ['가', '나', '다', '라', '마', '바']);
  await page.click('[data-testid="split-btn"]');

  // 결과 확인
  await expect(page.locator('[data-testid="results-section"]')).toBeVisible();

  // 다시 섞기
  await page.click('[data-testid="reshuffle-btn"]');

  // 여전히 결과 표시 중, 인원 합 유지
  await expect(page.locator('[data-testid="results-section"]')).toBeVisible();
  const countA = parseInt(await page.locator('[data-testid="team-a-count"]').textContent());
  const countB = parseInt(await page.locator('[data-testid="team-b-count"]').textContent());
  expect(countA + countB).toBe(6);
});

// ─── TEST 8: 종목 선택 토글 ──────────────────────────────────
test('종목 토글로 피구↔발야구를 전환할 수 있다', async ({ page }) => {
  await freshPage(page);

  // 초기: 피구 활성
  await expect(page.locator('[data-testid="sport-dodgeball"]')).toHaveClass(/active/);
  await expect(page.locator('[data-testid="sport-kickball"]')).not.toHaveClass(/active/);

  // 발야구 클릭
  await page.click('[data-testid="sport-kickball"]');
  await expect(page.locator('[data-testid="sport-kickball"]')).toHaveClass(/active/);
  await expect(page.locator('[data-testid="sport-dodgeball"]')).not.toHaveClass(/active/);

  // UI 레이블 변경 확인
  const panelLabel = await page.locator('#sport-panel-label').textContent();
  expect(panelLabel).toContain('발야구');

  // 다시 피구
  await page.click('[data-testid="sport-dodgeball"]');
  const panelLabel2 = await page.locator('#sport-panel-label').textContent();
  expect(panelLabel2).toContain('피구');
});

// ─── TEST 9: window.__getState / __setState 헬퍼 ─────────────
test('window 헬퍼로 상태를 주입하고 팀 나누기를 실행할 수 있다', async ({ page }) => {
  await freshPage(page);

  // 헬퍼로 학생 주입
  await page.evaluate(() => {
    window.__setState({
      students: [
        { id: 'a1', name: '테스트1' },
        { id: 'a2', name: '테스트2' },
        { id: 'a3', name: '테스트3' },
        { id: 'a4', name: '테스트4' },
      ],
      sport: 'dodgeball',
    });
  });

  // 인원 수 반영
  await expect(page.locator('[data-testid="student-count"]')).toHaveText('4');

  // 팀 나누기
  await page.evaluate(() => window.__splitTeams());

  const state = await page.evaluate(() => window.__getState());
  expect(state.teamA.length + state.teamB.length).toBe(4);
});

// ─── TEST 10: localStorage 복원 ───────────────────────────────
test('localStorage에서 학생 명단을 복원한다', async ({ page, context }) => {
  await freshPage(page);

  // 학생 2명 추가
  await addStudents(page, ['복원테스트A', '복원테스트B']);
  await expect(page.locator('[data-testid="student-count"]')).toHaveText('2');

  // 같은 컨텍스트의 새 페이지로 이동 (localStorage 공유)
  const page2 = await context.newPage();
  await page2.goto('/');
  await page2.waitForLoadState('networkidle');

  // 명단 복원 확인
  await expect(page2.locator('[data-testid="student-count"]')).toHaveText('2');
  const items = page2.locator('[data-testid="student-item"]');
  await expect(items).toHaveCount(2);

  await page2.close();
});
