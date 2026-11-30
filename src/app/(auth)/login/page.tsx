import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm, PaperCard } from "@/components/auth-forms";
import { NotConfiguredNotice } from "@/components/not-configured";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <div className="w-full flex flex-col items-center gap-4">
      <NotConfiguredNotice />
      <Suspense fallback={<PaperCard title="Welcome" accent="back" form="FORM 0614"><div className="h-64" /></PaperCard>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
