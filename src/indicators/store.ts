/**
 * 图表上已添加指标的持久化：只存 StudySpec（key / kind / 指标 id / 脚本源码 /
 * 参数 / 可见性），刷新后按同样的 spec 重新计算并挂回图表。
 */
import type { StudySpec } from '../chart/controller';
import { catalogEntry } from './catalog';

const KEY = 'otl.studies.v1';

export function loadStudySpecs(): StudySpec[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as StudySpec[];
    if (!Array.isArray(list)) return [];
    // 老数据或手改过的条目缺字段，丢掉而不是让 addStudy 崩；
    // 指标后来从目录里下架的也一并丢掉，免得图表上挂着一条永远算不出东西的空壳
    return list.filter(
      (s): s is StudySpec =>
        !!s &&
        typeof s.key === 'string' &&
        typeof s.title === 'string' &&
        (s.kind === 'script' || (s.kind === 'builtin' && !!s.indicatorId && !!catalogEntry(s.indicatorId))),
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
