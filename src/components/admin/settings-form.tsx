"use client";

import { saveSettingsAction } from "@/app/admin/(panel)/postavke/actions";
import { Button } from "@/components/ui";
import { LIMITS } from "@/shared/limits";
import { settingsFormSchema, type SettingsField } from "@/shared/schemas/admin-settings";

import { TextField } from "./fields";
import { AdminFormMessage, useAdminForm } from "./use-admin-form";

type FieldConfig = {
  name: SettingsField;
  label: string;
  hint?: string;
  required?: boolean;
  maxLength?: number;
  inputMode?: "decimal" | "numeric" | "url" | "email" | "tel";
  wide?: boolean;
};

const GROUPS: { title: string; fields: FieldConfig[] }[] = [
  {
    title: "Dostava",
    fields: [
      { name: "kakanjFee", label: "Dostava Kakanj (KM)", required: true, inputMode: "decimal" },
      { name: "bihFee", label: "Dostava ostatak BiH (KM)", required: true, inputMode: "decimal" },
      {
        name: "freeShippingThreshold",
        label: "Besplatna dostava od (KM)",
        hint: "Prazno: nema besplatne dostave po iznosu.",
        inputMode: "decimal",
      },
      {
        name: "courierName",
        label: "Kurirska služba",
        required: true,
        maxLength: LIMITS.COURIER_NAME_MAX,
      },
      {
        name: "trackingUrl",
        label: "Link za praćenje pošiljke",
        hint: "https adresa u kojoj {{trackingNumber}} zamjenjuje broj pošiljke. Može ostati prazno.",
        maxLength: LIMITS.URL_MAX,
        inputMode: "url",
        wide: true,
      },
    ],
  },
  {
    title: "Kontakt butika",
    fields: [
      { name: "shopName", label: "Naziv", required: true, maxLength: LIMITS.PERSON_NAME_MAX },
      {
        name: "shopPhone",
        label: "Telefon",
        required: true,
        maxLength: LIMITS.PHONE_MAX,
        inputMode: "tel",
      },
      {
        name: "shopStreet",
        label: "Ulica i broj",
        required: true,
        maxLength: LIMITS.ADDRESS_MAX,
        wide: true,
      },
      {
        name: "shopPostalCode",
        label: "Poštanski broj",
        required: true,
        maxLength: LIMITS.POSTAL_CODE_MAX,
        inputMode: "numeric",
      },
      { name: "shopCity", label: "Grad", required: true, maxLength: LIMITS.CITY_NAME_MAX },
      {
        name: "shopHours",
        label: "Radno vrijeme",
        required: true,
        maxLength: LIMITS.SHOP_HOURS_MAX,
        wide: true,
      },
    ],
  },
  {
    title: "Zalihe, zamjene i obavijesti",
    fields: [
      {
        name: "stockLowThreshold",
        label: "Malo na zalihi: broj komada",
        hint: "Od ovog broja artikal nosi oznaku „Posljednji komadi”.",
        required: true,
        inputMode: "numeric",
      },
      {
        name: "exchangeWindowDays",
        label: "Rok za zamjenu ili povrat (dana)",
        hint: "Računa se od isporuke.",
        required: true,
        inputMode: "numeric",
      },
      {
        name: "adminEmail",
        label: "E-mail za obavijesti osoblju",
        hint: "Ovdje stižu nove narudžbe i zahtjevi. Prazno: obavijesti se ne šalju.",
        maxLength: LIMITS.EMAIL_MAX,
        inputMode: "email",
        wide: true,
      },
    ],
  },
];

export function SettingsForm({ values }: { values: Record<SettingsField, string> }) {
  const { state, errors, pending, formProps } = useAdminForm(saveSettingsAction, (form) =>
    settingsFormSchema.safeParse(Object.fromEntries(form)),
  );
  return (
    <form {...formProps} className="flex max-w-3xl flex-col gap-6">
      {GROUPS.map((group) => (
        <fieldset key={group.title} className="rounded-sm border border-line bg-white p-4 sm:p-5">
          <legend className="float-left mb-4 w-full text-base font-bold text-navy">
            {group.title}
          </legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2">
            {group.fields.map(({ wide, ...field }) => (
              <div key={field.name} className={wide ? "sm:col-span-2" : undefined}>
                <TextField
                  id={field.name}
                  autoComplete="off"
                  defaultValue={values[field.name]}
                  error={errors[field.name]}
                  {...field}
                />
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      <div>
        <AdminFormMessage state={state} />
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Spremanje…" : "Spremi postavke"}
        </Button>
      </div>
    </form>
  );
}
