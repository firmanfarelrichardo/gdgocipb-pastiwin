import {
  WorkspaceSettingsResponseSchema,
  type SearchFeedbackMemory,
} from '@temuinrekan/shared';
import { Loader2, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

function getRatingLabel(rating: number): string {
  if (rating >= 9) return 'Sangat cocok (prioritas utama)';
  if (rating >= 7) return 'Cocok dan relevan';
  if (rating >= 5) return 'Cukup, perlu penyesuaian';
  if (rating >= 3) return 'Kurang sesuai target';
  return 'Tidak cocok (hindari tipe ini)';
}

export interface SearchFeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId?: string | null;
  companyName: string;
}

export function SearchFeedbackDialog({
  open,
  onOpenChange,
  leadId,
  companyName,
}: SearchFeedbackDialogProps) {
  const { workspaceId, workspace, refreshWorkspace } = useWorkspace();
  const [rating, setRating] = useState<number>(8);
  const [note, setNote] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setRating(8);
      setNote('');
    }
  }, [open, companyName]);

  const handleSave = async () => {
    if (!workspaceId) return;
    const trimmed = note.trim();
    if (trimmed.length < 3) {
      toast.error('Tuliskan catatan feedback minimal 3 karakter agar AI tahu alasannya.');
      return;
    }

    setIsSaving(true);
    try {
      const existing: SearchFeedbackMemory[] =
        workspace?.business_context_json?.search_feedback_memories ?? [];
      const normalizedCompany = companyName.trim().toLowerCase();
      const alreadyRated = existing.some(
        (item) =>
          (leadId && item.lead_id && item.lead_id === leadId) ||
          item.company_name.trim().toLowerCase() === normalizedCompany,
      );
      if (alreadyRated) {
        toast.info(
          'Mitra ini sudah diberi feedback. Hapus catatan sebelumnya di Settings jika ingin menilai ulang.',
        );
        onOpenChange(false);
        return;
      }

      const newEntry: SearchFeedbackMemory = {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `fb-${Date.now()}`,
        lead_id: leadId ?? null,
        company_name: companyName.trim() || 'Kandidat Mitra',
        rating,
        note: trimmed,
        created_at: new Date().toISOString(),
      };

      const nextList = [newEntry, ...existing].slice(0, 50);

      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          business_context_json: {
            search_feedback_memories: nextList,
          },
        },
        schema: WorkspaceSettingsResponseSchema,
      });

      await refreshWorkspace();
      onOpenChange(false);
      toast.success('Feedback tersimpan ke Memori AI dan akan dipelajari pada pencarian berikutnya.');
    } catch (err) {
      toast.error(isApiClientError(err) ? err.message : 'Gagal menyimpan feedback pencarian.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Feedback Rekomendasi AI</DialogTitle>
          <DialogDescription>
            Beri nilai 1-10 bintang dan catatan untuk <strong>{companyName}</strong>. Masukan Anda disimpan ke tab <strong>Memori Feedback Pengguna</strong> di Settings agar AI semakin akurat dan tidak mengulang kesalahan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Nilai Kecocokan (1-10 Bintang)</Label>
              <span className="font-mono text-xs font-semibold text-primary">
                {rating}/10 | {getRatingLabel(rating)}
              </span>
            </div>

            <div
              className="grid grid-cols-5 gap-1.5 sm:grid-cols-10"
              role="radiogroup"
              aria-label="Nilai kecocokan 1 sampai 10 bintang"
            >
              {Array.from({ length: 10 }, (_, idx) => idx + 1).map((value) => {
                const filled = value <= rating;
                const selected = value === rating;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`${value} bintang`}
                    disabled={isSaving}
                    onClick={() => setRating(value)}
                    className={`flex min-h-[42px] cursor-pointer flex-col items-center justify-center rounded-xl border text-[11px] font-mono font-medium transition-colors ${
                      selected
                        ? 'border-primary bg-pastel-sage/75 text-rail'
                        : filled
                          ? 'border-amber-200 bg-amber-50/70 text-ink-primary hover:bg-amber-100/70'
                          : 'border-[rgba(55,53,47,0.1)] bg-white text-ink-muted hover:bg-panel-muted'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        filled ? 'fill-amber-400 text-amber-500' : 'text-ink-muted/50'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="mt-0.5">{value}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="feedback-note">Catatan untuk AI (Wajib)</Label>
            <Textarea
              id="feedback-note"
              rows={3}
              disabled={isSaving}
              placeholder="Contoh: Jangan rekomendasikan apotek eceran kecil, kami hanya butuh distributor PBF resmi atau pabrik obat."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={isSaving}>
              Batal
            </Button>
          </DialogClose>
          <Button type="button" onClick={() => void handleSave()} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <span>Simpan ke Memori AI</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
