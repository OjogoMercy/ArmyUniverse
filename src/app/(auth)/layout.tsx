import { Logo, Footer } from "@/components/chrome";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="au-stars relative isolate min-h-dvh flex flex-col overflow-x-clip">
      <div className="mood mood-home" aria-hidden />
      <header className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 py-5">
        <Logo />
      </header>
      <main className="flex-1 flex items-start sm:items-center justify-center px-4 py-8 sm:py-16">{children}</main>
      <Footer />
    </div>
  );
}
