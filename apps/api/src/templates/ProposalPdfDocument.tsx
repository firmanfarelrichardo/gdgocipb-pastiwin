import type { AiProposalContent } from '@temuinrekan/shared';
import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import React from 'react';

export interface ProposalPdfDocumentProps {
  sender: {
    businessName: string;
    businessType: string;
    ownerName: string;
    contactInfo: string;
    operatingRegion?: string | null;
    logoDataUrl?: string | null;
  };
  partner: {
    companyName: string;
    category: string;
    city: string;
    address?: string | null;
    picName?: string | null;
    qualificationScore?: number;
  };
  content: AiProposalContent;
  generatedDateLabel: string;
}

const ACCENT = '#1E5C42';
const INK = '#1A201D';
const INK_MUTED = '#525E58';
const RULE = '#CFD8D3';
const TABLE_HEADER_BG = '#F3F7F5';
const REC_ROW_BG = '#F6FAF7';

const styles = StyleSheet.create({
  page: {
    paddingTop: 42,
    paddingBottom: 56,
    paddingHorizontal: 46,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Helvetica',
    fontSize: 9.8,
    lineHeight: 1.52,
    color: INK,
  },
  // Kop Surat bersih (tanpa kotak/badge)
  letterhead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1.5,
    borderBottomColor: ACCENT,
    paddingBottom: 12,
    marginBottom: 20,
  },
  letterheadLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '72%',
  },
  logo: {
    width: 40,
    height: 40,
    objectFit: 'contain',
    marginRight: 11,
  },
  brandText: {
    flexShrink: 1,
  },
  brandName: {
    fontSize: 14.5,
    fontWeight: 700,
    color: INK,
    lineHeight: 1.2,
  },
  brandSub: {
    fontSize: 8.5,
    color: INK_MUTED,
    marginTop: 2,
    lineHeight: 1.3,
  },
  letterheadRight: {
    alignItems: 'flex-end',
  },
  docTypeLabel: {
    fontSize: 8.5,
    fontWeight: 700,
    color: ACCENT,
    letterSpacing: 1,
  },
  dateLabel: {
    fontSize: 8.5,
    color: INK_MUTED,
    marginTop: 3,
  },

  // Judul & blok alamat 2 kolom (referensi Business Partnership Proposal)
  docTitle: {
    fontSize: 16.5,
    fontWeight: 700,
    color: INK,
    lineHeight: 1.28,
    marginBottom: 14,
  },
  partiesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 24,
    paddingBottom: 12,
    marginBottom: 16,
    borderBottomWidth: 0.75,
    borderBottomColor: RULE,
  },
  partyCol: {
    flex: 1,
  },
  partyLabel: {
    fontSize: 8,
    fontWeight: 700,
    color: ACCENT,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  partyName: {
    fontSize: 10.5,
    fontWeight: 700,
    color: INK,
    lineHeight: 1.3,
  },
  partyLine: {
    fontSize: 9,
    color: INK_MUTED,
    lineHeight: 1.4,
    marginTop: 1.5,
  },

  // Seksi editorial datar tanpa container bertumpuk
  section: {
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: 700,
    color: ACCENT,
    marginBottom: 6,
    paddingBottom: 3,
    borderBottomWidth: 0.6,
    borderBottomColor: RULE,
  },
  paragraph: {
    fontSize: 9.6,
    color: INK,
    lineHeight: 1.55,
    marginBottom: 6,
    textAlign: 'left',
  },

  // Tabel datar profesional (referensi HubSpot Business Proposal)
  table: {
    width: '100%',
    borderWidth: 0.75,
    borderColor: RULE,
    marginTop: 6,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: TABLE_HEADER_BG,
    borderBottomWidth: 0.75,
    borderBottomColor: RULE,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.6,
    borderBottomColor: RULE,
  },
  tableRowLast: {
    flexDirection: 'row',
  },
  tableRowRec: {
    flexDirection: 'row',
    backgroundColor: REC_ROW_BG,
    borderBottomWidth: 0.6,
    borderBottomColor: RULE,
  },
  tableRowRecLast: {
    flexDirection: 'row',
    backgroundColor: REC_ROW_BG,
  },
  th: {
    fontSize: 8.6,
    fontWeight: 700,
    color: ACCENT,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  td: {
    fontSize: 9,
    color: INK,
    paddingVertical: 6.5,
    paddingHorizontal: 8,
    lineHeight: 1.42,
  },
  colDivider: {
    borderRightWidth: 0.6,
    borderRightColor: RULE,
  },
  cellBold: {
    fontSize: 9.2,
    fontWeight: 700,
    color: INK,
  },
  cellSub: {
    fontSize: 8.4,
    color: INK_MUTED,
    marginTop: 2,
  },
  cellRecTag: {
    fontSize: 7.8,
    fontWeight: 700,
    color: ACCENT,
    marginTop: 2,
  },
  deliverableLine: {
    fontSize: 8.8,
    color: INK,
    lineHeight: 1.4,
    marginBottom: 2,
  },
  priceText: {
    fontSize: 9.5,
    fontWeight: 700,
    color: INK,
  },

  // Daftar ketentuan sederhana
  termRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  termNum: {
    width: 16,
    fontSize: 9.2,
    fontWeight: 700,
    color: ACCENT,
  },
  termText: {
    flex: 1,
    fontSize: 9.2,
    color: INK,
    lineHeight: 1.48,
  },

  // Blok tanda tangan 2 pihak (referensi Business Partnership Proposal)
  signatureBlock: {
    marginTop: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 44,
  },
  signatureCol: {
    flex: 1,
  },
  signatureHeading: {
    fontSize: 9,
    color: INK_MUTED,
    marginBottom: 38,
  },
  signatureLine: {
    borderBottomWidth: 0.9,
    borderBottomColor: INK,
    marginBottom: 5,
  },
  signatureName: {
    fontSize: 9.2,
    fontWeight: 700,
    color: INK,
  },
  signatureRole: {
    fontSize: 8.4,
    color: INK_MUTED,
    marginTop: 1,
  },

  // Footer minimal fixed
  footer: {
    position: 'absolute',
    bottom: 22,
    left: 46,
    right: 46,
    borderTopWidth: 0.6,
    borderTopColor: RULE,
    paddingTop: 7,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8,
    color: INK_MUTED,
  },
});

function formatIdr(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function ProposalPdfDocument({
  sender,
  partner,
  content,
  generatedDateLabel,
}: ProposalPdfDocumentProps) {
  const executiveSummary =
    content.executive_summary?.trim() ||
    `Proposal ini disusun oleh ${sender.businessName} untuk mengajukan penjajakan kerja sama strategis bersama ${partner.companyName} di ${partner.city}. Melalui sinergi operasional yang terukur, kami berkomitmen memberikan dukungan yang relevan, tepat waktu, dan saling menguntungkan bagi kedua belah pihak.`;

  const understandingText =
    content.understanding_of_need?.trim() ||
    `Berdasarkan pengamatan terhadap profil operasional ${partner.companyName} pada bidang ${partner.category}, terdapat sejumlah kebutuhan prioritas yang dapat dioptimalkan melalui dukungan mitra kerja yang terstruktur dan responsif.`;

  const solutionOverview =
    content.solution_overview?.trim() ||
    `${sender.businessName} menawarkan skema kerja sama yang fleksibel dan dapat disesuaikan dengan skala operasional ${partner.companyName}. Rincian fokus layanan dan manfaat langsung dirangkum pada tabel berikut:`;

  const featureBenefits =
    content.feature_benefits && content.feature_benefits.length > 0
      ? content.feature_benefits
      : content.proposed_solutions.map((solution, idx) => ({
          feature: content.identified_gaps[idx] ?? `Fokus Kerja Sama ${idx + 1}`,
          benefit: solution,
        }));

  const scheduleItems =
    content.proposed_schedule && content.proposed_schedule.length > 0
      ? content.proposed_schedule
      : [
          {
            phase: 'Tahap 1: Penyelarasan Kebutuhan',
            timeline: 'Minggu 1',
            deliverable: 'Diskusi singkat, verifikasi kebutuhan teknis/operasional, dan konfirmasi paket.',
          },
          {
            phase: 'Tahap 2: Implementasi / Pengiriman Awal',
            timeline: 'Minggu 2 - 3',
            deliverable: 'Pelaksanaan ruang lingkup kerja sama awal beserta pelaporan progres.',
          },
          {
            phase: 'Tahap 3: Evaluasi & Kemitraan Berkelanjutan',
            timeline: 'Minggu 4+',
            deliverable: 'Review hasil kerja sama dan penetapan jadwal rutin bulanan.',
          },
        ];

  const terms =
    content.terms_and_conditions && content.terms_and_conditions.length > 0
      ? content.terms_and_conditions
      : [
          'Penawaran ini berlaku selama 30 hari kalender sejak tanggal diterbitkan dan ruang lingkup dapat disesuaikan berdasarkan diskusi kedua pihak.',
          'Jadwal pelaksanaan, mekanisme pembayaran, serta rincian pengiriman disepakati tertulis sebelum pekerjaan atau suplai dimulai.',
          'Kedua pihak menjaga kerahasiaan data operasional, daftar harga, dan dokumen bisnis yang dipertukarkan selama proses kerja sama.',
        ];

  const closingStatement =
    content.closing_statement?.trim() ||
    `Kami terbuka untuk menjadwalkan diskusi singkat berdurasi 15-20 menit guna menyesuaikan detail penawaran ini dengan kebutuhan aktual ${partner.companyName}. Untuk konfirmasi atau pertanyaan lebih lanjut, Bapak/Ibu dapat menghubungi ${sender.ownerName} melalui ${sender.contactInfo}.`;

  const hasValidLogo =
    typeof sender.logoDataUrl === 'string' &&
    /^data:image\/(png|jpeg|jpg|webp);base64,/.test(sender.logoDataUrl);

  return (
    <Document title={content.proposal_title} author={sender.businessName}>
      <Page size="A4" style={styles.page}>
        {/* Kop Surat */}
        <View style={styles.letterhead}>
          <View style={styles.letterheadLeft}>
            {hasValidLogo ? (
              <Image src={sender.logoDataUrl!} style={styles.logo} />
            ) : null}
            <View style={styles.brandText}>
              <Text style={styles.brandName}>{sender.businessName}</Text>
              <Text style={styles.brandSub}>
                {sender.businessType}
                {sender.operatingRegion ? ` | ${sender.operatingRegion}` : ''}
              </Text>
              <Text style={styles.brandSub}>{sender.contactInfo}</Text>
            </View>
          </View>
          <View style={styles.letterheadRight}>
            <Text style={styles.docTypeLabel}>PROPOSAL KERJA SAMA</Text>
            <Text style={styles.dateLabel}>{generatedDateLabel}</Text>
          </View>
        </View>

        {/* Judul Proposal */}
        <Text style={styles.docTitle}>{content.proposal_title}</Text>

        {/* Dua Kolom Pengirim & Penerima (seperti Business Partnership Proposal) */}
        <View style={styles.partiesRow}>
          <View style={styles.partyCol}>
            <Text style={styles.partyLabel}>Disusun Oleh</Text>
            <Text style={styles.partyName}>{sender.ownerName}</Text>
            <Text style={styles.partyLine}>{sender.businessName}</Text>
            <Text style={styles.partyLine}>{sender.businessType}</Text>
            <Text style={styles.partyLine}>{sender.contactInfo}</Text>
          </View>
          <View style={styles.partyCol}>
            <Text style={styles.partyLabel}>Ditujukan Kepada</Text>
            <Text style={styles.partyName}>
              {partner.picName ? `${partner.picName} - ${partner.companyName}` : partner.companyName}
            </Text>
            <Text style={styles.partyLine}>{partner.category}</Text>
            <Text style={styles.partyLine}>{partner.address || partner.city}</Text>
            {partner.address && !partner.address.toLowerCase().includes(partner.city.toLowerCase()) ? (
              <Text style={styles.partyLine}>{partner.city}</Text>
            ) : null}
          </View>
        </View>

        {/* 1. Ringkasan Eksekutif & Tujuan */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>1. Ringkasan Eksekutif &amp; Tujuan Kerja Sama</Text>
          <Text style={styles.paragraph}>{executiveSummary}</Text>
        </View>

        {/* 2. Pemahaman Kebutuhan & Solusi yang Ditawarkan (Tabel 2 Kolom HubSpot) */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>2. Pemahaman Kebutuhan &amp; Ruang Lingkup Solusi</Text>
          <Text style={styles.paragraph}>{understandingText}</Text>
          <Text style={styles.paragraph}>{solutionOverview}</Text>

          <View style={styles.table}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.th, styles.colDivider, { width: '44%' }]}>
                Kebutuhan / Fokus Kerja Sama
              </Text>
              <Text style={[styles.th, { width: '56%' }]}>
                Solusi &amp; Manfaat bagi {partner.companyName}
              </Text>
            </View>
            {featureBenefits.map((row, idx) => {
              const isLast = idx === featureBenefits.length - 1;
              return (
                <View
                  key={`fb-${idx}`}
                  style={isLast ? styles.tableRowLast : styles.tableRow}
                  wrap={false}
                >
                  <Text style={[styles.td, styles.colDivider, { width: '44%' }]}>
                    {row.feature}
                  </Text>
                  <Text style={[styles.td, { width: '56%' }]}>{row.benefit}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* 3. Opsi Paket & Penawaran Investasi (Tabel Datar, Tanpa Nested Cards) */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>3. Skema Penawaran &amp; Estimasi Investasi</Text>
          <View style={styles.table}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.th, styles.colDivider, { width: '25%' }]}>Paket</Text>
              <Text style={[styles.th, styles.colDivider, { width: '53%' }]}>
                Ruang Lingkup &amp; Deliverables
              </Text>
              <Text style={[styles.th, { width: '22%', textAlign: 'right' }]}>
                Estimasi Nilai
              </Text>
            </View>
            {content.packages.map((pkg, idx) => {
              const isLast = idx === content.packages.length - 1;
              const isRec = pkg.tier === content.recommended_tier;
              const rowStyle = isRec
                ? isLast
                  ? styles.tableRowRecLast
                  : styles.tableRowRec
                : isLast
                  ? styles.tableRowLast
                  : styles.tableRow;

              return (
                <View key={pkg.tier} style={rowStyle} wrap={false}>
                  <View style={[styles.td, styles.colDivider, { width: '25%' }]}>
                    <Text style={styles.cellBold}>{pkg.name}</Text>
                    <Text style={styles.cellSub}>Tier {pkg.tier}</Text>
                    {isRec ? <Text style={styles.cellRecTag}>Disarankan</Text> : null}
                  </View>
                  <View style={[styles.td, styles.colDivider, { width: '53%' }]}>
                    {pkg.deliverables.map((item, dIdx) => (
                      <Text key={`${pkg.tier}-d-${dIdx}`} style={styles.deliverableLine}>
                        - {item}
                      </Text>
                    ))}
                  </View>
                  <View style={[styles.td, { width: '22%', alignItems: 'flex-end' }]}>
                    <Text style={styles.priceText}>{formatIdr(pkg.price_idr)}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* 4. Rencana Jadwal Pelaksanaan */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>4. Rencana Jadwal Pelaksanaan</Text>
          <View style={styles.table}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.th, styles.colDivider, { width: '28%' }]}>Tahapan</Text>
              <Text style={[styles.th, styles.colDivider, { width: '20%' }]}>Estimasi Waktu</Text>
              <Text style={[styles.th, { width: '52%' }]}>Aktivitas &amp; Output</Text>
            </View>
            {scheduleItems.map((item, idx) => {
              const isLast = idx === scheduleItems.length - 1;
              return (
                <View
                  key={`sch-${idx}`}
                  style={isLast ? styles.tableRowLast : styles.tableRow}
                  wrap={false}
                >
                  <Text style={[styles.td, styles.colDivider, { width: '28%', fontWeight: 700 }]}>
                    {item.phase}
                  </Text>
                  <Text style={[styles.td, styles.colDivider, { width: '20%' }]}>
                    {item.timeline}
                  </Text>
                  <Text style={[styles.td, { width: '52%' }]}>{item.deliverable}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* 5. Ketentuan Umum & Penutup + Tanda Tangan */}
        <View style={styles.section} wrap={false}>
          <Text style={styles.sectionHeading}>5. Ketentuan Umum &amp; Langkah Selanjutnya</Text>
          {terms.map((term, idx) => (
            <View key={`term-${idx}`} style={styles.termRow}>
              <Text style={styles.termNum}>{idx + 1}.</Text>
              <Text style={styles.termText}>{term}</Text>
            </View>
          ))}
          <Text style={[styles.paragraph, { marginTop: 8 }]}>{closingStatement}</Text>

          <View style={styles.signatureBlock}>
            <View style={styles.signatureCol}>
              <Text style={styles.signatureHeading}>Hormat kami,</Text>
              <View style={styles.signatureLine} />
              <Text style={styles.signatureName}>{sender.ownerName}</Text>
              <Text style={styles.signatureRole}>Perwakilan {sender.businessName}</Text>
            </View>
            <View style={styles.signatureCol}>
              <Text style={styles.signatureHeading}>Mengetahui / Disetujui oleh,</Text>
              <View style={styles.signatureLine} />
              <Text style={styles.signatureName}>{partner.picName || 'Perwakilan Mitra'}</Text>
              <Text style={styles.signatureRole}>Perwakilan {partner.companyName}</Text>
            </View>
          </View>
        </View>

        {/* Footer minimal */}
        <View style={styles.footer} fixed>
          <Text>
            {sender.businessName} | {sender.contactInfo}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}
