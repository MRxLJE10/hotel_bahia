import PDFDocument from 'pdfkit';
import { Account, AccountLine } from './account';

const NAVY = '#14324a';
const SEA = '#1f7a8c';
const INK = '#1c2b36';
const SOFT = '#55697a';
const LINE = '#d7e1e6';

const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

// Fecha y hora en Colombia (UTC-5), sin depender de la zona del servidor.
export function hotelDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date));
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatCop(value: number): string {
  return cop.format(value);
}

// Columnas de la tabla: concepto, detalle, cantidad, precio, total.
const COLS = [
  { x: 50, w: 120 },
  { x: 170, w: 190 },
  { x: 360, w: 45, align: 'right' as const },
  { x: 405, w: 70, align: 'right' as const },
  { x: 475, w: 70, align: 'right' as const },
];

// Arma la cuenta de la reserva en PDF (A4) y la devuelve como Buffer.
export function renderAccountPdf(account: Account): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: {
        Title: `Cuenta ${account.reservation.code} · Hotel Bahía`,
        Author: 'Hotel Bahía',
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const r = account.reservation;
    const right = doc.page.width - 50;

    // Encabezado
    doc.rect(0, 0, doc.page.width, 90).fill(NAVY);
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text('Hotel Bahía', 50, 30);
    doc.font('Helvetica').fontSize(10).text('Cuenta de la reserva', 50, 58);
    doc
      .font('Helvetica-Bold')
      .fontSize(16)
      .text(r.code, 50, 32, { width: right - 50, align: 'right' });
    doc
      .font('Helvetica')
      .fontSize(9)
      .text(`Emitida: ${hotelDateTime(account.issuedAt)}`, 50, 58, {
        width: right - 50,
        align: 'right',
      });

    // Datos de la reserva en dos columnas
    let y = 115;
    const fact = (label: string, value: string, x: number, top: number) => {
      doc
        .fillColor(SOFT)
        .font('Helvetica')
        .fontSize(8)
        .text(label.toUpperCase(), x, top);
      doc
        .fillColor(INK)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(value, x, top + 11, {
          width: 230,
        });
    };
    fact('Huésped', r.guest.fullName || r.guest.email, 50, y);
    fact('Estado', r.status, 310, y);
    y += 36;
    fact('Correo', r.guest.email, 50, y);
    fact(
      'Habitación',
      r.room ? `${r.room.number} · ${r.room.type}` : '—',
      310,
      y,
    );
    y += 36;
    fact(
      'Estadía',
      `${r.checkIn} a ${r.checkOut} · ${plural(r.nights, 'noche', 'noches')}`,
      50,
      y,
    );
    fact('Huéspedes', String(r.guests), 310, y);
    y += 36;
    fact(
      'Check-in',
      r.checkedInAt ? hotelDateTime(r.checkedInAt) : 'Pendiente',
      50,
      y,
    );
    fact(
      'Check-out',
      r.checkedOutAt ? hotelDateTime(r.checkedOutAt) : 'Pendiente',
      310,
      y,
    );
    y += 48;

    const section = (title: string) => {
      doc.fillColor(SEA).font('Helvetica-Bold').fontSize(12).text(title, 50, y);
      y += 20;
    };

    const header = () => {
      doc.fillColor(SOFT).font('Helvetica-Bold').fontSize(8);
      ['Concepto', 'Detalle', 'Cant.', 'Precio', 'Total'].forEach((h, i) =>
        doc.text(h.toUpperCase(), COLS[i].x, y, {
          width: COLS[i].w,
          align: COLS[i].align,
        }),
      );
      y += 14;
      doc
        .moveTo(50, y)
        .lineTo(right, y)
        .strokeColor(LINE)
        .lineWidth(1)
        .stroke();
      y += 6;
    };

    const row = (line: AccountLine) => {
      const values = [
        line.concept,
        line.detail,
        String(line.quantity),
        formatCop(line.unitPrice),
        formatCop(line.total),
      ];
      doc.font('Helvetica').fontSize(9);
      const height = Math.max(
        ...values.map((v, i) => doc.heightOfString(v, { width: COLS[i].w })),
      );
      if (y + height > doc.page.height - 120) {
        doc.addPage();
        y = 50;
        header();
      }
      values.forEach((v, i) => {
        doc
          .fillColor(INK)
          .font(i === 0 ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(9)
          .text(v, COLS[i].x, y, { width: COLS[i].w, align: COLS[i].align });
      });
      y += height + 8;
      doc
        .moveTo(50, y - 4)
        .lineTo(right, y - 4)
        .strokeColor(LINE)
        .lineWidth(0.5)
        .stroke();
    };

    const subtotal = (label: string, value: number) => {
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(10);
      doc.text(label, 300, y, { width: 175, align: 'right' });
      doc.text(formatCop(value), 475, y, { width: 70, align: 'right' });
      y += 24;
    };

    section('Hospedaje');
    if (account.lodging.length === 0) {
      doc
        .fillColor(SOFT)
        .font('Helvetica')
        .fontSize(9)
        .text('Sin cargos de hospedaje.', 50, y);
      y += 20;
    } else {
      header();
      account.lodging.forEach(row);
    }
    subtotal('Subtotal hospedaje', account.lodgingTotal);

    section('Consumos del minibar');
    if (account.consumptions.length === 0) {
      doc
        .fillColor(SOFT)
        .font('Helvetica')
        .fontSize(9)
        .text('Sin consumos.', 50, y);
      y += 20;
    } else {
      header();
      account.consumptions.forEach(row);
    }
    subtotal('Subtotal consumos', account.consumptionsTotal);

    if (account.roomChanges.length > 0) {
      section('Cambios de habitación');
      doc.font('Helvetica').fontSize(9).fillColor(INK);
      for (const change of account.roomChanges) {
        const reason = change.reason ? ` · ${change.reason}` : '';
        doc.text(
          `${hotelDateTime(change.changedAt)}: de la ${change.from.number} a la ${change.to.number}${reason}`,
          50,
          y,
          { width: right - 50 },
        );
        y = doc.y + 6;
      }
      y += 10;
    }

    // Total
    doc.rect(300, y, right - 300, 34).fill('#eef6f6');
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(13);
    doc.text('Total a pagar', 312, y + 11);
    doc.text(formatCop(account.total), 400, y + 11, {
      width: right - 412,
      align: 'right',
    });

    doc
      .fillColor(SOFT)
      .font('Helvetica')
      .fontSize(8)
      .text(
        'Valores en pesos colombianos. Documento generado por el sistema de gestión del Hotel Bahía.',
        50,
        doc.page.height - 70,
        { width: right - 50, align: 'center' },
      );
    doc.end();
  });
}
