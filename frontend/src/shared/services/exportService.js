const summaryRows = data => [
  ['Người dùng', data.users.length],
  ['Bài viết', data.posts.length],
  ['Bình luận', data.comments.length],
  ['Tổng báo cáo', data.reports.length],
  ['Báo cáo chờ xử lý', data.reports.filter(item => item.status === 'Chờ xử lý').length],
  ['Tài khoản bị khóa', data.users.filter(item => item.status.includes('khóa')).length],
];

export const exportDashboardPdf = async data => {
  const { jsPDF } = await import('jspdf');
  const document = new jsPDF();
  document.setFontSize(18);
  document.text('CIRCLO - ADMIN SUMMARY REPORT', 16, 20);
  document.setFontSize(10);
  document.text(`Generated: ${new Date().toLocaleString('vi-VN')}`, 16, 29);
  document.setDrawColor(220);
  document.line(16, 34, 194, 34);
  let y = 46;
  summaryRows(data).forEach(([label, value]) => {
    document.setFont(undefined, 'bold');
    document.text(String(label), 18, y);
    document.setFont(undefined, 'normal');
    document.text(String(value), 150, y);
    document.line(18, y + 4, 190, y + 4);
    y += 14;
  });
  document.save(`circlo-report-${Date.now()}.pdf`);
};

export const exportDashboardExcel = data => {
  const rows = [['Chỉ số', 'Giá trị'], ...summaryRows(data)];
  const cells = rows
    .map(
      row =>
        `<Row>${row.map(value => `<Cell><Data ss:Type="String">${value}</Data></Cell>`).join('')}</Row>`
    )
    .join('');
  const workbook = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Tong quan"><Table>${cells}</Table></Worksheet></Workbook>`;
  const blob = new Blob([workbook], { type: 'application/vnd.ms-excel' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `circlo-report-${Date.now()}.xls`;
  link.click();
  URL.revokeObjectURL(link.href);
};
