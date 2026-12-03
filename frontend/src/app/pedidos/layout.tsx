
import type { ReactNode } from "react";

import RequireAuth from "@/components/RequireAuth/RequireAuth";

export default function PedidosLayout({
  children
}: {
  children: ReactNode;
}) {
  return (
    <RequireAuth next="/pedidos">
      {children}
    </RequireAuth>
  );
}
