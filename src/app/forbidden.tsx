import { AccessNotice } from "@/components/access-notice";

/** 403 page for private routes (03 A09). Next.js sends status 403 and adds noindex. */
export default function Forbidden() {
  return <AccessNotice kind="forbidden" />;
}
