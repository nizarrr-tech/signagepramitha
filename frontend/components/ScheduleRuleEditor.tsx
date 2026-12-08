import { Plus, Trash2 } from 'lucide-react';

export interface TimeSlot { start: string; end: string; }
export interface ScheduleRule {
  startDate?: string;
  endDate?: string;
  daysOfWeek?: number[];
  timeSlots?: TimeSlot[];
}

const DAYS = [
  { val: 1, label: 'Mon' },
  { val: 2, label: 'Tue' },
  { val: 3, label: 'Wed' },
  { val: 4, label: 'Thu' },
  { val: 5, label: 'Fri' },
  { val: 6, label: 'Sat' },
  { val: 0, label: 'Sun' },
];

export default function ScheduleRuleEditor({
  value,
  onChange,
}: {
  value?: ScheduleRule | null;
  onChange: (next: ScheduleRule | null) => void;
}) {
  const rule: ScheduleRule = value || {};

  const update = (patch: Partial<ScheduleRule>) => {
    const next = { ...rule, ...patch };
    onChange(next);
  };

  const toggleDay = (d: number) => {
    const cur = rule.daysOfWeek || [];
    const next = cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d];
    update({ daysOfWeek: next });
  };

  const slots = rule.timeSlots || [];

  return (
    <div className="space-y-3 text-xs border border-gray-200 dark:border-gray-800 rounded-xl p-3 bg-gray-50 dark:bg-gray-900/40">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label text-[11px]">Start Date</label>
          <input
            type="date"
            className="input text-xs py-1"
            value={rule.startDate || ''}
            onChange={e => update({ startDate: e.target.value || undefined })}
          />
        </div>
        <div>
          <label className="label text-[11px]">End Date</label>
          <input
            type="date"
            className="input text-xs py-1"
            value={rule.endDate || ''}
            onChange={e => update({ endDate: e.target.value || undefined })}
          />
        </div>
      </div>

      <div>
        <label className="label text-[11px]">Days of Week (empty = every day)</label>
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map(d => {
            const active = (rule.daysOfWeek || []).includes(d.val);
            return (
              <button
                key={d.val}
                type="button"
                onClick={() => toggleDay(d.val)}
                className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-gray-300 dark:border-gray-700 text-gray-500'
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="label text-[11px] mb-0">Time Slots (empty = 24h)</label>
          <button
            type="button"
            onClick={() => update({ timeSlots: [...slots, { start: '08:00', end: '17:00' }] })}
            className="text-blue-500 hover:underline flex items-center gap-1"
          >
            <Plus size={11} /> Add Slot
          </button>
        </div>
        <div className="space-y-1.5">
          {slots.map((s, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="time"
                className="input text-xs py-1"
                value={s.start}
                onChange={e => {
                  const next = [...slots];
                  next[idx] = { ...s, start: e.target.value };
                  update({ timeSlots: next });
                }}
              />
              <span>–</span>
              <input
                type="time"
                className="input text-xs py-1"
                value={s.end}
                onChange={e => {
                  const next = [...slots];
                  next[idx] = { ...s, end: e.target.value };
                  update({ timeSlots: next });
                }}
              />
              <button
                type="button"
                onClick={() => update({ timeSlots: slots.filter((_, i) => i !== idx) })}
                className="text-red-500 p-1"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
