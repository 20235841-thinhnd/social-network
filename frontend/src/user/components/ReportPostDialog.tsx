import { CheckCircle2, Flag } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { MAX_REPORT_REASON_LENGTH, REPORT_REASONS } from '../constants/reportReasons';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { useReportPost } from '../hooks/useSocialQueries';
import { Button, ErrorNotice, Modal } from './ui';

export function ReportPostDialog({
  open,
  onClose,
  postId,
  authorName,
}: {
  open: boolean;
  onClose: () => void;
  postId: string;
  authorName: string;
}) {
  const id = useId();
  const report = useReportPost();
  const action = useAsyncAction();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [validationError, setValidationError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const reasonText =
    reason === 'Other' ? details.trim() : [reason, details.trim()].filter(Boolean).join(': ');
  const detailsLimit =
    MAX_REPORT_REASON_LENGTH - (reason && reason !== 'Other' ? reason.length + 2 : 0);
  const busy = action.pending || report.isPending;

  const close = () => {
    if (!action.isRunning() && !report.isPending) onClose();
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (action.isRunning() || submitted) return;
    if (!REPORT_REASONS.some(option => option === reason)) {
      setValidationError('Choose a reason for reporting this post.');
      return;
    }
    if (!reasonText.trim()) {
      setValidationError('Tell us why this post should be reviewed.');
      return;
    }
    if (reasonText.length > MAX_REPORT_REASON_LENGTH) {
      setValidationError(
        `Keep the full report reason within ${MAX_REPORT_REASON_LENGTH} characters.`
      );
      return;
    }
    setValidationError('');
    const sent = await action.run(
      () => report.mutateAsync({ type: 'POST', targetId: postId, reason: reasonText }),
      'Could not submit your report. Your reason is still here. Please try again.'
    );
    if (sent) setSubmitted(true);
  };

  return (
    <Modal open={open} onClose={close} title="Report post" busy={busy}>
      {submitted ? (
        <div>
          <div role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="mb-2 size-6" />
            <p className="font-bold">Your report has been submitted.</p>
            <p className="mt-1 leading-6">Thank you for helping keep the community safe.</p>
          </div>
          <div className="mt-5 flex justify-end">
            <Button type="button" onClick={close}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={submit}>
          <p className="mb-4 text-sm leading-6 text-slate-600">
            Tell us why {authorName}'s post should be reviewed.
          </p>
          <label htmlFor={`${id}-reason`} className="text-sm font-semibold text-slate-700">
            Reason
          </label>
          <select
            id={`${id}-reason`}
            value={reason}
            disabled={busy}
            required
            aria-invalid={Boolean(validationError) && !reason ? true : undefined}
            onChange={event => {
              setReason(event.target.value);
              setValidationError('');
              action.clearError();
            }}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-4 focus:ring-violet-100 disabled:opacity-60"
          >
            <option value="">Choose a reason</option>
            {REPORT_REASONS.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <label
            htmlFor={`${id}-details`}
            className="mt-4 block text-sm font-semibold text-slate-700"
          >
            {reason === 'Other' ? 'Describe the issue' : 'Additional details (optional)'}
          </label>
          <textarea
            id={`${id}-details`}
            value={details}
            disabled={busy}
            required={reason === 'Other'}
            maxLength={detailsLimit}
            rows={4}
            aria-describedby={`${id}-count`}
            aria-invalid={
              Boolean(validationError) &&
              (reason === 'Other' || reasonText.length > MAX_REPORT_REASON_LENGTH)
                ? true
                : undefined
            }
            onChange={event => {
              setDetails(event.target.value);
              setValidationError('');
              action.clearError();
            }}
            placeholder="Add context to help reviewers understand the issue."
            className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:ring-4 focus:ring-violet-100 disabled:opacity-60"
          />
          <p id={`${id}-count`} className="mt-1 text-right text-xs text-slate-500">
            {reasonText.length}/{MAX_REPORT_REASON_LENGTH}
          </p>
          <ErrorNotice message={validationError || action.error} className="mt-3" />
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              <Flag className="size-4" />
              Submit report
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
