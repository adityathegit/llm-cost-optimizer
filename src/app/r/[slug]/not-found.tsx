import Link from "next/link";

export default function ReportNotFound() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center px-4">
      <div className="max-w-md w-full border border-[#E5E7EB] bg-white p-8 text-center space-y-4">
        <p className="font-mono text-xs uppercase tracking-wider text-[#52525B]">
          404 // REPORT NOT FOUND
        </p>
        <h1 className="text-xl font-semibold text-[#09090B]">
          This TokenTrim report link does not exist
        </h1>
        <p className="text-sm text-[#52525B]">
          The report may have expired from ephemeral dev storage or the URL slug is invalid.
        </p>
        <Link
          href="/"
          className="inline-block bg-[#09090B] px-5 py-2.5 text-xs font-mono font-semibold uppercase tracking-wider text-white hover:bg-[#27272A]"
        >
          Launch TokenTrim Calculator
        </Link>
      </div>
    </div>
  );
}
