// rows: mảng [nhãn, giá trị] lấy từ GET /admin/stats (do DashboardPage truyền vào).
const summaryRows = rows => rows;

// Font mặc định của jsPDF (Helvetica) không có ký tự tiếng Việt, nên nhúng font Unicode
// Be Vietnam Pro (SIL OFL, xem public/fonts/OFL.txt). Font chỉ tải khi xuất PDF lần đầu.
const PDF_FONT = 'BeVietnamPro';
let fontCache;
const toBase64 = buffer => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
};
const loadFonts = () =>
  (fontCache ??= Promise.all(
    ['Regular', 'Bold'].map(async weight => {
      const response = await fetch(`/fonts/${PDF_FONT}-${weight}.ttf`);
      if (!response.ok) throw new Error(`Không tải được font ${weight} cho PDF`);
      return [weight, toBase64(await response.arrayBuffer())];
    })
  ).catch(error => {
    fontCache = undefined;
    throw error;
  }));

export const exportDashboardPdf = async (data, { author = '' } = {}) => {
  const [{ jsPDF }, fonts] = await Promise.all([import('jspdf'), loadFonts()]);
  const pdf = new jsPDF();
  fonts.forEach(([weight, base64]) => {
    const file = `${PDF_FONT}-${weight}.ttf`;
    pdf.addFileToVFS(file, base64);
    pdf.addFont(file, PDF_FONT, weight === 'Bold' ? 'bold' : 'normal');
  });

  pdf.setFont(PDF_FONT, 'bold');
  pdf.setFontSize(18);
  pdf.text('CIRCLO - BÁO CÁO TỔNG QUAN QUẢN TRỊ', 16, 20);
  pdf.setFont(PDF_FONT, 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(110);
  pdf.text(
    `Thời gian xuất: ${new Date().toLocaleString('vi-VN')}${author ? `  ·  Người xuất: ${author}` : ''}`,
    16,
    28
  );
  pdf.setDrawColor(220);
  pdf.line(16, 33, 194, 33);

  pdf.setFont(PDF_FONT, 'bold');
  pdf.setTextColor(60);
  pdf.text('CHỈ SỐ', 18, 42);
  pdf.text('GIÁ TRỊ', 190, 42, { align: 'right' });
  pdf.line(16, 45, 194, 45);

  let y = 54;
  summaryRows(data).forEach(([label, value]) => {
    if (y > 280) {
      pdf.addPage();
      y = 20;
    }
    pdf.setFont(PDF_FONT, 'normal');
    pdf.setTextColor(40);
    pdf.text(String(label), 18, y);
    pdf.setFont(PDF_FONT, 'bold');
    pdf.text(Number.isFinite(value) ? value.toLocaleString('vi-VN') : String(value), 190, y, {
      align: 'right',
    });
    pdf.setDrawColor(235);
    pdf.line(16, y + 4, 194, y + 4);
    y += 11;
  });
  pdf.save(`circlo-bao-cao-${Date.now()}.pdf`);
};

export const exportDashboardExcel = data => {
  const rows = [['Chỉ số', 'Giá trị'], ...summaryRows(data)];
  const cells = rows
    .map(
      row =>
        `<Row>${row.map(value => `<Cell><Data ss:Type="${typeof value === 'number' ? 'Number' : 'String'}">${String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</Data></Cell>`).join('')}</Row>`
    )
    .join('');
  const workbook = `<?xml version="1.0" encoding="UTF-8"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Tổng quan"><Table>${cells}</Table></Worksheet></Workbook>`;
  const blob = new Blob([workbook], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `circlo-report-${Date.now()}.xls`;
  link.click();
  URL.revokeObjectURL(link.href);
};
