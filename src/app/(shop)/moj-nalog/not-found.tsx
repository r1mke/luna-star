import { PageTitle } from "@/components/account/parts";
import { ButtonLink } from "@/components/ui";

export default function AccountNotFound() {
  return (
    <>
      <PageTitle intro="Ovo ne postoji ili ne pripada vašem nalogu.">Nije pronađeno</PageTitle>
      <ButtonLink href="/moj-nalog">Nazad na pregled naloga</ButtonLink>
    </>
  );
}
