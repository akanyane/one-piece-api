import { ArcsPage, arcsMetadata } from "@/components/releases/arcs-page";

export const metadata = arcsMetadata;

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  return <ArcsPage searchParams={searchParams} />;
}
