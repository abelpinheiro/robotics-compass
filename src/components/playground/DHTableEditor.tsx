"use client";

import { useState } from "react";
import type { JointType } from "@/lib/kinematics/dh";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import {
  CUSTOM_EXAMPLE,
  CUSTOM_EXAMPLE_HOME,
  MAX_JOINTS,
  NEW_JOINT,
  parseDecimal,
  startValue,
  type CustomJoint,
  type CustomRobot,
  type ToolRow,
} from "./customArm";
import { formatFixed, playgroundStrings, sub } from "./strings";

const deg = Math.PI / 180;
const ANGLE_LIMIT = 180;
const LENGTH_LIMIT = 2;

/** A text field for a number (dot or decimal comma); commits only valid, in-range values. */
function NumberField({
  value,
  onCommit,
  label,
  limit,
  format,
}: {
  value: number;
  onCommit: (v: number) => void;
  label: string;
  limit: number;
  format: (v: number) => string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const parsed = draft === null ? value : parseDecimal(draft);
  const invalid = parsed === null || Math.abs(parsed) > limit;
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={draft ?? format(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = parseDecimal(e.target.value);
        if (v !== null && Math.abs(v) <= limit) onCommit(v);
      }}
      onBlur={() => setDraft(null)}
      className={`w-full min-w-0 rounded border bg-background px-1 py-0.5 text-right font-mono text-xs tabular-nums text-foreground ${
        invalid ? "border-danger" : "border-border"
      }`}
    />
  );
}

/**
 * The editable modified-DH (Craig) table of "My robot": one row per joint plus
 * the tool row {T}. The joint variable of each row (θ for revolute, d for
 * prismatic) is marked * and moved in the Joints card.
 */
export function DHTableEditor({
  robot,
  q,
  onChange,
}: {
  robot: CustomRobot;
  q: number[];
  onChange: (robot: CustomRobot, q: number[]) => void;
}) {
  const { locale } = useLocale();
  const s = playgroundStrings[locale].dh;
  const fmtLen = (v: number) => formatFixed(v, 2, locale);
  const fmtAng = (v: number) => formatFixed(v / deg, 0, locale);
  const n = robot.joints.length;

  const setJoint = (i: number, patch: Partial<CustomJoint>) =>
    onChange({ ...robot, joints: robot.joints.map((j, k) => (k === i ? { ...j, ...patch } : j)) }, q);
  const setType = (i: number, type: JointType) =>
    onChange(
      { ...robot, joints: robot.joints.map((j, k) => (k === i ? { ...j, type } : j)) },
      q.map((v, k) => (k === i ? startValue(type) : v)),
    );
  const setTool = (patch: Partial<ToolRow>) => onChange({ ...robot, tool: { ...robot.tool, ...patch } }, q);
  const add = () => onChange({ ...robot, joints: [...robot.joints, NEW_JOINT] }, [...q, startValue(NEW_JOINT.type)]);
  const remove = (i: number) =>
    onChange({ ...robot, joints: robot.joints.filter((_, k) => k !== i) }, q.filter((_, k) => k !== i));

  const angle = (value: number, commit: (v: number) => void, label: string) => (
    <NumberField value={value} onCommit={(v) => commit(v * deg)} label={label} limit={ANGLE_LIMIT} format={fmtAng} />
  );
  const length = (value: number, commit: (v: number) => void, label: string) => (
    <NumberField value={value} onCommit={commit} label={label} limit={LENGTH_LIMIT} format={fmtLen} />
  );
  const variable = (text: string) => <span className="block text-right font-mono text-xs italic text-accent">{text}*</span>;

  const th = "px-1 pb-1 text-left font-mono text-[11px] font-medium text-muted";
  const td = "px-1 py-1 align-middle";
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        <span className="font-medium text-foreground">{s.convention}</span>
        <br />
        <span className="whitespace-nowrap text-[11px]">{s.formula}</span>
      </p>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-collapse">
          <caption className="sr-only">{s.caption}</caption>
          <colgroup>
            <col className="w-6" />
            <col className="w-11" />
            <col />
            <col />
            <col />
            <col />
            <col className="w-6" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={th}>i</th>
              <th scope="col" className={th}>{s.type}</th>
              <th scope="col" className={th}>αᵢ₋₁ (°)</th>
              <th scope="col" className={th}>aᵢ₋₁ (m)</th>
              <th scope="col" className={th}>θᵢ (°)</th>
              <th scope="col" className={th}>dᵢ (m)</th>
              <th scope="col" className={th}><span className="sr-only">{s.actions}</span></th>
            </tr>
          </thead>
          <tbody>
            {robot.joints.map((j, i) => {
              const row = String(i + 1);
              return (
                <tr key={i} className="border-t border-border">
                  <th scope="row" className={`${td} font-mono text-xs font-medium`}>{row}</th>
                  <td className={td}>
                    <select
                      aria-label={s.field(s.type, row)}
                      value={j.type}
                      onChange={(e) => setType(i, e.target.value as JointType)}
                      className="w-full rounded border border-border bg-background px-0.5 py-0.5 font-mono text-xs text-foreground"
                    >
                      <option value="revolute" title={s.revolute}>R</option>
                      <option value="prismatic" title={s.prismatic}>P</option>
                    </select>
                  </td>
                  <td className={td}>{angle(j.alpha, (v) => setJoint(i, { alpha: v }), s.field(`α${sub(i)}`, row))}</td>
                  <td className={td}>{length(j.a, (v) => setJoint(i, { a: v }), s.field(`a${sub(i)}`, row))}</td>
                  <td className={td}>
                    {j.type === "revolute" ? variable(`θ${sub(i + 1)}`) : angle(j.theta, (v) => setJoint(i, { theta: v }), s.field(`θ${sub(i + 1)}`, row))}
                  </td>
                  <td className={td}>
                    {j.type === "prismatic" ? variable(`d${sub(i + 1)}`) : length(j.d, (v) => setJoint(i, { d: v }), s.field(`d${sub(i + 1)}`, row))}
                  </td>
                  <td className={td}>
                    <button
                      type="button"
                      onClick={() => remove(i)}
                      disabled={n <= 1}
                      aria-label={s.remove(i + 1)}
                      title={s.remove(i + 1)}
                      className="rounded px-1 text-sm leading-none text-muted hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              );
            })}
            <tr className="border-t border-border">
              <th scope="row" className={`${td} font-mono text-xs font-medium`}>T</th>
              <td className={`${td} font-mono text-[11px] text-muted`}>{s.toolShort}</td>
              <td className={td}>{angle(robot.tool.alpha, (v) => setTool({ alpha: v }), s.field(`α${sub(n)}`, "T"))}</td>
              <td className={td}>{length(robot.tool.a, (v) => setTool({ a: v }), s.field(`a${sub(n)}`, "T"))}</td>
              <td className={td}>{angle(robot.tool.theta, (v) => setTool({ theta: v }), s.field("θ_T", "T"))}</td>
              <td className={td}>{length(robot.tool.d, (v) => setTool({ d: v }), s.field("d_T", "T"))}</td>
              <td className={td} />
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">{s.legend}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={add}
          disabled={n >= MAX_JOINTS}
          className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {s.add}
        </button>
        <button
          type="button"
          onClick={() => onChange(CUSTOM_EXAMPLE, CUSTOM_EXAMPLE_HOME)}
          className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-2"
        >
          {s.restore}
        </button>
        <span className="text-xs text-muted">{s.max(MAX_JOINTS)}</span>
      </div>
    </div>
  );
}
