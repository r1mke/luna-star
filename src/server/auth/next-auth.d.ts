import type { Role } from "./policy";

declare module "next-auth" {
  interface User {
    role?: Role;
    sessionVersion?: number;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: Role;
    /** User.sessionVersion at sign-in; a mismatch ends the session. */
    sv?: number;
  }
}
