"use client";

import { LIMITS, REPORT_REASONS } from "@catboxd/shared";
import { Choices, Field, Form } from "@/components/form";
import type { ReportKind } from "@/lib/data";
import { sendReport } from "@/lib/safety-actions";

export function ReportForm({ kind, id, name }: { kind: ReportKind; id: string; name: string }) {
  return (
    <Form action={sendReport.bind(null, kind, id)} button="Send report" once>
      <Choices name="reason" label="What is wrong?" options={REPORT_REASONS} />
      <Field name="details" label="Details" type="multiline" maxLength={LIMITS.report} hint="Optional, unless you chose “Something else”." />
      <label className="choice"><input type="checkbox" name="block" />Also block {name}</label>
    </Form>
  );
}
