import { redirect } from "next/navigation";

// The Control Centre opens on Categories until Scopes 2–5 add more.
export default function AdminIndex() {
  redirect("/admin/categories");
}
