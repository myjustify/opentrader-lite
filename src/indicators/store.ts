/**
 * 图表上已添加指标的持久化：只存 StudySpec（key / kind / 指标 id / 脚本源码 /
 * 参数 / 可见性），刷新后按同样的 spec 重新计算并挂回图表。
 */
import type { StudySpec } from '../chart/controller';

const KEY = 'otl.studies.v1';

export function loadStudySpecs(): StudySpec[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as StudySpec[];
    if (!Array.isArray(list)) return [];
    // 老数据或手改过的条目缺字段，丢掉而不是让 addStudy 崩
    return list.filter(
      (s): s is StudySpec =>
        !!s && typeof s.key === 'string' && typeof s.title === 'string' && (s.kind === 'builtin' || s.kind === 'script'),
    );
  } catch {
    return [];
  }
}

export function saveStudySpecs(specs: StudySpec[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(specs));
  } catch {
    /* 配额满了就放弃持久化，不影响当前会话 */
  }
}
