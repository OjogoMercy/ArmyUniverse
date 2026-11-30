import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { CategoryManager, type Category } from "./category-manager";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <div className="flex flex-col gap-6 max-w-[1100px]">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] text-muted">
          Content <span className="text-line-3">/</span> Categories
        </span>
        <h1 className="display text-[34px] sm:text-[40px] leading-none">Categories</h1>
        <p className="text-[15px] text-muted max-w-[62ch]">
          Group trivia questions and Song Wars tournaments. Archived categories disappear from pickers but keep their
          history.
        </p>
      </div>
      <Suspense fallback={<div className="h-80 rounded-2xl bg-surface animate-pulse" aria-busy="true" aria-label="Loading categories" />}>
        <Categories />
      </Suspense>
    </div>
  );
}

async function Categories() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, description, kind, sort_order, is_archived, updated_at, image_path, image_alt")
    .order("sort_order")
    .order("name");

  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-rose/50 bg-err-bg px-4 py-3 text-rose">
        Couldn’t load categories. Check the database migration has been applied.
      </p>
    );
  }
  return <CategoryManager categories={(data ?? []) as Category[]} />;
}
