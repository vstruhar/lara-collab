export type ReportRows = () => (number | string | null | undefined)[][];

export function csv(rows: ReturnType<ReportRows>) {
  return rows
    .map(row =>
      row
        .map(cell => {
          if (typeof cell === 'number') return cell;
          const text = cell ?? '';
          // Keep spreadsheet software from evaluating names as formulas.
          const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(',')
    )
    .join('\r\n');
}
