import {
  ReleaseCatalogPage,
  type ReleaseSearchParams,
  releaseMetadata,
} from "@/components/releases/release-catalog";

export const metadata = releaseMetadata("volumes");

export default function Page({
  searchParams,
}: {
  searchParams: ReleaseSearchParams;
}) {
  return <ReleaseCatalogPage kind="volumes" searchParams={searchParams} />;
}
