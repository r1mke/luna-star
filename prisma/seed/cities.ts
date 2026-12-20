/**
 * BiH municipalities (FBiH, RS, Brčko distrikt) with the postal code of the
 * municipality's main post office. Kakanj is the only KAKANJ shipping zone.
 *
 * Codes were cross-checked against the list of BiH postal codes on
 * bs.wikipedia.org (Dec 2026). Where a municipality seat has no own post
 * office listed, the code of its seat settlement is used (e.g. Doboj Istok →
 * Klokotnica 74207, Doboj Jug → Matuzići 74203, Petrovac → Drinić 79290).
 * Entries marked "verify" could not be confirmed and should be checked by the
 * shop before launch. The list is editable in the admin later.
 */
export type CitySeed = { name: string; postalCode: string };

export const KAKANJ: CitySeed = { name: "Kakanj", postalCode: "72240" };

export const CITIES: readonly CitySeed[] = [
  // --- FBiH: Unsko-sanski kanton
  { name: "Bihać", postalCode: "77000" },
  { name: "Bosanska Krupa", postalCode: "77240" },
  { name: "Bosanski Petrovac", postalCode: "77250" },
  { name: "Bužim", postalCode: "77245" },
  { name: "Cazin", postalCode: "77220" },
  { name: "Ključ", postalCode: "79280" },
  { name: "Sanski Most", postalCode: "79260" },
  { name: "Velika Kladuša", postalCode: "77230" },
  // --- FBiH: Posavski kanton
  { name: "Domaljevac-Šamac", postalCode: "76233" },
  { name: "Odžak", postalCode: "76290" },
  { name: "Orašje", postalCode: "76270" },
  // --- FBiH: Tuzlanski kanton
  { name: "Banovići", postalCode: "75290" },
  { name: "Čelić", postalCode: "75246" },
  { name: "Doboj Istok", postalCode: "74207" },
  { name: "Gračanica", postalCode: "75320" },
  { name: "Gradačac", postalCode: "76250" },
  { name: "Kalesija", postalCode: "75260" },
  { name: "Kladanj", postalCode: "75280" },
  { name: "Lukavac", postalCode: "75300" },
  { name: "Sapna", postalCode: "75411" },
  { name: "Srebrenik", postalCode: "75350" },
  { name: "Teočak", postalCode: "75414" },
  { name: "Tuzla", postalCode: "75000" },
  { name: "Živinice", postalCode: "75270" },
  // --- FBiH: Zeničko-dobojski kanton
  { name: "Breza", postalCode: "71370" },
  { name: "Doboj Jug", postalCode: "74203" },
  KAKANJ,
  { name: "Maglaj", postalCode: "74250" },
  { name: "Olovo", postalCode: "71340" },
  { name: "Tešanj", postalCode: "74260" },
  { name: "Usora", postalCode: "74230" }, // verify
  { name: "Vareš", postalCode: "71330" },
  { name: "Visoko", postalCode: "71300" },
  { name: "Zavidovići", postalCode: "72220" },
  { name: "Zenica", postalCode: "72000" },
  { name: "Žepče", postalCode: "72230" },
  // --- FBiH: Bosansko-podrinjski kanton
  { name: "Goražde", postalCode: "73000" },
  { name: "Foča-Ustikolina", postalCode: "73250" },
  { name: "Pale-Prača", postalCode: "73290" },
  // --- FBiH: Srednjobosanski kanton
  { name: "Bugojno", postalCode: "70230" },
  { name: "Busovača", postalCode: "72260" },
  { name: "Dobretići", postalCode: "70210" },
  { name: "Donji Vakuf", postalCode: "70220" },
  { name: "Fojnica", postalCode: "71270" },
  { name: "Gornji Vakuf-Uskoplje", postalCode: "70240" },
  { name: "Jajce", postalCode: "70101" },
  { name: "Kiseljak", postalCode: "71250" },
  { name: "Kreševo", postalCode: "71260" },
  { name: "Novi Travnik", postalCode: "72290" },
  { name: "Travnik", postalCode: "72270" },
  { name: "Vitez", postalCode: "72250" },
  // --- FBiH: Hercegovačko-neretvanski kanton
  { name: "Čapljina", postalCode: "88300" },
  { name: "Čitluk", postalCode: "88260" },
  { name: "Jablanica", postalCode: "88420" },
  { name: "Konjic", postalCode: "88400" },
  { name: "Mostar", postalCode: "88000" },
  { name: "Neum", postalCode: "88390" },
  { name: "Prozor-Rama", postalCode: "88440" },
  { name: "Ravno", postalCode: "88370" },
  { name: "Stolac", postalCode: "88360" },
  // --- FBiH: Zapadnohercegovački kanton
  { name: "Grude", postalCode: "88340" },
  { name: "Ljubuški", postalCode: "88320" },
  { name: "Posušje", postalCode: "88240" },
  { name: "Široki Brijeg", postalCode: "88220" },
  // --- FBiH: Kanton Sarajevo (Centar, Stari Grad, Novo Sarajevo, Novi Grad share 71000)
  { name: "Sarajevo", postalCode: "71000" },
  { name: "Hadžići", postalCode: "71240" },
  { name: "Ilidža", postalCode: "71210" },
  { name: "Ilijaš", postalCode: "71380" },
  { name: "Trnovo", postalCode: "71220" },
  { name: "Vogošća", postalCode: "71320" },
  // --- FBiH: Kanton 10
  { name: "Bosansko Grahovo", postalCode: "80270" },
  { name: "Drvar", postalCode: "80260" },
  { name: "Glamoč", postalCode: "80230" },
  { name: "Kupres", postalCode: "80320" },
  { name: "Livno", postalCode: "80101" },
  { name: "Tomislavgrad", postalCode: "80240" },

  // --- Republika Srpska
  { name: "Banja Luka", postalCode: "78000" },
  { name: "Berkovići", postalCode: "88363" },
  { name: "Bijeljina", postalCode: "76300" },
  { name: "Bileća", postalCode: "89230" },
  { name: "Bratunac", postalCode: "75420" },
  { name: "Brod", postalCode: "74450" },
  { name: "Čajniče", postalCode: "73280" },
  { name: "Čelinac", postalCode: "78240" },
  { name: "Derventa", postalCode: "74400" },
  { name: "Doboj", postalCode: "74000" },
  { name: "Donji Žabar", postalCode: "76273" },
  { name: "Foča", postalCode: "73300" },
  { name: "Gacko", postalCode: "89240" },
  { name: "Gradiška", postalCode: "78400" },
  { name: "Han Pijesak", postalCode: "71360" },
  { name: "Istočna Ilidža", postalCode: "71123" },
  { name: "Istočno Novo Sarajevo", postalCode: "71123" },
  { name: "Istočni Stari Grad", postalCode: "71123" }, // verify (Istočno Sarajevo main office)
  { name: "Jezero", postalCode: "70206" },
  { name: "Kalinovik", postalCode: "71230" },
  { name: "Kneževo", postalCode: "78230" },
  { name: "Kostajnica", postalCode: "79224" },
  { name: "Kotor Varoš", postalCode: "78220" },
  { name: "Kozarska Dubica", postalCode: "79240" },
  { name: "Krupa na Uni", postalCode: "79220" }, // verify (Novi Grad main office)
  { name: "Laktaši", postalCode: "78250" },
  { name: "Lopare", postalCode: "75240" },
  { name: "Ljubinje", postalCode: "88380" },
  { name: "Milići", postalCode: "75446" },
  { name: "Modriča", postalCode: "74480" },
  { name: "Mrkonjić Grad", postalCode: "70260" },
  { name: "Nevesinje", postalCode: "88280" },
  { name: "Novi Grad", postalCode: "79220" },
  { name: "Novo Goražde", postalCode: "73110" },
  { name: "Osmaci", postalCode: "75406" },
  { name: "Oštra Luka", postalCode: "79263" },
  { name: "Pale", postalCode: "71420" },
  { name: "Pelagićevo", postalCode: "76256" },
  { name: "Petrovac", postalCode: "79290" },
  { name: "Petrovo", postalCode: "74317" },
  { name: "Prijedor", postalCode: "79101" },
  { name: "Prnjavor", postalCode: "78430" },
  { name: "Ribnik", postalCode: "79283" },
  { name: "Rogatica", postalCode: "73220" },
  { name: "Rudo", postalCode: "73260" },
  { name: "Sokolac", postalCode: "71350" },
  { name: "Srbac", postalCode: "78420" },
  { name: "Srebrenica", postalCode: "75430" },
  { name: "Stanari", postalCode: "74208" },
  { name: "Šamac", postalCode: "76230" },
  { name: "Šekovići", postalCode: "75450" },
  { name: "Šipovo", postalCode: "70270" },
  { name: "Teslić", postalCode: "74270" },
  { name: "Trebinje", postalCode: "89101" },
  { name: "Ugljevik", postalCode: "76330" },
  { name: "Višegrad", postalCode: "73240" },
  { name: "Vlasenica", postalCode: "75440" },
  { name: "Vukosavlje", postalCode: "74470" },
  { name: "Zvornik", postalCode: "75400" },
  // Not listed separately: Istočni Drvar, Istočni Mostar, Kupres (RS), Trnovo (RS) –
  // tiny municipalities whose customers use the neighbouring entries above.

  // --- Brčko distrikt
  { name: "Brčko", postalCode: "76100" },
];
