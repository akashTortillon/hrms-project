export const toNumber = (value) => Number(String(value || 0).replace(/[^0-9.-]+/g, "")) || 0;

// Resolves an employee's effective basic/visa/work/ctc salary as of the given date, walking
// salaryHistory for the most recent entry effective on or before it (same-day entries: the
// newest written wins). Single source of truth - payrollController (payroll generation) and
// leaveWalletController (advance-leave deduction/refund amounts) both use it so they always
// agree. History entries are appended for every manual salary edit (employeeController), so
// an edit is picked up here; the live employee fields are only the fallback when no history
// entry is in range.
const hasSplit = (entry) => typeof entry?.hra === "number" && typeof entry?.allowance === "number";
const round2 = (n) => Math.round(n * 100) / 100;

// HRA / fixed allowance as of a date. The live employee.hra/allowance only describe TODAY - after a
// later appraisal or edit they no longer match an earlier pay month (a Nov payslip picked up the
// Dec appraisal's split). Order: (1) the entry in force on that date, when it saved a split;
// (2) the earliest LATER entry - a manual edit records from -> to, an appraisal records its new
// split and increment, so the figures before it can be worked back; (3) null = caller keeps the live
// fields (no history to go on).
const resolveSplitAsOf = (sortedAsc, latest, basicSalary, periodEnd) => {
  if (hasSplit(latest)) return { hra: toNumber(latest.hra), allowance: toNumber(latest.allowance) };

  const next = sortedAsc.find(entry => entry.effectiveDate && new Date(entry.effectiveDate) > periodEnd && hasSplit(entry));
  if (!next) return null;

  const changed = (field) => (next.changes || []).find(c => c.field === field);
  const incr = toNumber(next.incrementAmount);
  if (incr > 0) {
    // Appraisal: gross before it = gross after - increment; basic is known, the rest is split in
    // the appraisal's own HRA:allowance ratio.
    const nonBasicAfter = toNumber(next.hra) + toNumber(next.allowance);
    const rest = toNumber(next.basicSalary) + nonBasicAfter - incr - basicSalary;
    if (nonBasicAfter <= 0 || rest < 0) return null;
    const hra = round2(rest * toNumber(next.hra) / nonBasicAfter);
    return { hra, allowance: round2(rest - hra) };
  }
  if (!(next.changes || []).length) return null;
  return {
    hra: changed("hra") ? toNumber(changed("hra").from) : toNumber(next.hra),
    allowance: changed("allowance") ? toNumber(changed("allowance").from) : toNumber(next.allowance)
  };
};

export const resolveEffectiveSalaryAsOf = (employee, asOfDate) => {
  const periodEnd = new Date(asOfDate);
  periodEnd.setHours(23, 59, 59, 999);
  const history = [...(employee.salaryHistory || [])]
    .filter(entry => entry.effectiveDate && new Date(entry.effectiveDate) <= periodEnd)
    .sort((a, b) =>
      (new Date(b.effectiveDate) - new Date(a.effectiveDate))
      || (new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    );

  const latest = history[0];
  if (latest) {
    const basicSalary = toNumber(latest.basicSalary);
    const sortedAsc = [...(employee.salaryHistory || [])]
      .filter(entry => entry.effectiveDate)
      .sort((a, b) =>
        (new Date(a.effectiveDate) - new Date(b.effectiveDate))
        || (new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
      );
    const split = resolveSplitAsOf(sortedAsc, latest, basicSalary, periodEnd);
    return {
      basicSalary,
      visaBase: toNumber(latest.visaBase || latest.basicSalary),
      workBase: toNumber(latest.workBase || latest.basicSalary),
      ctc: toNumber(latest.ctc || latest.workBase || latest.basicSalary),
      hra: split ? split.hra : toNumber(employee.hra),
      allowance: split ? split.allowance : toNumber(employee.allowance)
    };
  }

  return {
    basicSalary: toNumber(employee.basicSalary),
    visaBase: toNumber(employee.visaBase || employee.basicSalary),
    workBase: toNumber(employee.workBase || employee.basicSalary),
    ctc: toNumber(employee.ctc || employee.workBase || employee.basicSalary),
    hra: toNumber(employee.hra),
    allowance: toNumber(employee.allowance)
  };
};

// Month/year flavour (end of that calendar month).
export const resolveEffectiveSalary = (employee, month, year) =>
  resolveEffectiveSalaryAsOf(employee, new Date(year, month, 0));

// Daily rate for absence/leave deductions: a full day's salary = Total Salary (basic + HRA
// + fixed allowance, no accommodation/vehicle) / 30 - same rate generatePayroll uses for
// absent / unpaid-leave days.
export const getDailySalary = (employee, month, year) => {
  const effective = resolveEffectiveSalary(employee, month, year);
  const basicSalary = effective.basicSalary || effective.visaBase;
  return (basicSalary + effective.hra + effective.allowance) / 30;
};
