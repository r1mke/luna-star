"use server";

import { requireAdmin } from "@/server/auth/guards";
import { runAction } from "@/server/admin/catalog-action";
import { revalidateCatalog } from "@/server/admin/catalog-revalidate";
import {
  createSection,
  deleteSection,
  moveSection,
  previewHomepage,
  setSectionEnabled,
  updateSection,
} from "@/server/admin/homepage";
import { HomepagePreviewView } from "@/components/admin/catalog/homepage-preview";
import { byIdSchema, moveSchema } from "@/shared/schemas/admin-common";
import {
  sectionEnabledSchema,
  sectionFormSchema,
  sectionPreviewSchema,
  sectionUpdateSchema,
} from "@/shared/schemas/homepage-admin";

export async function createSectionAction(input: unknown) {
  await requireAdmin();
  return runAction(sectionFormSchema, input, async (data) => {
    const section = await createSection(data);
    revalidateCatalog.homepage();
    return { message: "Sekcija je dodana.", data: section };
  });
}

export async function updateSectionAction(input: unknown) {
  await requireAdmin();
  return runAction(sectionUpdateSchema, input, async ({ id, section }) => {
    await updateSection(id, section);
    revalidateCatalog.homepage();
    return { message: "Izmjene su sačuvane.", data: null };
  });
}

export async function setSectionEnabledAction(input: unknown) {
  await requireAdmin();
  return runAction(sectionEnabledSchema, input, async ({ id, enabled }) => {
    await setSectionEnabled(id, enabled);
    revalidateCatalog.homepage();
    return { message: enabled ? "Sekcija je uključena." : "Sekcija je isključena.", data: null };
  });
}

export async function moveSectionAction(input: unknown) {
  await requireAdmin();
  return runAction(moveSchema, input, async ({ id, direction }) => {
    await moveSection(id, direction);
    revalidateCatalog.homepage();
    return { message: "Redoslijed je promijenjen.", data: null };
  });
}

export async function deleteSectionAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteSection(id);
    revalidateCatalog.homepage();
    return { message: "Sekcija je obrisana.", data: null };
  });
}

/**
 * "Pregled kao kupac" for unsaved changes: renders the homepage with the draft
 * section on the server and returns it to the editor. Nothing is stored and no
 * URL exists for it, so only the signed-in admin ever sees it.
 */
export async function previewSectionAction(input: unknown) {
  await requireAdmin();
  return runAction(sectionPreviewSchema, input, async (draft) => ({
    message: "",
    data: (
      <HomepagePreviewView
        preview={await previewHomepage({ includeHidden: false, draft }, new Date())}
      />
    ),
  }));
}
