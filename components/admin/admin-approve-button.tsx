"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toast } from "@/components/shared/toast";

export function AdminApproveButton({
  waitlistId,
  email,
}: {
  waitlistId: string;
  email: string;
}) {
  const [approving, setApproving] = useState(false);
  const [approved, setApproved] = useState(false);
  const router = useRouter();

  const handleApprove = async () => {
    if (approving || approved) return;
    setApproving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase
        .from("beta_waitlist")
        .update({ status: "approved" })
        .eq("id", waitlistId);

      if (error) {
        toast.error("Unable to approve waitlist entry. Please check permissions and retry.");
        return;
      }

      setApproved(true);
      toast.success(`Approved ${email} for beta access.`);
      router.refresh();
    } catch {
      toast.error("Network error while approving waitlist entry.");
    } finally {
      setApproving(false);
    }
  };

  if (approved) {
    return (
      <span className="text-xs font-semibold text-emerald-400">Approved</span>
    );
  }

  return (
    <button
      type="button"
      onClick={handleApprove}
      disabled={approving}
      className="text-primary hover:text-primary/80 font-medium transition-colors disabled:opacity-50"
    >
      {approving ? "Approving..." : "Approve"}
    </button>
  );
}
