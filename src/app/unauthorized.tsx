import { AccessNotice } from "@/components/access-notice";

/** 401 page for private routes (03 A09). Next.js sends status 401 and adds noindex. */
export default function Unauthorized() {
  return <AccessNotice kind="signIn" />;
}
