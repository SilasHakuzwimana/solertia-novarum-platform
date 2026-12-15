import express, { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import EmailService, { escapeHtml } from "../services/email.service";
import { describeErrors, email } from "../services/validation";
import { MESSAGES, sanitize } from "../site/checks";
import { requireAdmin } from "../middleware/auth.middleware";

const router = Router();

// These send mail in the company's name: admins only.
router.use(requireAdmin, express.json({ limit: "5mb" }));

const line = (max: number) => z.string().max(max).transform((v) => sanitize(v).replace(/\s+/g, " "));
const reportRequest = z.object({
  to: email,
  subject: line(200).optional(),
  message: z.string().max(5000).transform(sanitize).optional(),
  format: z.string().optional(),
  reportData: z.object({
    title: line(150).optional(),
    filename: z
      .string()
      .max(100)
      .transform((v) => v.replace(/[^\w.-]+/g, "_"))
      .optional(),
    columns: z.array(z.string().regex(/^[\w.]+$/)).max(50).default([]),
    data: z.array(z.record(z.string(), z.any())).max(20_000).default([]),
    dateRange: z.object({ start: z.string().max(40), end: z.string().max(40) }).nullish(),
  }),
});
const SEND_FAILED = "The email could not be sent. Check the email settings on the server.";

router.post("/send-report", async (req: Request, res: Response) => {
  try {
    const parsed = reportRequest.safeParse(req.body ?? {});
    if (!parsed.success)
      return res.status(400).json({
        success: false,
        error: describeErrors(parsed.error).fields.to ? MESSAGES.email : "The report data is not valid.",
      });
    const { to, subject, message, reportData, format } = parsed.data;

    // Generate the report based on format
    let reportContent: string | Buffer = "";
    let contentType = "";
    let filename = "";

    const reportOptions = {
      title: reportData.title || "Solertia Novarum Report",
      filename:
        reportData.filename ||
        `report_${new Date().toISOString().split("T")[0]}`,
      columns: reportData.columns || [],
      data: reportData.data || [],
      dateRange: reportData.dateRange,
      includeMetadata: true,
    };

    // Helper function to format dates
    const formatDate = (date: string | Date): string => {
      if (!date) return "-";
      const d = new Date(date);
      return d.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    };

    // Helper function to format display dates
    const formatDisplayDate = (date: string | Date): string => {
      if (!date) return "";
      const d = new Date(date);
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    };

    // Helper function to get value from nested object
    const getNestedValue = (obj: any, path: string): any => {
      return path.split(".").reduce((current, key) => current?.[key], obj);
    };

    // Helper function to format cell value
    const formatCellValue = (value: any, col: string): string => {
      if (value === undefined || value === null) return "-";

      if (
        col === "created_at" ||
        col === "updated_at" ||
        col.includes("date")
      ) {
        return formatDate(value);
      }

      if (Array.isArray(value)) {
        return value.join(", ");
      }

      // Visitors' text must not run as a formula when the file is opened in Excel
      const cell = String(value);
      return /^[=+\-@\t]/.test(cell) && !/^\+?[\d ()-]+$/.test(cell) ? `'${cell}` : cell;
    };

    // Generate the report based on format
    switch (format?.toLowerCase()) {
      case "pdf": {
        const { jsPDF } = await import("jspdf");
        const { default: autoTable } = await import("jspdf-autotable");

        const doc = new jsPDF("landscape", "mm", "a4");
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();

        doc.setFontSize(20);
        doc.setTextColor(10, 62, 168);
        doc.text(reportOptions.title, pageWidth / 2, 20, { align: "center" });
        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(
          `Generated: ${new Date().toLocaleString()}`,
          pageWidth / 2,
          28,
          { align: "center" },
        );

        if (reportOptions.dateRange) {
          const startFormatted = formatDisplayDate(
            reportOptions.dateRange.start,
          );
          const endFormatted = formatDisplayDate(reportOptions.dateRange.end);
          doc.text(
            `Period: ${startFormatted} to ${endFormatted}`,
            pageWidth / 2,
            34,
            { align: "center" },
          );
        }

        const tableData = reportOptions.data.map((item: any) =>
          reportOptions.columns.map((col: string) => {
            const value = getNestedValue(item, col);
            return formatCellValue(value, col);
          }),
        );

        autoTable(doc, {
          head: [
            reportOptions.columns.map((col: string) => {
              const name = col.split(".").pop() || col;
              return name.replace(/_/g, " ").toUpperCase();
            }),
          ],
          body: tableData,
          startY: 44,
          theme: "striped",
          headStyles: {
            fillColor: [10, 62, 168],
            textColor: [255, 255, 255],
            fontStyle: "bold",
            fontSize: 9,
          },
          bodyStyles: { fontSize: 8 },
          alternateRowStyles: { fillColor: [240, 248, 255] },
          margin: { top: 10, left: 14, right: 14 },
          didDrawPage: (data: any) => {
            const pageCount = doc.getNumberOfPages();
            const currentPage = doc.getCurrentPageInfo().pageNumber;
            doc.setFontSize(8);
            doc.setTextColor(150);
            doc.text(
              `Page ${currentPage} of ${pageCount}`,
              pageWidth / 2,
              pageHeight - 10,
              { align: "center" },
            );
            doc.text(
              `Confidential - Solertia Novarum Ltd`,
              pageWidth - 20,
              pageHeight - 10,
              { align: "right" },
            );
          },
        });

        const pdfOutput = doc.output("arraybuffer");
        reportContent = Buffer.from(pdfOutput);
        contentType = "application/pdf";
        filename = `${reportOptions.filename}.pdf`;
        break;
      }

      case "excel": {
        const XLSX = await import("xlsx");
        const data = reportOptions.data.map((item: any) => {
          const row: any = {};
          reportOptions.columns.forEach((col: string) => {
            const value = getNestedValue(item, col);
            const colName = col.split(".").pop() || col;
            row[colName] = formatCellValue(value, col);
          });
          return row;
        });

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(data);

        const colWidths: number[] = [];
        reportOptions.columns.forEach((col: string, index: number) => {
          const colName = col.split(".").pop() || col;
          const maxLength = Math.max(
            colName.length,
            ...data.map((row: any) => String(row[colName] || "-").length),
          );
          colWidths[index] = Math.min(Math.max(maxLength + 2, 15), 50);
        });
        ws["!cols"] = colWidths.map((w: number) => ({ wch: w }));

        XLSX.utils.book_append_sheet(
          wb,
          ws,
          reportOptions.title.replace(/[\\/?*[\]:]/g, " ").slice(0, 31),
        );
        const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });

        reportContent = Buffer.from(wbout);
        contentType =
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        filename = `${reportOptions.filename}.xlsx`;
        break;
      }

      case "csv": {
        const headers = reportOptions.columns.map((col: string) => {
          const name = col.split(".").pop() || col;
          return name.replace(/_/g, " ").toUpperCase();
        });

        const rows = reportOptions.data.map((item: any) =>
          reportOptions.columns.map((col: string) => {
            const value = getNestedValue(item, col);
            return formatCellValue(value, col);
          }),
        );

        let csvContent = headers.join(",") + "\n";
        rows.forEach((row: any[]) => {
          const escapedRow = row.map((cell: string) => {
            if (
              typeof cell === "string" &&
              (cell.includes(",") || cell.includes('"') || cell.includes("\n"))
            ) {
              return `"${cell.replace(/"/g, '""')}"`;
            }
            return cell;
          });
          csvContent += escapedRow.join(",") + "\n";
        });

        reportContent = csvContent;
        contentType = "text/csv";
        filename = `${reportOptions.filename}.csv`;
        break;
      }

      case "word": {
        const wordColumns = reportOptions.columns.map((col: string) => {
          const name = col.split(".").pop() || col;
          return name.replace(/_/g, " ").toUpperCase();
        });

        const wordHtml = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8">
            <title>${escapeHtml(reportOptions.title)}</title>
            <style>
              body { font-family: 'Times New Roman', Times, serif; margin: 40px; color: #333; }
              .header { text-align: center; border-bottom: 2px solid #0a3ea8; padding-bottom: 20px; margin-bottom: 30px; }
              .header h1 { color: #0a3ea8; font-size: 24px; margin: 0; }
              .header .subtitle { color: #666; font-size: 12px; margin-top: 5px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
              th { background-color: #0a3ea8; color: white; padding: 10px; text-align: left; border: 1px solid #0a3ea8; }
              td { padding: 8px 10px; border: 1px solid #ddd; }
              tr:nth-child(even) { background-color: #f8f9fa; }
              .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #999; border-top: 1px solid #ddd; padding-top: 20px; }
              .metadata { font-size: 10px; color: #666; margin: 10px 0; text-align: center; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>${escapeHtml(reportOptions.title)}</h1>
              <div class="subtitle">Generated: ${new Date().toLocaleString()}</div>
              ${reportOptions.dateRange ? `<div class="subtitle">Period: ${formatDisplayDate(reportOptions.dateRange.start)} to ${formatDisplayDate(reportOptions.dateRange.end)}</div>` : ""}
              ${reportOptions.includeMetadata ? `<div class="metadata">Total Records: ${reportOptions.data.length} | Solertia Novarum Ltd</div>` : ""}
            </div>
            <table>
              <thead>
                <tr>${wordColumns.map((col: string) => `<th>${escapeHtml(col)}</th>`).join("")}</tr>
              </thead>
              <tbody>
                ${reportOptions.data
                  .map(
                    (item: any) => `
                  <tr>
                    ${reportOptions.columns
                      .map((col: string) => {
                        const value = getNestedValue(item, col);
                        const displayValue = formatCellValue(value, col);
                        return `<td>${escapeHtml(displayValue)}</td>`;
                      })
                      .join("")}
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
            <div class="footer">
              <p>Confidential - Solertia Novarum Ltd</p>
              <p>Generated on ${new Date().toISOString()}</p>
            </div>
          </body>
          </html>
        `;

        reportContent = wordHtml;
        contentType = "application/msword";
        filename = `${reportOptions.filename}.doc`;
        break;
      }

      default:
        return res.status(400).json({
          success: false,
          error: "Unsupported format. Use pdf, excel, csv, or word.",
        });
    }

    const sent = await EmailService.sendReport(
      to,
      subject || `Solertia Novarum report, ${new Date().toISOString().split("T")[0]}`,
      message || "Please find the attached report.",
      [{ filename, content: reportContent, contentType }],
    );
    if (!sent) return res.status(502).json({ success: false, error: SEND_FAILED });
    return res.json({ success: true, message: `Report sent to ${to}` });
  } catch (error) {
    console.error("[email] report:", error);
    return res.status(500).json({ success: false, error: "Failed to send report" });
  }
});

export default router;
