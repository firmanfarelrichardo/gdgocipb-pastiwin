import type { AiProposalContent } from '@temuinrekan/shared';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import React from 'react';

export interface ProposalPdfDocumentProps {
  sender: {
    businessName: string;
    businessType: string;
    ownerName: string;
    contactInfo: string;
  };
  partner: {
    companyName: string;
    category: string;
    city: string;
    address?: string | null;
    qualificationScore: number;
  };
  content: AiProposalContent;
  generatedDateLabel: string;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 42,
    paddingHorizontal: 38,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: '#1F2421',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1.5,
    borderBottomColor: '#2E7D5B',
    paddingBottom: 14,
    marginBottom: 18,
  },
  brandBlock: {
    maxWidth: '68%',
  },
  brandName: {
    fontSize: 16,
    fontWeight: 700,
    color: '#162A22',
  },
  brandSub: {
    fontSize: 9,
    color: '#526059',
    marginTop: 3,
  },
  metaBlock: {
    alignItems: 'flex-end',
  },
  metaTag: {
    backgroundColor: '#E9F3EC',
    color: '#1E4B35',
    fontSize: 8,
    fontWeight: 700,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  metaDate: {
    fontSize: 8.5,
    color: '#6B7280',
    marginTop: 5,
  },
  title: {
    fontSize: 17,
    fontWeight: 700,
    color: '#162A22',
    marginBottom: 12,
    lineHeight: 1.3,
  },
  partnerCard: {
    backgroundColor: '#F5F9F4',
    borderWidth: 1,
    borderColor: '#DCE6DE',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  partnerLeft: {
    maxWidth: '75%',
  },
  label: {
    fontSize: 8,
    fontWeight: 700,
    color: '#526059',
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  partnerName: {
    fontSize: 12,
    fontWeight: 700,
    color: '#162A22',
  },
  partnerMeta: {
    fontSize: 9,
    color: '#4B5563',
    marginTop: 2,
  },
  scoreBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#2E7D5B',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreLabel: {
    fontSize: 7.5,
    color: '#526059',
  },
  scoreValue: {
    fontSize: 13,
    fontWeight: 700,
    color: '#2E7D5B',
    marginTop: 1,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  colBoxGap: {
    flex: 1,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#F3DF9F',
    borderRadius: 8,
    padding: 11,
  },
  colBoxSol: {
    flex: 1,
    backgroundColor: '#EEF7F1',
    borderWidth: 1,
    borderColor: '#C5E1CE',
    borderRadius: 8,
    padding: 11,
  },
  sectionHeading: {
    fontSize: 10,
    fontWeight: 700,
    color: '#162A22',
    marginBottom: 7,
  },
  listItem: {
    fontSize: 9,
    color: '#2F3633',
    lineHeight: 1.45,
    marginBottom: 4,
  },
  packagesTitle: {
    fontSize: 11,
    fontWeight: 700,
    color: '#162A22',
    marginBottom: 8,
  },
  packagesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  packageCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#DCE2DE',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#FFFFFF',
  },
  packageCardRec: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#2E7D5B',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#F4FAF6',
  },
  tierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  tierLabel: {
    fontSize: 8.5,
    fontWeight: 700,
    color: '#2E7D5B',
    textTransform: 'uppercase',
  },
  recBadge: {
    backgroundColor: '#2E7D5B',
    color: '#FFFFFF',
    fontSize: 7,
    fontWeight: 700,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
  },
  pkgName: {
    fontSize: 10,
    fontWeight: 700,
    color: '#162A22',
    marginBottom: 3,
  },
  pkgPrice: {
    fontSize: 11,
    fontWeight: 700,
    color: '#162A22',
    marginBottom: 7,
  },
  deliverable: {
    fontSize: 8.5,
    color: '#374151',
    lineHeight: 1.4,
    marginBottom: 3,
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 38,
    right: 38,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8.5,
    color: '#526059',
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
  return (
    <Document title={content.proposal_title} author={sender.businessName}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.brandBlock}>
            <Text style={styles.brandName}>{sender.businessName}</Text>
            <Text style={styles.brandSub}>{sender.businessType}</Text>
            <Text style={styles.brandSub}>PIC: {sender.ownerName}</Text>
          </View>
          <View style={styles.metaBlock}>
            <Text style={styles.metaTag}>PROPOSAL KERJA SAMA B2B</Text>
            <Text style={styles.metaDate}>{generatedDateLabel}</Text>
          </View>
        </View>

        <Text style={styles.title}>{content.proposal_title}</Text>

        <View style={styles.partnerCard}>
          <View style={styles.partnerLeft}>
            <Text style={styles.label}>Ditujukan Kepada</Text>
            <Text style={styles.partnerName}>{partner.companyName}</Text>
            <Text style={styles.partnerMeta}>
              {partner.category} | {partner.city}
            </Text>
            {partner.address ? (
              <Text style={styles.partnerMeta}>{partner.address}</Text>
            ) : null}
          </View>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>Skor Audit</Text>
            <Text style={styles.scoreValue}>{partner.qualificationScore}/100</Text>
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={styles.colBoxGap}>
            <Text style={styles.sectionHeading}>Temuan & Kebutuhan Mitra</Text>
            {content.identified_gaps.map((gap, index) => (
              <Text key={`gap-${index}`} style={styles.listItem}>
                {index + 1}. {gap}
              </Text>
            ))}
          </View>
          <View style={styles.colBoxSol}>
            <Text style={styles.sectionHeading}>Solusi yang Diusulkan</Text>
            {content.proposed_solutions.map((solution, index) => (
              <Text key={`sol-${index}`} style={styles.listItem}>
                {index + 1}. {solution}
              </Text>
            ))}
          </View>
        </View>

        <Text style={styles.packagesTitle}>Opsi Paket Kerja Sama</Text>
        <View style={styles.packagesRow}>
          {content.packages.map((pkg) => {
            const isRecommended = pkg.tier === content.recommended_tier;
            return (
              <View
                key={pkg.tier}
                style={isRecommended ? styles.packageCardRec : styles.packageCard}
              >
                <View style={styles.tierHeader}>
                  <Text style={styles.tierLabel}>{pkg.tier}</Text>
                  {isRecommended ? <Text style={styles.recBadge}>REKOMENDASI</Text> : null}
                </View>
                <Text style={styles.pkgName}>{pkg.name}</Text>
                <Text style={styles.pkgPrice}>{formatIdr(pkg.price_idr)}</Text>
                {pkg.deliverables.map((item, idx) => (
                  <Text key={`${pkg.tier}-d-${idx}`} style={styles.deliverable}>
                    - {item}
                  </Text>
                ))}
              </View>
            );
          })}
        </View>

        <View style={styles.footer} fixed>
          <Text>
            {sender.businessName} | {sender.ownerName}
          </Text>
          <Text>{sender.contactInfo}</Text>
        </View>
      </Page>
    </Document>
  );
}
