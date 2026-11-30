import {
  ReleaseCatalogPage,
  type ReleaseSearchParams,
  releaseMetadata,
} from "@/components/releases/release-catalog";

export const metadata = releaseMetadata("chapters");

export default function Page({
  searchParams,
}: {
  searchParams: ReleaseSearchParams;
}) {
  return <ReleaseCatalogPage kind="chapters" searchParams={searchParams} />;
}
