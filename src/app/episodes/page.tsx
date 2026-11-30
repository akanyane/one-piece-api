import {
  ReleaseCatalogPage,
  type ReleaseSearchParams,
  releaseMetadata,
} from "@/components/releases/release-catalog";

export const metadata = releaseMetadata("episodes");

export default function Page({
  searchParams,
}: {
  searchParams: ReleaseSearchParams;
}) {
  return <ReleaseCatalogPage kind="episodes" searchParams={searchParams} />;
}
