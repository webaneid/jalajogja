"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle } from "lucide-react";
import {
  confirmDonationAction, cancelDonationAction, confirmDonationInvoiceAction, cancelDonationInvoiceAction,
} from "@/app/(dashboard)/app/[tenant]/donasi/actions";

// Donasi lama: donationId + paymentId. Donasi input pengurus (tagihan): invoiceId.
type Props =
  | { slug: string; paymentStatus: string; invoiceId: string; donationId?: undefined; paymentId?: undefined }
  | { slug: string; paymentStatus: string; donationId: string; paymentId: string; invoiceId?: undefined };

export function TransaksiActions(props: Props) {
  const { slug, paymentStatus } = props;
  const router = useRouter();
  const [isConfirming, startConfirm] = useTransition();
  const [isCancelling, startCancel]  = useTransition();
  const [confirmError, setConfirmError] = useState<string | null>(null);

  function handleConfirm() {
    setConfirmError(null);
    startConfirm(async () => {
      const res = props.invoiceId
        ? await confirmDonationInvoiceAction(slug, props.invoiceId)
        : await confirmDonationAction(slug, props.paymentId!);
      if (res.success) router.refresh();
      else setConfirmError(res.error ?? "Gagal mengkonfirmasi donasi.");
    });
  }

  function handleCancel() {
    if (!confirm("Batalkan donasi ini?")) return;
    startCancel(async () => {
      const res = props.invoiceId
        ? await cancelDonationInvoiceAction(slug, props.invoiceId)
        : await cancelDonationAction(slug, props.donationId!);
      if (res.success) router.refresh();
      else setConfirmError(res.error);
    });
  }

  const canConfirm = ["pending", "submitted"].includes(paymentStatus);
  const canCancel  = !["paid", "cancelled"].includes(paymentStatus);

  if (!canConfirm && !canCancel) {
    return (
      <p className="text-sm text-muted-foreground">
        {paymentStatus === "paid" ? "Donasi sudah dikonfirmasi." : "Donasi sudah dibatalkan."}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {confirmError && (
        <p className="text-sm text-destructive rounded-md bg-destructive/10 px-3 py-2">{confirmError}</p>
      )}
      <div className="flex flex-wrap gap-2">
      {canConfirm && (
        <Button
          onClick={handleConfirm}
          disabled={isConfirming}
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          <CheckCircle2 className="h-4 w-4 mr-1.5" />
          {isConfirming ? "Mengkonfirmasi..." : "Konfirmasi Diterima"}
        </Button>
      )}
      {canCancel && (
        <Button
          variant="outline"
          onClick={handleCancel}
          disabled={isCancelling}
          className="text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/10"
        >
          <XCircle className="h-4 w-4 mr-1.5" />
          {isCancelling ? "Membatalkan..." : "Batalkan"}
        </Button>
      )}
      </div>
    </div>
  );
}
