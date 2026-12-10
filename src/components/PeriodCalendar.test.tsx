import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { getPeriodForDate } from '../domain/payroll';
import type { Profile, WageHistoryRecord, WorkEntry } from '../domain/schema';
import { PeriodCalendar } from './PeriodCalendar';

const sampleProfile: Profile = {
  id: 'p1',
  name: 'Ahmet',
  avatarColor: '#0F766E',
  pinHash: null,
  hourlyRate: 150,
  dailyWorkHours: 8,
  dailyWage: 1200,
  workDaysOfWeek: [0, 1, 2, 3, 4], // Pzt-Cum
  restDayPayMode: 'workdays_only',
  weekdayMultiplier: 1.5,
  saturdayMultiplier: 1.5,
  sundayMultiplier: 2,
  holidayMultiplier: 2,
  cutoffDay: 1,
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-01T08:00:00.000Z',
};

const sampleHistory: WageHistoryRecord[] = [
  {
    id: 'wh1',
    profileId: 'p1',
    effectiveFrom: '1970-01-01',
    hourlyRate: 150,
    dailyWorkHours: 8,
    dailyWage: 1200,
    workDaysOfWeek: [0, 1, 2, 3, 4],
    restDayPayMode: 'workdays_only',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
];

describe('Etkileşimli dönem takvimi', () => {
  it('özel kesim günü (15) için dönem günlerini Pazartesi başlangıçlı ızgarada eksiksiz gösterir', () => {
    const period = getPeriodForDate('2026-12-10', 15); // 15 Kas - 14 Ara 2026 (30 gün)
    const { container } = render(
      <PeriodCalendar
        profile={sampleProfile}
        wageHistory={sampleHistory}
        period={period}
        entries={[]}
        todayISO="2026-12-10"
        onSelectDate={vi.fn()}
      />,
    );

    const dayButtons = container.querySelectorAll('button[data-date]');
    expect(dayButtons).toHaveLength(30);
    expect(dayButtons[0].getAttribute('data-date')).toBe('2026-11-15');
    expect(dayButtons[0].getAttribute('data-workday')).toBe('false'); // Pazar tatil günü
    expect(dayButtons[1].getAttribute('data-workday')).toBe('true'); // Pazartesi iş günü
    expect(dayButtons[29].getAttribute('data-date')).toBe('2026-12-14');

    const emptyCells = container.querySelectorAll('div[aria-hidden="true"]');
    expect(emptyCells).toHaveLength(6);
  });

  it('mesaili, kesintili ve notlu günleri ayırt eder ve tıklamayı iletir', async () => {
    const period = getPeriodForDate('2026-12-10', 1);
    const entries: WorkEntry[] = [
      {
        id: 'e1',
        profileId: 'p1',
        workDate: '2026-12-10',
        overtimeHours: 2.5,
        dayType: 'weekday',
        isHolidayOverride: null,
        appliedHourlyRate: 150,
        appliedMultiplier: 1.5,
        overtimePay: 562.5,
        deductionType: 'none',
        deductionDays: 0,
        deductionAmount: 0,
        note: 'gece vardiyası',
        createdAt: '2026-12-10T18:00:00.000Z',
        updatedAt: '2026-12-10T18:00:00.000Z',
      },
      {
        id: 'e2',
        profileId: 'p1',
        workDate: '2026-12-11',
        overtimeHours: 0,
        dayType: 'weekday',
        isHolidayOverride: null,
        appliedHourlyRate: 150,
        appliedMultiplier: 1.5,
        overtimePay: 0,
        deductionType: 'full_day',
        deductionDays: 1,
        deductionAmount: 1200,
        note: null,
        createdAt: '2026-12-11T18:00:00.000Z',
        updatedAt: '2026-12-11T18:00:00.000Z',
      },
    ];

    const onSelectDate = vi.fn();
    render(
      <PeriodCalendar
        profile={sampleProfile}
        wageHistory={sampleHistory}
        period={period}
        entries={entries}
        todayISO="2026-12-10"
        onSelectDate={onSelectDate}
      />,
    );

    expect(screen.getByText('+2,5s')).toBeInTheDocument();
    expect(screen.getByText('-1g')).toBeInTheDocument();
    expect(screen.getByTitle('Not var')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByText('+2,5s'));
    expect(onSelectDate).toHaveBeenCalledWith('2026-12-10');
  });
});
