import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { FullConfig, Reporter, Suite, TestCase } from '@playwright/test/reporter';

export type CaseStatus = 'passed' | 'failed' | 'flaky' | 'skipped' | 'not-run';

export type NumberedCase = {
    category: string;
    title: string;
    file: string;
    line: number;
    status: CaseStatus;
};

export type CategoryGroup = {
    name: string;
    cases: Array<NumberedCase & { number: number }>;
};

const statusLabel: Record<CaseStatus, string> = {
    passed: 'passed',
    failed: 'failed',
    flaky: 'flaky',
    skipped: 'skipped',
    'not-run': 'not run',
};

const statusOrder: Record<CaseStatus, number> = {
    failed: 0,
    flaky: 1,
    passed: 2,
    skipped: 3,
    'not-run': 4,
};

export function countCaseStatuses(cases: Array<{ status: CaseStatus }>): {
    passed: number;
    failed: number;
    flaky: number;
} {
    return {
        passed: cases.filter((testCase) => testCase.status === 'passed').length,
        failed: cases.filter((testCase) => testCase.status === 'failed').length,
        flaky: cases.filter((testCase) => testCase.status === 'flaky').length,
    };
}

export function formatCategorySummary(cases: Array<{ status: CaseStatus }>): string {
    const counts = countCaseStatuses(cases);
    const countLabel = cases.length === 1 ? 'test case' : 'test cases';

    return `${cases.length} ${countLabel}, ${counts.passed} passed, ${counts.failed} failed, ${counts.flaky} flaky`;
}

const reportMarker = 'data-numbered-cases';

export function groupNumberedCases(cases: NumberedCase[]): CategoryGroup[] {
    const groups = new Map<string, NumberedCase[]>();

    for (const testCase of cases) {
        const group = groups.get(testCase.category) ?? [];
        group.push(testCase);
        groups.set(testCase.category, group);
    }

    return [...groups.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([name, groupCases]) => ({
            name,
            cases: [...groupCases]
                .sort(
                    (left, right) =>
                        statusOrder[left.status] - statusOrder[right.status] ||
                        left.file.localeCompare(right.file) ||
                        left.line - right.line ||
                        left.title.localeCompare(right.title)
                )
                .map((testCase, index) => ({ ...testCase, number: index + 1 })),
        }));
}

export function formatNumberedCases(groups: CategoryGroup[]): string {
    const lines = ['Test cases', ''];

    for (const group of groups) {
        lines.push(`${group.name} (${formatCategorySummary(group.cases)})`);

        for (const testCase of group.cases) {
            lines.push(`  ${testCase.number}. ${testCase.title} — ${statusLabel[testCase.status]}`);
        }

        lines.push('');
    }

    return lines.join('\n');
}

export function injectNumberedCases(html: string): string {
    if (html.includes(reportMarker)) {
        return html;
    }

    const script = `<script ${reportMarker}>
(function () {
  var scheduled = false;

  function outcomeRank(test) {
    var className = test.className || '';
    if (className.indexOf('outcome-unexpected') !== -1) return 0;
    if (className.indexOf('outcome-flaky') !== -1) return 1;
    if (className.indexOf('outcome-expected') !== -1) return 2;
    if (className.indexOf('outcome-skipped') !== -1) return 3;
    return 4;
  }

  function enhance() {
    document.querySelectorAll('.chip').forEach(function (chip) {
      var header = chip.querySelector('.chip-header-allow-selection');
      var tests = Array.prototype.slice.call(chip.querySelectorAll('.test-file-test'));
      if (!header) return;

      var name = header.getAttribute('data-category-name') || header.textContent || '';
      header.setAttribute('data-category-name', name);

      var passed = 0;
      var failed = 0;
      var flaky = 0;
      tests.forEach(function (test) {
        var rank = outcomeRank(test);
        if (rank === 0) failed += 1;
        else if (rank === 1) flaky += 1;
        else if (rank === 2) passed += 1;
      });

      var label = tests.length === 1 ? 'test case' : 'test cases';
      var nextHeader = name + ' (' + tests.length + ' ' + label + ', ' + passed + ' passed, ' + failed + ' failed, ' + flaky + ' flaky)';
      if (header.textContent !== nextHeader) header.textContent = nextHeader;

      var list = tests[0] && tests[0].parentElement;
      if (list) {
        var ordered = tests.slice().sort(function (left, right) {
          return outcomeRank(left) - outcomeRank(right);
        });
        var needsReorder = ordered.some(function (test, index) {
          return test !== tests[index];
        });
        if (needsReorder) {
          ordered.forEach(function (test) {
            list.appendChild(test);
          });
          tests = ordered;
        }
      }

      tests.forEach(function (test, index) {
        var title = test.querySelector('.test-file-title');
        if (!title) return;
        var original = title.getAttribute('data-original-title') || title.textContent || '';
        title.setAttribute('data-original-title', original);
        var nextTitle = (index + 1) + '. ' + original;
        if (title.textContent !== nextTitle) title.textContent = nextTitle;
        var link = title.closest('a');
        if (link) link.setAttribute('title', nextTitle);
      });
    });
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      enhance();
    });
  }

  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  schedule();
})();
</script>`;

    if (html.includes('</body>')) {
        return html.replace('</body>', `${script}\n  </body>`);
    }

    return `${html}\n${script}\n`;
}

export default class NumberedCasesReporter implements Reporter {
    private suite: Suite | undefined;

    onBegin(_config: FullConfig, suite: Suite): void {
        this.suite = suite;
    }

    async onEnd(): Promise<void> {
        const reportPath = path.join(reportFolder(), 'index.html');

        try {
            const html = await readFile(reportPath, 'utf8');
            await writeFile(reportPath, injectNumberedCases(html));
        } catch (error) {
            if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
                throw error;
            }
        }

        if (!this.suite) {
            return;
        }

        const groups = groupNumberedCases(this.suite.allTests().map(readCase));
        console.log(`\n${formatNumberedCases(groups)}`);
    }
}

function reportFolder(): string {
    return process.env.PLAYWRIGHT_HTML_OUTPUT_DIR || path.join(process.cwd(), 'playwright-report');
}

function readCase(test: TestCase): NumberedCase {
    const pathTitles = test.titlePath();
    const category = outermostDescribe(test) ?? path.basename(test.location.file);

    return {
        category,
        title: test.title,
        file: test.location.file,
        line: test.location.line,
        status: statusOf(test.outcome()),
    };

    function outermostDescribe(testCase: TestCase): string | undefined {
        let suite: Suite | undefined = testCase.parent;
        let describeTitle: string | undefined;

        while (suite) {
            if (suite.type === 'describe') {
                describeTitle = suite.title;
            }
            suite = suite.parent;
        }

        return describeTitle ?? (pathTitles.length > 3 ? pathTitles[3] : undefined);
    }
}

function statusOf(outcome: ReturnType<TestCase['outcome']>): CaseStatus {
    if (outcome === 'expected') {
        return 'passed';
    }
    if (outcome === 'unexpected') {
        return 'failed';
    }
    if (outcome === 'flaky') {
        return 'flaky';
    }
    if (outcome === 'skipped') {
        return 'skipped';
    }
    return 'not-run';
}
