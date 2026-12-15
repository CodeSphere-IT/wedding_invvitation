import { PublicGallery } from "@/components/templates/PublicGallery";
import { APP_NAME } from "@/lib/brand";

export const metadata = {
  title: "Invitation designs",
  description: `Wedding invitation designs added by couples using ${APP_NAME}.`,
};

export default function PublicGalleryPage() {
  return <PublicGallery />;
}
