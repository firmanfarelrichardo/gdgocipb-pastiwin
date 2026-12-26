import assert from 'node:assert/strict';
import test from 'node:test';
import PizZip from 'pizzip';
import {
  createSimpleDocxBuffer,
  extractDocxPlaceholders,
  extractPdfText,
  loadDefaultTemplateForMode,
  renderFilledDocx,
  renderProposalPdfBuffer,
} from './docProcessor.js';

test('Mode 2: extractDocxPlaceholders handles split Word XML runs and renderFilledDocx leaves zero placeholders', () => {
  // Simulasikan pemecahan XML run Word: "{{nama_" + "mitra}}" dan "{{alamat" + "_mitra}}"
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
  const splitDocumentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:r><w:t>Kepada Yth. </w:t></w:r>
      <w:r><w:t>{{nama_</w:t></w:r>
      <w:r><w:t>mitra}}</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:t>Alamat: {{alamat</w:t></w:r>
      <w:r><w:t>_mitra}} dari {{nama_pengirim}}</w:t></w:r>
    </w:p>
  </w:body>
</w:document>`;

  const zip = new PizZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', relsXml);
  zip.file('word/document.xml', splitDocumentXml);
  const splitBuf = Buffer.from(zip.generate({ type: 'nodebuffer' }));

  const detected = extractDocxPlaceholders(splitBuf);
  assert.deepEqual(detected, ['nama_mitra', 'alamat_mitra', 'nama_pengirim']);

  const filledBuf = renderFilledDocx(splitBuf, {
    nama_mitra: 'PT Farma Nusantara Lampung',
    alamat_mitra: 'Jl. Soekarno Hatta Km 7, Bandar Lampung',
    nama_pengirim: 'Apotek Sehat Lampung',
  });

  const remainingPlaceholders = extractDocxPlaceholders(filledBuf);
  assert.deepEqual(remainingPlaceholders, []);

  const filledXml = new PizZip(filledBuf).file('word/document.xml')?.asText() ?? '';
  assert.ok(filledXml.includes('PT Farma Nusantara Lampung'));
  assert.ok(filledXml.includes('Apotek Sehat Lampung'));
});

test('Mode 3 & Mode 1: renderProposalPdfBuffer creates valid PDF readable by extractPdfText', async () => {
  const tinyPngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const pdfBuffer = await renderProposalPdfBuffer({
    sender: {
      businessName: 'Studio Digital Lampung',
      businessType: 'Pengembangan Perangkat Lunak',
      ownerName: 'Fayiz Akbar',
      contactInfo: '0812-0000-1111 | halo@studiodigital.id',
      operatingRegion: 'Bandar Lampung',
      logoDataUrl: tinyPngDataUrl,
    },
    partner: {
      companyName: 'Klinik Medika Sejahtera',
      category: 'Klinik Kesehatan',
      city: 'Bandar Lampung',
      address: 'Jl. Kartini No. 10, Bandar Lampung',
      picName: 'dr. Hendra',
      qualificationScore: 86,
    },
    content: {
      proposal_title: 'Proposal Digitalisasi Antrean Klinik Medika Sejahtera',
      identified_gaps: [
        'Belum memiliki website resmi untuk informasi jadwal dokter.',
        'Pendaftaran pasien masih bergantung pada antrean manual di loket.',
      ],
      proposed_solutions: [
        'Portal profil klinik dan reservasi kunjungan berbasis web.',
        'Notifikasi jadwal kontrol pasien terstruktur.',
      ],
      packages: [
        {
          tier: 'Basic',
          name: 'Website Profil Klinik',
          price_idr: 2500000,
          deliverables: ['Halaman profil & jadwal praktik', 'Integrasi kontak WhatsApp'],
        },
        {
          tier: 'Pro',
          name: 'Sistem Reservasi Online',
          price_idr: 6500000,
          deliverables: ['Booking pasien mandiri', 'Dashboard admin pendaftaran'],
        },
        {
          tier: 'Enterprise',
          name: 'Digitalisasi Operasional Penuh',
          price_idr: 15000000,
          deliverables: ['Integrasi multi-poli & laporan', 'Dukungan pemeliharaan 12 bulan'],
        },
      ],
      recommended_tier: 'Pro',
    },
    generatedDateLabel: '25 Desember 2026',
  });

  assert.ok(pdfBuffer.length > 500);
  assert.ok(pdfBuffer.subarray(0, 5).toString('latin1').startsWith('%PDF'));

  const extracted = await extractPdfText(pdfBuffer, 4000);
  assert.ok(extracted.includes('Studio Digital Lampung'));
  assert.ok(extracted.includes('Klinik Medika Sejahtera'));
  assert.ok(extracted.includes('Sistem Reservasi Online'));
  assert.equal(extracted.includes('Skor Audit'), false);
  assert.ok(extracted.includes('Hormat kami'));
});

test('extractPdfText rejects non-PDF buffer with 400 VALIDATION_ERROR', async () => {
  await assert.rejects(
    () => extractPdfText(Buffer.from('bukan dokumen pdf')),
    (err: unknown) => {
      assert.ok(err && typeof err === 'object' && 'statusCode' in err && err.statusCode === 400);
      return true;
    },
  );
});

test('bundled sample templates load cleanly and match expected placeholders/text', async () => {
  const docx = await loadDefaultTemplateForMode('FILLED_DOCX');
  const placeholders = extractDocxPlaceholders(docx.buffer);
  assert.deepEqual(placeholders, [
    'tanggal',
    'nama_mitra',
    'alamat_mitra',
    'nama_pengirim',
    'alasan_kecocokan',
  ]);

  const pdf = await loadDefaultTemplateForMode('UPLOADED_PDF');
  const text = await extractPdfText(pdf.buffer, 2000);
  assert.ok(text.includes('APOTEK SEHAT LAMPUNG'));
});

test('createSimpleDocxBuffer produces valid empty-placeholder docx cleanly', () => {
  const buf = createSimpleDocxBuffer([{ text: 'Dokumen polos tanpa variabel.' }]);
  assert.deepEqual(extractDocxPlaceholders(buf), []);
});
