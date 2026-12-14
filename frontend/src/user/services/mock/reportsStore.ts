import type { ReportPostInput, ReportSubmission } from '../../types';
import { MAX_REPORT_REASON_LENGTH } from '../../constants/reportReasons';

const REPORTS_KEY = 'circlo_mock_post_reports_v1';
const VERSION = 1;

interface StoredReport extends ReportPostInput {
  id: string;
  reporterId: string;
  createdAt: string;
  status: 'PENDING';
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isReport = (value: unknown): value is StoredReport =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  Boolean(value.id) &&
  typeof value.reporterId === 'string' &&
  Boolean(value.reporterId) &&
  value.type === 'POST' &&
  typeof value.targetId === 'string' &&
  Boolean(value.targetId) &&
  typeof value.reason === 'string' &&
  Boolean(value.reason.trim()) &&
  value.reason.length <= MAX_REPORT_REASON_LENGTH &&
  typeof value.createdAt === 'string' &&
  Number.isFinite(Date.parse(value.createdAt)) &&
  value.status === 'PENDING';

// Reports stay separate from Hang's moderation demo and are not published externally.
export function saveMockPostReport(reporterId: string, input: ReportPostInput): ReportSubmission {
  let reports: StoredReport[] = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(REPORTS_KEY) ?? 'null');
    if (
      isRecord(saved) &&
      saved.version === VERSION &&
      Array.isArray(saved.reports) &&
      saved.reports.every(isReport)
    ) {
      reports = saved.reports;
    }
  } catch (failure) {
    if (!(failure instanceof SyntaxError)) {
      throw {
        status: 400,
        message: 'Could not read reports in this browser. Allow browser storage and try again.',
      };
    }
  }
  if (
    reports.some(report => report.reporterId === reporterId && report.targetId === input.targetId)
  ) {
    throw {
      status: 409,
      message: 'You have already reported this post. Your report is awaiting review.',
    };
  }
  const report: StoredReport = {
    ...input,
    reason: input.reason.trim(),
    id:
      globalThis.crypto?.randomUUID?.() ??
      `report-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    reporterId,
    createdAt: new Date().toISOString(),
    status: 'PENDING',
  };
  try {
    localStorage.setItem(
      REPORTS_KEY,
      JSON.stringify({ version: VERSION, reports: [...reports, report] })
    );
  } catch (failure) {
    const quota =
      isRecord(failure) &&
      (failure.name === 'QuotaExceededError' ||
        failure.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        failure.code === 22 ||
        failure.code === 1014);
    throw {
      status: quota ? 413 : 400,
      message: quota
        ? 'Your browser storage is full. Free some storage and try again.'
        : 'Could not save this demo report. Allow browser storage and try again.',
    };
  }
  return { id: report.id, message: 'Your report has been submitted for review.' };
}
