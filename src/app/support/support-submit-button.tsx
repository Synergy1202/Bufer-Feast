"use client";

import { useFormStatus } from "react-dom";
import { Send } from "lucide-react";
import { Button } from "@/components/ds/button";

export function SupportSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full sm:w-auto">
      <Send size={16} aria-hidden />
      {pending ? "Sending..." : "Send message"}
    </Button>
  );
}
