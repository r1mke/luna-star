/** State returned by admin server actions to `useActionState` forms. */
export type AdminFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
};

export type AdminFormAction = (prev: AdminFormState, form: FormData) => Promise<AdminFormState>;

export const ADMIN_IDLE: AdminFormState = { status: "idle" };

export const FIX_ERRORS = "Provjerite označena polja.";
