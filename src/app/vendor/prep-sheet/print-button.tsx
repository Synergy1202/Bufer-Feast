"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ds/button";

export function PrintButton() {
  return (
    <Button type="button" variant="secondary" size="m" onClick={() => window.print()} className="print:hidden">
      <Printer size={18} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      Print
    </Button>
  );
}
