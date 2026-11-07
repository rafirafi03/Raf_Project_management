"use client";

import { Download, FileX } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadFile, toCSV, type CsvValue } from "@/lib/csv";
import { todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface Column<T> {
  header: string;
  align?: "left" | "right";
  className?: string;
  cell: (row: T) => React.ReactNode;
  /** Raw value for CSV (numbers stay numbers). Omit to exclude from export. */
  csv?: (row: T) => CsvValue;
  /** Footer cell content. */
  total?: React.ReactNode;
  csvTotal?: CsvValue;
}

export function ReportTable<T>({
  title,
  description,
  columns,
  rows,
  rowKey,
  filename,
  toolbar,
  emptyText = "Nothing to report yet.",
  showTotals = true,
}: {
  title: string;
  description: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  filename: string;
  toolbar?: React.ReactNode;
  emptyText?: string;
  showTotals?: boolean;
}) {
  const hasTotals = showTotals && rows.length > 0 && columns.some((c) => c.total !== undefined);

  function exportCsv() {
    const cols = columns.filter((c) => c.csv);
    const body = rows.map((r) => cols.map((c) => c.csv!(r)));
    if (hasTotals) body.push(cols.map((c, i) => (i === 0 ? "Total" : (c.csvTotal ?? ""))));
    downloadFile(`${filename}-${todayISO()}.csv`, toCSV(cols.map((c) => c.header), body));
    toast.success("CSV downloaded", { description: `${rows.length} rows · ${title}` });
  }

  return (
    <section className="surface-card overflow-hidden">
      <header className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {toolbar}
          <Button variant="outline" className="h-9" onClick={exportCsv} disabled={rows.length === 0}>
            <Download /> Export CSV
          </Button>
        </div>
      </header>
      {rows.length === 0 ? (
        <EmptyState icon={FileX} title="No data" description={emptyText} />
      ) : (
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow className="bg-surface/40 text-xs hover:bg-surface/40">
              {columns.map((c, i) => (
                <TableHead
                  key={c.header}
                  className={cn(c.align === "right" && "text-right", i === 0 && "pl-5", i === columns.length - 1 && "pr-5", c.className)}
                >
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={rowKey(r)}>
                {columns.map((c, i) => (
                  <TableCell
                    key={c.header}
                    className={cn(
                      c.align === "right" && "text-right tabular",
                      i === 0 && "pl-5",
                      i === columns.length - 1 && "pr-5",
                      c.className,
                    )}
                  >
                    {c.cell(r)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
          {hasTotals && (
            <TableFooter>
              <TableRow className="hover:bg-transparent">
                {columns.map((c, i) => (
                  <TableCell
                    key={c.header}
                    className={cn(
                      "font-semibold",
                      c.align === "right" && "text-right tabular",
                      i === 0 && "pl-5",
                      i === columns.length - 1 && "pr-5",
                    )}
                  >
                    {i === 0 ? "Total" : c.total}
                  </TableCell>
                ))}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      )}
    </section>
  );
}
