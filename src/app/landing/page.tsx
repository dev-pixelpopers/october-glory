import { redirect } from "next/navigation";

/** The landing page now lives at "/"; keep old /landing links working. */
export default function Landing() {
  redirect("/");
}
