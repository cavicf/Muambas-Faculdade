
import type { ReactNode } from "react";

import RequireAuth from "@/components/RequireAuth/RequireAuth";

export default function CheckoutLayout({
  children
}: {
  children: ReactNode;
}) {
  return (
    <RequireAuth next="/checkout">
      {children}
    </RequireAuth>
  );
}
